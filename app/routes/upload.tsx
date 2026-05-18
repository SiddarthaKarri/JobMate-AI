import { type FormEvent, useEffect, useState } from "react";
import Navbar from "~/components/Navbar";
import FileUploader from "~/components/FileUploader";
import { useAuthStore } from "~/lib/authStore";
import { useNavigate } from "react-router";
import { convertPdfToImage } from "~/lib/pdf2img";
import { generateUUID } from "~/lib/utils";
import { normalizeBackendAnalysis } from "~/lib/analysisAdapter";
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
    const navigate = useNavigate();

    // App state
    const [isProcessing, setIsProcessing] = useState(false);
    const [statusText, setStatusText] = useState("");
    const [file, setFile] = useState<File | null>(null);

    // Saved Resumes list (Logged-in only)
    const [savedResumes, setSavedResumes] = useState<SavedResume[]>([]);
    const [selectedResume, setSelectedResume] = useState<SavedResume | null>(null);
    const [showLibrary, setShowLibrary] = useState(false);

    // Form inputs state
    const [companyName, setCompanyName] = useState("");
    const [jobTitle, setJobTitle] = useState("");
    const [jobDescription, setJobDescription] = useState("");

    // Fetch saved resumes if user is logged in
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
                querySnapshot.forEach((doc) => {
                    const data = doc.data();
                    // Avoid showing duplicates in list (different job target versions of same file)
                    if (!resumes.some((r) => r.fileName === data.fileName)) {
                        resumes.push({
                            id: doc.id,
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
            setSelectedResume(null); // Clear saved selection if a new file is chosen
        }
    };

    const handleSelectSaved = (resume: SavedResume) => {
        setSelectedResume(resume);
        setFile(null); // Clear manual file uploader
        setShowLibrary(false);
    };

    const handleStartAnalysis = async () => {
        if (!file && !selectedResume) {
            alert("Please upload a resume PDF or select a saved resume first.");
            return;
        }

        const BACKEND_URL = (import.meta as any).env?.VITE_BACKEND_URL || "http://localhost:8000";
        setIsProcessing(true);
        let success = false;
        const uuid = generateUUID();

        try {
            let extractedText = "";
            let pdfUrl = "";
            let imageUrl = "";
            let finalFileName = file ? file.name : selectedResume?.fileName || "resume.pdf";

            if (selectedResume) {
                // Flow A: Using a pre-existing saved resume (Instant!)
                setStatusText("Loading saved resume...");
                extractedText = selectedResume.extractedText;

                // Copy cached visual assets in local IndexedDB to the new analysis ID
                const originalAssets = await getGuestAssets(selectedResume.id);
                if (originalAssets) {
                    await saveGuestAssets(uuid, originalAssets.pdfBlob, originalAssets.pngBlob);
                }

                // Load existing media URLs from the selected resume doc
                const q = query(collection(db, "resumes"), where("fileName", "==", selectedResume.fileName), where("userId", "==", user?.uid || ""));
                const snap = await getDocs(q);
                if (!snap.empty) {
                    const data = snap.docs[0].data();
                    pdfUrl = data.pdfUrl || "";
                    imageUrl = data.imageUrl || "";
                }
            } else if (file) {
                // Flow B: Processing a newly uploaded PDF
                setStatusText("Parsing resume text (backend)...");
                const parseForm = new FormData();
                parseForm.append("file", file, file.name);

                const parseResp = await fetch(`${BACKEND_URL}/api/parse`, {
                    method: "POST",
                    body: parseForm,
                });

                if (!parseResp.ok) {
                    throw new Error("Failed to parse resume text. Please check the PDF format.");
                }

                const parseJson = await parseResp.json();
                extractedText = parseJson.parsed.full_text;

                // Convert PDF page to preview PNG image
                setStatusText("Generating page preview...");
                const imgResult = await convertPdfToImage(file);
                if (!imgResult.file) throw new Error("Failed to convert resume page to preview image.");

                // Cache files in browser IndexedDB for both Guest and Logged-in flows
                setStatusText("Caching local preview...");
                await saveGuestAssets(uuid, file, imgResult.file);
            }

            // Call Backend Match Engine
            setStatusText("Computing match and scoring...");
            const matchResp = await fetch(`${BACKEND_URL}/api/match`, {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                    resume_text: extractedText,
                    job_title: jobTitle,
                    job_description: jobDescription,
                    resume_skills: [], // Backend handles extraction natively
                }),
            });

            if (!matchResp.ok) {
                throw new Error("Match evaluation failed on backend.");
            }

            const analysis = await matchResp.json();
            const legacyFeedback = normalizeBackendAnalysis(analysis);

            // Persist the results
            if (isAuthenticated && user) {
                setStatusText("Saving details to database...");
                // Logged-in: Save everything in Firestore
                await setDoc(doc(db, "resumes", uuid), {
                    id: uuid,
                    userId: user.uid,
                    companyName,
                    jobTitle,
                    jobDescription,
                    overallScore: legacyFeedback.overallScore,
                    feedback: legacyFeedback, // Detailed premium data
                    extractedText, // Mapped raw text
                    pdfUrl,
                    imageUrl,
                    fileName: finalFileName,
                    createdAt: new Date().toISOString()
                });
            } else {
                // Guest: Save ONLY the basic summary in LocalStorage (DevTools-Proof!)
                const guestResumes = JSON.parse(localStorage.getItem("jobmate:guest_resumes") || "[]");
                const newGuestResume = {
                    id: uuid,
                    companyName,
                    jobTitle,
                    jobDescription,
                    overallScore: legacyFeedback.overallScore,
                    fileName: finalFileName,
                    createdAt: new Date().toISOString()
                };
                guestResumes.push(newGuestResume);
                localStorage.setItem("jobmate:guest_resumes", JSON.stringify(guestResumes));
            }

            setStatusText("Analysis complete! Redirecting...");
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

            <section className="main-section max-w-4xl mx-auto px-4 mt-8">
                <div className="page-heading py-8 text-center flex flex-col items-center gap-4">
                    <h1 className="text-4xl font-extrabold tracking-tight text-gray-900 sm:text-5xl">
                        Smart Feedback for Your Dream Job
                    </h1>
                    
                    {isProcessing ? (
                        <div className="flex flex-col items-center gap-4 mt-8 animate-pulse">
                            <h2 className="text-xl font-bold text-blue-600">{statusText}</h2>
                            <img src="/images/resume-scan.gif" className="max-w-xs w-full rounded-2xl shadow-sm border border-gray-100" alt="Scanning Resume" />
                        </div>
                    ) : (
                        <h2 className="text-lg text-gray-500 font-medium max-w-xl">
                            Enter the target role and upload your resume to generate a Hiring Bar Fit Score and detailed recommendations.
                        </h2>
                    )}

                    {!isProcessing && (
                        <div className="flex flex-col gap-6 mt-8 w-full max-w-2xl bg-white/80 backdrop-blur-md rounded-2xl p-6 sm:p-8 border border-gray-100 shadow-xl animate-in slide-in-from-top-6 duration-500">
                            {/* Saved Resume Selection Library */}
                            {isAuthenticated && savedResumes.length > 0 && (
                                <div className="flex flex-col gap-2 text-left bg-blue-50/50 p-4 rounded-xl border border-blue-100/30">
                                    <div className="flex justify-between items-center">
                                        <span className="text-xs font-extrabold text-blue-600 uppercase tracking-widest">
                                            Quick Selection
                                        </span>
                                        <button
                                            type="button"
                                            onClick={() => setShowLibrary(!showLibrary)}
                                            className="text-xs font-bold text-blue-600 hover:text-blue-800 transition-colors uppercase tracking-wider underline cursor-pointer"
                                        >
                                            {showLibrary ? "Hide Saved Resumes" : "Select Pre-Uploaded Resume"}
                                        </button>
                                    </div>
                                    
                                    {selectedResume && (
                                        <div className="flex justify-between items-center bg-white p-3 rounded-lg border border-blue-100 shadow-sm mt-1 animate-in fade-in duration-300">
                                            <div className="flex items-center gap-2">
                                                <svg className="w-5 h-5 text-blue-500" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
                                                </svg>
                                                <span className="text-sm font-bold text-gray-800">{selectedResume.fileName}</span>
                                            </div>
                                            <button
                                                type="button"
                                                onClick={() => setSelectedResume(null)}
                                                className="text-xs font-bold text-red-500 hover:text-red-700 transition-colors uppercase tracking-wider cursor-pointer"
                                            >
                                                Remove
                                            </button>
                                        </div>
                                    )}

                                    {showLibrary && (
                                        <div className="flex flex-col gap-2 mt-2 max-h-40 overflow-y-auto bg-white border border-gray-100 rounded-lg p-2 animate-in slide-in-from-top-3 duration-300">
                                            {savedResumes.map((resume) => (
                                                <button
                                                    key={resume.id}
                                                    type="button"
                                                    onClick={() => handleSelectSaved(resume)}
                                                    className="w-full text-left p-2.5 hover:bg-gray-50 rounded-md transition-colors text-xs font-semibold text-gray-700 flex justify-between items-center border border-transparent hover:border-gray-100"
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

                            {/* Standard inputs */}
                            <div className="form-div flex flex-col gap-1.5 text-left">
                                <label htmlFor="company-name" className="text-xs font-bold text-gray-600 uppercase tracking-wider">Company Name</label>
                                <input
                                    type="text"
                                    name="company-name"
                                    placeholder="e.g. Google, Stripe"
                                    id="company-name"
                                    value={companyName}
                                    onChange={(e) => setCompanyName(e.target.value)}
                                    className="w-full px-4 py-3 rounded-xl border border-gray-200 focus:outline-none focus:ring-2 focus:ring-black/10 focus:border-black transition-all bg-gray-50/50 text-sm"
                                />
                            </div>
                            
                            <div className="form-div flex flex-col gap-1.5 text-left">
                                <label htmlFor="job-title" className="text-xs font-bold text-gray-600 uppercase tracking-wider">Job Title</label>
                                <input
                                    type="text"
                                    name="job-title"
                                    placeholder="e.g. Senior Frontend Engineer"
                                    id="job-title"
                                    value={jobTitle}
                                    onChange={(e) => setJobTitle(e.target.value)}
                                    className="w-full px-4 py-3 rounded-xl border border-gray-200 focus:outline-none focus:ring-2 focus:ring-black/10 focus:border-black transition-all bg-gray-50/50 text-sm"
                                />
                            </div>

                            <div className="form-div flex flex-col gap-1.5 text-left">
                                <label htmlFor="job-description" className="text-xs font-bold text-gray-600 uppercase tracking-wider">Job Description</label>
                                <textarea
                                    rows={5}
                                    name="job-description"
                                    placeholder="Paste the full job description requirements here..."
                                    id="job-description"
                                    value={jobDescription}
                                    onChange={(e) => setJobDescription(e.target.value)}
                                    className="w-full px-4 py-3 rounded-xl border border-gray-200 focus:outline-none focus:ring-2 focus:ring-black/10 focus:border-black transition-all bg-gray-50/50 text-sm resize-none"
                                />
                            </div>

                            {/* Hide File Uploader if using a saved resume selection */}
                            {!selectedResume && (
                                <div className="form-div flex flex-col gap-1.5 text-left animate-in fade-in duration-300">
                                    <label htmlFor="uploader" className="text-xs font-bold text-gray-600 uppercase tracking-wider">Upload Resume PDF</label>
                                    <FileUploader onFileSelect={handleFileSelect} />
                                </div>
                            )}

                            <button
                                className="primary-button cursor-pointer font-bold py-3 mt-4 text-sm flex items-center justify-center hover:scale-[1.01] transition-transform active:scale-[0.99]"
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
