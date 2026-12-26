interface VersionPoint {
    id: string;
    label: string;
    createdAt?: string;
    overallScore: number;
    skillsScore?: number;
    contentScore?: number;
    structureScore?: number;
    toneScore?: number;
}

interface VersionHistoryChartProps {
    versions: VersionPoint[];
    selectedVersionId: string | null;
    onSelect: (id: string) => void;
}

const VersionHistoryChart = ({ versions, selectedVersionId, onSelect }: VersionHistoryChartProps) => {
    if (versions.length < 2) return null;

    const width = 520;
    const height = 110;
    const padX = 32;
    const padY = 20;

    const minS = Math.max(0, Math.min(...versions.map((v) => v.overallScore)) - 10);
    const maxS = Math.min(100, Math.max(...versions.map((v) => v.overallScore)) + 10);
    const range = Math.max(10, maxS - minS);

    const points = versions.map((v, i) => {
        const x = padX + (i / Math.max(1, versions.length - 1)) * (width - padX * 2);
        const y = height - padY - ((v.overallScore - minS) / range) * (height - padY * 2);
        return { ...v, x, y };
    });

    const polyline = points.map((p) => `${p.x},${p.y}`).join(" ");
    const first = versions[0];
    const latest = versions[versions.length - 1];
    const totalDelta = latest.overallScore - first.overallScore;

    const selectedIdx = versions.findIndex((v) => v.id === selectedVersionId);
    const active = selectedIdx >= 0 ? versions[selectedIdx] : latest;
    const prev = selectedIdx > 0 ? versions[selectedIdx - 1] : null;

    const renderDelta = (label: string, cur?: number, old?: number) => {
        if (typeof cur !== "number" || typeof old !== "number") return null;
        const diff = cur - old;
        const color = diff > 0 ? "text-emerald-700 bg-emerald-50 border-emerald-200" : diff < 0 ? "text-rose-700 bg-rose-50 border-rose-200" : "text-gray-600 bg-gray-50 border-gray-200";
        return (
            <span className={`px-2 py-0.5 rounded-md border text-[11px] font-semibold tabular-nums ${color}`}>
                {label} {diff > 0 ? `+${diff}` : diff}
            </span>
        );
    };

    return (
        <div className="bg-white border border-gray-200 rounded-2xl p-4 flex flex-col gap-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                    <h4 className="text-sm font-bold text-gray-900">Version Score Progression</h4>
                    <p className="text-xs text-gray-500">
                        Comparing {versions.length} versions · Net change:{" "}
                        <span className={totalDelta >= 0 ? "text-emerald-700 font-semibold" : "text-rose-700 font-semibold"}>
                            {totalDelta > 0 ? `+${totalDelta}` : totalDelta} pts
                        </span>
                    </p>
                </div>

                {prev && (
                    <div className="flex flex-wrap items-center gap-1.5">
                        <span className="text-[11px] text-gray-500 mr-1">{active.label} vs {prev.label}:</span>
                        {renderDelta("ATS", active.overallScore, prev.overallScore)}
                        {renderDelta("Skills", active.skillsScore, prev.skillsScore)}
                        {renderDelta("Content", active.contentScore, prev.contentScore)}
                        {renderDelta("Structure", active.structureScore, prev.structureScore)}
                    </div>
                )}
            </div>

            <div className="w-full overflow-x-auto">
                <svg viewBox={`0 0 ${width} ${height}`} className="w-full min-w-[320px] max-h-28">
                    <line x1={padX} y1={height - padY} x2={width - padX} y2={height - padY} stroke="#e5e7eb" strokeWidth="1" />
                    <polyline fill="none" stroke="#4f46e5" strokeWidth="2.5" strokeLinejoin="round" points={polyline} />
                    {points.map((p) => {
                        const isSelected = p.id === selectedVersionId;
                        return (
                            <g key={p.id} className="cursor-pointer" onClick={() => onSelect(p.id)}>
                                <circle
                                    cx={p.x}
                                    cy={p.y}
                                    r={isSelected ? 6 : 4.5}
                                    fill={isSelected ? "#4f46e5" : "#ffffff"}
                                    stroke="#4f46e5"
                                    strokeWidth="2.5"
                                />
                                <text
                                    x={p.x}
                                    y={p.y - 10}
                                    textAnchor="middle"
                                    fontSize="11"
                                    fontWeight="700"
                                    fill="#111827"
                                >
                                    {p.overallScore}
                                </text>
                                <text
                                    x={p.x}
                                    y={height - 4}
                                    textAnchor="middle"
                                    fontSize="10"
                                    fill={isSelected ? "#4f46e5" : "#6b7280"}
                                    fontWeight={isSelected ? "700" : "500"}
                                >
                                    {p.label}
                                </text>
                            </g>
                        );
                    })}
                </svg>
            </div>
        </div>
    );
};

export default VersionHistoryChart;
