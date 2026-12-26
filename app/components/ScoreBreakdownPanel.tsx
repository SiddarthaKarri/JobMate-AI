import { useMemo, useState } from "react";

interface ScoreBreakdownPanelProps {
    overallScore: number;
    scoreBreakdown?: ScoreBreakdown;
    missingSkills?: string[];
    latencyMs?: number;
}

const ScoreBreakdownPanel = ({
    overallScore,
    scoreBreakdown,
    missingSkills = [],
    latencyMs,
}: ScoreBreakdownPanelProps) => {
    const [simulatedSkills, setSimulatedSkills] = useState<string[]>([]);

    const toggleSkill = (skill: string) => {
        setSimulatedSkills((prev) =>
            prev.includes(skill) ? prev.filter((s) => s !== skill) : [...prev, skill]
        );
    };

    const simulation = useMemo(() => {
        if (!scoreBreakdown || !simulatedSkills.length) return null;
        const skillComp = scoreBreakdown.components.find((c) => c.key === "skills");
        const semComp = scoreBreakdown.components.find((c) => c.key === "semantic");
        if (!skillComp) return null;

        const totalTarget = Math.max(1, scoreBreakdown.total_job_skills_count || missingSkills.length);
        const skillsWeight = skillComp.weight_pct / 100;
        const semWeight = (semComp?.weight_pct || 25) / 100;

        // Estimate skill coverage boost proportional to newly covered target skills
        const perSkillRawGain = Math.min(20, 75 / totalTarget);
        const addedSkillPts = simulatedSkills.length * perSkillRawGain * skillsWeight;
        const addedSemanticPts = Math.min(8, simulatedSkills.length * 4) * semWeight;

        const cap = scoreBreakdown.is_mismatch ? 68 : 96;
        const projected = Math.min(cap, Math.round(overallScore + addedSkillPts + addedSemanticPts));
        return {
            projected,
            delta: projected - overallScore,
        };
    }, [scoreBreakdown, simulatedSkills, overallScore, missingSkills.length]);

    if (!scoreBreakdown) return null;

    const barColors: Record<string, string> = {
        semantic: "bg-indigo-500",
        skills: "bg-emerald-500",
        projects: "bg-sky-500",
        experience: "bg-amber-500",
    };

    const selectableMissing = missingSkills.slice(0, 8);

    return (
        <div className="bg-white border border-gray-200 rounded-2xl p-5 flex flex-col gap-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                    <h3 className="text-lg font-bold text-gray-900">Score Breakdown &amp; What-If Simulator</h3>
                    <p className="text-xs text-gray-500 mt-0.5">
                        Exact weighted formula behind your {overallScore}/100 score.
                    </p>
                </div>
                <div className="flex items-center gap-2">
                    <span className="px-2.5 py-1 rounded-full text-xs font-semibold bg-indigo-50 text-indigo-700 border border-indigo-100">
                        {scoreBreakdown.role_profile}
                    </span>
                    {typeof latencyMs === "number" && (
                        <span className="px-2.5 py-1 rounded-full text-xs font-medium bg-gray-100 text-gray-600 tabular-nums">
                            {latencyMs < 1000 ? `${Math.round(latencyMs)} ms` : `${(latencyMs / 1000).toFixed(2)}s`}
                        </span>
                    )}
                </div>
            </div>

            {/* Weighted Components */}
            <div className="flex flex-col gap-3">
                {scoreBreakdown.components.map((comp) => (
                    <div key={comp.key} className="flex flex-col gap-1">
                        <div className="flex items-center justify-between text-xs">
                            <span className="font-semibold text-gray-800">
                                {comp.label}
                                <span className="text-gray-400 font-normal ml-1.5">
                                    ({comp.weight_pct}% weight)
                                </span>
                            </span>
                            <span className="tabular-nums font-semibold text-gray-900">
                                {comp.raw_score.toFixed(0)}/100
                                <span className="text-gray-400 font-normal ml-1.5">
                                    → +{comp.contribution.toFixed(1)} pts
                                </span>
                            </span>
                        </div>
                        <div className="w-full h-2 bg-gray-100 rounded-full overflow-hidden">
                            <div
                                className={`h-2 rounded-full transition-all duration-500 ${barColors[comp.key] || "bg-gray-700"}`}
                                style={{ width: `${Math.max(0, Math.min(100, comp.raw_score))}%` }}
                            />
                        </div>
                    </div>
                ))}

                {scoreBreakdown.richness_bonus > 0 && (
                    <div className="flex items-center justify-between text-xs pt-2 border-t border-gray-100">
                        <span className="font-medium text-gray-600">Profile Completeness Bonus</span>
                        <span className="font-semibold text-emerald-700 tabular-nums">
                            +{scoreBreakdown.richness_bonus.toFixed(1)} pts
                        </span>
                    </div>
                )}
            </div>

            {/* Interactive What-If Simulator */}
            {selectableMissing.length > 0 && (
                <div className="rounded-xl border border-gray-200 bg-gray-50/70 p-4 flex flex-col gap-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                        <div>
                            <p className="text-xs font-bold text-gray-800 uppercase tracking-wider">
                                What-If Simulator
                            </p>
                            <p className="text-xs text-gray-500">
                                Toggle skills you plan to genuinely add to preview your estimated score.
                            </p>
                        </div>
                        {simulation && (
                            <div className="flex items-baseline gap-1.5 bg-white px-3 py-1.5 rounded-lg border border-emerald-200">
                                <span className="text-xs text-gray-500">Projected:</span>
                                <span className="text-lg font-bold text-emerald-700 tabular-nums">
                                    {simulation.projected}/100
                                </span>
                                <span className="text-xs font-semibold text-emerald-600 tabular-nums">
                                    (+{simulation.delta})
                                </span>
                            </div>
                        )}
                    </div>

                    <div className="flex flex-wrap gap-2">
                        {selectableMissing.map((skill) => {
                            const active = simulatedSkills.includes(skill);
                            return (
                                <button
                                    key={skill}
                                    type="button"
                                    onClick={() => toggleSkill(skill)}
                                    className={`px-3 py-1.5 rounded-lg text-xs font-semibold border transition-colors cursor-pointer ${
                                        active
                                            ? "bg-emerald-600 text-white border-emerald-600"
                                            : "bg-white text-gray-700 border-gray-200 hover:border-gray-400"
                                    }`}
                                >
                                    {active ? "✓ " : "+ "}
                                    {skill}
                                </button>
                            );
                        })}
                        {simulatedSkills.length > 0 && (
                            <button
                                type="button"
                                onClick={() => setSimulatedSkills([])}
                                className="px-2.5 py-1.5 text-xs font-medium text-gray-500 hover:text-gray-900 cursor-pointer"
                            >
                                Reset
                            </button>
                        )}
                    </div>
                </div>
            )}
        </div>
    );
};

export default ScoreBreakdownPanel;
