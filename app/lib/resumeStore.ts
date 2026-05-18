import { create } from "zustand";
import { db } from "./firebase";
import { useAuthStore } from "./authStore";
import { collection, query, where, getDocs, doc, deleteDoc } from "firebase/firestore";
import { deleteGuestAssets } from "./indexedDb";

export interface ResumeVersion {
    id: string;
    createdAt: string;
    pdfUrl: string;
    imageUrl: string;
    feedback: any;
}

export interface ResumeData {
    id: string;
    pdfUrl: string;
    imageUrl: string;
    companyName: string;
    jobTitle: string;
    jobDescription: string;
    feedback: any;
    createdAt?: string;
    versions?: ResumeVersion[];
    fileName?: string;
}

interface ResumeStore {
    resumes: ResumeData[];
    isLoading: boolean;
    error: string | null;

    // Actions
    loadResumes: () => Promise<void>;
    deleteResume: (id: string) => Promise<void>;
    clearError: () => void;
}

export const useResumeStore = create<ResumeStore>((set, get) => ({
    resumes: [],
    isLoading: false,
    error: null,

    loadResumes: async () => {
        set({ isLoading: true, error: null });

        try {
            const { user, isAuthenticated } = useAuthStore.getState();

            if (isAuthenticated && user) {
                // Logged-in Flow: Query Firestore
                const q = query(collection(db, "resumes"), where("userId", "==", user.uid));
                const querySnapshot = await getDocs(q);
                
                const dbResumes: ResumeData[] = [];
                querySnapshot.forEach((docSnap) => {
                    const data = docSnap.data();
                    dbResumes.push({
                        id: docSnap.id,
                        pdfUrl: data.pdfUrl || "",
                        imageUrl: data.imageUrl || "",
                        companyName: data.companyName || "",
                        jobTitle: data.jobTitle || "",
                        jobDescription: data.jobDescription || "",
                        feedback: data.feedback || null,
                        createdAt: data.createdAt || new Date().toISOString(),
                        versions: data.versions || [],
                        fileName: data.fileName || "resume.pdf"
                    });
                });

                // Sort newest first
                dbResumes.sort((a, b) => {
                    const aTime = a.createdAt ? new Date(a.createdAt).getTime() : 0;
                    const bTime = b.createdAt ? new Date(b.createdAt).getTime() : 0;
                    return bTime - aTime;
                });

                set({ resumes: dbResumes, isLoading: false });
            } else {
                // Guest Flow: Fetch summaries from LocalStorage
                if (typeof window !== "undefined") {
                    const guestResumes = JSON.parse(localStorage.getItem("jobmate:guest_resumes") || "[]");
                    const mappedResumes = guestResumes.map((r: any) => ({
                        id: r.id,
                        pdfUrl: "",
                        imageUrl: "",
                        companyName: r.companyName || "",
                        jobTitle: r.jobTitle || "",
                        jobDescription: r.jobDescription || "",
                        createdAt: r.createdAt || new Date().toISOString(),
                        fileName: r.fileName || "resume.pdf",
                        feedback: {
                            overallScore: r.overallScore || 0,
                            ATS: { score: r.overallScore || 0, tips: [] }
                        }
                    }));

                    mappedResumes.sort((a: any, b: any) => {
                        const aTime = new Date(a.createdAt).getTime();
                        const bTime = new Date(b.createdAt).getTime();
                        return bTime - aTime;
                    });

                    set({ resumes: mappedResumes, isLoading: false });
                } else {
                    set({ resumes: [], isLoading: false });
                }
            }
        } catch (error) {
            set({
                error: error instanceof Error ? error.message : "Failed to load resumes",
                isLoading: false
            });
        }
    },

    deleteResume: async (id: string) => {
        set({ isLoading: true, error: null });

        try {
            const { user, isAuthenticated } = useAuthStore.getState();
            const currentResumes = get().resumes;

            if (isAuthenticated && user) {
                // Logged-in: Delete from Firestore
                await deleteDoc(doc(db, "resumes", id));
            } else {
                // Guest: Delete from LocalStorage summaries and IndexedDB files
                if (typeof window !== "undefined") {
                    const guestResumes = JSON.parse(localStorage.getItem("jobmate:guest_resumes") || "[]");
                    const updatedGuest = guestResumes.filter((r: any) => r.id !== id);
                    localStorage.setItem("jobmate:guest_resumes", JSON.stringify(updatedGuest));
                    
                    // Cleanup locally cached files in IndexedDB
                    await deleteGuestAssets(id);
                }
            }

            // Update local memory state
            const updated = currentResumes.filter(r => r.id !== id);
            set({ resumes: updated, isLoading: false });
        } catch (error) {
            set({
                error: error instanceof Error ? error.message : "Failed to delete resume",
                isLoading: false
            });
        }
    },

    clearError: () => set({ error: null }),
}));
