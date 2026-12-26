import { useMemo, useState } from "react";

interface KeywordHighlighterProps {
    resumeText: string;
    jobDescription: string;
    keywordMatches?: KeywordMatches;
}

const escapeRegex = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

function renderHighlighted(
    text: string,
    terms: { term: string; kind: "exact" | "alias" | "missing"; title?: string }[]
) {
    if (!text) return null;
    if (!terms.length) return text;

    const sorted = [...terms]
        .filter((t) => t.term && t.term.length >= 2)
        .sort((a, b) => b.term.length - a.term.length);

    if (!sorted.length) return text;

    const lookup = new Map<string, { kind: "exact" | "alias" | "missing"; title?: string }>();
    for (const item of sorted) {
        const key = item.term.toLowerCase();
        if (!lookup.has(key)) {
            lookup.set(key, { kind: item.kind, title: item.title });
        }
    }

    const pattern = new RegExp(
        `(?<![A-Za-z0-9])(${sorted.map((t) => escapeRegex(t.term)).join("|")})(?![A-Za-z0-9])`,
        "gi"
    );

    const parts = text.split(pattern);
    return parts.map((part, idx) => {
        if (idx % 2 === 1) {
            const meta = lookup.get(part.toLowerCase());
            if (!meta) return part;
            const cls =
                meta.kind === "exact"
                    ? "bg-emerald-100 text-emerald-900 border-b border-emerald-400"
                    : meta.kind === "alias"
                    ? "bg-amber-100 text-amber-900 border-b border-amber-400"
                    : "bg-rose-100 text-rose-900 border-b border-rose-400";
            return (
                <mark
                    key={idx}
                    title={meta.title}
                    className={`${cls} px-1 rounded-sm font-medium not-italic`}
                >
                    {part}
                </mark>
            );
        }
        return part;
    });
}

