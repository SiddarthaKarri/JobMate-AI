type CalibrationModeKey = "ats" | "hiring_manager" | "startup";

interface CalibrationToggleProps {
    modes?: {
        ats: CalibrationModeInfo;
        hiring_manager: CalibrationModeInfo;
        startup: CalibrationModeInfo;
    };
    activeMode: CalibrationModeKey;
    onChange: (mode: CalibrationModeKey) => void;
}

const CalibrationToggle = ({ modes, activeMode, onChange }: CalibrationToggleProps) => {
    if (!modes) return null;

    const current = modes[activeMode];
    const items: CalibrationModeKey[] = ["ats", "hiring_manager", "startup"];

    return (
        <div className="bg-white border border-gray-200 rounded-2xl p-4 flex flex-col gap-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                    <p className="text-xs font-bold uppercase tracking-wider text-gray-600">
                        Screening Calibration Mode
                    </p>
                    <p className="text-xs text-gray-500 mt-0.5">{current.description}</p>
                </div>
                <div className="inline-flex bg-gray-100 p-1 rounded-xl gap-1">
                    {items.map((key) => {
                        const info = modes[key];
                        const active = activeMode === key;
                        return (
                            <button
                                key={key}
                                type="button"
                                onClick={() => onChange(key)}
                                className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all cursor-pointer whitespace-nowrap flex items-center gap-1.5 ${
                                    active
                                        ? "bg-white text-gray-900 shadow-sm"
                                        : "text-gray-600 hover:text-gray-900"
                                }`}
                            >
                                <span>{info.label}</span>
                                <span className={`tabular-nums px-1.5 py-0.5 rounded-md text-[10px] font-bold ${
                                    active ? "bg-indigo-50 text-indigo-700" : "bg-gray-200/70 text-gray-600"
                                }`}>
                                    {Math.round(info.score)}
                                </span>
                            </button>
                        );
                    })}
                </div>
            </div>
        </div>
    );
};

export type { CalibrationModeKey };
export default CalibrationToggle;
