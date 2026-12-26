interface Resume {
    id: string;
    companyName?: string;
    jobTitle?: string;
    imagePath: string;
    resumePath: string;
    feedback: Feedback;
}

interface AliasMatch {
    skill: string;
    matched_via: string;
}

interface KeywordMatches {
    matched_exact: string[];
    matched_alias: AliasMatch[];
    missing: string[];
    resume_skills: string[];
    job_skills: string[];
}

interface ParseHealthCheck {
    id: string;
    label: string;
    status: "pass" | "warn" | "fail";
    detail: string;
}

interface ParseHealth {
    score: number;
    word_count: number;
    char_count: number;
    page_estimate: number;
    contact: {
        email?: string | null;
        phone?: string | null;
        has_email: boolean;
        has_phone: boolean;
        has_linkedin: boolean;
        has_github: boolean;
        has_portfolio?: boolean;
    };
    sections_found: string[];
    sections_missing: string[];
    checks: ParseHealthCheck[];
    parsed_sections: {
        experience: any[];
        projects: any[];
        education: any[];
        skills: string[];
        achievements: string;
    };
    raw_preview: string;
}

interface ScoreBreakdownComponent {
    key: string;
    label: string;
    raw_score: number;
    weight_pct: number;
    contribution: number;
}

interface EvidenceItem {
    skill: string;
    status: "strong" | "proven" | "weak" | "missing";
    location: string;
    evidence_snippet: string;
}

interface RedFlag {
    id: string;
    category: string;
    severity: "high" | "medium" | "low";
    title: string;
    detail: string;
    fix: string;
}

interface RedFlagAudit {
    score: number;
    summary: string;
    flags: RedFlag[];
}

interface CalibrationModeInfo {
    label: string;
    score: number;
    description: string;
}

interface ScoreBreakdown {
    role_profile: string;
    domain: string;
    is_mismatch?: boolean;
    richness_bonus: number;
    total_job_skills_count: number;
    matched_skills_count: number;
    alias_skills_count: number;
    calibration_modes?: {
        ats: CalibrationModeInfo;
        hiring_manager: CalibrationModeInfo;
        startup: CalibrationModeInfo;
    };
    components: ScoreBreakdownComponent[];
}

interface Feedback {
    overallScore: number;
    recruiterImpactScore?: number;
    technicalStrengthScore?: number;
    faangReadinessScore?: number;
    semanticScore?: number;
    skillOverlapScore?: number;
    missingSkills?: string[];
    latencyMs?: number;
    keywordMatches?: KeywordMatches;
    parseHealth?: ParseHealth;
    scoreBreakdown?: ScoreBreakdown;
    evidenceMatrix?: EvidenceItem[];
    redFlags?: RedFlagAudit;
    ATS: {
        score: number;
        tips: {
            type: "good" | "improve";
            tip: string;
            explanation?: string;
        }[];
    };
    toneAndStyle: {
        score: number;
        tips: {
            type: "good" | "improve";
            tip: string;
            explanation: string;
        }[];
    };
    content: {
        score: number;
        tips: {
            type: "good" | "improve";
            tip: string;
            explanation: string;
        }[];
    };
    structure: {
        score: number;
        tips: {
            type: "good" | "improve";
            tip: string;
            explanation: string;
        }[];
    };
    skills: {
        score: number;
        tips: {
            type: "good" | "improve";
            tip: string;
            explanation: string;
        }[];
    };
}

type JobStatus = "Saved" | "Applied" | "OA" | "Interviewing" | "Rejected" | "Accepted";

interface JobApplication {
    id: string;
    jobTitle: string;
    company: string;
    location: string;
    dateApplied: string;
    status: JobStatus;
    jobDescription: string;
    jobUrl?: string;
    linkedResumeId?: string;
    linkedResumeName?: string;
    atsScore?: number;
    notes?: string;
    createdAt: string;
    updatedAt: string;
}

interface JobFormData {
    jobTitle: string;
    company: string;
    location: string;
    dateApplied: string;
    status: JobStatus;
    jobDescription: string;
    jobUrl?: string;
    linkedResumeId?: string;
    linkedResumeName?: string;
    atsScore?: number;
    notes?: string;
}