const KeywordHighlighter = ({ resumeText, jobDescription, keywordMatches }: KeywordHighlighterProps) => {
    const [view, setView] = useState<"split" | "jd" | "resume">("split");

    const exact = keywordMatches?.matched_exact || [];
    const alias = keywordMatches?.matched_alias || [];
    const missing = keywordMatches?.missing || [];

    const jdTerms = useMemo(
        () => [
            ...exact.map((t) => ({ term: t, kind: "exact" as const, title: "Exact match found in your resume" })),
            ...alias.map((m) => ({
                term: m.skill,
                kind: "alias" as const,
                title: `Conceptual match via "${m.matched_via}"`,
            })),
            ...missing.map((t) => ({ term: t, kind: "missing" as const, title: "Missing from your resume" })),
        ],
        [exact, alias, missing]
    );

    const resumeTerms = useMemo(
        () => [
            ...exact.map((t) => ({ term: t, kind: "exact" as const, title: "Matches JD requirement" })),
            ...alias.map((m) => ({
                term: m.matched_via,
                kind: "alias" as const,
                title: `Counts toward JD keyword "${m.skill}"`,
            })),
        ],
        [exact, alias]
    );

    const hasData = exact.length > 0 || alias.length > 0 || missing.length > 0;

    if (!hasData) {
        return (
            <div className="bg-white border border-gray-200 rounded-2xl p-6 text-sm text-gray-600">
                No keyword comparison data available for this older report. Click <strong>Edit Target → Save &amp; Re-Analyze</strong> to generate the highlighted diff.
            </div>
        );
    }

    return (
        <div className="bg-white border border-gray-200 rounded-2xl p-5 flex flex-col gap-5">
            {/* Header + View Switcher */}
            <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                    <h3 className="text-lg font-bold text-gray-900">Keyword Match Highlighter</h3>
                    <p className="text-xs text-gray-500 mt-0.5">
                        Spot exact matches, conceptual overlaps, and missing keywords in seconds.
                    </p>
                </div>
                <div className="inline-flex bg-gray-100 p-1 rounded-lg text-xs font-semibold">
                    {(["split", "jd", "resume"] as const).map((mode) => (
                        <button
                            key={mode}
                            type="button"
                            onClick={() => setView(mode)}
                            className={`px-3 py-1 rounded-md transition-colors cursor-pointer ${
                                view === mode ? "bg-white text-gray-900 shadow-sm" : "text-gray-500 hover:text-gray-800"
                            }`}
                        >
                            {mode === "split" ? "Side-by-Side" : mode === "jd" ? "Job Desc" : "Resume"}
                        </button>
                    ))}
                </div>
            </div>

            {/* Keyword Chip Summary */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                <div className="rounded-xl border border-emerald-200 bg-emerald-50/50 p-3">
                    <p className="text-[11px] font-bold uppercase tracking-wider text-emerald-700 mb-2">
                        Matched ({exact.length})
                    </p>
                    <div className="flex flex-wrap gap-1.5">
                        {exact.length ? exact.map((s) => (
                            <span key={s} className="px-2 py-0.5 rounded-md bg-emerald-100 text-emerald-900 text-xs font-medium">
                                {s}
                            </span>
                        )) : <span className="text-xs text-gray-500">None yet</span>}
                    </div>
                </div>

                <div className="rounded-xl border border-amber-200 bg-amber-50/50 p-3">
                    <p className="text-[11px] font-bold uppercase tracking-wider text-amber-700 mb-2">
                        Partial / Concept ({alias.length})
                    </p>
                    <div className="flex flex-wrap gap-1.5">
                        {alias.length ? alias.map((m) => (
                            <span
                                key={m.skill}
                                title={`Matched via "${m.matched_via}"`}
                                className="px-2 py-0.5 rounded-md bg-amber-100 text-amber-900 text-xs font-medium"
                            >
                                {m.skill} <span className="opacity-60">≈ {m.matched_via}</span>
                            </span>
                        )) : <span className="text-xs text-gray-500">None</span>}
                    </div>
                </div>

                <div className="rounded-xl border border-rose-200 bg-rose-50/50 p-3">
                    <p className="text-[11px] font-bold uppercase tracking-wider text-rose-700 mb-2">
                        Missing ({missing.length})
                    </p>
                    <div className="flex flex-wrap gap-1.5">
                        {missing.length ? missing.map((s) => (
                            <span key={s} className="px-2 py-0.5 rounded-md bg-rose-100 text-rose-900 text-xs font-medium">
                                {s}
                            </span>
                        )) : <span className="text-xs text-emerald-700 font-medium">All target keywords covered</span>}
                    </div>
                </div>
            </div>

            {/* Highlighted Text Panels */}
            <div className={`grid gap-4 ${view === "split" ? "grid-cols-1 xl:grid-cols-2" : "grid-cols-1"}`}>
                {(view === "split" || view === "jd") && (
                    <div className="flex flex-col gap-1.5">
                        <span className="text-[11px] font-bold uppercase tracking-wider text-gray-500">
                            Job Description (highlighted)
                        </span>
                        <div className="rounded-xl border border-gray-200 bg-gray-50/50 p-4 text-xs leading-relaxed text-gray-700 whitespace-pre-wrap max-h-80 overflow-y-auto">
                            {jobDescription ? renderHighlighted(jobDescription, jdTerms) : "No job description text saved."}
                        </div>
                    </div>
                )}

                {(view === "split" || view === "resume") && (
                    <div className="flex flex-col gap-1.5">
                        <span className="text-[11px] font-bold uppercase tracking-wider text-gray-500">
                            Resume Text (highlighted)
                        </span>
                        <div className="rounded-xl border border-gray-200 bg-gray-50/50 p-4 text-xs leading-relaxed text-gray-700 whitespace-pre-wrap max-h-80 overflow-y-auto">
                            {resumeText ? renderHighlighted(resumeText, resumeTerms) : "No extracted resume text saved."}
                        </div>
                    </div>
                )}
            </div>
        </div>
    );
};

export default KeywordHighlighter;
