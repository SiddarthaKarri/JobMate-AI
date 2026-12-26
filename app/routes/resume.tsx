import { Link, useParams, useNavigate } from "react-router";
import { useEffect, useState, useRef } from "react";
import { useAuthStore } from "~/lib/authStore";
import Summary from "~/components/Summary";
import ATS from "~/components/ATS";
import Details from "~/components/Details";
import KeywordHighlighter from "~/components/KeywordHighlighter";
import ScoreBreakdownPanel from "~/components/ScoreBreakdownPanel";
import EvidenceMatrixPanel from "~/components/EvidenceMatrixPanel";
import RedFlagsPanel from "~/components/RedFlagsPanel";
import CalibrationToggle, { type CalibrationModeKey } from "~/components/CalibrationToggle";
import BulletRewriter from "~/components/BulletRewriter";
import ParseHealthPanel from "~/components/ParseHealthPanel";
import VersionHistoryChart from "~/components/VersionHistoryChart";
import JobUrlImporter from "~/components/JobUrlImporter";
import { encodeSharedAudit } from "~/routes/share";
import ResumeSkeleton from "~/components/ResumeSkeleton";
import FeedbackSkeleton from "~/components/FeedbackSkeleton";
import { convertPdfToImage } from "~/lib/pdf2img";
import ConfirmDialog from "~/components/ConfirmDialog";
import { normalizeBackendAnalysis } from "~/lib/analysisAdapter";
import { analyzePdfAndMatch, matchResume, parseResumePdf } from "~/lib/api";
import { useJobStore } from "~/lib/jobStore";
import { db } from "~/lib/firebase";
import { doc, getDoc, updateDoc } from "firebase/firestore";
import { getGuestAssets, saveGuestAssets } from "~/lib/indexedDb";
import { generateUUID } from "~/lib/utils";

export const meta = () => ([
    { title: 'JobMate AI | Resume Review' },
    { name: 'description', content: 'In-depth ATS recruiter feedback, FAANG readiness analysis, and custom roadmaps.' },
])

interface ResumeVersion {
    id: string;
    createdAt: string;
    pdfUrl: string;
    imageUrl: string;
    feedback: any;
}

interface ResumeData {
    id: string;
    pdfUrl: string;
    imageUrl: string;
    companyName: string;
    jobTitle: string;
    jobDescription: string;
    feedback: any;
    extractedText?: string;
    createdAt?: string;
    fileName?: string;
    versions?: ResumeVersion[];
}

