import { create } from "zustand";
import { db } from "./firebase";
import { useAuthStore } from "./authStore";
import { collection, query, where, getDocs, doc, setDoc, deleteDoc, updateDoc } from "firebase/firestore";

interface JobStore {
    jobs: JobApplication[];
    isLoading: boolean;
    error: string | null;

    loadJobs: () => Promise<void>;
    addJob: (jobData: JobFormData) => Promise<JobApplication | null>;
    updateJob: (id: string, jobData: Partial<JobFormData>) => Promise<void>;
    deleteJob: (id: string) => Promise<void>;
    clearError: () => void;
}

const stripUndefined = (obj: Record<string, any>) =>
    Object.fromEntries(Object.entries(obj).filter(([, v]) => v !== undefined));

export const useJobStore = create<JobStore>((set, get) => ({
    jobs: [],
    isLoading: false,
    error: null,

    loadJobs: async () => {
        set({ isLoading: true, error: null });

        try {
            const { user, isAuthenticated } = useAuthStore.getState();

            if (isAuthenticated && user) {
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
                        dateApplied: data.dateApplied || new Date().toISOString().split("T")[0],
                        status: data.status || "Applied",
                        jobDescription: data.jobDescription || "",
                        jobUrl: data.jobUrl || "",
                        linkedResumeId: data.linkedResumeId || "",
                        linkedResumeName: data.linkedResumeName || "",
                        atsScore: typeof data.atsScore === "number" ? data.atsScore : undefined,
                        notes: data.notes || "",
                        createdAt: data.createdAt || new Date().toISOString(),
                        updatedAt: data.updatedAt || new Date().toISOString(),
                    });
                });

                dbJobs.sort((a, b) => new Date(b.dateApplied).getTime() - new Date(a.dateApplied).getTime());
                set({ jobs: dbJobs, isLoading: false });
            } else {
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
                isLoading: false,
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
                await setDoc(doc(db, "jobs", id), stripUndefined({
                    ...newJob,
                    userId: user.uid,
                }));
            } else {
                if (typeof window !== "undefined") {
                    const localJobs = JSON.parse(localStorage.getItem("jobmate:guest_jobs") || "[]");
                    localJobs.push(newJob);
                    localStorage.setItem("jobmate:guest_jobs", JSON.stringify(localJobs));
                }
            }

            const currentJobs = get().jobs;
            set({ jobs: [newJob, ...currentJobs], isLoading: false });
            return newJob;
        } catch (error) {
            set({
                error: error instanceof Error ? error.message : "Failed to add job",
                isLoading: false,
            });
            return null;
        }
    },

    updateJob: async (id: string, jobData: Partial<JobFormData>) => {
        set({ isLoading: true, error: null });

        try {
            const { user, isAuthenticated } = useAuthStore.getState();
            const currentJobs = get().jobs;
            const existingJob = currentJobs.find((job) => job.id === id);
            const updatedAt = new Date().toISOString();

            if (isAuthenticated && user) {
                const docRef = doc(db, "jobs", id);
                await updateDoc(docRef, stripUndefined({
                    ...jobData,
                    updatedAt,
                }));
            } else if (typeof window !== "undefined") {
                const localJobs = JSON.parse(localStorage.getItem("jobmate:guest_jobs") || "[]");
                const updatedLocal = localJobs.map((job: any) =>
                    job.id === id ? { ...job, ...jobData, updatedAt } : job
                );
                localStorage.setItem("jobmate:guest_jobs", JSON.stringify(updatedLocal));
            }

            if (existingJob) {
                const updatedJob: JobApplication = { ...existingJob, ...jobData, updatedAt };
                set({ jobs: currentJobs.map((j) => (j.id === id ? updatedJob : j)), isLoading: false });
            } else {
                set({ isLoading: false });
            }
        } catch (error) {
            set({
                error: error instanceof Error ? error.message : "Failed to update job",
                isLoading: false,
            });
        }
    },

    deleteJob: async (id: string) => {
        set({ isLoading: true, error: null });

        try {
            const { user, isAuthenticated } = useAuthStore.getState();
            const currentJobs = get().jobs;

            if (isAuthenticated && user) {
                await deleteDoc(doc(db, "jobs", id));
            } else if (typeof window !== "undefined") {
                const localJobs = JSON.parse(localStorage.getItem("jobmate:guest_jobs") || "[]");
                const updatedLocal = localJobs.filter((job: any) => job.id !== id);
                localStorage.setItem("jobmate:guest_jobs", JSON.stringify(updatedLocal));
            }

            set({ jobs: currentJobs.filter((j) => j.id !== id), isLoading: false });
        } catch (error) {
            set({
                error: error instanceof Error ? error.message : "Failed to delete job",
                isLoading: false,
            });
        }
    },

    clearError: () => set({ error: null }),
}));
