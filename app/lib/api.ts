import type { BackendAnalysis } from "./analysisAdapter";

export const BACKEND_URL: string =
    ((import.meta as any).env?.VITE_BACKEND_URL || "http://localhost:8000").replace(/\/$/, "");

export interface ScrapedJobResponse {
    success: boolean;
    blocked?: boolean;
    cached?: boolean;
    source?: string;
    company_name?: string;
    job_title?: string;
    location?: string;
    salary?: string;
    job_description?: string;
    url?: string;
    message?: string;
}

export interface AnalyzePdfResponse {
    success: boolean;
    extracted_text: string;
    pdf_meta: {
        page_count: number;
        is_scanned: boolean;
        has_links: boolean;
        image_count?: number;
    };
    parsed: any;
    analysis: BackendAnalysis;
}

export interface BatchJobResult {
    id: string;
    company_name: string;
    job_title: string;
    job_url: string;
    job_description: string;
    overall_ats_score: number;
    faang_readiness_score: number;
    technical_strength_score: number;
    recruiter_impact_score: number;
    skill_overlap_score: number;
    semantic_score: number;
    role_profile: string;
    missing_skills: string[];
    matched_count: number;
    total_job_skills: number;
    top_strength: string;
    top_weakness: string;
}

export interface BatchMatchResponse {
    ranked_jobs: BatchJobResult[];
    common_missing_skills: { skill: string; count: number }[];
    total_jobs: number;
    latency_ms: number;
}

export interface CompareResumeResult {
    id: string;
    label: string;
    overall_ats_score: number;
    faang_readiness_score: number;
    technical_strength_score: number;
    recruiter_impact_score: number;
    skill_overlap_score: number;
    semantic_score: number;
    parse_health_score: number;
    matched_exact: string[];
    matched_alias: string[];
    missing_skills: string[];
    role_profile: string;
    strengths: string[];
    weaknesses: string[];
}

export interface CompareResumesResponse {
    winner_id: string | null;
    role_profile: string;
    ranked_resumes: CompareResumeResult[];
    total_resumes: number;
    latency_ms: number;
}

export interface BulletRewriteItem {
    original: string;
    rewritten: string;
    reason: string;
    impact_tag: string;
    added_keywords: string[];
}

export interface BulletRewriteResponse {
    provider: string;
    bullets: BulletRewriteItem[];
    message?: string;
}

export async function analyzePdfAndMatch(
    file: File,
    jobTitle: string,
    jobDescription: string
): Promise<AnalyzePdfResponse> {
    const formData = new FormData();
    formData.append("file", file, file.name);
    formData.append("job_title", jobTitle || "");
    formData.append("job_description", jobDescription || "");

    const resp = await fetch(`${BACKEND_URL}/api/analyze`, {
        method: "POST",
        body: formData,
    });
    if (!resp.ok) {
        const err = await resp.json().catch(() => ({}));
        throw new Error(err.detail || "Failed to analyze resume PDF.");
    }
    return resp.json();
}

export async function parseResumePdf(file: File): Promise<{ parsed: { full_text: string } }> {
    const formData = new FormData();
    formData.append("file", file, file.name);
    const resp = await fetch(`${BACKEND_URL}/api/parse`, { method: "POST", body: formData });
    if (!resp.ok) throw new Error("Failed to parse PDF file.");
    return resp.json();
}

export async function matchResume(payload: {
    resume_text: string;
    job_title?: string;
    job_description?: string;
    resume_skills?: string[];
}): Promise<BackendAnalysis> {
    const resp = await fetch(`${BACKEND_URL}/api/match`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
    });
    if (!resp.ok) throw new Error("Match evaluation failed on backend.");
    return resp.json();
}

export async function scrapeJobUrl(url: string): Promise<ScrapedJobResponse> {
    const resp = await fetch(`${BACKEND_URL}/api/scrape-job`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ url }),
    });
    if (!resp.ok) throw new Error("Failed to reach job importer service.");
    return resp.json();
}

export async function batchMatchJobs(
    resumeText: string,
    jobs: { id?: string; company_name?: string; job_title?: string; job_description: string; job_url?: string }[]
): Promise<BatchMatchResponse> {
    const resp = await fetch(`${BACKEND_URL}/api/match/batch`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ resume_text: resumeText, jobs }),
    });
    if (!resp.ok) {
        const err = await resp.json().catch(() => ({}));
        throw new Error(err.detail || "Batch matching failed.");
    }
    return resp.json();
}

export async function compareResumes(
    resumes: { id: string; label: string; resume_text: string }[],
    jobTitle: string,
    jobDescription: string
): Promise<CompareResumesResponse> {
    const resp = await fetch(`${BACKEND_URL}/api/match/compare-resumes`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
            resumes,
            job_title: jobTitle,
            job_description: jobDescription,
        }),
    });
    if (!resp.ok) {
        const err = await resp.json().catch(() => ({}));
        throw new Error(err.detail || "Resume comparison failed.");
    }
    return resp.json();
}

export async function rewriteBullets(payload: {
    resume_text: string;
    bullets?: string[];
    job_title?: string;
    job_description?: string;
    missing_skills?: string[];
}): Promise<BulletRewriteResponse> {
    const resp = await fetch(`${BACKEND_URL}/api/ai/rewrite-bullets`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
    });
    if (!resp.ok) throw new Error("Bullet rewriter request failed.");
    return resp.json();
}
