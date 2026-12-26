import { useEffect, useState } from "react";
import Navbar from "~/components/Navbar";
import FileUploader from "~/components/FileUploader";
import JobUrlImporter from "~/components/JobUrlImporter";
import { useAuthStore } from "~/lib/authStore";
import { useJobStore } from "~/lib/jobStore";
import { useNavigate, useSearchParams } from "react-router";
import { convertPdfToImage } from "~/lib/pdf2img";
import { generateUUID } from "~/lib/utils";
import { normalizeBackendAnalysis } from "~/lib/analysisAdapter";
import { analyzePdfAndMatch, matchResume, type ScrapedJobResponse } from "~/lib/api";
import { db } from "~/lib/firebase";
import { collection, query, where, getDocs, doc, setDoc } from "firebase/firestore";
import { saveGuestAssets, getGuestAssets } from "~/lib/indexedDb";

interface SavedResume {
    id: string;
    fileName: string;
    createdAt: string;
    extractedText: string;
}

const Upload = () => {
    const { user, isAuthenticated } = useAuthStore();
    const { updateJob } = useJobStore();
    const navigate = useNavigate();
    const [searchParams] = useSearchParams();

    // App state
    const [isProcessing, setIsProcessing] = useState(false);
    const [statusText, setStatusText] = useState("");
    const [file, setFile] = useState<File | null>(null);

    // Saved Resumes list (Logged-in only)
    const [savedResumes, setSavedResumes] = useState<SavedResume[]>([]);
    const [selectedResume, setSelectedResume] = useState<SavedResume | null>(null);
    const [showLibrary, setShowLibrary] = useState(false);

    // Form inputs state (pre-filled from /jobs query params if present)
    const [companyName, setCompanyName] = useState(searchParams.get("company") || "");
    const [jobTitle, setJobTitle] = useState(searchParams.get("title") || "");
    const [jobUrl, setJobUrl] = useState(searchParams.get("url") || "");
    const [jobDescription, setJobDescription] = useState("");
    const linkedJobId = searchParams.get("jobId") || "";

    useEffect(() => {
        const fetchSavedResumes = async () => {
            if (!isAuthenticated || !user) {
                setSavedResumes([]);
                return;
            }
            try {
                const q = query(collection(db, "resumes"), where("userId", "==", user.uid));
                const querySnapshot = await getDocs(q);
                const resumes: SavedResume[] = [];
                querySnapshot.forEach((docSnap) => {
                    const data = docSnap.data();
                    if (!resumes.some((r) => r.fileName === data.fileName)) {
                        resumes.push({
                            id: docSnap.id,
                            fileName: data.fileName || "Unnamed Resume",
                            createdAt: data.createdAt || new Date().toISOString(),
                            extractedText: data.extractedText || "",
                        });
                    }
                });
                setSavedResumes(resumes);
            } catch (err) {
                console.error("Failed to load saved resumes:", err);
            }
        };

        fetchSavedResumes();
    }, [isAuthenticated, user]);

    const handleFileSelect = (selectedFile: File | null) => {
        setFile(selectedFile);
        if (selectedFile) {
            setSelectedResume(null);
        }
    };

    const handleSelectSaved = (resume: SavedResume) => {
        setSelectedResume(resume);
        setFile(null);
        setShowLibrary(false);
    };

    const handleJobImported = (data: ScrapedJobResponse) => {
        if (data.company_name) setCompanyName(data.company_name);
        if (data.job_title) setJobTitle(data.job_title);
        if (data.job_description) setJobDescription(data.job_description);
        if (data.url) setJobUrl(data.url);
    };

    const handleStartAnalysis = async () => {
        if (!file && !selectedResume) {
            alert("Please upload a resume PDF or select a saved resume first.");
            return;
        }

        setIsProcessing(true);
        let success = false;
        const uuid = generateUUID();

        try {
            let extractedText = "";
            let pdfUrl = "";
            let imageUrl = "";
            let finalFileName = file ? file.name : selectedResume?.fileName || "resume.pdf";
            let analysis: any;

            if (selectedResume) {
                // Fast cached path for previously uploaded resume
                setStatusText("Scoring saved resume against job...");
                extractedText = selectedResume.extractedText;

                const [, matchResult, snap] = await Promise.all([
                    getGuestAssets(selectedResume.id).then((assets) =>
                        assets ? saveGuestAssets(uuid, assets.pdfBlob, assets.pngBlob) : null
                    ),
                    matchResume({
                        resume_text: extractedText,
                        job_title: jobTitle,
                        job_description: jobDescription,
                        resume_skills: [],
                    }),
                    user?.uid
                        ? getDocs(
                              query(
                                  collection(db, "resumes"),
                                  where("fileName", "==", selectedResume.fileName),
                                  where("userId", "==", user.uid)
                              )
                          )
                        : Promise.resolve(null),
                ]);

                analysis = matchResult;
                if (snap && !snap.empty) {
                    const data = snap.docs[0].data();
                    pdfUrl = data.pdfUrl || "";
                    imageUrl = data.imageUrl || "";
                }
            } else if (file) {
                // Feature 1: Single round-trip /api/analyze IN PARALLEL with client PDF preview rendering!
                setStatusText("Analyzing resume & rendering preview in parallel...");
                const [analyzeRes, imgResult] = await Promise.all([
                    analyzePdfAndMatch(file, jobTitle, jobDescription),
                    convertPdfToImage(file),
                ]);

                if (!imgResult.file) {
                    throw new Error("Failed to convert resume page to preview image.");
                }

                extractedText = analyzeRes.extracted_text;
                analysis = analyzeRes.analysis;

                await saveGuestAssets(uuid, file, imgResult.file);
            }

            const legacyFeedback = normalizeBackendAnalysis(analysis);

            if (isAuthenticated && user) {
                setStatusText("Saving report...");
                await setDoc(doc(db, "resumes", uuid), {
                    id: uuid,
                    userId: user.uid,
                    companyName,
                    jobTitle,
                    jobUrl,
                    jobDescription,
                    overallScore: legacyFeedback.overallScore,
                    feedback: legacyFeedback,
                    extractedText,
                    pdfUrl,
                    imageUrl,
                    fileName: finalFileName,
                    createdAt: new Date().toISOString(),
                });
            } else {
                const guestResumes = JSON.parse(localStorage.getItem("jobmate:guest_resumes") || "[]");
                guestResumes.push({
                    id: uuid,
                    companyName,
                    jobTitle,
                    jobUrl,
                    jobDescription,
                    overallScore: legacyFeedback.overallScore,
                    fileName: finalFileName,
                    createdAt: new Date().toISOString(),
                });
                localStorage.setItem("jobmate:guest_resumes", JSON.stringify(guestResumes));
            }

            // Feature 14: If launched from /jobs tracker, automatically link this analysis back to the job!
            if (linkedJobId) {
                try {
                    await updateJob(linkedJobId, {
                        linkedResumeId: uuid,
                        linkedResumeName: finalFileName,
                        atsScore: legacyFeedback.overallScore,
                        jobUrl: jobUrl || undefined,
                    });
                } catch (err) {
                    console.warn("Could not link analysis to job tracker:", err);
                }
            }

            const elapsed = legacyFeedback.latencyMs ? ` in ${(legacyFeedback.latencyMs / 1000).toFixed(2)}s` : "";
            setStatusText(`Done${elapsed}! Opening report...`);
            success = true;
            navigate(`/resume/${uuid}`, { replace: true });
        } catch (err: any) {
            console.error(err);
            alert(err?.message || "Failed to analyze resume.");
        } finally {
            if (!success) {
                setIsProcessing(false);
            }
        }
    };

    return (
        <main className="bg-[url('/images/bg-main.svg')] bg-cover min-h-screen pb-16">
            <Navbar />

            <section className="main-section max-w-4xl mx-auto px-4 mt-6">
                <div className="page-heading py-6 text-center flex flex-col items-center gap-3">
                    <h1 className="text-4xl font-extrabold tracking-tight sm:text-5xl">
                        Smart Feedback for Your Dream Job
                    </h1>

                    {isProcessing ? (
                        <div className="flex flex-col items-center gap-4 mt-8">
                            <h2 className="text-xl font-bold text-indigo-600">{statusText}</h2>
                            <img src="/images/resume-scan.gif" className="max-w-xs w-full rounded-2xl shadow-sm border border-gray-100" alt="Scanning Resume" />
                        </div>
                    ) : (
                        <h2 className="text-base sm:text-lg text-gray-600 font-medium max-w-xl">
                            Paste a job link or description and upload your resume for an instant role-specific audit.
                        </h2>
                    )}

                    {!isProcessing && (
                        <div className="flex flex-col gap-5 mt-6 w-full max-w-2xl bg-white/90 backdrop-blur-sm rounded-2xl p-6 sm:p-8 border border-gray-200 shadow-lg">
                            {/* Feature 2: Job URL Auto-Fill */}
                            <JobUrlImporter initialUrl={jobUrl} onImported={handleJobImported} />

                            {/* Saved Resume Selection Library */}
                            {isAuthenticated && savedResumes.length > 0 && (
                                <div className="flex flex-col gap-2 text-left bg-indigo-50/50 p-4 rounded-xl border border-indigo-100">
                                    <div className="flex justify-between items-center">
                                        <span className="text-xs font-bold text-indigo-700 uppercase tracking-wider">
                                            Quick Selection
                                        </span>
                                        <button
                                            type="button"
                                            onClick={() => setShowLibrary(!showLibrary)}
                                            className="text-xs font-semibold text-indigo-700 hover:text-indigo-900 underline cursor-pointer"
                                        >
                                            {showLibrary ? "Hide Saved Resumes" : "Select Saved Resume"}
                                        </button>
                                    </div>

                                    {selectedResume && (
                                        <div className="flex justify-between items-center bg-white p-3 rounded-lg border border-indigo-100 mt-1">
                                            <span className="text-sm font-semibold text-gray-800">{selectedResume.fileName}</span>
                                            <button
                                                type="button"
                                                onClick={() => setSelectedResume(null)}
                                                className="text-xs font-semibold text-rose-600 hover:text-rose-800 cursor-pointer"
                                            >
                                                Remove
                                            </button>
                                        </div>
                                    )}

                                    {showLibrary && (
                                        <div className="flex flex-col gap-1.5 mt-2 max-h-40 overflow-y-auto bg-white border border-gray-100 rounded-lg p-2">
                                            {savedResumes.map((resume) => (
                                                <button
                                                    key={resume.id}
                                                    type="button"
                                                    onClick={() => handleSelectSaved(resume)}
                                                    className="w-full text-left p-2.5 hover:bg-gray-50 rounded-md transition-colors text-xs font-semibold text-gray-700 flex justify-between items-center cursor-pointer"
                                                >
                                                    <span>{resume.fileName}</span>
                                                    <span className="text-gray-400 text-[10px]">
                                                        {new Date(resume.createdAt).toLocaleDateString()}
                                                    </span>
                                                </button>
                                            ))}
                                        </div>
                                    )}
                                </div>
                            )}

                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                                <div className="form-div flex flex-col gap-1.5 text-left">
                                    <label htmlFor="company-name" className="text-xs font-bold text-gray-600 uppercase tracking-wider">Company Name</label>
                                    <input
                                        type="text"
                                        name="company-name"
                                        placeholder="e.g. Stripe, ION Group"
                                        id="company-name"
                                        value={companyName}
                                        onChange={(e) => setCompanyName(e.target.value)}
                                        className="w-full px-4 py-2.5 rounded-xl border border-gray-200 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 transition-all bg-gray-50/50 text-sm !shadow-none"
                                    />
                                </div>

                                <div className="form-div flex flex-col gap-1.5 text-left">
                                    <label htmlFor="job-title" className="text-xs font-bold text-gray-600 uppercase tracking-wider">Job Title</label>
                                    <input
                                        type="text"
                                        name="job-title"
                                        placeholder="e.g. Software Engineer"
                                        id="job-title"
                                        value={jobTitle}
                                        onChange={(e) => setJobTitle(e.target.value)}
                                        className="w-full px-4 py-2.5 rounded-xl border border-gray-200 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 transition-all bg-gray-50/50 text-sm !shadow-none"
                                    />
                                </div>
                            </div>

                            <div className="form-div flex flex-col gap-1.5 text-left">
                                <label htmlFor="job-description" className="text-xs font-bold text-gray-600 uppercase tracking-wider">Job Description</label>
                                <textarea
                                    rows={5}
                                    name="job-description"
                                    placeholder="Paste the full job description requirements here (or auto-fill from URL above)..."
                                    id="job-description"
                                    value={jobDescription}
                                    onChange={(e) => setJobDescription(e.target.value)}
                                    className="w-full px-4 py-3 rounded-xl border border-gray-200 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 transition-all bg-gray-50/50 text-sm resize-y !shadow-none"
                                />
                            </div>

                            {!selectedResume && (
                                <div className="form-div flex flex-col gap-1.5 text-left">
                                    <label htmlFor="uploader" className="text-xs font-bold text-gray-600 uppercase tracking-wider">Upload Resume PDF</label>
                                    <FileUploader onFileSelect={handleFileSelect} />
                                </div>
                            )}

                            <button
                                className="primary-button cursor-pointer font-semibold py-3 mt-1 text-sm flex items-center justify-center hover:opacity-95 transition-opacity"
                                type="button"
                                onClick={handleStartAnalysis}
                            >
                                Analyze Resume
                            </button>
                        </div>
                    )}
                </div>
            </section>
        </main>
    );
};

export default Upload;
