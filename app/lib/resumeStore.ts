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
            const BACKEND_URL = (import.meta as any).env?.VITE_BACKEND_URL || 'http://localhost:8000';
            // Fetch all keys starting with 'resume:'
            const resumeEntries = ((await kv.list('resume:*', true)) || []) as KVItem[];

            const kvResumes = resumeEntries?.map((entry) => {
                try {
                    return JSON.parse(entry.value) as ResumeData;
                } catch (e) {
                    console.error("Failed to parse resume entry", entry);
                    return null;
                }
            }).filter((r): r is ResumeData => r !== null) || [];

            let backendResumes: ResumeData[] = [];
            try {
                const resp = await fetch(`${BACKEND_URL}/api/admin/resumes?limit=200`);
                if (resp.ok) {
                    const data = await resp.json();
                    backendResumes = (data.resumes || []).map((item: any) => ({
                        id: item.id,
                        resumePath: item.resume_path,
                        imagePath: item.image_path,
                        companyName: item.company_name,
                        jobTitle: item.job_title,
                        jobDescription: item.job_description,
                        feedback: item.feedback || {
                            overallScore: 0,
                            ATS: { score: 0, tips: [] },
                            toneAndStyle: { score: 0, tips: [] },
                            content: { score: 0, tips: [] },
                            structure: { score: 0, tips: [] },
                            skills: { score: 0, tips: [] },
                        },
                        createdAt: item.created_at,
                    }));
                }
            } catch (e) {
                // Keep KV results even if backend is unavailable.
            }

            const merged = new Map<string, ResumeData>();
            for (const r of backendResumes) merged.set(r.id, r);
            for (const r of kvResumes) merged.set(r.id, r);

            const resumes = Array.from(merged.values()).sort((a, b) => {
                const aTime = a.createdAt ? new Date(a.createdAt).getTime() : 0;
                const bTime = b.createdAt ? new Date(b.createdAt).getTime() : 0;
                return bTime - aTime;
            });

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

            let resumeToDelete = currentResumes.find(r => r.id === id);

            if (!resumeToDelete) {
                const resumeFromKv = await kv.get(`resume:${id}`);
                if (resumeFromKv) {
                    resumeToDelete = JSON.parse(resumeFromKv) as ResumeData;
                }
            }

            if (!resumeToDelete) {
                throw new Error("Resume not found");
            }

            // 1. Delete from KV
            await kv.delete(`resume:${id}`);

            // 1b. Delete from backend (best effort)
            try {
                const BACKEND_URL = (import.meta as any).env?.VITE_BACKEND_URL || 'http://localhost:8000';
                await fetch(`${BACKEND_URL}/api/admin/resumes/${id}`, { method: 'DELETE' });
            } catch {
                // Ignore backend delete failures here; KV deletion is primary for local UX.
            }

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
            let resume = currentResumes.find(r => r.id === parentId);

            if (!resume) {
                const resumeFromKv = await kv.get(`resume:${parentId}`);
                if (resumeFromKv) {
                    resume = JSON.parse(resumeFromKv) as ResumeData;
                }
            }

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
