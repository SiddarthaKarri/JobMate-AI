import { useEffect, useState } from "react";
import { useNavigate } from "react-router";
import Navbar from "~/components/Navbar";
import FileUploader from "~/components/FileUploader";
import { useAuthStore } from "~/lib/authStore";
import { useJobStore } from "~/lib/jobStore";
import {
    batchMatchJobs,
    compareResumes,
    parseResumePdf,
    scrapeJobUrl,
    type BatchMatchResponse,
    type CompareResumesResponse,
} from "~/lib/api";
import { db } from "~/lib/firebase";
import { collection, getDocs, query, where } from "firebase/firestore";

interface SavedResumeItem {
    id: string;
    label: string;
    text: string;
}

interface BatchJobDraft {
    id: string;
    url: string;
    company: string;
    title: string;
    description: string;
    fetching?: boolean;
    fetchMsg?: string;
}

export function meta() {
    return [
        { title: "JobMate AI | Match Lab" },
        { name: "description", content: "Batch-match one resume against multiple jobs or pick your best resume version." },
    ];
}

export default function MatchLab() {
    const { user, isAuthenticated } = useAuthStore();
    const { addJob } = useJobStore();
    const navigate = useNavigate();

    const [mode, setMode] = useState<"batch" | "compare">("batch");
    const [savedResumes, setSavedResumes] = useState<SavedResumeItem[]>([]);

    // Batch Match state (1 resume -> many jobs)
    const [batchResumeFile, setBatchResumeFile] = useState<File | null>(null);
    const [selectedBatchResumeId, setSelectedBatchResumeId] = useState("");
    const [jobDrafts, setJobDrafts] = useState<BatchJobDraft[]>([
        { id: "j1", url: "", company: "", title: "", description: "" },
        { id: "j2", url: "", company: "", title: "", description: "" },
    ]);
    const [batchLoading, setBatchLoading] = useState(false);
    const [batchResult, setBatchResult] = useState<BatchMatchResponse | null>(null);
    const [batchError, setBatchError] = useState("");
    const [savedJobIds, setSavedJobIds] = useState<Record<string, boolean>>({});

    // Compare Resumes state (many resumes -> 1 job)
    const [uploadedResumes, setUploadedResumes] = useState<SavedResumeItem[]>([]);
    const [parsingUpload, setParsingUpload] = useState(false);
    const [selectedCompareIds, setSelectedCompareIds] = useState<string[]>([]);
    const [cmpUrl, setCmpUrl] = useState("");
    const [cmpCompany, setCmpCompany] = useState("");
    const [cmpTitle, setCmpTitle] = useState("");
    const [cmpDesc, setCmpDesc] = useState("");
    const [cmpFetchMsg, setCmpFetchMsg] = useState("");
    const [cmpFetching, setCmpFetching] = useState(false);
    const [cmpLoading, setCmpLoading] = useState(false);
    const [cmpResult, setCmpResult] = useState<CompareResumesResponse | null>(null);
    const [cmpError, setCmpError] = useState("");

    useEffect(() => {
        const loadSaved = async () => {
            if (!isAuthenticated || !user) {
                setSavedResumes([]);
                return;
            }
            try {
                const q = query(collection(db, "resumes"), where("userId", "==", user.uid));
                const snap = await getDocs(q);
                const list: SavedResumeItem[] = [];
                snap.forEach((d) => {
                    const data = d.data();
                    if (data.extractedText && !list.some((r) => r.label === data.fileName)) {
                        list.push({
                            id: d.id,
                            label: data.fileName || "Saved Resume",
                            text: data.extractedText,
                        });
                    }
                });
                setSavedResumes(list);
                if (list.length > 0) {
                    setSelectedBatchResumeId(list[0].id);
                }
            } catch (err) {
                console.error("Failed to load saved resumes:", err);
            }
        };
        loadSaved();
    }, [isAuthenticated, user]);

    // ---- Batch Match handlers ----
    const updateJobDraft = (id: string, patch: Partial<BatchJobDraft>) => {
        setJobDrafts((prev) => prev.map((j) => (j.id === id ? { ...j, ...patch } : j)));
    };

    const addJobDraft = () => {
        if (jobDrafts.length >= 10) return;
        setJobDrafts((prev) => [
            ...prev,
            { id: `j_${Date.now()}`, url: "", company: "", title: "", description: "" },
        ]);
    };

    const removeJobDraft = (id: string) => {
        if (jobDrafts.length <= 1) return;
        setJobDrafts((prev) => prev.filter((j) => j.id !== id));
    };

    const handleFetchDraftUrl = async (draft: BatchJobDraft) => {
        if (!draft.url.trim()) return;
        updateJobDraft(draft.id, { fetching: true, fetchMsg: "" });
        try {
            const res = await scrapeJobUrl(draft.url.trim());
            if (res.success) {
                updateJobDraft(draft.id, {
                    company: res.company_name || draft.company,
                    title: res.job_title || draft.title,
                    description: res.job_description || draft.description,
                    fetchMsg: `Fetched via ${res.source || "web"}`,
                });
            } else {
                updateJobDraft(draft.id, { fetchMsg: res.message || "Could not fetch URL. Paste JD manually." });
            }
        } catch {
            updateJobDraft(draft.id, { fetchMsg: "Fetch failed. Paste JD manually." });
        } finally {
            updateJobDraft(draft.id, { fetching: false });
        }
    };

    const handleRunBatch = async () => {
        setBatchError("");
        setBatchResult(null);
        const validJobs = jobDrafts.filter((j) => j.description.trim().length > 10 || j.title.trim().length > 2);
        if (!validJobs.length) {
            setBatchError("Add at least one job with a title or description.");
            return;
        }

        setBatchLoading(true);
        try {
            let resumeText = "";
            if (batchResumeFile) {
                const parsed = await parseResumePdf(batchResumeFile);
                resumeText = parsed.parsed.full_text;
            } else {
                const picked = savedResumes.find((r) => r.id === selectedBatchResumeId);
                resumeText = picked?.text || "";
            }

            if (!resumeText.trim()) {
                throw new Error("Please select a saved resume or upload a resume PDF first.");
            }

            const res = await batchMatchJobs(
                resumeText,
                validJobs.map((j) => ({
                    id: j.id,
                    company_name: j.company,
                    job_title: j.title,
                    job_description: j.description,
                    job_url: j.url,
                }))
            );
            setBatchResult(res);
        } catch (err: any) {
            setBatchError(err?.message || "Batch matching failed.");
        } finally {
            setBatchLoading(false);
        }
    };

    const handleSaveBatchJob = async (job: BatchMatchResponse["ranked_jobs"][number]) => {
        await addJob({
            jobTitle: job.job_title,
            company: job.company_name || "Unknown Company",
            location: "Not specified",
            dateApplied: new Date().toISOString().split("T")[0],
            status: "Saved",
            jobDescription: job.job_description,
            jobUrl: job.job_url,
            atsScore: Math.round(job.overall_ats_score),
        });
        setSavedJobIds((prev) => ({ ...prev, [job.id]: true }));
    };

    // ---- Compare Resumes handlers ----
    const handleAddComparePdf = async (file: File | null) => {
        if (!file) return;
        setParsingUpload(true);
        setCmpError("");
        try {
            const parsed = await parseResumePdf(file);
            const item: SavedResumeItem = {
                id: `up_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
                label: file.name,
                text: parsed.parsed.full_text || "",
            };
            setUploadedResumes((prev) => [...prev, item]);
            setSelectedCompareIds((prev) => [...prev, item.id]);
        } catch (err: any) {
            setCmpError(err?.message || "Could not parse uploaded PDF.");
        } finally {
            setParsingUpload(false);
        }
    };

    const handleFetchCompareUrl = async () => {
        if (!cmpUrl.trim()) return;
        setCmpFetching(true);
        setCmpFetchMsg("");
        try {
            const res = await scrapeJobUrl(cmpUrl.trim());
            if (res.success) {
                setCmpCompany(res.company_name || cmpCompany);
                setCmpTitle(res.job_title || cmpTitle);
                setCmpDesc(res.job_description || cmpDesc);
                setCmpFetchMsg(`Imported via ${res.source || "web"}.`);
            } else {
                setCmpFetchMsg(res.message || "Could not fetch URL. Paste JD manually.");
            }
        } catch {
            setCmpFetchMsg("Failed to fetch URL. Paste JD manually.");
        } finally {
            setCmpFetching(false);
        }
    };

    const handleRunCompare = async () => {
        setCmpError("");
        setCmpResult(null);
        const pool = [...savedResumes, ...uploadedResumes];
        const chosen = pool.filter((r) => selectedCompareIds.includes(r.id));
        if (chosen.length < 2) {
            setCmpError("Select or upload at least 2 resume versions to compare.");
            return;
        }
        if (!cmpTitle.trim() && !cmpDesc.trim()) {
            setCmpError("Provide a target job title or job description.");
            return;
        }

        setCmpLoading(true);
        try {
            const res = await compareResumes(
                chosen.map((r) => ({ id: r.id, label: r.label, resume_text: r.text })),
                cmpTitle,
                cmpDesc
            );
            setCmpResult(res);
        } catch (err: any) {
            setCmpError(err?.message || "Comparison failed.");
        } finally {
            setCmpLoading(false);
        }
    };

    const scoreBadgeClass = (val: number) =>
        val >= 75
            ? "bg-emerald-50 text-emerald-700 border-emerald-200"
            : val >= 50
            ? "bg-amber-50 text-amber-700 border-amber-200"
            : "bg-rose-50 text-rose-700 border-rose-200";

    const allPool = [...savedResumes, ...uploadedResumes];

    return (
        <main className="bg-[url('/images/bg-main.svg')] bg-cover min-h-screen pb-16">
            <Navbar />

            <section className="max-w-5xl mx-auto px-4 pt-10 flex flex-col gap-6">
                <div className="text-center flex flex-col items-center gap-3">
                    <h1 className="text-4xl sm:text-5xl font-bold tracking-tight">Match Lab</h1>
                    <p className="text-dark-200 text-base sm:text-lg max-w-2xl">
                        Compare one resume against multiple roles, or rank multiple tailored resumes against a single job link.
                    </p>

                    <div className="inline-flex bg-white border border-gray-200 p-1 rounded-full shadow-sm mt-2">
                        <button
                            type="button"
                            onClick={() => setMode("batch")}
                            className={`px-5 py-2 rounded-full text-sm font-semibold transition-colors cursor-pointer ${
                                mode === "batch" ? "bg-gray-900 text-white" : "text-gray-600 hover:text-gray-900"
                            }`}
                        >
                            1 Resume → Many Jobs
                        </button>
                        <button
                            type="button"
                            onClick={() => setMode("compare")}
                            className={`px-5 py-2 rounded-full text-sm font-semibold transition-colors cursor-pointer ${
                                mode === "compare" ? "bg-gray-900 text-white" : "text-gray-600 hover:text-gray-900"
                            }`}
                        >
                            Many Resumes → 1 Job
                        </button>
                    </div>
                </div>

                {/* ============ MODE 1: BATCH MATCH ============ */}
                {mode === "batch" && (
                    <div className="flex flex-col gap-6">
                        <div className="bg-white rounded-2xl border border-gray-200 p-6 shadow-sm flex flex-col gap-5">
                            <div>
                                <h2 className="text-lg font-bold text-gray-900">1. Choose Your Resume</h2>
                                {savedResumes.length > 0 && (
                                    <select
                                        value={selectedBatchResumeId}
                                        onChange={(e) => {
                                            setSelectedBatchResumeId(e.target.value);
                                            setBatchResumeFile(null);
                                        }}
                                        className="mt-2 w-full sm:max-w-md px-3.5 py-2.5 rounded-lg border border-gray-200 bg-white text-sm"
                                    >
                                        {savedResumes.map((r) => (
                                            <option key={r.id} value={r.id}>
                                                Saved: {r.label}
                                            </option>
                                        ))}
                                    </select>
                                )}
                                <div className="mt-3">
                                    <FileUploader onFileSelect={(f) => setBatchResumeFile(f)} />
                                </div>
                            </div>

                            <div className="border-t border-gray-100 pt-5 flex flex-col gap-3">
                                <div className="flex items-center justify-between">
                                    <h2 className="text-lg font-bold text-gray-900">2. Add Jobs ({jobDrafts.length})</h2>
                                    <button
                                        type="button"
                                        onClick={addJobDraft}
                                        className="px-3 py-1.5 rounded-lg border border-gray-200 text-xs font-semibold text-gray-700 hover:bg-gray-50 cursor-pointer"
                                    >
                                        + Add Job
                                    </button>
                                </div>

                                {jobDrafts.map((draft, idx) => (
                                    <div key={draft.id} className="rounded-xl border border-gray-200 bg-gray-50/50 p-4 flex flex-col gap-3">
                                        <div className="flex items-center justify-between">
                                            <span className="text-xs font-bold uppercase tracking-wider text-gray-500">
                                                Job #{idx + 1}
                                            </span>
                                            {jobDrafts.length > 1 && (
                                                <button
                                                    type="button"
                                                    onClick={() => removeJobDraft(draft.id)}
                                                    className="text-xs font-semibold text-rose-600 hover:text-rose-800 cursor-pointer"
                                                >
                                                    Remove
                                                </button>
                                            )}
                                        </div>

                                        <div className="flex flex-col sm:flex-row gap-2">
                                            <input
                                                type="url"
                                                value={draft.url}
                                                onChange={(e) => updateJobDraft(draft.id, { url: e.target.value })}
                                                placeholder="Optional: Paste Greenhouse/Lever/public job URL..."
                                                className="flex-1 px-3 py-2 rounded-lg border border-gray-200 bg-white text-xs !shadow-none"
                                            />
                                            <button
                                                type="button"
                                                onClick={() => handleFetchDraftUrl(draft)}
                                                disabled={draft.fetching}
                                                className="px-3 py-2 rounded-lg bg-gray-900 text-white text-xs font-semibold cursor-pointer disabled:opacity-50"
                                            >
                                                {draft.fetching ? "Fetching..." : "Auto-Fill"}
                                            </button>
                                        </div>
                                        {draft.fetchMsg && (
                                            <p className="text-[11px] text-gray-600">{draft.fetchMsg}</p>
                                        )}

                                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                                            <input
                                                type="text"
                                                value={draft.company}
                                                onChange={(e) => updateJobDraft(draft.id, { company: e.target.value })}
                                                placeholder="Company name"
                                                className="px-3 py-2 rounded-lg border border-gray-200 bg-white text-sm !shadow-none"
                                            />
                                            <input
                                                type="text"
                                                value={draft.title}
                                                onChange={(e) => updateJobDraft(draft.id, { title: e.target.value })}
                                                placeholder="Job title"
                                                className="px-3 py-2 rounded-lg border border-gray-200 bg-white text-sm !shadow-none"
                                            />
                                        </div>
                                        <textarea
                                            rows={3}
                                            value={draft.description}
                                            onChange={(e) => updateJobDraft(draft.id, { description: e.target.value })}
                                            placeholder="Paste job description..."
                                            className="px-3 py-2 rounded-lg border border-gray-200 bg-white text-xs !shadow-none resize-y"
                                        />
                                    </div>
                                ))}
                            </div>

                            {batchError && (
                                <p className="text-xs font-medium text-rose-700 bg-rose-50 border border-rose-200 rounded-lg px-3 py-2">
                                    {batchError}
                                </p>
                            )}

                            <button
                                type="button"
                                onClick={handleRunBatch}
                                disabled={batchLoading}
                                className="primary-button py-3 font-semibold text-sm flex items-center justify-center gap-2 disabled:opacity-50"
                            >
                                {batchLoading && <span className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />}
                                {batchLoading ? "Ranking Jobs..." : "Rank All Jobs"}
                            </button>
                        </div>

                        {batchResult && (
                            <div className="bg-white rounded-2xl border border-gray-200 p-6 shadow-sm flex flex-col gap-5">
                                <div className="flex flex-wrap items-center justify-between gap-2">
                                    <h3 className="text-xl font-bold text-gray-900">Ranked Matches</h3>
                                    <span className="px-2.5 py-1 rounded-full bg-gray-100 text-gray-600 text-xs font-medium tabular-nums">
                                        {batchResult.total_jobs} jobs scored in {Math.round(batchResult.latency_ms)} ms
                                    </span>
                                </div>

                                {batchResult.common_missing_skills.length > 0 && (
                                    <div className="rounded-xl bg-amber-50/60 border border-amber-200 p-3.5">
                                        <p className="text-[11px] font-bold uppercase tracking-wider text-amber-800 mb-2">
                                            Most Frequently Missing Skills Across Your Targets
                                        </p>
                                        <div className="flex flex-wrap gap-1.5">
                                            {batchResult.common_missing_skills.map((item) => (
                                                <span key={item.skill} className="px-2 py-0.5 rounded-md bg-white border border-amber-200 text-xs font-medium text-amber-900">
                                                    {item.skill} <span className="text-amber-600">({item.count}x)</span>
                                                </span>
                                            ))}
                                        </div>
                                    </div>
                                )}

                                <div className="overflow-x-auto">
                                    <table className="w-full text-left text-sm border-collapse">
                                        <thead>
                                            <tr className="border-b border-gray-200 text-[11px] uppercase tracking-wider text-gray-500">
                                                <th className="py-2 pr-3">Rank</th>
                                                <th className="py-2 pr-3">Role &amp; Company</th>
                                                <th className="py-2 pr-3">ATS</th>
                                                <th className="py-2 pr-3">Skills</th>
                                                <th className="py-2 pr-3">Missing</th>
                                                <th className="py-2 text-right">Actions</th>
                                            </tr>
                                        </thead>
                                        <tbody className="divide-y divide-gray-100">
                                            {batchResult.ranked_jobs.map((job, idx) => (
                                                <tr key={job.id} className="hover:bg-gray-50/70">
                                                    <td className="py-3 pr-3 font-bold text-gray-400">#{idx + 1}</td>
                                                    <td className="py-3 pr-3">
                                                        <p className="font-semibold text-gray-900">{job.job_title}</p>
                                                        <p className="text-xs text-gray-500">
                                                            {job.company_name || "Company"} · {job.role_profile}
                                                        </p>
                                                    </td>
                                                    <td className="py-3 pr-3">
                                                        <span className={`px-2.5 py-1 rounded-full border text-xs font-bold tabular-nums ${scoreBadgeClass(job.overall_ats_score)}`}>
                                                            {Math.round(job.overall_ats_score)}
                                                        </span>
                                                    </td>
                                                    <td className="py-3 pr-3 text-xs text-gray-700 tabular-nums">
                                                        {Math.round(job.skill_overlap_score)}%
                                                    </td>
                                                    <td className="py-3 pr-3">
                                                        <div className="flex flex-wrap gap-1 max-w-[200px]">
                                                            {job.missing_skills.slice(0, 3).map((s) => (
                                                                <span key={s} className="px-1.5 py-0.5 rounded bg-rose-50 text-rose-700 text-[11px]">
                                                                    {s}
                                                                </span>
                                                            ))}
                                                        </div>
                                                    </td>
                                                    <td className="py-3 text-right whitespace-nowrap">
                                                        <div className="inline-flex gap-2">
                                                            <button
                                                                type="button"
                                                                disabled={savedJobIds[job.id]}
                                                                onClick={() => handleSaveBatchJob(job)}
                                                                className="px-2.5 py-1 rounded-lg border border-gray-200 text-xs font-semibold text-gray-700 hover:bg-gray-100 disabled:text-emerald-700 disabled:bg-emerald-50 cursor-pointer"
                                                            >
                                                                {savedJobIds[job.id] ? "Saved" : "Track"}
                                                            </button>
                                                            <button
                                                                type="button"
                                                                onClick={() =>
                                                                    navigate(
                                                                        `/upload?company=${encodeURIComponent(job.company_name)}&title=${encodeURIComponent(job.job_title)}&url=${encodeURIComponent(job.job_url)}`
                                                                    )
                                                                }
                                                                className="px-2.5 py-1 rounded-lg bg-gray-900 text-white text-xs font-semibold hover:bg-gray-800 cursor-pointer"
                                                            >
                                                                Full Audit
                                                            </button>
                                                        </div>
                                                    </td>
                                                </tr>
                                            ))}
                                        </tbody>
                                    </table>
                                </div>
                            </div>
                        )}
                    </div>
                )}

                {/* ============ MODE 2: COMPARE RESUMES ============ */}
                {mode === "compare" && (
                    <div className="flex flex-col gap-6">
                        <div className="bg-white rounded-2xl border border-gray-200 p-6 shadow-sm flex flex-col gap-5">
                            <div className="flex flex-col gap-3">
                                <h2 className="text-lg font-bold text-gray-900">1. Select or Upload Resumes (2+)</h2>
                                {allPool.length > 0 && (
                                    <div className="flex flex-wrap gap-2">
                                        {allPool.map((r) => {
                                            const checked = selectedCompareIds.includes(r.id);
                                            return (
                                                <button
                                                    key={r.id}
                                                    type="button"
                                                    onClick={() =>
                                                        setSelectedCompareIds((prev) =>
                                                            prev.includes(r.id) ? prev.filter((id) => id !== r.id) : [...prev, r.id]
                                                        )
                                                    }
                                                    className={`px-3 py-1.5 rounded-lg text-xs font-semibold border cursor-pointer ${
                                                        checked
                                                            ? "bg-indigo-600 text-white border-indigo-600"
                                                            : "bg-white text-gray-700 border-gray-200 hover:border-gray-400"
                                                    }`}
                                                >
                                                    {checked ? "✓ " : "+ "}
                                                    {r.label}
                                                </button>
                                            );
                                        })}
                                    </div>
                                )}

                                <div className="flex items-center gap-3">
                                    <label className="px-4 py-2 rounded-lg border border-dashed border-gray-300 text-xs font-semibold text-gray-700 hover:bg-gray-50 cursor-pointer">
                                        {parsingUpload ? "Parsing PDF..." : "+ Add Resume PDF"}
                                        <input
                                            type="file"
                                            accept=".pdf"
                                            className="hidden"
                                            onChange={(e) => {
                                                const f = e.target.files?.[0] || null;
                                                handleAddComparePdf(f);
                                                e.target.value = "";
                                            }}
                                        />
                                    </label>
                                    <span className="text-xs text-gray-500">
                                        {selectedCompareIds.length} selected
                                    </span>
                                </div>
                            </div>

                            <div className="border-t border-gray-100 pt-5 flex flex-col gap-3">
                                <h2 className="text-lg font-bold text-gray-900">2. Target Job</h2>
                                <div className="flex flex-col sm:flex-row gap-2">
                                    <input
                                        type="url"
                                        value={cmpUrl}
                                        onChange={(e) => setCmpUrl(e.target.value)}
                                        placeholder="Optional: Paste job link to auto-fill..."
                                        className="flex-1 px-3 py-2 rounded-lg border border-gray-200 bg-white text-xs !shadow-none"
                                    />
                                    <button
                                        type="button"
                                        onClick={handleFetchCompareUrl}
                                        disabled={cmpFetching}
                                        className="px-3 py-2 rounded-lg bg-gray-900 text-white text-xs font-semibold cursor-pointer disabled:opacity-50"
                                    >
                                        {cmpFetching ? "Fetching..." : "Auto-Fill"}
                                    </button>
                                </div>
                                {cmpFetchMsg && <p className="text-[11px] text-gray-600">{cmpFetchMsg}</p>}

                                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                                    <input
                                        type="text"
                                        value={cmpCompany}
                                        onChange={(e) => setCmpCompany(e.target.value)}
                                        placeholder="Company name"
                                        className="px-3 py-2 rounded-lg border border-gray-200 bg-white text-sm !shadow-none"
                                    />
                                    <input
                                        type="text"
                                        value={cmpTitle}
                                        onChange={(e) => setCmpTitle(e.target.value)}
                                        placeholder="Target job title"
                                        className="px-3 py-2 rounded-lg border border-gray-200 bg-white text-sm !shadow-none"
                                    />
                                </div>
                                <textarea
                                    rows={4}
                                    value={cmpDesc}
                                    onChange={(e) => setCmpDesc(e.target.value)}
                                    placeholder="Paste the job description..."
                                    className="px-3 py-2 rounded-lg border border-gray-200 bg-white text-xs !shadow-none resize-y"
                                />
                            </div>

                            {cmpError && (
                                <p className="text-xs font-medium text-rose-700 bg-rose-50 border border-rose-200 rounded-lg px-3 py-2">
                                    {cmpError}
                                </p>
                            )}

                            <button
                                type="button"
                                onClick={handleRunCompare}
                                disabled={cmpLoading}
                                className="primary-button py-3 font-semibold text-sm flex items-center justify-center gap-2 disabled:opacity-50"
                            >
                                {cmpLoading && <span className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />}
                                {cmpLoading ? "Comparing Resumes..." : "Pick Best Resume"}
                            </button>
                        </div>

                        {cmpResult && (
                            <div className="bg-white rounded-2xl border border-gray-200 p-6 shadow-sm flex flex-col gap-4">
                                <div className="flex flex-wrap items-center justify-between gap-2">
                                    <div>
                                        <h3 className="text-xl font-bold text-gray-900">Resume Ranking</h3>
                                        <p className="text-xs text-gray-500">Detected role profile: {cmpResult.role_profile}</p>
                                    </div>
                                    <span className="px-2.5 py-1 rounded-full bg-gray-100 text-gray-600 text-xs font-medium tabular-nums">
                                        {cmpResult.total_resumes} resumes scored in {Math.round(cmpResult.latency_ms)} ms
                                    </span>
                                </div>

                                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                    {cmpResult.ranked_resumes.map((r, idx) => {
                                        const isWinner = r.id === cmpResult.winner_id;
                                        return (
                                            <div
                                                key={r.id}
                                                className={`rounded-xl border p-4 flex flex-col gap-3 ${
                                                    isWinner ? "border-emerald-300 bg-emerald-50/30" : "border-gray-200 bg-white"
                                                }`}
                                            >
                                                <div className="flex items-start justify-between gap-2">
                                                    <div>
                                                        <div className="flex items-center gap-2">
                                                            <span className="text-xs font-bold text-gray-400">#{idx + 1}</span>
                                                            <p className="font-bold text-gray-900 text-sm">{r.label}</p>
                                                            {isWinner && (
                                                                <span className="px-2 py-0.5 rounded-full bg-emerald-600 text-white text-[10px] font-bold uppercase">
                                                                    Best Fit
                                                                </span>
                                                            )}
                                                        </div>
                                                    </div>
                                                    <span className={`px-2.5 py-1 rounded-full border text-sm font-bold tabular-nums ${scoreBadgeClass(r.overall_ats_score)}`}>
                                                        {Math.round(r.overall_ats_score)}/100
                                                    </span>
                                                </div>

                                                <div className="grid grid-cols-3 gap-2 text-center text-xs">
                                                    <div className="bg-white rounded-lg border border-gray-100 p-2">
                                                        <p className="text-gray-500 text-[10px] uppercase">Skills</p>
                                                        <p className="font-bold text-gray-900 tabular-nums">{Math.round(r.skill_overlap_score)}%</p>
                                                    </div>
                                                    <div className="bg-white rounded-lg border border-gray-100 p-2">
                                                        <p className="text-gray-500 text-[10px] uppercase">Depth</p>
                                                        <p className="font-bold text-gray-900 tabular-nums">{Math.round(r.technical_strength_score)}</p>
                                                    </div>
                                                    <div className="bg-white rounded-lg border border-gray-100 p-2">
                                                        <p className="text-gray-500 text-[10px] uppercase">Parse</p>
                                                        <p className="font-bold text-gray-900 tabular-nums">{r.parse_health_score}</p>
                                                    </div>
                                                </div>

                                                {r.missing_skills.length > 0 && (
                                                    <div className="flex flex-wrap gap-1">
                                                        <span className="text-[11px] text-gray-500 mr-1">Missing:</span>
                                                        {r.missing_skills.slice(0, 4).map((s) => (
                                                            <span key={s} className="px-1.5 py-0.5 rounded bg-rose-50 text-rose-700 text-[11px]">
                                                                {s}
                                                            </span>
                                                        ))}
                                                    </div>
                                                )}
                                            </div>
                                        );
                                    })}
                                </div>
                            </div>
                        )}
                    </div>
                )}
            </section>
        </main>
    );
}
