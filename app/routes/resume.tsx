import { Link, useParams } from "react-router";
import { useEffect, useState, useRef } from "react";
import { usePuterStore } from "~/lib/puter";
import Summary from "~/components/Summary";
import ATS from "~/components/ATS";
import Details from "~/components/Details";
import ResumeSkeleton from "~/components/ResumeSkeleton";
import FeedbackSkeleton from "~/components/FeedbackSkeleton";
import { useResumeStore, type ResumeVersion, type ResumeData } from "~/lib/resumeStore";
import { convertPdfToImage } from "~/lib/pdf2img";
import { prepareInstructions } from "../../constants";
import ConfirmDialog from "~/components/ConfirmDialog";
import { normalizeBackendAnalysis } from "~/lib/analysisAdapter";

export const meta = () => ([
    { title: 'AI Analyzer | Review ' },
    { name: 'description', content: 'Detailed overview of your resume' },
])

const Resume = () => {
    const { fs, ai, kv } = usePuterStore();
    const { id } = useParams();
    const { addResumeVersion } = useResumeStore();

    // Resume Data State
    const [resumeData, setResumeData] = useState<ResumeData | null>(null);
    const [selectedVersionId, setSelectedVersionId] = useState<string | null>(null);
    const [isUploading, setIsUploading] = useState(false);
    const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);
    const [versionToDelete, setVersionToDelete] = useState<string | null>(null);

    // Display State
    const [imageUrl, setImageUrl] = useState('');
    const [resumeUrl, setResumeUrl] = useState('');
    const [feedback, setFeedback] = useState<any>(null);

    // Input Ref
    const fileInputRef = useRef<HTMLInputElement>(null);

    useEffect(() => {
        const loadResume = async () => {
            const resumeEntry = await kv.get(`resume:${id}`);

            let data: ResumeData | null = null;

            if (resumeEntry) {
                data = JSON.parse(resumeEntry) as ResumeData;
            } else {
                try {
                    const BACKEND_URL = (import.meta as any).env?.VITE_BACKEND_URL || 'http://localhost:8000';
                    const resp = await fetch(`${BACKEND_URL}/api/admin/resumes/${id}`);
                    if (resp.ok) {
                        const json = await resp.json();
                        const item = json.resume;
                        data = {
                            id: item.id,
                            resumePath: item.resume_path,
                            imagePath: item.image_path,
                            companyName: item.company_name,
                            jobTitle: item.job_title,
                            jobDescription: item.job_description,
                            feedback: item.feedback,
                            createdAt: item.created_at,
                        } as ResumeData;
                    }
                } catch {
                    data = null;
                }
            }

            if (!data) return;

            setResumeData(data);
            setSelectedVersionId(data.id); // Default to main resume

            // Initial load
            loadVersionAssets(data.resumePath, data.imagePath, data.feedback);
        }

        loadResume();
    }, [id]);

    const loadVersionAssets = async (rPath: string, iPath: string, fb: any) => {
        // Render feedback immediately for snappy UX
        if (fb && typeof fb === 'object' && 'overall_ats_score' in fb) {
            setFeedback(normalizeBackendAnalysis(fb));
        } else {
            setFeedback(fb);
        }

        // Defer PDF/image loading to background - don't block render
        setTimeout(async () => {
            try {
                const [resumeBlob, imageBlob] = await Promise.all([
                    fs.read(rPath),
                    fs.read(iPath),
                ]);

                if (resumeBlob) {
                    const pdfBlob = new Blob([resumeBlob], { type: 'application/pdf' });
                    setResumeUrl(URL.createObjectURL(pdfBlob));
                }

                if (imageBlob) {
                    setImageUrl(URL.createObjectURL(imageBlob));
                }
            } catch (err) {
                console.error('Failed to load assets:', err);
            }
        }, 0);
    };

    const handleVersionChange = async (verId: string) => {
        if (!resumeData) return;
        setSelectedVersionId(verId);

        if (verId === resumeData.id) {
            await loadVersionAssets(resumeData.resumePath, resumeData.imagePath, resumeData.feedback);
        } else if (resumeData.versions) {
            const ver = resumeData.versions.find(v => v.id === verId);
            if (ver) {
                await loadVersionAssets(ver.resumePath, ver.imagePath, ver.feedback);
            }
        }
    };

    const handleUploadClick = () => {
        fileInputRef.current?.click();
    };

    const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0];
        if (!file || !resumeData) return;

        setIsUploading(true);
        try {
            // 1. Upload File
            const uploadedFile = await fs.upload([file]);
            if (!uploadedFile) throw new Error("Failed to upload PDF");

            // 2. Convert to Image
            const imageFile = await convertPdfToImage(file);
            if (!imageFile.file) throw new Error("Failed to convert PDF to image");
            const uploadedImage = await fs.upload([imageFile.file]);
            if (!uploadedImage) throw new Error("Failed to upload image asset");

            // 3. Call backend parser
            const BACKEND_URL = (import.meta as any).env?.VITE_BACKEND_URL || 'http://localhost:8000';
            const formData = new FormData();
            formData.append('file', file);
            formData.append('job_title', resumeData.jobTitle || '');
            formData.append('job_description', resumeData.jobDescription || '');

            const parseResp = await fetch(`${BACKEND_URL}/api/parse`, {
                method: 'POST',
                body: formData,
            });
            if (!parseResp.ok) throw new Error("Failed to parse resume content");
            const parseJson = await parseResp.json();
            const parsed = parseJson.parsed;

            // 4. Compute Match on Backend
            const matchResp = await fetch(`${BACKEND_URL}/api/match`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    resume_text: parsed.full_text || '',
                    job_title: resumeData.jobTitle || '',
                    job_description: resumeData.jobDescription || '',
                    resume_skills: parsed.skills || [],
                }),
            });
            if (!matchResp.ok) throw new Error("Failed to compute matching scores");
            const analysis = await matchResp.json();

            // 5. Save Version in Puter KV & DB
            await addResumeVersion(resumeData.id, file, analysis, uploadedFile.path, uploadedImage.path);

            // Import to backend SQL database for persistence
            try {
                await fetch(`${BACKEND_URL}/api/compat/import`, {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({
                        id: resumeData.id,
                        resumePath: uploadedFile.path,
                        imagePath: uploadedImage.path,
                        companyName: resumeData.companyName,
                        jobTitle: resumeData.jobTitle,
                        jobDescription: resumeData.jobDescription,
                        feedback: analysis,
                    }),
                });
            } catch (compatErr) {
                console.error("Compat sync failed", compatErr);
            }

            // 6. Refresh Data
            const updatedResumeEntry = await kv.get(`resume:${id}`);
            if (updatedResumeEntry) {
                const updatedData = JSON.parse(updatedResumeEntry) as ResumeData;
                setResumeData(updatedData);

                // Switch to new version (last one)
                if (updatedData.versions && updatedData.versions.length > 0) {
                    const latest = updatedData.versions[updatedData.versions.length - 1];
                    setSelectedVersionId(latest.id);
                    await loadVersionAssets(latest.resumePath, latest.imagePath, latest.feedback);
                }
            }

        } catch (err) {
            console.error(err);
            alert("Failed to analyze new version: " + (err instanceof Error ? err.message : String(err)));
        } finally {
            setIsUploading(false);
        }
    };

    return (
        <main className="!pt-0">
            <input
                type="file"
                ref={fileInputRef}
                onChange={handleFileChange}
                className="hidden"
                accept=".pdf"
            />

            <nav className="resume-nav flex justify-between items-center">
                <Link to="/" className="back-button">
                    <img src="/icons/back.svg" alt="logo" className="w-2.5 h-2.5" />
                    <span className="text-gray-800 text-sm font-semibold">Back to Home</span>
                </Link>

                <div className="flex items-center gap-4">
                    {resumeData && (
                        <div className="flex bg-gray-100 p-1 rounded-lg">
                            <button
                                onClick={() => handleVersionChange(resumeData.id)}
                                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-all ${selectedVersionId === resumeData.id ? 'bg-white shadow text-blue-600' : 'text-gray-500 hover:text-gray-900'}`}
                            >
                                V1 (Original)
                            </button>
                            {resumeData.versions?.map((v, idx) => (
                                <button
                                    key={v.id}
                                    onClick={() => handleVersionChange(v.id)}
                                    className={`px-3 py-1.5 text-xs font-medium rounded-md transition-all ${selectedVersionId === v.id ? 'bg-white shadow text-blue-600' : 'text-gray-500 hover:text-gray-900'}`}
                                >
                                    V{idx + 2}
                                </button>
                            ))}
                        </div>
                    )}

                    {resumeData && selectedVersionId !== resumeData.id && (
                        <button
                            onClick={() => {
                                setVersionToDelete(selectedVersionId);
                                setShowDeleteConfirm(true);
                            }}
                            className="bg-red-50 text-red-600 px-4 py-2 rounded-full text-sm font-medium hover:bg-red-100 transition-colors flex items-center gap-2"
                            title="Delete this version"
                        >
                            <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                            </svg>
                        </button>
                    )}

                    <button
                        onClick={handleUploadClick}
                        disabled={isUploading}
                        className="bg-black text-white px-4 py-2 rounded-full text-sm font-medium hover:bg-gray-800 transition-colors flex items-center gap-2"
                    >
                        {isUploading ? (
                            <>
                                <span className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin"></span>
                                Analyzing...
                            </>
                        ) : (
                            <>
                                <span>+</span> Test Improved Resume
                            </>
                        )}
                    </button>
                </div>
            </nav>

            {resumeData && (
                <div className="mx-8 my-4 p-6 bg-white/70 backdrop-blur-md border border-gray-100 rounded-2xl shadow-sm flex flex-col gap-4 animate-in slide-in-from-top duration-700">
                    <div className="flex flex-wrap items-center justify-between gap-4">
                        <div className="flex items-center gap-4">
                            <div className="bg-blue-50 text-blue-600 px-4 py-2 rounded-xl font-bold text-xs border border-blue-100/50 uppercase tracking-wide">
                                Target Company
                            </div>
                            <span className="text-xl font-extrabold text-gray-900">
                                {resumeData.companyName || 'Not Specified'}
                            </span>
                        </div>
                        <div className="flex items-center gap-4">
                            <div className="bg-purple-50 text-purple-600 px-4 py-2 rounded-xl font-bold text-xs border border-purple-100/50 uppercase tracking-wide">
                                Target Job Title
                            </div>
                            <span className="text-xl font-extrabold text-gray-900">
                                {resumeData.jobTitle || 'Not Specified'}
                            </span>
                        </div>
                    </div>
                    {resumeData.jobDescription && (
                        <div className="border-t border-gray-100 pt-4">
                            <details className="group">
                                <summary className="flex justify-between items-center font-semibold text-gray-700 cursor-pointer list-none select-none">
                                    <div className="flex items-center gap-2">
                                        <span className="bg-emerald-50 text-emerald-600 px-3 py-1 rounded-lg text-xs font-bold border border-emerald-100/50 uppercase tracking-wider">
                                            Job Description (JD)
                                        </span>
                                        <span className="text-xs text-gray-400 font-normal group-open:hidden">
                                            (Click to expand and view)
                                        </span>
                                    </div>
                                    <span className="transition group-open:rotate-180 text-gray-500">
                                        <svg fill="none" height="20" name="angle-down" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.5" viewBox="0 0 24 24" width="20"><path d="M6 9l6 6 6-6"></path></svg>
                                    </span>
                                </summary>
                                <div className="text-gray-600 text-sm mt-3 leading-relaxed whitespace-pre-line bg-gray-50/50 p-4 rounded-xl border border-gray-100 max-h-60 overflow-y-auto">
                                    {resumeData.jobDescription}
                                </div>
                            </details>
                        </div>
                    )}
                </div>
            )}

            <div className="flex flex-row w-full max-lg:flex-col-reverse">
                <section className="feedback-section bg-[url('/images/bg-small.svg') bg-cover h-[100vh] sticky top-0 items-center justify-center">
                    {imageUrl && resumeUrl ? (
                        <div className="animate-in fade-in duration-1000 gradient-border max-sm:m-0 h-[90%] max-wxl:h-fit w-fit">
                            <a href={resumeUrl} target="_blank" rel="noopener noreferrer">
                                <img
                                    src={imageUrl}
                                    className="w-full h-full object-contain rounded-2xl"
                                    title="resume"
                                />
                            </a>
                        </div>
                    ) : (
                        <ResumeSkeleton />
                    )}
                </section>
                <section className="feedback-section">
                    <h2 className="text-4xl !text-black font-bold">Resume Review</h2>
                    {feedback ? (
                        <div className="flex flex-col gap-8 animate-in fade-in duration-1000">
                            <Summary feedback={feedback} />
                            <ATS 
                                score={feedback.ATS.score || 0} 
                                suggestions={feedback.ATS.tips || []} 
                                recruiterImpactScore={feedback.recruiterImpactScore}
                                technicalStrengthScore={feedback.technicalStrengthScore}
                                faangReadinessScore={feedback.faangReadinessScore}
                            />
                            <Details feedback={feedback} />
                        </div>
                    ) : (
                        <FeedbackSkeleton />
                    )}
                </section>
            </div>
            <ConfirmDialog
                isOpen={showDeleteConfirm}
                title="Delete Version"
                message="Are you sure you want to delete this version? This action cannot be undone."
                onConfirm={async () => {
                    if (versionToDelete && resumeData) {
                        await useResumeStore.getState().deleteResumeVersion(resumeData.id, versionToDelete);
                        const updated = await kv.get(`resume:${id}`);
                        if (updated) {
                            const parsed = JSON.parse(updated);
                            setResumeData(parsed);
                            setSelectedVersionId(parsed.id);
                            await loadVersionAssets(parsed.resumePath, parsed.imagePath, parsed.feedback);
                        }
                    }
                    setShowDeleteConfirm(false);
                }}
                onCancel={() => setShowDeleteConfirm(false)}
            />
        </main>
    )
}
export default Resume
