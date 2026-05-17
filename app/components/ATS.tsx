import React from 'react'

interface Suggestion {
  type: "good" | "improve";
  tip: string;
  explanation?: string;
}

interface ATSProps {
  score: number;
  suggestions: Suggestion[];
  recruiterImpactScore?: number;
  technicalStrengthScore?: number;
  faangReadinessScore?: number;
}

const ATS: React.FC<ATSProps> = ({ 
  score, 
  suggestions,
  recruiterImpactScore = 0,
  technicalStrengthScore = 0,
  faangReadinessScore = 0
}) => {
  // Determine gradient color based on score
  const getProgressColor = (val: number) => {
    if (val > 85) return 'bg-emerald-500';
    if (val > 69) return 'bg-teal-500';
    if (val > 49) return 'bg-amber-500';
    return 'bg-rose-500';
  };

  const getHiringBarTier = (val: number) => {
    if (val >= 90) return { label: '🚀 Elite Tier Fit', color: 'text-emerald-600 font-bold' };
    if (val >= 80) return { label: '⚡ Highly Competitive', color: 'text-teal-600 font-semibold' };
    if (val >= 70) return { label: '📈 Strong (Needs Polish)', color: 'text-cyan-600' };
    if (val >= 60) return { label: '⚠️ Inconsistent / Average', color: 'text-amber-600' };
    return { label: '🚨 Uncompetitive / Weak', color: 'text-rose-600 font-semibold' };
  };

  const hiringBarTier = getHiringBarTier(faangReadinessScore);

  return (
    <div className="bg-white rounded-2xl shadow-lg border border-gray-100 w-full p-6 flex flex-col gap-6">
      {/* 4 Score Dashboard Grid */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        {/* Overall Score */}
        <div className="bg-gradient-to-br from-indigo-50 to-white border border-indigo-100 rounded-xl p-4 flex flex-col justify-between">
          <span className="text-xs text-indigo-500 font-bold tracking-wider uppercase">Overall ATS Score</span>
          <div className="flex items-baseline gap-1 mt-2">
            <span className="text-4xl font-extrabold text-indigo-950">{score}</span>
            <span className="text-sm text-indigo-400">/100</span>
          </div>
          <div className="w-full bg-indigo-100 h-1.5 rounded-full mt-3">
            <div className="h-1.5 rounded-full bg-indigo-600" style={{ width: `${score}%` }}></div>
          </div>
        </div>

        {/* Recruiter Impact */}
        <div className="bg-gradient-to-br from-emerald-50 to-white border border-emerald-100 rounded-xl p-4 flex flex-col justify-between">
          <span className="text-xs text-emerald-600 font-bold tracking-wider uppercase">Recruiter Impact</span>
          <div className="flex items-baseline gap-1 mt-2">
            <span className="text-4xl font-extrabold text-emerald-950">{recruiterImpactScore}</span>
            <span className="text-sm text-emerald-400">/100</span>
          </div>
          <div className="w-full bg-emerald-100 h-1.5 rounded-full mt-3">
            <div className={`h-1.5 rounded-full ${getProgressColor(recruiterImpactScore)}`} style={{ width: `${recruiterImpactScore}%` }}></div>
          </div>
        </div>

        {/* Technical Strength */}
        <div className="bg-gradient-to-br from-cyan-50 to-white border border-cyan-100 rounded-xl p-4 flex flex-col justify-between">
          <span className="text-xs text-cyan-600 font-bold tracking-wider uppercase">Technical Depth</span>
          <div className="flex items-baseline gap-1 mt-2">
            <span className="text-4xl font-extrabold text-cyan-950">{technicalStrengthScore}</span>
            <span className="text-sm text-cyan-400">/100</span>
          </div>
          <div className="w-full bg-cyan-100 h-1.5 rounded-full mt-3">
            <div className={`h-1.5 rounded-full ${getProgressColor(technicalStrengthScore)}`} style={{ width: `${technicalStrengthScore}%` }}></div>
          </div>
        </div>

        {/* Hiring Bar Fit */}
        <div className="bg-gradient-to-br from-purple-50 to-white border border-purple-100 rounded-xl p-4 flex flex-col justify-between">
          <div className="flex flex-col">
            <span className="text-xs text-purple-600 font-bold tracking-wider uppercase">Hiring Bar Fit</span>
            <span className={`text-xs mt-1 ${hiringBarTier.color}`}>{hiringBarTier.label}</span>
          </div>
          <div className="flex items-baseline gap-1 mt-2">
            <span className="text-4xl font-extrabold text-purple-950">{faangReadinessScore}</span>
            <span className="text-sm text-purple-400">/100</span>
          </div>
          <div className="w-full bg-purple-100 h-1.5 rounded-full mt-3">
            <div className={`h-1.5 rounded-full ${getProgressColor(faangReadinessScore)}`} style={{ width: `${faangReadinessScore}%` }}></div>
          </div>
        </div>
      </div>

      {/* Audit Observations */}
      <div className="border-t border-gray-100 pt-6">
        <h3 className="text-lg font-bold text-gray-800 mb-4">Core Strengths & Highlights</h3>
        <div className="grid grid-cols-1 gap-3">
          {suggestions.filter(s => s.type === 'good').length > 0 ? (
            suggestions.filter(s => s.type === 'good').map((suggestion, index) => (
              <div key={index} className="flex items-start gap-3 bg-emerald-50 border border-emerald-100 rounded-xl p-4">
                <img
                  src="/icons/check.svg"
                  alt="Check"
                  className="w-5 h-5 mt-0.5"
                />
                <div className="flex flex-col">
                  <p className="text-emerald-950 font-bold text-base">{suggestion.tip}</p>
                  {suggestion.explanation && (
                    <p className="text-emerald-700 text-sm mt-1">{suggestion.explanation}</p>
                  )}
                </div>
              </div>
            ))
          ) : (
            <p className="text-gray-500 italic text-sm">No highlighted strengths. Address the warnings in each section below to build resume value.</p>
          )}
        </div>
      </div>
    </div>
  )
}

export default ATS
