import { create } from "zustand";
import { usePuterStore } from "./puter";

export interface ResumeVersion {
    id: string;
    createdAt: string;
    resumePath: string;
    imagePath: string;
    feedback: any;
}

export interface ResumeData {
    id: string;
    resumePath: string;
    imagePath: string;
    companyName: string;
    jobTitle: string;
    jobDescription: string;
    feedback: any;
    createdAt?: string;
    versions?: ResumeVersion[];
}

interface ResumeStore {
    resumes: ResumeData[];
    isLoading: boolean;
    error: string | null;

    // Actions
    loadResumes: () => Promise<void>;
    addResumeVersion: (parentId: string, file: File, feedback: any, resumePath: string, imagePath: string) => Promise<void>;
    deleteResumeVersion: (parentId: string, versionId: string) => Promise<void>;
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
            const { kv } = usePuterStore.getState();
            // Fetch all keys starting with 'resume:'
            const resumeEntries = (await kv.list('resume:*', true)) as KVItem[];

            const resumes = resumeEntries?.map((entry) => {
                try {
                    return JSON.parse(entry.value) as ResumeData;
                } catch (e) {
                    console.error("Failed to parse resume entry", entry);
                    return null;
                }
            }).filter((r): r is ResumeData => r !== null) || [];

            set({ resumes, isLoading: false });
        } catch (error) {
            set({
                error: error instanceof Error ? error.message : 'Failed to load resumes',
                isLoading: false
            });
        }
    },

    addResumeVersion: async (parentId: string, file: File, feedback: any, resumePath: string, imagePath: string) => {
        set({ isLoading: true, error: null });

        try {
            const { kv } = usePuterStore.getState();
            const currentResumes = get().resumes;
            const parentResume = currentResumes.find(r => r.id === parentId);

            if (!parentResume) {
                // If not in state, try to fetch from KV directly to be safe
                const resumeFromKv = await kv.get(`resume:${parentId}`);
                if (!resumeFromKv) throw new Error("Parent resume not found");
            }

            // We need to fetch the latest state from KV to ensure we don't overwrite
            const resumeStr = await kv.get(`resume:${parentId}`);
            if (!resumeStr) throw new Error("Resume not found");

            const resume = JSON.parse(resumeStr) as ResumeData;

            const newVersion: ResumeVersion = {
                id: `v_${Date.now()}`,
                createdAt: new Date().toISOString(),
                resumePath,
                imagePath,
                feedback
            };

            const updatedVersions = [...(resume.versions || []), newVersion];

            const updatedResume: ResumeData = {
                ...resume,
                versions: updatedVersions
            };

            await kv.set(`resume:${parentId}`, JSON.stringify(updatedResume));

            // Update local state
            const updatedResumes = currentResumes.map(r => r.id === parentId ? updatedResume : r);
            set({ resumes: updatedResumes, isLoading: false });

        } catch (error) {
            set({
                error: error instanceof Error ? error.message : 'Failed to add version',
                isLoading: false
            });
        }
    },

    deleteResume: async (id: string) => {
        set({ isLoading: true, error: null });

        try {
            const { kv, fs } = usePuterStore.getState();
            const currentResumes = get().resumes;
            const resumeToDelete = currentResumes.find(r => r.id === id);

            if (!resumeToDelete) {
                throw new Error("Resume not found");
            }

            // 1. Delete from KV
            await kv.delete(`resume:${id}`);

            // 2. Delete files from FS (fail safe - if file doesn't exist, just continue)
            try {
                if (resumeToDelete.resumePath) await fs.delete(resumeToDelete.resumePath);
                if (resumeToDelete.imagePath) await fs.delete(resumeToDelete.imagePath);

                // Also delete version files
                if (resumeToDelete.versions) {
                    for (const v of resumeToDelete.versions) {
                        if (v.resumePath) await fs.delete(v.resumePath);
                        if (v.imagePath) await fs.delete(v.imagePath);
                    }
                }
            } catch (fsError) {
                console.error("Failed to cleanup files for resume", id, fsError);
                // We don't block the UI update if FS delete fails
            }

            // 3. Update State
            const updatedResumes = currentResumes.filter(r => r.id !== id);

            set({ resumes: updatedResumes, isLoading: false });
        } catch (error) {
            set({
                error: error instanceof Error ? error.message : 'Failed to delete resume',
                isLoading: false
            });
        }
    },

    deleteResumeVersion: async (parentId: string, versionId: string) => {
        set({ isLoading: true, error: null });

        try {
            const { kv, fs } = usePuterStore.getState();
            const currentResumes = get().resumes;
            const resume = currentResumes.find(r => r.id === parentId);

            if (!resume || !resume.versions) {
                throw new Error("Resume or version not found");
            }

            const versionToDelete = resume.versions.find(v => v.id === versionId);
            if (!versionToDelete) {
                throw new Error("Version not found");
            }

            // 1. Delete files from FS
            try {
                if (versionToDelete.resumePath) await fs.delete(versionToDelete.resumePath);
                if (versionToDelete.imagePath) await fs.delete(versionToDelete.imagePath);
            } catch (fsError) {
                console.error("Failed to cleanup files for version", versionId, fsError);
            }

            // 2. Update object
            const updatedVersions = resume.versions.filter(v => v.id !== versionId);
            const updatedResume = { ...resume, versions: updatedVersions };

            // 3. Update KV
            await kv.set(`resume:${parentId}`, JSON.stringify(updatedResume));

            // 4. Update local state
            const updatedResumes = currentResumes.map(r => r.id === parentId ? updatedResume : r);
            set({ resumes: updatedResumes, isLoading: false });

        } catch (error) {
            set({
                error: error instanceof Error ? error.message : 'Failed to delete version',
                isLoading: false
            });
        }
    },

    clearError: () => set({ error: null }),

}));
