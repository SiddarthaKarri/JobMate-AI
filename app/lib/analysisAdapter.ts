type FeedbackGroup = {
  strengths: string[]
  weaknesses: string[]
}

type BackendAnalysis = {
  overall_ats_score?: number
  recruiter_impact_score?: number
  technical_strength_score?: number
  faang_readiness_score?: number
  semantic_score?: number
  skill_overlap_score?: number
  project_relevance_score?: number
  experience_relevance_score?: number
  tone_score?: number
  content_score?: number
  structure_score?: number
  missing_skills?: string[]
  strengths?: string[]
  weaknesses?: string[]
  ats_feedback?: FeedbackGroup
  tone_feedback?: FeedbackGroup
  content_feedback?: FeedbackGroup
  structure_feedback?: FeedbackGroup
  skills_feedback?: FeedbackGroup
  keyword_matches?: KeywordMatches
  parse_health?: ParseHealth
  score_breakdown?: ScoreBreakdown
  evidence_matrix?: EvidenceItem[]
  red_flags?: RedFlagAudit
  latency_ms?: number
}

const clamp = (value: number) => Math.max(0, Math.min(100, Math.round(value)))

const scoreTip = (type: 'good' | 'improve', rawTip: string, fallbackExplanation: string) => {
  if (rawTip.includes(" 💡 ")) {
    const parts = rawTip.split(" 💡 ");
    return {
      type,
      tip: parts[0].trim(),
      explanation: "💡 " + parts[1].trim()
    };
  }
  return { type, tip: rawTip, explanation: fallbackExplanation };
};

export const normalizeBackendAnalysis = (analysis: BackendAnalysis | null | undefined): Feedback => {
  const overallRaw = analysis?.overall_ats_score ?? 0
  const semanticRaw = analysis?.semantic_score ?? 0
  const skillRaw = analysis?.skill_overlap_score ?? 0
  const projectRaw = analysis?.project_relevance_score ?? 0
  const experienceRaw = analysis?.experience_relevance_score ?? 0

  const overallScore = clamp(overallRaw)
  const semanticScore = clamp(semanticRaw)
  const skillsScore = clamp(skillRaw)

  // Use dedicated category scores from backend (never conflate Tone with raw cosine similarity!)
  const hasToneIssues = (analysis?.tone_feedback?.weaknesses?.length || 0) > 0
  const fallbackTone =
    overallScore <= 15 && skillsScore === 0
      ? 0
      : hasToneIssues
      ? 68
      : (analysis?.tone_feedback?.strengths?.length || 0) > 0
      ? 92
      : Math.max(50, semanticScore)

  const toneScore = clamp(analysis?.tone_score ?? fallbackTone)
  const contentScore = clamp(analysis?.content_score ?? overallRaw)
  const structureScore = clamp(
    analysis?.structure_score ??
      (overallScore <= 15 && skillsScore === 0
        ? 0
        : analysis?.parse_health?.score ?? (experienceRaw * 0.7 + projectRaw * 0.3))
  )

  const missingSkills = analysis?.missing_skills || []

  return {
    overallScore,
    recruiterImpactScore: clamp(analysis?.recruiter_impact_score ?? overallRaw),
    technicalStrengthScore: clamp(analysis?.technical_strength_score ?? overallRaw),
    faangReadinessScore: clamp(analysis?.faang_readiness_score ?? overallRaw),
    semanticScore,
    skillOverlapScore: skillsScore,
    missingSkills,
    latencyMs: analysis?.latency_ms,
    keywordMatches: analysis?.keyword_matches,
    parseHealth: analysis?.parse_health,
    scoreBreakdown: analysis?.score_breakdown,
    evidenceMatrix: analysis?.evidence_matrix,
    redFlags: analysis?.red_flags,
    ATS: {
      score: overallScore,
      tips: [
        ...(analysis?.ats_feedback?.strengths || []).map((s) => scoreTip('good', s, 'Excellent formatting and key structural tags.')),
        ...(analysis?.ats_feedback?.weaknesses || []).map((w) => scoreTip('improve', w, 'Focus here to maximize resume screening passes.')),
      ],
    },
    toneAndStyle: {
      score: toneScore,
      tips: [
        ...(analysis?.tone_feedback?.strengths || []).map((s) => scoreTip('good', s, 'Strong action-oriented voice throughout.')),
        ...(analysis?.tone_feedback?.weaknesses || []).map((w) => scoreTip('improve', w, 'Elevate verb power and technical writing clarity.')),
      ],
    },
    content: {
      score: contentScore,
      tips: [
        ...(analysis?.content_feedback?.strengths || []).map((s) => scoreTip('good', s, 'Highly relevant domain signals and measurable impact.')),
        ...(analysis?.content_feedback?.weaknesses || []).map((w) => scoreTip('improve', w, 'Provide deeper evidence of quality and scale.')),
      ],
    },
    structure: {
      score: structureScore,
      tips: [
        ...(analysis?.structure_feedback?.strengths || []).map((s) => scoreTip('good', s, 'Clean chronological resume structure and flow.')),
        ...(analysis?.structure_feedback?.weaknesses || []).map((w) => scoreTip('improve', w, 'Format section headers and alignments correctly.')),
      ],
    },
    skills: {
      score: skillsScore,
      tips: [
        ...(analysis?.skills_feedback?.strengths || []).map((s) => scoreTip('good', s, 'Required stack keywords are present.')),
        ...(analysis?.skills_feedback?.weaknesses || []).map((w) => scoreTip('improve', w, 'Incorporate key frameworks to beat search filters.')),
        ...missingSkills
          .filter(skill => !(analysis?.skills_feedback?.weaknesses || []).some(w => w.toLowerCase().includes(skill.toLowerCase())))
          .slice(0, 4)
          .map((skill) => scoreTip('improve', `Add ${skill}`, 'Highly requested key keyword for this target role.')),
      ],
    },
  }
}

export type { BackendAnalysis }
