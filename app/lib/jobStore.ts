import { create } from "zustand";
import { db } from "./firebase";
import { useAuthStore } from "./authStore";
import { collection, query, where, getDocs, doc, setDoc, deleteDoc, updateDoc } from "firebase/firestore";

interface JobStore {
    jobs: JobApplication[];
    isLoading: boolean;
    error: string | null;

    // Actions
    loadJobs: () => Promise<void>;
    addJob: (jobData: JobFormData) => Promise<void>;
    updateJob: (id: string, jobData: Partial<JobFormData>) => Promise<void>;
    deleteJob: (id: string) => Promise<void>;
    clearError: () => void;
}

export const useJobStore = create<JobStore>((set, get) => ({
    jobs: [],
    isLoading: false,
    error: null,

    loadJobs: async () => {
        set({ isLoading: true, error: null });

        try {
            const { user, isAuthenticated } = useAuthStore.getState();

            if (isAuthenticated && user) {
                // Logged-in: Query from Firestore
                const q = query(collection(db, "jobs"), where("userId", "==", user.uid));
                const querySnapshot = await getDocs(q);

                const dbJobs: JobApplication[] = [];
                querySnapshot.forEach((docSnap) => {
                    const data = docSnap.data();
                    dbJobs.push({
                        id: docSnap.id,
                        jobTitle: data.jobTitle || "",
                        company: data.company || "",
                        location: data.location || "",
                        dateApplied: data.dateApplied || new Date().toISOString().split('T')[0],
                        status: data.status || "Applied",
                        jobDescription: data.jobDescription || "",
                        createdAt: data.createdAt || new Date().toISOString(),
                        updatedAt: data.updatedAt || new Date().toISOString(),
                    });
                });

                // Sort by date applied (newest first)
                dbJobs.sort((a, b) => new Date(b.dateApplied).getTime() - new Date(a.dateApplied).getTime());
                set({ jobs: dbJobs, isLoading: false });
            } else {
                // Guest: Fetch from local storage
                if (typeof window !== "undefined") {
                    const localJobs = JSON.parse(localStorage.getItem("jobmate:guest_jobs") || "[]");
                    localJobs.sort((a: any, b: any) => new Date(b.dateApplied).getTime() - new Date(a.dateApplied).getTime());
                    set({ jobs: localJobs, isLoading: false });
                } else {
                    set({ jobs: [], isLoading: false });
                }
            }
        } catch (error) {
            set({
                error: error instanceof Error ? error.message : "Failed to load jobs",
                isLoading: false
            });
        }
    },

    addJob: async (jobData: JobFormData) => {
        set({ isLoading: true, error: null });

        try {
            const { user, isAuthenticated } = useAuthStore.getState();
            const id = `job_${Date.now()}_${Math.random().toString(36).substring(2, 9)}`;
            const now = new Date().toISOString();

            const newJob: JobApplication = {
                id,
                ...jobData,
                createdAt: now,
                updatedAt: now,
            };

            if (isAuthenticated && user) {
                // Logged-in: Write to Firestore
                await setDoc(doc(db, "jobs", id), {
                    ...newJob,
                    userId: user.uid
                });
            } else {
                // Guest: Write to LocalStorage
                if (typeof window !== "undefined") {
                    const localJobs = JSON.parse(localStorage.getItem("jobmate:guest_jobs") || "[]");
                    localJobs.push(newJob);
                    localStorage.setItem("jobmate:guest_jobs", JSON.stringify(localJobs));
                }
            }

            const currentJobs = get().jobs;
            set({ jobs: [newJob, ...currentJobs], isLoading: false });
        } catch (error) {
            set({
                error: error instanceof Error ? error.message : "Failed to add job",
                isLoading: false
            });
        }
    },

    updateJob: async (id: string, jobData: Partial<JobFormData>) => {
        set({ isLoading: true, error: null });

        try {
            const { user, isAuthenticated } = useAuthStore.getState();
            const currentJobs = get().jobs;
            const existingJob = currentJobs.find(job => job.id === id);

            if (!existingJob) {
                throw new Error("Job not found");
            }

            const updatedJob: JobApplication = {
                ...existingJob,
                ...jobData,
                updatedAt: new Date().toISOString(),
            };

            if (isAuthenticated && user) {
                // Logged-in: Update in Firestore
                const docRef = doc(db, "jobs", id);
                await updateDoc(docRef, {
                    ...jobData,
                    updatedAt: updatedJob.updatedAt
                });
            } else {
                // Guest: Update in LocalStorage
                if (typeof window !== "undefined") {
                    const localJobs = JSON.parse(localStorage.getItem("jobmate:guest_jobs") || "[]");
                    const updatedLocal = localJobs.map((job: any) => job.id === id ? updatedJob : job);
                    localStorage.setItem("jobmate:guest_jobs", JSON.stringify(updatedLocal));
                }
            }

            const updatedJobs = currentJobs.map(job => job.id === id ? updatedJob : job);
            set({ jobs: updatedJobs, isLoading: false });
        } catch (error) {
            set({
                error: error instanceof Error ? error.message : "Failed to update job",
                isLoading: false
            });
        }
    },

    deleteJob: async (id: string) => {
        set({ isLoading: true, error: null });

        try {
            const { user, isAuthenticated } = useAuthStore.getState();
            const currentJobs = get().jobs;

            if (isAuthenticated && user) {
                // Logged-in: Delete from Firestore
                await deleteDoc(doc(db, "jobs", id));
            } else {
                // Guest: Delete from LocalStorage
                if (typeof window !== "undefined") {
                    const localJobs = JSON.parse(localStorage.getItem("jobmate:guest_jobs") || "[]");
                    const updatedLocal = localJobs.filter((job: any) => job.id !== id);
                    localStorage.setItem("jobmate:guest_jobs", JSON.stringify(updatedLocal));
                }
            }

            const updatedJobs = currentJobs.filter(job => job.id !== id);
            set({ jobs: updatedJobs, isLoading: false });
        } catch (error) {
            set({
                error: error instanceof Error ? error.message : "Failed to delete job",
                isLoading: false
            });
        }
    },

    clearError: () => set({ error: null }),
}));