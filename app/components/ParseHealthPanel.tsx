import { useState } from "react";

interface ParseHealthPanelProps {
    parseHealth?: ParseHealth;
}

const ParseHealthPanel = ({ parseHealth }: ParseHealthPanelProps) => {
    const [activeView, setActiveView] = useState<"structured" | "raw">("structured");

    if (!parseHealth) {
        return (
            <div className="bg-white border border-gray-200 rounded-2xl p-6 text-sm text-gray-600">
                No parse-health report saved for this older scan. Click <strong>Edit Target → Save &amp; Re-Analyze</strong> to inspect what the ATS parser extracts.
            </div>
        );
    }

    const scoreColor =
        parseHealth.score >= 85
            ? "text-emerald-700 bg-emerald-50 border-emerald-200"
            : parseHealth.score >= 65
            ? "text-amber-700 bg-amber-50 border-amber-200"
            : "text-rose-700 bg-rose-50 border-rose-200";

    const statusBadge = (status: ParseHealthCheck["status"]) => {
        if (status === "pass") return <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-100 text-emerald-800 uppercase">Pass</span>;
        if (status === "warn") return <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-100 text-amber-800 uppercase">Warn</span>;
        return <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-rose-100 text-rose-800 uppercase">Fail</span>;
    };

    const { contact, parsed_sections } = parseHealth;

    return (
        <div className="bg-white border border-gray-200 rounded-2xl p-5 flex flex-col gap-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                    <h3 className="text-lg font-bold text-gray-900">ATS Parse-Health (&ldquo;What the Robot Sees&rdquo;)</h3>
                    <p className="text-xs text-gray-500 mt-0.5">
                        {parseHealth.word_count} words · {parseHealth.char_count} chars · ~{parseHealth.page_estimate} page(s)
                    </p>
                </div>
                <div className={`px-3 py-1.5 rounded-xl border font-bold text-sm tabular-nums ${scoreColor}`}>
                    Parse Health: {parseHealth.score}/100
                </div>
            </div>

            {/* Diagnostic Checks */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
                {parseHealth.checks.map((chk) => (
                    <div key={chk.id} className="rounded-xl border border-gray-200 p-3 flex flex-col gap-1">
                        <div className="flex items-center justify-between gap-2">
                            <span className="text-xs font-bold text-gray-800">{chk.label}</span>
                            {statusBadge(chk.status)}
                        </div>
                        <p className="text-xs text-gray-600">{chk.detail}</p>
                    </div>
                ))}
            </div>

            {/* Extracted Contact Row */}
            <div className="flex flex-wrap gap-2 text-xs">
                <span className={`px-2.5 py-1 rounded-lg border ${contact.has_email ? "bg-emerald-50 border-emerald-200 text-emerald-800" : "bg-rose-50 border-rose-200 text-rose-700"}`}>
                    Email: {contact.email || "Not found"}
                </span>
                <span className={`px-2.5 py-1 rounded-lg border ${contact.has_phone ? "bg-emerald-50 border-emerald-200 text-emerald-800" : "bg-amber-50 border-amber-200 text-amber-700"}`}>
                    Phone: {contact.phone || "Not found"}
                </span>
                <span className={`px-2.5 py-1 rounded-lg border ${contact.has_linkedin ? "bg-emerald-50 border-emerald-200 text-emerald-800" : "bg-gray-50 border-gray-200 text-gray-600"}`}>
                    LinkedIn: {contact.has_linkedin ? "Detected" : "Missing"}
                </span>
                <span className={`px-2.5 py-1 rounded-lg border ${contact.has_github ? "bg-emerald-50 border-emerald-200 text-emerald-800" : "bg-gray-50 border-gray-200 text-gray-600"}`}>
                    GitHub: {contact.has_github ? "Detected" : "Missing"}
                </span>
            </div>

            {/* Structured vs Raw ATS Extraction View */}
            <div className="flex flex-col gap-3 border-t border-gray-100 pt-4">
                <div className="inline-flex bg-gray-100 p-1 rounded-lg text-xs font-semibold w-fit">
                    <button
                        type="button"
                        onClick={() => setActiveView("structured")}
                        className={`px-3 py-1 rounded-md cursor-pointer ${activeView === "structured" ? "bg-white text-gray-900 shadow-sm" : "text-gray-500"}`}
                    >
                        Parsed Sections
                    </button>
                    <button
                        type="button"
                        onClick={() => setActiveView("raw")}
                        className={`px-3 py-1 rounded-md cursor-pointer ${activeView === "raw" ? "bg-white text-gray-900 shadow-sm" : "text-gray-500"}`}
                    >
                        Raw Extracted Text
                    </button>
                </div>

                {activeView === "raw" ? (
                    <pre className="rounded-xl border border-gray-200 bg-gray-950 text-gray-100 p-4 text-xs leading-relaxed overflow-x-auto max-h-80 overflow-y-auto whitespace-pre-wrap font-mono">
                        {parseHealth.raw_preview || "Empty text layer"}
                    </pre>
                ) : (
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
                        <div className="rounded-xl border border-gray-200 p-3 bg-gray-50/50">
                            <p className="font-bold text-gray-800 uppercase text-[10px] tracking-wider mb-1.5">
                                Experience ({parsed_sections.experience.length})
                            </p>
                            {parsed_sections.experience.length ? parsed_sections.experience.map((e, i) => (
                                <div key={i} className="mb-2 last:mb-0">
                                    <p className="font-semibold text-gray-900">{e.title}{e.company ? ` · ${e.company}` : ""}</p>
                                    {(e.start || e.end) && <p className="text-[11px] text-gray-500">{e.start} – {e.end}</p>}
                                </div>
                            )) : <p className="text-gray-500">No experience entries parsed.</p>}
                        </div>

                        <div className="rounded-xl border border-gray-200 p-3 bg-gray-50/50">
                            <p className="font-bold text-gray-800 uppercase text-[10px] tracking-wider mb-1.5">
                                Projects ({parsed_sections.projects.length})
                            </p>
                            {parsed_sections.projects.length ? parsed_sections.projects.map((p, i) => (
                                <div key={i} className="mb-2 last:mb-0">
                                    <p className="font-semibold text-gray-900">{p.title}</p>
                                    {p.stack && <p className="text-[11px] text-gray-500">{p.stack}</p>}
                                </div>
                            )) : <p className="text-gray-500">No project entries parsed.</p>}
                        </div>

                        <div className="rounded-xl border border-gray-200 p-3 bg-gray-50/50">
                            <p className="font-bold text-gray-800 uppercase text-[10px] tracking-wider mb-1.5">
                                Education ({parsed_sections.education.length})
                            </p>
                            {parsed_sections.education.length ? parsed_sections.education.map((ed, i) => (
                                <p key={i} className="text-gray-700 mb-1 last:mb-0">{ed.raw}</p>
                            )) : <p className="text-gray-500">No education entries parsed.</p>}
                        </div>

                        <div className="rounded-xl border border-gray-200 p-3 bg-gray-50/50">
                            <p className="font-bold text-gray-800 uppercase text-[10px] tracking-wider mb-1.5">
                                Extracted Skills ({parsed_sections.skills.length})
                            </p>
                            <div className="flex flex-wrap gap-1">
                                {parsed_sections.skills.length ? parsed_sections.skills.map((s) => (
                                    <span key={s} className="px-1.5 py-0.5 rounded bg-white border border-gray-200 text-gray-700">
                                        {s}
                                    </span>
                                )) : <p className="text-gray-500">No skills extracted.</p>}
                            </div>
                        </div>
                    </div>
                )}
            </div>
        </div>
    );
};

export default ParseHealthPanel;
