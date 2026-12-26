/**
 * Smart Follow-Up Email / Thank-You Drafts and RFC 5545 .ics Calendar Export (#11).
 */

export interface FollowUpTemplate {
    label: string;
    subject: string;
    body: string;
}

export function buildFollowUpTemplates(job: JobApplication): FollowUpTemplate[] {
    const company = job.company || "your team";
    const title = job.jobTitle || "the role";
    const appliedDate = job.dateApplied
        ? new Date(job.dateApplied).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" })
        : "recently";

    return [
        {
            label: "Application Follow-Up",
            subject: `Following up: ${title} application at ${company}`,
            body: `Hi [Hiring Manager / Recruiter Name],

I hope you're doing well. I submitted my application for the ${title} role at ${company} on ${appliedDate} and wanted to briefly reiterate my strong interest.

My recent work closely aligns with what ${company} is building, and I'd love the opportunity to discuss how I can contribute. Please let me know if I can share any additional details or project links.

Best regards,
[Your Name]
[Your Phone / LinkedIn]`,
        },
        {
            label: "Post-Interview Thank You",
            subject: `Thank you — ${title} interview at ${company}`,
            body: `Hi [Interviewer Name],

Thank you for taking the time to speak with me today about the ${title} position at ${company}. I especially enjoyed discussing [specific topic / system from the conversation].

Our conversation made me even more excited about joining the team. Please feel free to reach out if there's anything else I can provide as next steps move forward.

Best regards,
[Your Name]`,
        },
        {
            label: "LinkedIn Referral / Outreach DM",
            subject: `Quick question about ${title} at ${company}`,
            body: `Hi [Name], I noticed you work at ${company} and I just applied for the ${title} role${job.jobUrl ? ` (${job.jobUrl})` : ""}. I've built relevant projects in this space and would really appreciate any quick advice on the team—or a referral if my background looks like a fit. Happy to share my resume!`,
        },
    ];
}

function formatIcsDate(date: Date): string {
    const pad = (n: number) => String(n).padStart(2, "0");
    return (
        `${date.getUTCFullYear()}${pad(date.getUTCMonth() + 1)}${pad(date.getUTCDate())}` +
        `T${pad(date.getUTCHours())}${pad(date.getUTCMinutes())}00Z`
    );
}

function escapeIcsText(text: string): string {
    return (text || "")
        .replace(/\\/g, "\\\\")
        .replace(/\n/g, "\\n")
        .replace(/,/g, "\\,")
        .replace(/;/g, "\\;");
}

export function downloadJobReminderIcs(job: JobApplication, daysFromNow = 5): void {
    const start = new Date();
    start.setDate(start.getDate() + daysFromNow);
    start.setHours(10, 0, 0, 0);
    const end = new Date(start.getTime() + 30 * 60 * 1000);

    const summary =
        job.status === "Interviewing"
            ? `Interview Prep / Follow-Up: ${job.jobTitle} at ${job.company}`
            : job.status === "OA"
            ? `Complete OA / Check Status: ${job.jobTitle} at ${job.company}`
            : `Follow Up: ${job.jobTitle} application at ${job.company}`;

    const descParts = [
        `Role: ${job.jobTitle}`,
        `Company: ${job.company}`,
        `Status: ${job.status}`,
        typeof job.atsScore === "number" ? `ATS Score: ${job.atsScore}/100` : "",
        job.jobUrl ? `Link: ${job.jobUrl}` : "",
        job.notes ? `Notes: ${job.notes}` : "",
    ].filter(Boolean);

    const ics = [
        "BEGIN:VCALENDAR",
        "VERSION:2.0",
        "PRODID:-//JobMate AI//Job Tracker//EN",
        "CALSCALE:GREGORIAN",
        "BEGIN:VEVENT",
        `UID:${job.id}-${Date.now()}@jobmate-ai`,
        `DTSTAMP:${formatIcsDate(new Date())}`,
        `DTSTART:${formatIcsDate(start)}`,
        `DTEND:${formatIcsDate(end)}`,
        `SUMMARY:${escapeIcsText(summary)}`,
        `DESCRIPTION:${escapeIcsText(descParts.join("\n"))}`,
        job.location ? `LOCATION:${escapeIcsText(job.location)}` : "",
        "END:VEVENT",
        "END:VCALENDAR",
    ]
        .filter(Boolean)
        .join("\r\n");

    const blob = new Blob([ics], { type: "text/calendar;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    const safeName = `${job.company}-${job.jobTitle}`.replace(/[^a-z0-9]+/gi, "-").toLowerCase().slice(0, 48);
    a.download = `jobmate-${safeName || "reminder"}.ics`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
}
