import { Link, useParams } from "react-router";
import { useEffect, useState, useRef } from "react";
import { usePuterStore } from "~/lib/puter";
import Summary from "~/components/Summary";
import ATS from "~/components/ATS";
import Details from "~/components/Details";
import { useResumeStore, type ResumeVersion, type ResumeData } from "~/lib/resumeStore";
import { convertPdfToImage } from "~/lib/pdf2img";
import { prepareInstructions } from "../../constants";
import ConfirmDialog from "~/components/ConfirmDialog";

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

            if (!resumeEntry) return;

            const data = JSON.parse(resumeEntry) as ResumeData;
            setResumeData(data);
            setSelectedVersionId(data.id); // Default to main resume

            // Initial load
            loadVersionAssets(data.resumePath, data.imagePath, data.feedback);
        }

        loadResume();
    }, [id]);

    const loadVersionAssets = async (rPath: string, iPath: string, fb: any) => {
        setFeedback(null); // Reset to show loading if needed, or keep old? Better to keep old until new loads.
        // Actually for files we need to await.

        const resumeBlob = await fs.read(rPath);
        if (resumeBlob) {
            const pdfBlob = new Blob([resumeBlob], { type: 'application/pdf' });
            setResumeUrl(URL.createObjectURL(pdfBlob));
        }

        const imageBlob = await fs.read(iPath);
        if (imageBlob) {
            setImageUrl(URL.createObjectURL(imageBlob));
        }

        setFeedback(fb);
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

            // 2. Convert to Image
            const imageFile = await convertPdfToImage(file);
            if (!imageFile.file) throw new Error("Failed to convert PDF to image");
            const uploadedImage = await fs.upload([imageFile.file]);

            if (!uploadedFile || !uploadedImage) throw new Error("Failed to upload files");

            // 3. Analyze
            const aiFeedback = await ai.feedback(
                uploadedFile.path,
                prepareInstructions({
                    jobTitle: resumeData.jobTitle,
                    jobDescription: resumeData.jobDescription
                })
            );

            if (!aiFeedback) throw new Error("Failed to analyze");

            const feedbackText = typeof aiFeedback.message.content === 'string'
                ? aiFeedback.message.content
                : aiFeedback.message.content[0].text;

            const parsedFeedback = JSON.parse(feedbackText);

            // 4. Save Version
            await addResumeVersion(resumeData.id, file, parsedFeedback, uploadedFile.path, uploadedImage.path);

            // 5. Refresh Data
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
            alert("Failed to upload new version");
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
                    <span className="text-gray-800 text-sm font-semibold">Back to Homepage</span>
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
            <div className="flex flex-row w-full max-lg:flex-col-reverse">
                <section className="feedback-section bg-[url('/images/bg-small.svg') bg-cover h-[100vh] sticky top-0 items-center justify-center">
                    {imageUrl && resumeUrl && (
                        <div className="animate-in fade-in duration-1000 gradient-border max-sm:m-0 h-[90%] max-wxl:h-fit w-fit">
                            <a href={resumeUrl} target="_blank" rel="noopener noreferrer">
                                <img
                                    src={imageUrl}
                                    className="w-full h-full object-contain rounded-2xl"
                                    title="resume"
                                />
                            </a>
                        </div>
                    )}
                </section>
                <section className="feedback-section">
                    <h2 className="text-4xl !text-black font-bold">Resume Review</h2>
                    {feedback ? (
                        <div className="flex flex-col gap-8 animate-in fade-in duration-1000">
                            <Summary feedback={feedback} />
                            <ATS score={feedback.ATS.score || 0} suggestions={feedback.ATS.tips || []} />
                            <Details feedback={feedback} />
                        </div>
                    ) : (
                        <img src="/images/resume-scan-2.gif" className="w-full" />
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
