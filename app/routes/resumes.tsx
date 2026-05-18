import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router";
import Navbar from "~/components/Navbar";
import { useResumeStore } from "~/lib/resumeStore";
import { useAuthStore } from "~/lib/authStore";
import { getGuestAssets } from "~/lib/indexedDb";

const ResumeThumbnail = ({ id, imageUrl }: { id: string; imageUrl?: string }) => {
    const [thumbUrl, setThumbUrl] = useState("");

    useEffect(() => {
        const load = async () => {
            if (imageUrl) {
                setThumbUrl(imageUrl);
                return;
            }
            const assets = await getGuestAssets(id);
            if (assets) {
                setThumbUrl(URL.createObjectURL(assets.pngBlob));
            }
        };
        load();
    }, [id, imageUrl]);

    if (thumbUrl) {
        return (
            <img
                src={thumbUrl}
                alt="Resume visual preview"
                className="w-full h-full object-cover object-top opacity-90 group-hover:opacity-100 transition-opacity duration-300"
            />
        );
    }

    return (
        <div className="w-full h-full flex items-center justify-center text-gray-300 bg-gray-50">
            <svg className="w-16 h-16" fill="currentColor" viewBox="0 0 24 24">
                <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
                <path d="M14 2v6h6" />
                <path d="M16 13H8" />
                <path d="M16 17H8" />
                <path d="M10 9H8" />
            </svg>
        </div>
    );
};

export function meta() {
    return [
        { title: "My Resumes - JobMate AI" },
        { name: "description", content: "Manage your uploaded resumes" },
    ];
}

export default function Resumes() {
    const { resumes, isLoading, error, loadResumes, deleteResume } = useResumeStore();
    const { isAuthenticated } = useAuthStore();
    const navigate = useNavigate();

    useEffect(() => {
        loadResumes();
    }, [isAuthenticated, loadResumes]);

    const handleDelete = async (e: React.MouseEvent, id: string) => {
        e.preventDefault(); 
        e.stopPropagation();

        if (confirm("Are you sure you want to delete this resume? This cannot be undone.")) {
            await deleteResume(id);
        }
    };

    return (
        <main className="bg-[url('/images/bg-main.svg')] bg-cover min-h-screen flex flex-col pb-12">
            <Navbar />

            <section className="container mx-auto px-6 py-12 flex-1 relative z-10 w-full max-w-[1850px]">
                <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-6 mb-12 animate-in slide-in-from-top-4 duration-500">
                    <div>
                        <h1 className="text-4xl font-bold bg-clip-text text-transparent bg-gradient-to-r from-blue-600 to-purple-600 mb-2">
                            My Resumes
                        </h1>
                        <p className="text-gray-600 text-lg font-medium">
                            Manage your uploaded resumes and match targets.
                        </p>
                    </div>
                    <Link to="/upload" className="primary-button group font-bold">
                        <span>Analyze New Resume</span>
                        <svg className="w-5 h-5 group-hover:translate-x-1 transition-transform" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
                        </svg>
                    </Link>
                </div>

                {error && (
                    <div className="bg-red-50 border border-red-200 text-red-700 px-4 py-3 rounded-xl mb-8 font-semibold">
                        {error}
                    </div>
                )}

                {isLoading ? (
                    <div className="flex flex-col items-center justify-center py-20">
                        <img src="/images/resume-scan-2.gif" className="w-[200px]" alt="Loading..." />
                        <p className="text-gray-500 mt-4 font-bold animate-pulse">Loading your resumes...</p>
                    </div>
                ) : resumes.length === 0 ? (
                    <div className="flex flex-col items-center justify-center py-20 text-center bg-white/50 backdrop-blur-sm rounded-3xl border border-white/20 shadow-xl max-w-xl mx-auto animate-in zoom-in-95 duration-500">
                        <div className="text-6xl mb-6">📄</div>
                        <h3 className="text-2xl font-extrabold text-gray-800 mb-2">No Resumes Found</h3>
                        <p className="text-gray-500 max-w-sm mb-8 font-medium">
                            Upload your first resume to get AI-powered feedback and target-matching ATS scores!
                        </p>
                        <Link to="/upload" className="primary-button font-bold text-sm px-6 py-3">
                            Upload Resume
                        </Link>
                    </div>
                ) : (
                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6 animate-in fade-in duration-500">
                        {resumes.map((resume) => (
                            <div
                                key={resume.id}
                                onClick={() => navigate(`/resume/${resume.id}`)}
                                className="group relative bg-white/75 backdrop-blur-md rounded-2xl border border-gray-100 shadow-md hover:shadow-xl hover:border-gray-200 transition-all duration-300 overflow-hidden flex flex-col h-full hover:-translate-y-1 cursor-pointer"
                            >
                                {/* Thumbnail Visual */}
                                <div className="h-52 bg-gray-50 overflow-hidden relative border-b border-gray-100">
                                    <ResumeThumbnail id={resume.id} imageUrl={resume.imageUrl} />

                                    {/* ATS Score Circular Badge */}
                                    {resume.feedback?.overallScore !== undefined && (
                                        <div className="absolute top-3 right-3 bg-black/80 backdrop-blur-md text-white text-xs font-extrabold px-3 py-1.5 rounded-full border border-white/10 shadow-sm">
                                            ATS: {resume.feedback.overallScore}/100
                                        </div>
                                    )}
                                </div>

                                {/* Content Details */}
                                <div className="p-5 flex-1 flex flex-col">
                                    <div className="mb-auto">
                                        <h3 className="font-extrabold text-gray-900 border-l-4 border-blue-500 pl-3 mb-1 line-clamp-1 text-base">
                                            {resume.jobTitle || "General Submission"}
                                        </h3>
                                        <p className="text-gray-500 text-xs font-semibold pl-3 mb-4 line-clamp-1">
                                            {resume.companyName || "No Target Company"}
                                        </p>
                                    </div>

                                    <div className="flex items-center justify-between pt-4 border-t border-gray-100 mt-2">
                                        <span className="text-xs text-blue-600 font-extrabold bg-blue-50 px-2.5 py-1 rounded-md uppercase tracking-wider">
                                            View Audit
                                        </span>

                                        <button
                                            type="button"
                                            onClick={(e) => handleDelete(e, resume.id)}
                                            className="text-gray-400 hover:text-red-500 hover:bg-red-50 p-2 rounded-full transition-all z-20 cursor-pointer"
                                            title="Delete Resume"
                                        >
                                            <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                                            </svg>
                                        </button>
                                    </div>
                                </div>
                            </div>
                        ))}
                    </div>
                )}
            </section>
        </main>
    );
}
