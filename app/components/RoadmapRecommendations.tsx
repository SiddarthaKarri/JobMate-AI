import React from 'react'

interface RoadmapItem {
  category: string
  skills: string[]
  priority: 'high' | 'medium' | 'low'
  description?: string
}

interface Props {
  missingSkills: string[]
  jobTitle?: string
  analysisScore?: number
}

const RoadmapRecommendations: React.FC<Props> = ({ missingSkills, jobTitle, analysisScore }) => {
  // Group missing skills by category (simplified)
  const skillsByCategory: Record<string, string[]> = {
    'Backend': ['Python', 'Java', 'C++', 'Node.js', 'FastAPI', 'Django', 'Flask', 'SQL', 'PostgreSQL', 'MongoDB'],
    'Frontend': ['React', 'Vue', 'Angular', 'TypeScript', 'JavaScript', 'Tailwind', 'CSS'],
    'DevOps': ['Docker', 'Kubernetes', 'AWS', 'GCP', 'Azure', 'CI/CD', 'Linux', 'Bash'],
    'Data & AI': ['TensorFlow', 'PyTorch', 'scikit-learn', 'NLP', 'Computer Vision', 'Spark'],
  }

  const roadmapItems: RoadmapItem[] = Object.entries(skillsByCategory).map(([category, skills]) => {
    const intersection = skills.filter(s => missingSkills.some(ms => ms.toLowerCase().includes(s.toLowerCase())))
    return {
      category,
      skills: intersection,
      priority: (intersection.length >= 3 ? 'high' : intersection.length >= 1 ? 'medium' : 'low') as 'high' | 'medium' | 'low',
    }
  }).filter(item => item.skills.length > 0)

  return (
    <div className="space-y-6">
      <div className="mb-4">
        <h2 className="text-2xl font-bold text-white mb-2">Learning Roadmap</h2>
        <p className="text-gray-400">Recommended skills to focus on for {jobTitle || 'your target role'}</p>
      </div>

      {roadmapItems.length === 0 ? (
        <div className={`border rounded-lg p-6 text-center ${analysisScore !== undefined && analysisScore < 55 ? 'bg-yellow-900/20 border-yellow-500' : 'bg-green-900/20 border-green-500'}`}>
          {analysisScore !== undefined && analysisScore < 55 ? (
            <p className="text-yellow-300">
              Your resume does not yet show enough explicit evidence for this role. Add the target skills in projects, internships, or coursework so the match score can rise.
            </p>
          ) : (
            <p className="text-green-400">Great job! You have most of the required skills. Focus on deepening your expertise.</p>
          )}
        </div>
      ) : (
        <div className="space-y-4">
          {roadmapItems.map((item) => {
            const priorityColors = {
              high: 'from-red-900/30 to-red-800/30 border-red-500',
              medium: 'from-yellow-900/30 to-yellow-800/30 border-yellow-500',
              low: 'from-blue-900/30 to-blue-800/30 border-blue-500',
            }

            const priorityBadgeColors = {
              high: 'bg-red-900/40 text-red-300',
              medium: 'bg-yellow-900/40 text-yellow-300',
              low: 'bg-blue-900/40 text-blue-300',
            }

            return (
              <div key={item.category} className={`bg-gradient-to-r ${priorityColors[item.priority]} border rounded-lg p-5`}>
                <div className="flex items-center justify-between mb-3">
                  <h3 className="text-lg font-semibold text-white">{item.category}</h3>
                  <span className={`px-3 py-1 rounded-full text-xs font-semibold ${priorityBadgeColors[item.priority]}`}>
                    {item.priority.toUpperCase()} PRIORITY
                  </span>
                </div>
                <div className="flex flex-wrap gap-2">
                  {item.skills.map((skill) => (
                    <span key={skill} className="px-3 py-1 bg-gray-700/50 rounded-full text-sm text-gray-200">
                      {skill}
                    </span>
                  ))}
                </div>
              </div>
            )
          })}
        </div>
      )}

      {/* General recommendations */}
      <div className="bg-gray-800 border border-gray-700 rounded-lg p-6 mt-8">
        <h3 className="text-white font-semibold mb-4">General Recommendations</h3>
        <ul className="space-y-3">
          <li className="flex gap-3">
            <span className="text-blue-400">📚</span>
            <span className="text-gray-300">Complete a project or course that uses the target skills directly</span>
          </li>
          <li className="flex gap-3">
            <span className="text-blue-400">🔨</span>
            <span className="text-gray-300">Add measurable outcomes and tool names to your experience bullets</span>
          </li>
          <li className="flex gap-3">
            <span className="text-blue-400">💼</span>
            <span className="text-gray-300">Use a side project or internship to show those skills in context</span>
          </li>
          <li className="flex gap-3">
            <span className="text-blue-400">🎯</span>
            <span className="text-gray-300">Update your resume with the exact technologies the role asks for</span>
          </li>
        </ul>
      </div>
    </div>
  )
}

export default RoadmapRecommendations
