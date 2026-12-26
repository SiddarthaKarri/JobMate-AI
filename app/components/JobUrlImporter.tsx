import { useState } from "react";
import { scrapeJobUrl, type ScrapedJobResponse } from "~/lib/api";

interface JobUrlImporterProps {
    onImported: (data: ScrapedJobResponse) => void;
    initialUrl?: string;
    compact?: boolean;
}

const JobUrlImporter = ({ onImported, initialUrl = "", compact = false }: JobUrlImporterProps) => {
    const [url, setUrl] = useState(initialUrl);
    const [loading, setLoading] = useState(false);
    const [status, setStatus] = useState<{ type: "ok" | "warn" | "error"; text: string } | null>(null);

    const handleFetch = async () => {
        const trimmed = url.trim();
        if (!trimmed) {
            setStatus({ type: "warn", text: "Paste a job posting URL first (Greenhouse, Lever, SmartRecruiters, or public career page)." });
            return;
        }
        setLoading(true);
        setStatus(null);
        try {
            const res = await scrapeJobUrl(trimmed);
            if (res.success) {
                onImported(res);
                const extra = [
                    res.source ? `via ${res.source}` : "",
                    res.cached ? "cached" : "",
                    res.location || "",
                    res.salary || "",
                ].filter(Boolean).join(" · ");
                setStatus({
                    type: "ok",
                    text: `Imported ${res.job_title || "job details"}${res.company_name ? ` at ${res.company_name}` : ""}${extra ? ` (${extra})` : ""}.`,
                });
            } else {
                setStatus({
                    type: res.blocked ? "warn" : "error",
                    text: res.message || "Could not extract job details. Please paste the job description manually.",
                });
            }
        } catch (err: any) {
            setStatus({
                type: "error",
                text: err?.message || "Failed to fetch job link. Paste the description manually below.",
            });
        } finally {
            setLoading(false);
        }
    };

    return (
        <div className={`w-full rounded-xl border border-gray-200 bg-gray-50/70 ${compact ? "p-3" : "p-4"} flex flex-col gap-2.5 text-left`}>
            <div className="flex items-center justify-between gap-2">
                <label className="text-[11px] font-bold text-gray-700 uppercase tracking-wider">
                    Auto-fill from Job Link
                </label>
                <span className="text-[11px] text-gray-500">
                    Greenhouse · Lever · SmartRecruiters · Public pages
                </span>
            </div>

            <div className="flex flex-col sm:flex-row gap-2">
                <input
                    type="url"
                    value={url}
                    onChange={(e) => setUrl(e.target.value)}
                    onKeyDown={(e) => {
                        if (e.key === "Enter") {
                            e.preventDefault();
                            handleFetch();
                        }
                    }}
                    placeholder="https://boards.greenhouse.io/company/jobs/..."
                    className="flex-1 px-3.5 py-2.5 rounded-lg border border-gray-200 bg-white text-sm text-gray-900 placeholder:text-gray-400 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 !shadow-none"
                />
                <button
                    type="button"
                    onClick={handleFetch}
                    disabled={loading}
                    className="px-4 py-2.5 rounded-lg bg-gray-900 text-white text-xs font-semibold hover:bg-gray-800 transition-colors disabled:opacity-50 cursor-pointer shrink-0 flex items-center justify-center gap-2"
                >
                    {loading && <span className="w-3.5 h-3.5 border-2 border-white/30 border-t-white rounded-full animate-spin" />}
                    {loading ? "Fetching..." : "Fetch Job"}
                </button>
            </div>

            {status && (
                <p
                    className={`text-xs font-medium px-3 py-2 rounded-lg border ${
                        status.type === "ok"
                            ? "bg-emerald-50 text-emerald-800 border-emerald-200"
                            : status.type === "warn"
                            ? "bg-amber-50 text-amber-800 border-amber-200"
                            : "bg-rose-50 text-rose-800 border-rose-200"
                    }`}
                >
                    {status.text}
                </p>
            )}
        </div>
    );
};

export default JobUrlImporter;
