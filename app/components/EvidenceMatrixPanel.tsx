interface EvidenceMatrixPanelProps {
    items?: EvidenceItem[];
}

const STATUS_META: Record<EvidenceItem["status"], { label: string; cls: string }> = {
    strong: {
        label: "Strong Evidence",
        cls: "bg-emerald-100 text-emerald-800 border-emerald-200",
    },
    proven: {
        label: "Proven in Work",
        cls: "bg-sky-100 text-sky-800 border-sky-200",
    },
    weak: {
        label: "Skills List Only",
        cls: "bg-amber-100 text-amber-800 border-amber-200",
    },
    missing: {
        label: "Missing",
        cls: "bg-rose-100 text-rose-800 border-rose-200",
    },
};

const EvidenceMatrixPanel = ({ items = [] }: EvidenceMatrixPanelProps) => {
    if (!items.length) {
        return (
            <div className="bg-white border border-gray-200 rounded-2xl p-5 text-sm text-gray-500">
                No claim-to-JD evidence data yet. Re-analyze this resume to verify whether each target skill is actually proven in bullets vs. merely listed.
            </div>
        );
    }

    const strongCount = items.filter((i) => i.status === "strong").length;
    const provenCount = items.filter((i) => i.status === "proven").length;
    const weakCount = items.filter((i) => i.status === "weak").length;
    const missingCount = items.filter((i) => i.status === "missing").length;

    return (
        <div className="bg-white border border-gray-200 rounded-2xl p-5 flex flex-col gap-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                    <h3 className="text-lg font-bold text-gray-900">Claim-to-JD Evidence Matrix</h3>
                    <p className="text-xs text-gray-500 mt-0.5">
                        Separates skills backed by real project/work proof from skills merely listed at the bottom.
                    </p>
                </div>
                <div className="flex flex-wrap gap-1.5 text-[11px] font-semibold">
                    <span className="px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200">
                        {strongCount} Strong
                    </span>
                    <span className="px-2 py-0.5 rounded-full bg-sky-50 text-sky-700 border border-sky-200">
                        {provenCount} Proven
                    </span>
                    <span className="px-2 py-0.5 rounded-full bg-amber-50 text-amber-700 border border-amber-200">
                        {weakCount} Weak
                    </span>
                    <span className="px-2 py-0.5 rounded-full bg-rose-50 text-rose-700 border border-rose-200">
                        {missingCount} Missing
                    </span>
                </div>
            </div>

            <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-xs">
                    <thead>
                        <tr className="border-b border-gray-200 text-[10px] uppercase tracking-wider text-gray-500">
                            <th className="py-2 pr-3">Requirement</th>
                            <th className="py-2 pr-3">Proof Level</th>
                            <th className="py-2 pr-3">Where Found</th>
                            <th className="py-2">Supporting Bullet / Note</th>
                        </tr>
                    </thead>
                    <tbody className="divide-y divide-gray-100">
                        {items.map((item) => {
                            const meta = STATUS_META[item.status] || STATUS_META.missing;
                            return (
                                <tr key={item.skill} className="align-top hover:bg-gray-50/60">
                                    <td className="py-2.5 pr-3 font-semibold text-gray-900 whitespace-nowrap">
                                        {item.skill}
                                    </td>
                                    <td className="py-2.5 pr-3 whitespace-nowrap">
                                        <span className={`px-2 py-0.5 rounded-full border text-[10px] font-bold ${meta.cls}`}>
                                            {meta.label}
                                        </span>
                                    </td>
                                    <td className="py-2.5 pr-3 text-gray-500 whitespace-nowrap">
                                        {item.location}
                                    </td>
                                    <td className="py-2.5 text-gray-600 leading-relaxed max-w-md">
                                        {item.evidence_snippet || "—"}
                                    </td>
                                </tr>
                            );
                        })}
                    </tbody>
                </table>
            </div>
        </div>
    );
};

export default EvidenceMatrixPanel;
