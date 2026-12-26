import { useState } from "react";
import { rewriteBullets, type BulletRewriteItem } from "~/lib/api";

interface BulletRewriterProps {
    resumeText: string;
    jobTitle?: string;
    jobDescription?: string;
    missingSkills?: string[];
}

const BulletRewriter = ({
    resumeText,
    jobTitle = "",
    jobDescription = "",
    missingSkills = [],
}: BulletRewriterProps) => {
    const [loading, setLoading] = useState(false);
    const [provider, setProvider] = useState<string>("");
    const [items, setItems] = useState<BulletRewriteItem[]>([]);
    const [message, setMessage] = useState<string>("");
    const [error, setError] = useState<string>("");
    const [copiedIdx, setCopiedIdx] = useState<number | null>(null);

    const handleGenerate = async () => {
        if (!resumeText.trim()) {
            setError("No extracted resume text is available for rewriting.");
            return;
        }
        setLoading(true);
        setError("");
        setMessage("");
        try {
            const res = await rewriteBullets({
                resume_text: resumeText,
                job_title: jobTitle,
                job_description: jobDescription,
                missing_skills: missingSkills,
            });
            setItems(res.bullets || []);
            setProvider(res.provider || "heuristic");
            if (res.message) setMessage(res.message);
        } catch (err: any) {
            setError(err?.message || "Could not generate bullet rewrites.");
        } finally {
            setLoading(false);
        }
    };

    const handleCopy = async (text: string, idx: number) => {
        try {
            await navigator.clipboard.writeText(text);
            setCopiedIdx(idx);
            setTimeout(() => setCopiedIdx(null), 1500);
        } catch {
            // Clipboard fallback ignored
        }
    };

    return (
        <div className="bg-white border border-gray-200 rounded-2xl p-5 flex flex-col gap-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                    <h3 className="text-lg font-bold text-gray-900">Before → After Bullet Rewriter</h3>
                    <p className="text-xs text-gray-500 mt-0.5">
                        Sharpens weak bullets with stronger verbs and placeholders—never invents fake metrics.
                    </p>
                </div>
                <button
                    type="button"
                    onClick={handleGenerate}
                    disabled={loading}
                    className="px-4 py-2 rounded-lg bg-gray-900 text-white text-xs font-semibold hover:bg-gray-800 transition-colors disabled:opacity-50 cursor-pointer flex items-center gap-2"
                >
                    {loading && <span className="w-3.5 h-3.5 border-2 border-white/30 border-t-white rounded-full animate-spin" />}
                    {loading ? "Rewriting..." : items.length ? "Regenerate Rewrites" : "Rewrite Weak Bullets"}
                </button>
            </div>

            {error && (
                <p className="text-xs font-medium text-rose-700 bg-rose-50 border border-rose-200 rounded-lg px-3 py-2">
                    {error}
                </p>
            )}

            {message && (
                <p className="text-xs font-medium text-amber-800 bg-amber-50 border border-amber-200 rounded-lg px-3 py-2">
                    {message}
                </p>
            )}

            {!items.length && !loading && !message && (
                <div className="rounded-xl border border-dashed border-gray-200 bg-gray-50/50 p-6 text-center text-sm text-gray-500">
                    Click <strong>Rewrite Weak Bullets</strong> to scan your resume and generate side-by-side improvements tailored to <strong>{jobTitle || "this role"}</strong>.
                </div>
            )}

            {items.length > 0 && (
                <div className="flex flex-col gap-3">
                    {provider && (
                        <p className="text-[11px] text-gray-500">
                            Mode: <span className="font-semibold text-gray-700">{provider === "heuristic" ? "Smart Local Rule Engine" : provider.toUpperCase()}</span>
                        </p>
                    )}

                    {items.map((item, idx) => (
                        <div key={idx} className="rounded-xl border border-gray-200 overflow-hidden">
                            <div className="grid grid-cols-1 md:grid-cols-2 divide-y md:divide-y-0 md:divide-x divide-gray-200">
                                <div className="p-3.5 bg-rose-50/40">
                                    <span className="text-[10px] font-bold uppercase tracking-wider text-rose-600">
                                        Before
                                    </span>
                                    <p className="text-xs text-gray-700 mt-1.5 leading-relaxed">{item.original}</p>
                                </div>
                                <div className="p-3.5 bg-emerald-50/40 flex flex-col justify-between gap-2">
                                    <div>
                                        <div className="flex items-center justify-between gap-2">
                                            <span className="text-[10px] font-bold uppercase tracking-wider text-emerald-700">
                                                After · {item.impact_tag}
                                            </span>
                                            <button
                                                type="button"
                                                onClick={() => handleCopy(item.rewritten, idx)}
                                                className="text-[11px] font-semibold text-gray-600 hover:text-gray-900 bg-white border border-gray-200 px-2 py-0.5 rounded-md cursor-pointer"
                                            >
                                                {copiedIdx === idx ? "Copied" : "Copy"}
                                            </button>
                                        </div>
                                        <p className="text-xs text-gray-900 font-medium mt-1.5 leading-relaxed">
                                            {item.rewritten}
                                        </p>
                                    </div>
                                </div>
                            </div>
                            <div className="px-3.5 py-2 bg-gray-50 border-t border-gray-200 flex flex-wrap items-center justify-between gap-2 text-[11px] text-gray-600">
                                <span>{item.reason}</span>
                                {item.added_keywords?.length > 0 && (
                                    <div className="flex flex-wrap gap-1">
                                        {item.added_keywords.map((kw) => (
                                            <span key={kw} className="px-1.5 py-0.5 rounded bg-indigo-50 text-indigo-700 font-medium">
                                                +{kw}
                                            </span>
                                        ))}
                                    </div>
                                )}
                            </div>
                        </div>
                    ))}
                </div>
            )}
        </div>
    );
};

export default BulletRewriter;
