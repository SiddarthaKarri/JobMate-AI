import { create } from "zustand";
import { 
    signInWithEmailAndPassword, 
    createUserWithEmailAndPassword, 
    signInWithRedirect,
    getRedirectResult,
    GoogleAuthProvider, 
    signOut as firebaseSignOut, 
    onAuthStateChanged,
    type User 
} from "firebase/auth";
import { auth, db } from "./firebase";
import { doc, setDoc } from "firebase/firestore";
import { getGuestAssets, deleteGuestAssets } from "./indexedDb";
import { normalizeBackendAnalysis } from "~/lib/analysisAdapter";

// Automatic Background Guest-to-User Syncing Routine
const syncGuestResumes = async (userId: string) => {
    if (typeof window === "undefined") return;
    
    const localResumes = localStorage.getItem("jobmate:guest_resumes");
    if (!localResumes) return;

    try {
        const summaries = JSON.parse(localResumes);
        if (!Array.isArray(summaries) || summaries.length === 0) return;

        const BACKEND_URL = (import.meta as any).env?.VITE_BACKEND_URL || "http://localhost:8000";

        for (const summary of summaries) {
            const id = summary.id;
            const assets = await getGuestAssets(id);
            if (!assets) continue;

            const pdfUrl = "";
            const imageUrl = "";

            // 2. Call backend parse & match to extract text and detailed feedback
            const formData = new FormData();
            formData.append("file", assets.pdfBlob, summary.fileName || "resume.pdf");

            const parseResp = await fetch(`${BACKEND_URL}/api/parse`, {
                method: "POST",
                body: formData,
            });

            if (!parseResp.ok) continue;
            const parseJson = await parseResp.json();
            const fullText = parseJson.parsed.full_text;

            const matchResp = await fetch(`${BACKEND_URL}/api/match`, {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                    resume_text: fullText,
                    job_title: summary.jobTitle || "",
                    job_description: summary.jobDescription || "",
                    resume_skills: [],
                }),
            });

            if (!matchResp.ok) continue;
            const analysis = await matchResp.json();
            const legacyFeedback = normalizeBackendAnalysis(analysis);

            // 3. Write document to Firestore
            await setDoc(doc(db, "resumes", id), {
                id,
                userId,
                companyName: summary.companyName || "",
                jobTitle: summary.jobTitle || "",
                jobDescription: summary.jobDescription || "",
                overallScore: legacyFeedback.overallScore,
                feedback: legacyFeedback,
                extractedText: fullText,
                pdfUrl,
                imageUrl,
                fileName: summary.fileName || "resume.pdf",
                createdAt: summary.createdAt || new Date().toISOString()
            });
        }

        // 5. Clean localStorage
        localStorage.removeItem("jobmate:guest_resumes");
    } catch (err) {
        console.error("Failed to sync guest resumes to user profile:", err);
    }
};

interface AuthState {
    user: User | null;
    isAuthenticated: boolean;
    isLoading: boolean;
    error: string | null;

    // Actions
    signInWithEmail: (email: string, pass: string) => Promise<void>;
    signUpWithEmail: (email: string, pass: string) => Promise<void>;
    signInWithGoogle: () => Promise<void>;
    signOut: () => Promise<void>;
    clearError: () => void;
    initializeAuth: () => () => void;
}

export const useAuthStore = create<AuthState>((set, get) => ({
    user: null,
    isAuthenticated: false,
    isLoading: true,
    error: null,

    signInWithEmail: async (email, pass) => {
        set({ isLoading: true, error: null });
        try {
            const userCredential = await signInWithEmailAndPassword(auth, email, pass);
            set({ 
                user: userCredential.user, 
                isAuthenticated: true, 
                isLoading: false 
            });
            // Sync guest assets in the background
            syncGuestResumes(userCredential.user.uid);
        } catch (err: any) {
            let message = "Failed to sign in.";
            if (err?.code === "auth/invalid-credential") {
                message = "Invalid email or password.";
            } else if (err?.code === "auth/invalid-email") {
                message = "Please enter a valid email address.";
            } else if (err?.message) {
                message = err.message;
            }
            set({ error: message, isLoading: false, isAuthenticated: false });
            throw new Error(message);
        }
    },

    signUpWithEmail: async (email, pass) => {
        set({ isLoading: true, error: null });
        try {
            const userCredential = await createUserWithEmailAndPassword(auth, email, pass);
            set({ 
                user: userCredential.user, 
                isAuthenticated: true, 
                isLoading: false 
            });
            // Sync guest assets in the background
            syncGuestResumes(userCredential.user.uid);
        } catch (err: any) {
            let message = "Failed to create account.";
            if (err?.code === "auth/email-already-in-use") {
                message = "This email is already registered.";
            } else if (err?.code === "auth/weak-password") {
                message = "Password must be at least 6 characters.";
            } else if (err?.message) {
                message = err.message;
            }
            set({ error: message, isLoading: false, isAuthenticated: false });
            throw new Error(message);
        }
    },

    signInWithGoogle: async () => {
        set({ isLoading: true, error: null });
        try {
            const provider = new GoogleAuthProvider();
            await signInWithRedirect(auth, provider);
        } catch (err: any) {
            let message = "Failed to sign in with Google.";
            if (err?.message) {
                message = err.message;
            }
            set({ error: message, isLoading: false, isAuthenticated: false });
            throw new Error(message);
        }
    },

    signOut: async () => {
        set({ isLoading: true, error: null });
        try {
            await firebaseSignOut(auth);
            set({ 
                user: null, 
                isAuthenticated: false, 
                isLoading: false 
            });
        } catch (err: any) {
            set({ 
                error: err?.message || "Failed to sign out.", 
                isLoading: false 
            });
        }
    },

    clearError: () => set({ error: null }),

    initializeAuth: () => {
        if (typeof window === "undefined") {
            set({ isLoading: false });
            return () => {};
        }

        // Capture sign-in redirect result on return
        getRedirectResult(auth)
            .then((result) => {
                if (result?.user) {
                    set({ 
                        user: result.user, 
                        isAuthenticated: true, 
                        isLoading: false 
                    });
                    syncGuestResumes(result.user.uid);
                }
            })
            .catch((err) => {
                console.error("Google redirect sign-in error:", err);
                set({ error: err.message, isLoading: false });
            });

        const unsubscribe = onAuthStateChanged(auth, (user) => {
            if (user) {
                set({ 
                    user, 
                    isAuthenticated: true, 
                    isLoading: false 
                });
                // Auto sync when user state changes to logged-in
                syncGuestResumes(user.uid);
            } else {
                set({ 
                    user: null, 
                    isAuthenticated: false, 
                    isLoading: false 
                });
            }
        }, (err) => {
            set({ 
                error: err.message, 
                isLoading: false, 
                isAuthenticated: false 
            });
        });

        return unsubscribe;
    }
}));
