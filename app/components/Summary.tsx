import ScoreGauge from "~/components/ScoreGauge";
import ScoreBadge from "~/components/ScoreBadge";

const Category = ({ title, score }: { title: string, score: number }) => {
    const textColor = score > 70 ? 'text-green-600'
            : score > 49
        ? 'text-yellow-600' : 'text-red-600';

    return (
        <div className="resume-summary !py-2">
            <div className="category !py-3 !px-4 border border-gray-100">
                <div className="flex flex-row gap-2.5 items-center justify-center">
                    <p className="text-base font-semibold text-gray-900">{title}</p>
                    <ScoreBadge score={score} />
                </div>
                <p className="text-lg font-bold tabular-nums text-gray-500">
                    <span className={textColor}>{score}</span>/100
                </p>
            </div>
        </div>
    )
}

const Summary = ({ feedback }: { feedback: Feedback }) => {
    return (
        <div className="bg-white rounded-2xl border border-gray-200 shadow-sm w-full pb-2">
            <div className="flex flex-col sm:flex-row items-center p-5 gap-6">
                <ScoreGauge score={feedback.overallScore} />

                <div className="flex flex-col gap-1.5 text-center sm:text-left">
                    <div className="flex flex-wrap items-center justify-center sm:justify-start gap-2">
                        <h2 className="text-2xl font-bold text-gray-900">Your Resume Score</h2>
                        {feedback.scoreBreakdown?.role_profile && (
                            <span className="px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-indigo-50 text-indigo-700 border border-indigo-100">
                                {feedback.scoreBreakdown.role_profile}
                            </span>
                        )}
                    </div>
                    <p className="text-sm text-gray-500">
                        Calculated specifically for this target role across alignment, content, structure, and skills.
                    </p>
                </div>
            </div>

            <Category title="Tone & Style" score={feedback.toneAndStyle.score} />
            <Category title="Content" score={feedback.content.score} />
            <Category title="Structure" score={feedback.structure.score} />
            <Category title="Skills" score={feedback.skills.score} />
        </div>
    )
}
export default Summary
