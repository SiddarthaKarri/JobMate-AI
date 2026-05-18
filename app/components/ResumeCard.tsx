import { useNavigate } from "react-router";
import ScoreCircle from "~/components/ScoreCircle";
import { useState } from "react";
import { useResumeStore, type ResumeData } from "~/lib/resumeStore";
import ConfirmDialog from "./ConfirmDialog";
import { useAuthStore } from "~/lib/authStore";
import { getGuestAssets } from "~/lib/indexedDb";
import { useEffect } from "react";

const ResumeCard = ({ resume }: { resume: ResumeData }) => {
    const navigate = useNavigate();
    const { isAuthenticated } = useAuthStore();
    const { deleteResume, loadResumes } = useResumeStore();
    const [resumeUrl, setResumeUrl] = useState("");
    const [showDeleteDialog, setShowDeleteDialog] = useState(false);
    const [isDeleting, setIsDeleting] = useState(false);

    const { id, companyName, jobTitle, feedback, imageUrl } = resume;

    // Load image from IndexedDB fallback if local storage url is not seeded
    useEffect(() => {
        const loadPreview = async () => {
            if (imageUrl) {
                setResumeUrl(imageUrl);
                return;
            }

            // Read visual preview from IndexedDB cache for both guest and authenticated users
            const assets = await getGuestAssets(id);
            if (assets) {
                setResumeUrl(URL.createObjectURL(assets.pngBlob));
            }
        };
        loadPreview();
    }, [id, imageUrl]);

    const handleDeleteClick = (e: React.MouseEvent) => {
        e.preventDefault();
        e.stopPropagation();
        setShowDeleteDialog(true);
    };

    const handleConfirmDelete = async () => {
        setIsDeleting(true);
        try {
            await deleteResume(id);
            await loadResumes();
        } catch (error) {
            console.error("Delete failed:", error);
        } finally {
            setShowDeleteDialog(false);
            setIsDeleting(false);
        }
    };

    return (
        <>
            <div className="resume-card animate-in fade-in duration-500 relative group cursor-pointer">
                <button
                    type="button"
                    onClick={handleDeleteClick}
                    disabled={isDeleting}
                    className="absolute top-2 right-2 bg-white/90 hover:bg-red-50 text-gray-400 hover:text-red-500 p-2 rounded-full opacity-0 group-hover:opacity-100 transition-all z-20 shadow-sm disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
                    title="Delete Resume"
                >
                    <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                    </svg>
                </button>
                <div 
                    onClick={() => navigate(`/resume/${id}`)}
                    className="w-full h-full z-10"
                >
                    <div className="resume-card-header">
                        <div className="flex flex-col gap-2">
                            {companyName && <h2 className="!text-black font-bold break-words">{companyName}</h2>}
                            {jobTitle && <h3 className="text-lg break-words text-gray-500">{jobTitle}</h3>}
                            {!companyName && !jobTitle && <h2 className="!text-black font-bold">Resume</h2>}
                        </div>
                        <div className="flex-shrink-0">
                            <ScoreCircle score={feedback?.overallScore || 0} />
                        </div>
                    </div>
                    {resumeUrl && (
                        <div className="gradient-border animate-in fade-in duration-500">
                            <div className="w-full h-full">
                                <img
                                    src={resumeUrl}
                                    alt="resume"
                                    className="w-full h-[350px] max-sm:h-[200px] object-cover object-top"
                                />
                            </div>
                        </div>
                    )}
                </div>
            </div>

            <ConfirmDialog
                isOpen={showDeleteDialog}
                title="Delete Resume"
                message="Are you sure you want to delete this resume? This action cannot be undone."
                onConfirm={handleConfirmDelete}
                onCancel={() => setShowDeleteDialog(false)}
            />
        </>
    );
};

export default ResumeCard;
