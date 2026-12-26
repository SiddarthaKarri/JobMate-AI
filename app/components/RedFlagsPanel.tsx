interface RedFlagsPanelProps {
    audit?: RedFlagAudit;
}

const SEV_STYLES: Record<RedFlag["severity"], { badge: string; box: string }> = {
    high: {
        badge: "bg-rose-100 text-rose-800 border-rose-200",
        box: "border-rose-200 bg-rose-50/40",
    },
    medium: {
        badge: "bg-amber-100 text-amber-800 border-amber-200",
        box: "border-amber-200 bg-amber-50/40",
    },
    low: {
        badge: "bg-gray-100 text-gray-700 border-gray-200",
        box: "border-gray-200 bg-gray-50/50",
    },
};

const RedFlagsPanel = ({ audit }: RedFlagsPanelProps) => {
    if (!audit) return null;

    const scoreTone =
        audit.score >= 85
            ? "bg-emerald-50 text-emerald-700 border-emerald-200"
            : audit.score >= 65
            ? "bg-amber-50 text-amber-700 border-amber-200"
            : "bg-rose-50 text-rose-700 border-rose-200";

    return (
        <div className="bg-white border border-gray-200 rounded-2xl p-5 flex flex-col gap-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                    <h3 className="text-lg font-bold text-gray-900">Red-Flag &amp; Consistency Auditor</h3>
                    <p className="text-xs text-gray-500 mt-0.5">{audit.summary}</p>
                </div>
                <span className={`px-3 py-1 rounded-xl border text-xs font-bold tabular-nums ${scoreTone}`}>
                    Credibility: {audit.score}/100
                </span>
            </div>

            {audit.flags.length === 0 ? (
                <div className="rounded-xl border border-emerald-200 bg-emerald-50/50 p-4 text-xs text-emerald-800 font-medium">
                    No red flags detected — clean dates, balanced keywords, good link hygiene, and readable bullets.
                </div>
            ) : (
                <div className="flex flex-col gap-2.5">
                    {audit.flags.map((flag) => {
                        const style = SEV_STYLES[flag.severity] || SEV_STYLES.low;
                        return (
                            <div key={flag.id} className={`rounded-xl border p-3.5 flex flex-col gap-1.5 ${style.box}`}>
                                <div className="flex flex-wrap items-center justify-between gap-2">
                                    <div className="flex items-center gap-2">
                                        <span className={`px-2 py-0.5 rounded-full border text-[10px] font-bold uppercase ${style.badge}`}>
                                            {flag.severity}
                                        </span>
                                        <span className="text-[10px] font-semibold uppercase tracking-wider text-gray-500">
                                            {flag.category}
                                        </span>
                                    </div>
                                </div>
                                <p className="text-sm font-semibold text-gray-900">{flag.title}</p>
                                <p className="text-xs text-gray-600">{flag.detail}</p>
                                <p className="text-xs text-gray-800 bg-white/80 rounded-lg px-2.5 py-1.5 border border-gray-200/70">
                                    <strong className="font-semibold">Fix:</strong> {flag.fix}
                                </p>
                            </div>
                        );
                    })}
                </div>
            )}
        </div>
    );
};

export default RedFlagsPanel;