const Resume = () => {
    const { id } = useParams();
    const navigate = useNavigate();
    const { user, isAuthenticated } = useAuthStore();

    // Core State
    const [resumeData, setResumeData] = useState<ResumeData | null>(null);
    const [selectedVersionId, setSelectedVersionId] = useState<string | null>(null);
    const [isUploading, setIsUploading] = useState(false);
    const [isSyncing, setIsSyncing] = useState(false);
    const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);
    const [versionToDelete, setVersionToDelete] = useState<string | null>(null);

    // Media Display URLs
    const [imageUrl, setImageUrl] = useState("");
    const [resumeUrl, setResumeUrl] = useState("");
    const [feedback, setFeedback] = useState<any>(null);

    // Inline Job Editing Form State
    const [isEditing, setIsEditing] = useState(false);
    const [editedCompany, setEditedCompany] = useState("");
    const [editedTitle, setEditedTitle] = useState("");
    const [editedDescription, setEditedDescription] = useState("");

    // Tabbed Audit Workspace + Tracker Integration
    const [activeTab, setActiveTab] = useState<"audit" | "evidence" | "keywords" | "rewriter" | "parse">("audit");
    const [calibrationMode, setCalibrationMode] = useState<CalibrationModeKey>("ats");
    const [shareCopied, setShareCopied] = useState(false);
    const [isTracked, setIsTracked] = useState(false);
    const { addJob } = useJobStore();

    // File Input Ref
    const fileInputRef = useRef<HTMLInputElement>(null);

    // Load Resume Data on Mount/Auth Shift
    useEffect(() => {
        let isMounted = true;
        let pollTimer: NodeJS.Timeout | null = null;

        const loadResume = async () => {
            if (!id) return;
            
            try {
                if (isAuthenticated && user) {
                    // Logged-in Flow: Fetch from Firestore
                    const docRef = doc(db, "resumes", id);
                    const docSnap = await getDoc(docRef);
                    if (docSnap.exists()) {
                        const data = docSnap.data() as ResumeData;
                        if (!isMounted) return;
                        setIsSyncing(false);
                        setResumeData(data);
                        setSelectedVersionId(data.id);
                        
                        // Seed editing values
                        setEditedCompany(data.companyName || "");
                        setEditedTitle(data.jobTitle || "");
                        setEditedDescription(data.jobDescription || "");

                        // Fall back to local IndexedDB assets if cloud URLs are empty
                        let pUrl = data.pdfUrl;
                        let iUrl = data.imageUrl;
                        if (!pUrl || !iUrl) {
                            const cachedAssets = await getGuestAssets(id);
                            if (cachedAssets) {
                                pUrl = URL.createObjectURL(cachedAssets.pdfBlob);
                                iUrl = URL.createObjectURL(cachedAssets.pngBlob);
                            }
                        }

                        loadVersionAssets(pUrl, iUrl, data.feedback, false);
                        return;
                    } else {
                        // Document doesn't exist in Firestore yet (syncing is still in progress!)
                        if (isMounted) {
                            setIsSyncing(true);
                        }
                        pollTimer = setTimeout(loadResume, 1500);
                        return;
                    }
                }
                
                // Guest / Fallback Flow: Fetch from LocalStorage summary list
                const guestResumes = JSON.parse(localStorage.getItem("jobmate:guest_resumes") || "[]");
                const localSummary = guestResumes.find((r: any) => r.id === id);
                
                if (localSummary) {
                    if (!isMounted) return;
                    setIsSyncing(false);
                    // Populate basic skeleton metadata
                    const localData: ResumeData = {
                        id: localSummary.id,
                        pdfUrl: "",
                        imageUrl: "",
                        companyName: localSummary.companyName || "",
                        jobTitle: localSummary.jobTitle || "",
                        jobDescription: localSummary.jobDescription || "",
                        fileName: localSummary.fileName || "resume.pdf",
                        createdAt: localSummary.createdAt,
                        // We only show the overall ATS score to guests!
                        feedback: {
                            overall_ats_score: localSummary.overallScore || 0,
                            overallScore: localSummary.overallScore || 0
                        }
                    };
                    
                    setResumeData(localData);
                    setSelectedVersionId(localData.id);
                    setEditedCompany(localData.companyName);
                    setEditedTitle(localData.jobTitle);
                    setEditedDescription(localData.jobDescription);

                    // Load PDF and PNG preview blobs from local IndexedDB (100% Free!)
                    const cachedAssets = await getGuestAssets(id);
                    if (cachedAssets) {
                        const localPdf = URL.createObjectURL(cachedAssets.pdfBlob);
                        const localImg = URL.createObjectURL(cachedAssets.pngBlob);
                        loadVersionAssets(localPdf, localImg, localData.feedback, true);
                    }
                }
            } catch (err) {
                console.error("Error loading resume details:", err);
            }
        };

        loadResume();

        return () => {
            isMounted = false;
            if (pollTimer) clearTimeout(pollTimer);
        };
    }, [id, isAuthenticated, user]);

    const loadVersionAssets = (pUrl: string, iUrl: string, fb: any, isLocalBlob = false) => {
        setImageUrl(iUrl);
        setResumeUrl(pUrl);

        if (isAuthenticated) {
            // Logged-in: Render rich normalized AI analysis
            if (fb && typeof fb === "object" && "overall_ats_score" in fb) {
                setFeedback(normalizeBackendAnalysis(fb));
            } else {
                setFeedback(fb);
            }
        } else {
            // Guest: DevTools-Proof Lock! Load fake placeholders under blur
            const guestScore = fb?.overall_ats_score || fb?.overallScore || 0;
            setFeedback({
                overallScore: guestScore,
                ATS: {
                    score: guestScore,
                    tips: [
                        "Create a free account to unlock your complete ATS suggestions list.",
                        "Recruiter evaluation and match analysis requires email sign-up.",
                        "Register now to pinpoint exactly why you aren't passing resume screening."
                    ]
                },
                toneAndStyle: {
                    score: 0,
                    tips: ["Create a free account to view in-depth tone suggestions."]
                },
                content: {
                    score: 0,
                    tips: ["Create a free account to unlock section rewrite guidelines."]
                },
                structure: {
                    score: 0,
                    tips: ["Create a free account to audit your document format."]
                },
                skills: {
                    score: 0,
                    tips: ["Create a free account to view core skills gap matching."]
                },
                recruiterImpactScore: 0,
                technicalStrengthScore: 0,
                faangReadinessScore: 0
            });
        }
    };

    const handleVersionChange = async (verId: string) => {
        if (!resumeData) return;
        setSelectedVersionId(verId);

        let pUrl = "";
        let iUrl = "";
        let fb: any = null;

        if (verId === resumeData.id) {
            pUrl = resumeData.pdfUrl;
            iUrl = resumeData.imageUrl;
            fb = resumeData.feedback;
        } else if (resumeData.versions) {
            const ver = resumeData.versions.find(v => v.id === verId);
            if (ver) {
                pUrl = ver.pdfUrl;
                iUrl = ver.imageUrl;
                fb = ver.feedback;
            }
        }

        if (fb) {
            if (!pUrl || !iUrl) {
                const cachedAssets = await getGuestAssets(verId);
                if (cachedAssets) {
                    pUrl = URL.createObjectURL(cachedAssets.pdfBlob);
                    iUrl = URL.createObjectURL(cachedAssets.pngBlob);
                }
            }
            loadVersionAssets(pUrl, iUrl, fb, !isAuthenticated);
        }
    };

    const handleUploadClick = () => {
        fileInputRef.current?.click();
    };

    // Upload and analyze a new version (+ Test Improved Resume) in ONE parallel round-trip
    const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0];
        if (!file || !resumeData) return;

        setIsUploading(true);
        try {
            const [analyzeRes, imageFile] = await Promise.all([
                analyzePdfAndMatch(file, resumeData.jobTitle || "", resumeData.jobDescription || ""),
                convertPdfToImage(file),
            ]);
            if (!imageFile.file) throw new Error("Failed to convert PDF to visual image.");

            const legacyFeedback = normalizeBackendAnalysis(analyzeRes.analysis);

            if (isAuthenticated && user) {
                const versionId = generateUUID();
                await saveGuestAssets(versionId, file, imageFile.file);

                const newVersion: ResumeVersion = {
                    id: versionId,
                    createdAt: new Date().toISOString(),
                    pdfUrl: "",
                    imageUrl: "",
                    feedback: legacyFeedback,
                };

                const currentVersions = resumeData.versions || [];
                const updatedVersions = [...currentVersions, newVersion];

                const docRef = doc(db, "resumes", resumeData.id);
                await updateDoc(docRef, {
                    versions: updatedVersions,
                });

                const updatedData = { ...resumeData, versions: updatedVersions };
                setResumeData(updatedData);
                setSelectedVersionId(versionId);

                const localPdf = URL.createObjectURL(file);
                const localImg = URL.createObjectURL(imageFile.file);
                loadVersionAssets(localPdf, localImg, legacyFeedback, false);
            } else {
                alert("To test multiple custom-tailored resume versions and compare scores, please create a free account!");
                navigate(`/auth?next=/resume/${resumeData.id}`);
            }
        } catch (err: any) {
            console.error(err);
            alert(err?.message || "Failed to analyze new version.");
        } finally {
            setIsUploading(false);
        }
    };

    // Save and Re-Analyze Inline edited job targets
    const handleSaveAndReAnalyze = async () => {
        if (!resumeData) return;

        setIsUploading(true);
        try {
            let resumeText = resumeData.extractedText || "";
            if (!resumeText) {
                const assets = await getGuestAssets(resumeData.id);
                if (assets) {
                    const pdfFile = new File([assets.pdfBlob], "resume.pdf", { type: "application/pdf" });
                    const parsed = await parseResumePdf(pdfFile);
                    resumeText = parsed.parsed.full_text;
                }
            }

            if (!resumeText) {
                throw new Error("Unable to retrieve original resume text for re-scoring.");
            }

            const analysis = await matchResume({
                resume_text: resumeText,
                job_title: editedTitle,
                job_description: editedDescription,
                resume_skills: [],
            });
            const legacyFeedback = normalizeBackendAnalysis(analysis);

            if (isAuthenticated && user) {
                const docRef = doc(db, "resumes", resumeData.id);
                await updateDoc(docRef, {
                    companyName: editedCompany,
                    jobTitle: editedTitle,
                    jobDescription: editedDescription,
                    overallScore: legacyFeedback.overallScore,
                    feedback: legacyFeedback,
                });

                const updatedData: ResumeData = {
                    ...resumeData,
                    companyName: editedCompany,
                    jobTitle: editedTitle,
                    jobDescription: editedDescription,
                    feedback: legacyFeedback,
                };
                setResumeData(updatedData);
                loadVersionAssets(resumeData.pdfUrl, resumeData.imageUrl, legacyFeedback, false);
            } else {
                const guestResumes = JSON.parse(localStorage.getItem("jobmate:guest_resumes") || "[]");
                const index = guestResumes.findIndex((r: any) => r.id === resumeData.id);
                if (index !== -1) {
                    guestResumes[index].companyName = editedCompany;
                    guestResumes[index].jobTitle = editedTitle;
                    guestResumes[index].jobDescription = editedDescription;
                    guestResumes[index].overallScore = legacyFeedback.overallScore;
                    localStorage.setItem("jobmate:guest_resumes", JSON.stringify(guestResumes));
                }

                const updatedData: ResumeData = {
                    ...resumeData,
                    companyName: editedCompany,
                    jobTitle: editedTitle,
                    jobDescription: editedDescription,
                    feedback: {
                        overall_ats_score: legacyFeedback.overallScore,
                        overallScore: legacyFeedback.overallScore,
                    },
                };
                setResumeData(updatedData);
                loadVersionAssets(resumeUrl, imageUrl, updatedData.feedback, true);
            }

            setIsEditing(false);
        } catch (err: any) {
            console.error(err);
            alert(err?.message || "Failed to update match targets.");
        } finally {
            setIsUploading(false);
        }
    };

    return (
        <main className="!pt-0 min-h-screen pb-12">
            {isSyncing && (
                <div className="fixed inset-0 z-50 bg-white/80 backdrop-blur-md flex flex-col items-center justify-center gap-4">
                    <span className="w-12 h-12 border-4 border-black/10 border-t-black rounded-full animate-spin"></span>
                    <div className="text-center">
                        <h3 className="text-lg font-bold text-gray-900 font-sans">Syncing your analysis...</h3>
                        <p className="text-xs text-gray-500 font-semibold mt-1 font-sans">
                            Securing your resume and generating deep recruiter suggestions. Just a moment!
                        </p>
                    </div>
                </div>
            )}

            <input
                type="file"
                ref={fileInputRef}
                onChange={handleFileChange}
                className="hidden"
                accept=".pdf"
            />

            {/* Navigation Header */}
            <nav className="resume-nav flex justify-between items-center px-8 py-4 bg-white border-b border-gray-100 sticky top-0 z-40">
                <Link to="/" className="back-button flex items-center gap-2 hover:opacity-80 transition-opacity">
                    <img src="/icons/back.svg" alt="Back" className="w-2.5 h-2.5" />
                    <span className="text-gray-800 text-sm font-semibold">Back to Home</span>
                </Link>

                <div className="flex items-center gap-4">
                    {resumeData && (
                        <div className="flex bg-gray-100 p-1 rounded-lg">
                            <button
                                onClick={() => handleVersionChange(resumeData.id)}
                                className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-all cursor-pointer ${selectedVersionId === resumeData.id ? 'bg-white shadow text-blue-600' : 'text-gray-500 hover:text-gray-900'}`}
                            >
                                V1 (Original)
                            </button>
                            {resumeData.versions?.map((v, idx) => (
                                <button
                                    key={v.id}
                                    onClick={() => handleVersionChange(v.id)}
                                    className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-all cursor-pointer ${selectedVersionId === v.id ? 'bg-white shadow text-blue-600' : 'text-gray-500 hover:text-gray-900'}`}
                                >
                                    V{idx + 2}
                                </button>
                            ))}
                        </div>
                    )}

                    {resumeData && selectedVersionId !== resumeData.id && isAuthenticated && (
                        <button
                            onClick={() => {
                                setVersionToDelete(selectedVersionId);
                                setShowDeleteConfirm(true);
                            }}
                            className="bg-red-50 text-red-600 px-4 py-2 rounded-full text-sm font-semibold hover:bg-red-100 transition-colors flex items-center gap-2 cursor-pointer"
                            title="Delete version"
                        >
                            <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                            </svg>
                        </button>
                    )}

                    <button
                        onClick={handleUploadClick}
                        disabled={isUploading}
                        className="bg-black text-white px-4 py-2 rounded-full text-sm font-semibold hover:bg-gray-800 transition-colors flex items-center gap-2 cursor-pointer disabled:opacity-50"
                    >
                        {isUploading ? (
                            <>
                                <span className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin"></span>
                                Re-Scoring...
                            </>
                        ) : (
                            <>
                                <span>+</span> Test Improved Resume
                            </>
                        )}
                    </button>
                </div>
            </nav>

            {/* Target Job Target Cards & Editor */}
            {resumeData && (
                <div className="mx-8 my-4 p-6 bg-white/80 backdrop-blur-md border border-gray-100 rounded-2xl shadow-sm flex flex-col gap-4 animate-in slide-in-from-top duration-500">
                    {!isEditing ? (
                        <>
                            <div className="flex flex-wrap items-center justify-between gap-4">
                                <div className="flex flex-wrap items-center gap-6">
                                    <div className="flex items-center gap-2">
                                        <div className="bg-blue-50 text-blue-600 px-3 py-1 rounded-lg font-extrabold text-[10px] uppercase border border-blue-100/50 tracking-wider">
                                            Target Company
                                        </div>
                                        <span className="text-lg font-bold text-gray-900">
                                            {resumeData.companyName || 'Not Specified'}
                                        </span>
                                    </div>
                                    <div className="flex items-center gap-2">
                                        <div className="bg-purple-50 text-purple-600 px-3 py-1 rounded-lg font-extrabold text-[10px] uppercase border border-purple-100/50 tracking-wider">
                                            Target Role
                                        </div>
                                        <span className="text-lg font-bold text-gray-900">
                                            {resumeData.jobTitle || 'Not Specified'}
                                        </span>
                                    </div>
                                </div>
                                <div className="flex flex-wrap items-center gap-2">
                                    {feedback && (
                                        <button
                                            type="button"
                                            onClick={async () => {
                                                if (!resumeData || !feedback) return;
                                                const encoded = encodeSharedAudit({
                                                    companyName: resumeData.companyName,
                                                    jobTitle: resumeData.jobTitle,
                                                    fileName: resumeData.fileName,
                                                    createdAt: resumeData.createdAt,
                                                    feedback,
                                                });
                                                const shareUrl = `${window.location.origin}/share#${encoded}`;
                                                try {
                                                    await navigator.clipboard.writeText(shareUrl);
                                                    setShareCopied(true);
                                                    setTimeout(() => setShareCopied(false), 2000);
                                                } catch {
                                                    window.open(shareUrl, "_blank", "noopener,noreferrer");
                                                }
                                            }}
                                            className={`border px-3.5 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                                                shareCopied
                                                    ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                                                    : "bg-white text-gray-700 hover:bg-gray-50 border-gray-200"
                                            }`}
                                        >
                                            {shareCopied ? "✓ Link Copied" : "Share Audit"}
                                        </button>
                                    )}
                                    <button
                                        onClick={async () => {
                                            if (isTracked || !resumeData) return;
                                            await addJob({
                                                jobTitle: resumeData.jobTitle || "Target Role",
                                                company: resumeData.companyName || "Unknown Company",
                                                location: "Not specified",
                                                dateApplied: new Date().toISOString().split("T")[0],
                                                status: "Saved",
                                                jobDescription: resumeData.jobDescription || "",
                                                linkedResumeId: resumeData.id,
                                                linkedResumeName: resumeData.fileName,
                                                atsScore: feedback?.overallScore,
                                            });
                                            setIsTracked(true);
                                        }}
                                        className={`border px-4 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                                            isTracked
                                                ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                                                : "bg-indigo-50 text-indigo-700 hover:bg-indigo-100 border-indigo-200/70"
                                        }`}
                                    >
                                        {isTracked ? "✓ Saved to Tracker" : "+ Track Job"}
                                    </button>
                                    <button
                                        onClick={() => setIsEditing(true)}
                                        className="bg-gray-50 text-gray-700 hover:bg-gray-100 hover:text-black border border-gray-200/50 px-4 py-2 rounded-xl text-xs font-bold transition-all flex items-center gap-2 cursor-pointer active:scale-95"
                                    >
                                        <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M15.232 5.232l3.536 3.536m-2.036-5.036a2.5 2.5 0 113.536 3.536L6.5 21.036H3v-3.572L16.732 3.732z" />
                                        </svg>
                                        Edit Target
                                    </button>
                                </div>
                            </div>
                            {resumeData.jobDescription && (
                                <div className="border-t border-gray-100/70 pt-4">
                                    <details className="group">
                                        <summary className="flex justify-between items-center font-semibold text-gray-700 cursor-pointer list-none select-none">
                                            <div className="flex items-center gap-2">
                                                <span className="bg-emerald-50 text-emerald-600 px-3 py-1 rounded-lg text-[10px] font-extrabold border border-emerald-100/50 uppercase tracking-widest">
                                                    Job Description (JD)
                                                </span>
                                                <span className="text-[10px] text-gray-400 font-bold uppercase tracking-wider group-open:hidden">
                                                    (Click to Expand)
                                                </span>
                                            </div>
                                            <span className="transition group-open:rotate-180 text-gray-500">
                                                <svg fill="none" height="16" name="angle-down" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.5" viewBox="0 0 24 24" width="16"><path d="M6 9l6 6 6-6"></path></svg>
                                            </span>
                                        </summary>
                                        <div className="text-gray-600 text-sm mt-3 leading-relaxed whitespace-pre-line bg-gray-50/50 p-4 rounded-xl border border-gray-100 max-h-40 overflow-y-auto font-medium">
                                            {resumeData.jobDescription}
                                        </div>
                                    </details>
                                </div>
                            )}
                        </>
                    ) : (
                        <div className="flex flex-col gap-4 animate-in fade-in duration-300">
                            <JobUrlImporter
                                compact
                                onImported={(data) => {
                                    if (data.company_name) setEditedCompany(data.company_name);
                                    if (data.job_title) setEditedTitle(data.job_title);
                                    if (data.job_description) setEditedDescription(data.job_description);
                                }}
                            />
                            <div className="flex flex-wrap gap-4">
                                <div className="flex flex-col gap-1.5 flex-1 min-w-[200px]">
                                    <label className="text-[10px] font-extrabold text-gray-500 uppercase tracking-widest">Target Company</label>
                                    <input 
                                        type="text" 
                                        value={editedCompany} 
                                        onChange={(e) => setEditedCompany(e.target.value)} 
                                        className="w-full px-4 py-2 border border-gray-200 rounded-xl text-sm focus:outline-none focus:border-black bg-gray-50/50"
                                    />
                                </div>
                                <div className="flex flex-col gap-1.5 flex-1 min-w-[200px]">
                                    <label className="text-[10px] font-extrabold text-gray-500 uppercase tracking-widest">Target Job Title</label>
                                    <input 
                                        type="text" 
                                        value={editedTitle} 
                                        onChange={(e) => setEditedTitle(e.target.value)} 
                                        className="w-full px-4 py-2 border border-gray-200 rounded-xl text-sm focus:outline-none focus:border-black bg-gray-50/50"
                                    />
                                </div>
                            </div>
                            <div className="flex flex-col gap-1.5">
                                <label className="text-[10px] font-extrabold text-gray-500 uppercase tracking-widest">Job Description requirements</label>
                                <textarea 
                                    rows={4} 
                                    value={editedDescription} 
                                    onChange={(e) => setEditedDescription(e.target.value)} 
                                    className="w-full px-4 py-2 border border-gray-200 rounded-xl text-sm focus:outline-none focus:border-black bg-gray-50/50 resize-none"
                                />
                            </div>
                            <div className="flex justify-end gap-3 border-t border-gray-100 pt-3">
                                <button
                                    onClick={() => setIsEditing(false)}
                                    className="px-4 py-2 text-xs font-bold text-gray-500 hover:text-black hover:bg-gray-50 rounded-xl transition-all cursor-pointer"
                                >
                                    Cancel
                                </button>
                                <button
                                    onClick={handleSaveAndReAnalyze}
                                    disabled={isUploading}
                                    className="bg-black text-white px-5 py-2 text-xs font-bold rounded-xl transition-all cursor-pointer hover:bg-gray-800 active:scale-95 disabled:opacity-50"
                                >
                                    {isUploading ? "Re-Scoring..." : "Save & Re-Analyze"}
                                </button>
                            </div>
                        </div>
                    )}
                </div>
            )}

            {/* Resume visual preview & locking feedback */}
            <div className="flex flex-row w-full max-lg:flex-col">
                {/* PDF Left Visual Column */}
                <section className="feedback-section bg-[url('/images/bg-small.svg')] bg-cover h-[90vh] max-lg:h-[70vh] sticky max-lg:relative top-20 flex items-center justify-center p-6 border-r border-gray-100 max-lg:border-r-0 max-lg:border-b">
                    {imageUrl && resumeUrl ? (
                        <div className="animate-in fade-in duration-700 gradient-border max-sm:m-0 h-full max-w-xl shadow-md rounded-2xl overflow-hidden bg-white">
                            <a href={resumeUrl} target="_blank" rel="noopener noreferrer" className="block h-full cursor-zoom-in">
                                <img
                                    src={imageUrl}
                                    className="w-full h-full object-contain hover:scale-[1.01] transition-transform duration-300"
                                    alt="Resume page preview"
                                />
                            </a>
                        </div>
                    ) : (
                        <ResumeSkeleton />
                    )}
                </section>

                {/* Right Feedback Details Column with conditional premium blurs */}
                <section className="feedback-section flex-grow p-8 relative min-w-[50%] max-w-[60%] max-lg:max-w-full">
                    <h2 className="text-3xl font-extrabold text-gray-900 mb-6">Expert Recruitment Analysis</h2>
                    
                    {feedback ? (() => {
                        const calibratedScore =
                            feedback.scoreBreakdown?.calibration_modes?.[calibrationMode]?.score ?? feedback.overallScore;
                        const displayedFeedback =
                            calibrationMode === "ats"
                                ? feedback
                                : { ...feedback, overallScore: Math.round(calibratedScore) };

                        return (
                        <div className="relative flex flex-col gap-6 animate-in fade-in duration-500">
                            {/* Summary tab is visible (Free Tier) */}
                            <Summary feedback={displayedFeedback} />

                            {/* #8 Calibration Mode Switcher */}
                            {feedback.scoreBreakdown?.calibration_modes && (
                                <CalibrationToggle
                                    modes={feedback.scoreBreakdown.calibration_modes}
                                    activeMode={calibrationMode}
                                    onChange={setCalibrationMode}
                                />
                            )}
                            
                            {/* All detailed metrics: Blurred & overlay-locked for guests */}
                            <div className="relative">
                                {/* Conditional Lock Glassmorphic Overlay for Guests */}
                                {!isAuthenticated && (
                                    <div className="absolute inset-0 z-30 flex items-start justify-center pt-24 bg-white/40 backdrop-blur-[10px] rounded-2xl border border-white/20">
                                        <div className="bg-white/95 border border-gray-100 shadow-2xl p-8 rounded-2xl text-center max-w-sm w-full mx-4 flex flex-col items-center gap-4 animate-in zoom-in-95 duration-500">
                                            <div className="w-12 h-12 bg-blue-50 text-blue-600 rounded-full flex items-center justify-center shadow-inner animate-bounce">
                                                <svg className="w-6 h-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z" />
                                                </svg>
                                            </div>
                                            
                                            <div className="flex flex-col gap-1">
                                                <h3 className="text-lg font-extrabold text-gray-900">Unlock Detailed Audit</h3>
                                                <p className="text-xs font-semibold text-gray-500">
                                                    Create a free account to unlock FAANG hiring metrics, comprehensive skills gap analysis, and tailored career roadmaps.
                                                </p>
                                            </div>

                                            <div className="w-full flex flex-col gap-2 text-left border-y border-gray-100 py-3 my-1">
                                                <div className="flex items-center gap-2 text-xs font-bold text-gray-600">
                                                    <span className="text-green-500">✓</span> 30+ Actionable rewrite suggestions
                                                </div>
                                                <div className="flex items-center gap-2 text-xs font-bold text-gray-600">
                                                    <span className="text-green-500">✓</span> Custom step-by-step career roadmap
                                                </div>
                                                <div className="flex items-center gap-2 text-xs font-bold text-gray-600">
                                                    <span className="text-green-500">✓</span> Precise core and tech skills mapping
                                                </div>
                                            </div>

                                            <Link 
                                                to={`/auth?next=/resume/${id}`}
                                                className="primary-button w-full font-extrabold text-xs py-3 flex items-center justify-center gap-2 hover:scale-[1.01] transition-transform"
                                            >
                                                Log In / Sign Up
                                            </Link>
                                        </div>
                                    </div>
                                )}

                                {/* Underneath blurred panel populated with dummy data (DevTools-Proof!) */}
                                <div className={`flex flex-col gap-6 ${!isAuthenticated ? "select-none pointer-events-none filter blur-[12px] opacity-70" : ""}`}>
                                    {/* Feature 13: Version Score Progression Chart */}
                                    {resumeData && (resumeData.versions?.length || 0) > 0 && (() => {
                                        const toPoint = (id: string, label: string, fb: any, createdAt?: string) => {
                                            const norm = fb?.toneAndStyle ? fb : normalizeBackendAnalysis(fb);
                                            return {
                                                id,
                                                label,
                                                createdAt,
                                                overallScore: norm.overallScore || 0,
                                                skillsScore: norm.skills?.score,
                                                contentScore: norm.content?.score,
                                                structureScore: norm.structure?.score,
                                                toneScore: norm.toneAndStyle?.score,
                                            };
                                        };
                                        const pts = [
                                            toPoint(resumeData.id, "V1", resumeData.feedback, resumeData.createdAt),
                                            ...(resumeData.versions || []).map((v, i) =>
                                                toPoint(v.id, `V${i + 2}`, v.feedback, v.createdAt)
                                            ),
                                        ];
                                        return (
                                            <VersionHistoryChart
                                                versions={pts}
                                                selectedVersionId={selectedVersionId}
                                                onSelect={handleVersionChange}
                                            />
                                        );
                                    })()}

                                    {/* Clean Workspace Tab Bar */}
                                    <div className="inline-flex flex-wrap gap-1 bg-gray-100 p-1 rounded-xl w-fit">
                                        {([
                                            { id: "audit", label: "Audit & Breakdown" },
                                            { id: "evidence", label: "Evidence & Red Flags" },
                                            { id: "keywords", label: "Keyword Diff" },
                                            { id: "rewriter", label: "Bullet Rewriter" },
                                            { id: "parse", label: "ATS Parse Health" },
                                        ] as const).map((tab) => (
                                            <button
                                                key={tab.id}
                                                type="button"
                                                onClick={() => setActiveTab(tab.id)}
                                                className={`px-3.5 py-2 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
                                                    activeTab === tab.id
                                                        ? "bg-white text-gray-900 shadow-sm"
                                                        : "text-gray-600 hover:text-gray-900"
                                                }`}
                                            >
                                                {tab.label}
                                            </button>
                                        ))}
                                    </div>

                                    {activeTab === "audit" && (
                                        <div className="flex flex-col gap-6">
                                            <ATS
                                                score={displayedFeedback.overallScore || 0}
                                                suggestions={feedback.ATS.tips || []}
                                                recruiterImpactScore={feedback.recruiterImpactScore}
                                                technicalStrengthScore={feedback.technicalStrengthScore}
                                                faangReadinessScore={feedback.faangReadinessScore}
                                            />
                                            <ScoreBreakdownPanel
                                                overallScore={displayedFeedback.overallScore}
                                                scoreBreakdown={feedback.scoreBreakdown}
                                                missingSkills={feedback.missingSkills}
                                                latencyMs={feedback.latencyMs}
                                            />
                                            <Details feedback={feedback} />
                                        </div>
                                    )}

                                    {activeTab === "evidence" && (
                                        <div className="flex flex-col gap-6">
                                            <EvidenceMatrixPanel items={feedback.evidenceMatrix} />
                                            <RedFlagsPanel audit={feedback.redFlags} />
                                        </div>
                                    )}

                                    {activeTab === "keywords" && (
                                        <KeywordHighlighter
                                            resumeText={resumeData?.extractedText || ""}
                                            jobDescription={resumeData?.jobDescription || ""}
                                            keywordMatches={feedback.keywordMatches}
                                        />
                                    )}

                                    {activeTab === "rewriter" && (
                                        <BulletRewriter
                                            resumeText={resumeData?.extractedText || ""}
                                            jobTitle={resumeData?.jobTitle || ""}
                                            jobDescription={resumeData?.jobDescription || ""}
                                            missingSkills={feedback.missingSkills || []}
                                        />
                                    )}

                                    {activeTab === "parse" && (
                                        <ParseHealthPanel parseHealth={feedback.parseHealth} />
                                    )}
                                </div>
                            </div>
                        </div>
                        );
                    })() : (
                        <FeedbackSkeleton />
                    )}
                </section>
            </div>

            {/* Confirm Version Deletion */}
            <ConfirmDialog
                isOpen={showDeleteConfirm}
                title="Delete Resume Version"
                message="Are you sure you want to delete this resume version? This action cannot be undone."
                onConfirm={async () => {
                    if (versionToDelete && resumeData && isAuthenticated) {
                        try {
                            const currentVersions = resumeData.versions || [];
                            const updatedVersions = currentVersions.filter(v => v.id !== versionToDelete);
                            
                            const docRef = doc(db, "resumes", resumeData.id);
                            await updateDoc(docRef, {
                                versions: updatedVersions
                            });

                            const updatedData = { ...resumeData, versions: updatedVersions };
                            setResumeData(updatedData);
                            setSelectedVersionId(updatedData.id);
                            loadVersionAssets(updatedData.pdfUrl, updatedData.imageUrl, updatedData.feedback, false);
                        } catch (err) {
                            console.error("Delete version error:", err);
                        }
                    }
                    setShowDeleteConfirm(false);
                }}
                onCancel={() => setShowDeleteConfirm(false)}
            />
        </main>
    )
}

export default Resume;
