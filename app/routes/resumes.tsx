import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router";
import Navbar from "~/components/Navbar";
import { useResumeStore, type ResumeData } from "~/lib/resumeStore";
import { usePuterStore } from "~/lib/puter";

export function meta() {
    return [
        { title: "My Resumes - JobMate AI" },
        { name: "description", content: "Manage your uploaded resumes" },
    ];
}

export default function Resumes() {
    const { resumes, isLoading, error, loadResumes, deleteResume } = useResumeStore();
    const { fs, puterReady } = usePuterStore();
    const navigate = useNavigate();

    // We need to resolve image blobs for thumbnails
    const [thumbnails, setThumbnails] = useState<Record<string, string>>({});

    useEffect(() => {
        if (puterReady) {
            loadResumes();
        }
    }, [puterReady, loadResumes]);

    // Load thumbnails when resumes are loaded
    useEffect(() => {
        const loadImages = async () => {
            const newThumbnails: Record<string, string> = {};

            for (const resume of resumes) {
                if (resume.imagePath && !thumbnails[resume.id]) {
                    try {
                        const blob = await fs.read(resume.imagePath);
                        if (blob) {
                            newThumbnails[resume.id] = URL.createObjectURL(blob);
                        }
                    } catch (e) {
                        console.error("Failed to load thumbnail for", resume.id);
                    }
                }
            }

            if (Object.keys(newThumbnails).length > 0) {
                setThumbnails(prev => ({ ...prev, ...newThumbnails }));
            }
        };

        if (resumes.length > 0) {
            loadImages();
        }
    }, [resumes, fs]);

    const handleDelete = async (e: React.MouseEvent, id: string) => {
        e.preventDefault(); // Prevent navigation if clicking card
        e.stopPropagation();

        if (confirm("Are you sure you want to delete this resume? This cannot be undone.")) {
            await deleteResume(id);
        }
    };

    return (
        <main className="bg-[url('/images/bg-main.svg')] bg-cover min-h-screen flex flex-col">
            <Navbar />

            <section className="container mx-auto px-6 py-12 flex-1 relative z-10 w-full max-w-[1850px]">
                <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-6 mb-12">
                    <div>
                        <h1 className="text-4xl font-bold bg-clip-text text-transparent bg-gradient-to-r from-blue-600 to-purple-600 mb-2">
                            My Resumes
                        </h1>
                        <p className="text-gray-600 text-lg">
                            Manage your uploaded resumes and analyses.
                        </p>
                    </div>
                    <Link to="/upload" className="primary-button group">
                        <span>Analyze New Resume</span>
                        <svg className="w-5 h-5 group-hover:translate-x-1 transition-transform" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
                        </svg>
                    </Link>
                </div>

                {error && (
                    <div className="bg-red-50 border border-red-200 text-red-700 px-4 py-3 rounded-xl mb-8">
                        {error}
                    </div>
                )}

                {isLoading ? (
                    <div className="flex flex-col items-center justify-center py-20">
                        <img src="/images/resume-scan-2.gif" className="w-[200px]" alt="Loading..." />
                        <p className="text-gray-500 mt-4 animate-pulse">Loading your resumes...</p>
                    </div>
                ) : resumes.length === 0 ? (
                    <div className="flex flex-col items-center justify-center py-20 text-center bg-white/50 backdrop-blur-sm rounded-3xl border border-white/20 shadow-xl">
                        <div className="text-6xl mb-6">📄</div>
                        <h3 className="text-2xl font-bold text-gray-800 mb-2">No resumes found</h3>
                        <p className="text-gray-500 max-w-md mb-8">
                            Upload your first resume to get AI-powered feedback and improve your job chances.
                        </p>
                        <Link to="/upload" className="primary-button">
                            Upload Resume
                        </Link>
                    </div>
                ) : (
                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
                        {resumes.map((resume) => (
                            <div
                                key={resume.id}
                                onClick={() => navigate(`/resume/${resume.id}`)}
                                className="group relative bg-white/70 backdrop-blur-md rounded-2xl border border-white/20 shadow-lg hover:shadow-xl transition-all duration-300 overflow-hidden flex flex-col h-full hover:-translate-y-1 cursor-pointer"
                            >
                                {/* Thumbnail */}
                                <div className="h-48 bg-gray-100 overflow-hidden relative">
                                    {thumbnails[resume.id] ? (
                                        <img
                                            src={thumbnails[resume.id]}
                                            alt="Resume Thumbnail"
                                            className="w-full h-full object-cover object-top opacity-90 group-hover:opacity-100 transition-opacity"
                                        />
                                    ) : (
                                        <div className="w-full h-full flex items-center justify-center text-gray-300">
                                            <svg className="w-16 h-16" fill="currentColor" viewBox="0 0 24 24"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"></path><path d="M14 2v6h6"></path><path d="M16 13H8"></path><path d="M16 17H8"></path><path d="M10 9H8"></path></svg>
                                        </div>
                                    )}

                                    {/* Score Badge (if exists) */}
                                    {resume.feedback?.ATS?.score && (
                                        <div className="absolute top-3 right-3 bg-black/70 backdrop-blur-md text-white text-sm font-bold px-3 py-1 rounded-full border border-white/20">
                                            {resume.feedback.ATS.score}/100
                                        </div>
                                    )}
                                </div>

                                {/* Content */}
                                <div className="p-5 flex-1 flex flex-col">
                                    <div className="mb-auto">
                                        <h3 className="font-bold text-gray-900 border-l-4 border-blue-500 pl-3 mb-2 line-clamp-1">
                                            {resume.jobTitle || "Untitled Position"}
                                        </h3>
                                        <p className="text-gray-500 text-sm pl-3 mb-4 line-clamp-1">
                                            {resume.companyName || "Unknown Company"}
                                        </p>
                                    </div>

                                    <div className="flex items-center justify-between pt-4 border-t border-gray-100 mt-2">
                                        <span className="text-xs text-blue-600 font-medium bg-blue-50 px-2 py-1 rounded-md">
                                            View Analysis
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
