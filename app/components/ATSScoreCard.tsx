import React from 'react'

interface ATSScore {
  overall_ats_score: number
  semantic_score: number
  skill_overlap_score: number
  project_relevance_score: number
  experience_relevance_score: number
  missing_skills: string[]
  strengths: string[]
  weaknesses: string[]
}

interface Props {
  analysis: ATSScore
}

const ATSScoreCard: React.FC<Props> = ({ analysis }) => {
  const overallScore = analysis.overall_ats_score || 0

  const getScoreColor = (score: number) => {
    if (score >= 80) return 'text-green-400'
    if (score >= 60) return 'text-yellow-400'
    return 'text-red-400'
  }

  const getScoreBgColor = (score: number) => {
    if (score >= 80) return 'from-green-900/30 to-green-800/30 border-green-500'
    if (score >= 60) return 'from-yellow-900/30 to-yellow-800/30 border-yellow-500'
    return 'from-red-900/30 to-red-800/30 border-red-500'
  }

  return (
    <div className="space-y-6">
      {/* Overall Score */}
      <div className={`bg-gradient-to-br ${getScoreBgColor(overallScore)} border rounded-lg p-8`}>
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-gray-300 text-lg mb-2">Overall ATS Score</h2>
            <p className={`text-5xl font-bold ${getScoreColor(overallScore)}`}>{Math.round(overallScore)}%</p>
          </div>
          <div className="w-24 h-24 rounded-full flex items-center justify-center bg-gray-800 border-4 border-gray-600">
            <span className={`text-3xl font-bold ${getScoreColor(overallScore)}`}>{Math.round(overallScore)}</span>
          </div>
        </div>
      </div>

      {/* Score Breakdown */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <div className="bg-gray-800 border border-gray-700 rounded-lg p-4">
          <p className="text-gray-400 text-sm mb-1">Semantic</p>
          <p className="text-2xl font-bold text-blue-400">{Math.round(analysis.semantic_score)}%</p>
        </div>
        <div className="bg-gray-800 border border-gray-700 rounded-lg p-4">
          <p className="text-gray-400 text-sm mb-1">Skills</p>
          <p className="text-2xl font-bold text-purple-400">{Math.round(analysis.skill_overlap_score)}%</p>
        </div>
        <div className="bg-gray-800 border border-gray-700 rounded-lg p-4">
          <p className="text-gray-400 text-sm mb-1">Projects</p>
          <p className="text-2xl font-bold text-cyan-400">{Math.round(analysis.project_relevance_score)}%</p>
        </div>
        <div className="bg-gray-800 border border-gray-700 rounded-lg p-4">
          <p className="text-gray-400 text-sm mb-1">Experience</p>
          <p className="text-2xl font-bold text-indigo-400">{Math.round(analysis.experience_relevance_score)}%</p>
        </div>
      </div>

      {/* Strengths */}
      {analysis.strengths && analysis.strengths.length > 0 && (
        <div className="bg-green-900/20 border border-green-500 rounded-lg p-4">
          <h3 className="text-green-400 font-semibold mb-3">Strengths</h3>
          <ul className="space-y-2">
            {analysis.strengths.map((s, i) => (
              <li key={i} className="flex items-start gap-2">
                <span className="text-green-400 mt-1">✓</span>
                <span className="text-gray-300">{s}</span>
              </li>
            ))}
          </ul>
        </div>
      )}

      {/* Weaknesses */}
      {analysis.weaknesses && analysis.weaknesses.length > 0 && (
        <div className="bg-red-900/20 border border-red-500 rounded-lg p-4">
          <h3 className="text-red-400 font-semibold mb-3">Areas to Improve</h3>
          <ul className="space-y-2">
            {analysis.weaknesses.map((w, i) => (
              <li key={i} className="flex items-start gap-2">
                <span className="text-red-400 mt-1">⚠</span>
                <span className="text-gray-300">{w}</span>
              </li>
            ))}
          </ul>
        </div>
      )}

      {/* Missing Skills */}
      {analysis.missing_skills && analysis.missing_skills.length > 0 && (
        <div className="bg-yellow-900/20 border border-yellow-500 rounded-lg p-4">
          <h3 className="text-yellow-400 font-semibold mb-3">Missing Skills ({analysis.missing_skills.length})</h3>
          <div className="flex flex-wrap gap-2">
            {analysis.missing_skills.slice(0, 10).map((skill, i) => (
              <span key={i} className="px-3 py-1 bg-yellow-900/40 border border-yellow-600 rounded-full text-sm text-yellow-300">
                {skill}
              </span>
            ))}
            {analysis.missing_skills.length > 10 && (
              <span className="px-3 py-1 text-sm text-gray-400">
                +{analysis.missing_skills.length - 10} more
              </span>
            )}
          </div>
        </div>
      )}
    </div>
  )
}

export default ATSScoreCard
