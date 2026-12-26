import { useEffect, useState } from "react";
import { Link } from "react-router";
import Summary from "~/components/Summary";
import ATS from "~/components/ATS";
import ScoreBreakdownPanel from "~/components/ScoreBreakdownPanel";
import EvidenceMatrixPanel from "~/components/EvidenceMatrixPanel";
import RedFlagsPanel from "~/components/RedFlagsPanel";
import Details from "~/components/Details";

export interface SharedAuditPayload {
    companyName?: string;
    jobTitle?: string;
    fileName?: string;
    createdAt?: string;
    feedback: Feedback;
}

export function encodeSharedAudit(payload: SharedAuditPayload): string {
    const json = JSON.stringify(payload);
    const bytes = new TextEncoder().encode(json);
    let binary = "";
    for (let i = 0; i < bytes.length; i++) {
        binary += String.fromCharCode(bytes[i]);
    }
    return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

function decodeSharedAudit(encoded: string): SharedAuditPayload | null {
    try {
        const padded = encoded.replace(/-/g, "+").replace(/_/g, "/");
        const binary = atob(padded);
        const bytes = new Uint8Array(binary.length);
        for (let i = 0; i < binary.length; i++) {
            bytes[i] = binary.charCodeAt(i);
        }
        const json = new TextDecoder().decode(bytes);
        return JSON.parse(json) as SharedAuditPayload;
    } catch {
        return null;
    }
}

export function meta() {
    return [
        { title: "JobMate AI | Shared Audit Report" },
        { name: "description", content: "Read-only shareable resume audit report." },
    ];
}

export default function ShareReport() {
    const [payload, setPayload] = useState<SharedAuditPayload | null>(null);
    const [error, setError] = useState("");

    useEffect(() => {
        const hash = window.location.hash.replace(/^#/, "");
        if (!hash) {
            setError("No shared report payload found in this link.");
            return;
        }
        const decoded = decodeSharedAudit(hash);
        if (!decoded || !decoded.feedback) {
            setError("This share link appears invalid or truncated.");
            return;
        }
        setPayload(decoded);
    }, []);

    return (
        <main className="!pt-0 min-h-screen bg-gray-50 pb-16">
            <nav className="print:hidden sticky top-0 z-30 bg-white border-b border-gray-200 px-6 py-3 flex items-center justify-between gap-4">
                <div className="flex items-center gap-3">
                    <Link to="/" className="text-lg font-bold text-gradient">
                        JobMate AI
                    </Link>
                    <span className="px-2 py-0.5 rounded-full text-[10px] font-bold uppercase bg-indigo-50 text-indigo-700 border border-indigo-100">
                        Shared Audit
                    </span>
                </div>

                <div className="flex items-center gap-2">
                    {payload && (
                        <button
                            type="button"
                            onClick={() => window.print()}
                            className="px-4 py-2 rounded-full bg-gray-900 text-white text-xs font-semibold hover:bg-gray-800 cursor-pointer"
                        >
                            Print / Save PDF
                        </button>
                    )}
                    <Link
                        to="/upload"
                        className="px-4 py-2 rounded-full border border-gray-300 bg-white text-gray-800 text-xs font-semibold hover:bg-gray-50"
                    >
                        Audit Your Resume
                    </Link>
                </div>
            </nav>

            <section className="max-w-4xl mx-auto px-4 pt-8 flex flex-col gap-6">
                {error && (
                    <div className="bg-white border border-rose-200 rounded-2xl p-8 text-center">
                        <h2 className="text-lg font-bold text-gray-900 mb-2">Unable to open report</h2>
                        <p className="text-sm text-gray-600 mb-4">{error}</p>
                        <Link to="/" className="primary-button w-fit inline-flex px-6 py-2 text-sm font-semibold">
                            Go Home
                        </Link>
                    </div>
                )}

                {payload && (
                    <>
                        <div className="bg-white border border-gray-200 rounded-2xl p-5 flex flex-wrap items-center justify-between gap-3">
                            <div>
                                <p className="text-[11px] font-bold uppercase tracking-wider text-gray-500">
                                    Read-Only Audit Snapshot
                                </p>
                                <h1 className="text-2xl sm:text-3xl font-bold text-gray-900 !bg-none !text-gray-900 mt-1">
                                    {payload.jobTitle || "Target Role"}
                                    {payload.companyName ? ` · ${payload.companyName}` : ""}
                                </h1>
                                <p className="text-xs text-gray-500 mt-1">
                                    {payload.fileName ? `Resume: ${payload.fileName}` : ""}
                                    {payload.createdAt ? ` · Generated ${new Date(payload.createdAt).toLocaleDateString()}` : ""}
                                </p>
                            </div>
                        </div>

                        <Summary feedback={payload.feedback} />

                        <ATS
                            score={payload.feedback.ATS?.score || payload.feedback.overallScore}
                            suggestions={payload.feedback.ATS?.tips || []}
                            recruiterImpactScore={payload.feedback.recruiterImpactScore}
                            technicalStrengthScore={payload.feedback.technicalStrengthScore}
                            faangReadinessScore={payload.feedback.faangReadinessScore}
                        />

                        <ScoreBreakdownPanel
                            overallScore={payload.feedback.overallScore}
                            scoreBreakdown={payload.feedback.scoreBreakdown}
                            missingSkills={payload.feedback.missingSkills}
                            latencyMs={payload.feedback.latencyMs}
                        />

                        <EvidenceMatrixPanel items={payload.feedback.evidenceMatrix} />
                        <RedFlagsPanel audit={payload.feedback.redFlags} />
                        <Details feedback={payload.feedback} />
                    </>
                )}
            </section>
        </main>
    );
}
