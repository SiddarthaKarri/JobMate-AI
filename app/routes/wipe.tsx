import { useEffect } from "react";
import { useAuthStore } from "~/lib/authStore";
import { useResumeStore } from "~/lib/resumeStore";

const WipeApp = () => {
    const { user, isAuthenticated, isLoading } = useAuthStore();
    const { resumes, loadResumes, deleteResume } = useResumeStore();

    useEffect(() => {
        loadResumes();
    }, [isAuthenticated]);

    const handleDelete = async () => {
        if (!confirm("Are you sure you want to delete all resume records?")) return;
        
        for (const resume of resumes) {
            await deleteResume(resume.id);
        }
        alert("All application resume data wiped successfully!");
        loadResumes();
    };

    if (isLoading) {
        return <div className="p-8">Loading...</div>;
    }

    return (
        <div className="p-8 max-w-xl mx-auto flex flex-col gap-6 bg-white border border-gray-100 rounded-2xl shadow-sm mt-12">
            <h1 className="text-2xl font-bold">Wipe Application Data</h1>
            <p className="text-sm text-gray-500 font-medium">
                Authenticated User: {isAuthenticated ? user?.email : "Guest Trial User"}
            </p>
            <div>
                <h3 className="text-xs font-bold text-gray-400 uppercase tracking-widest mb-2">Existing Resume Records ({resumes.length}):</h3>
                <div className="flex flex-col gap-2 max-h-40 overflow-y-auto">
                    {resumes.map((resume) => (
                        <div key={resume.id} className="text-xs font-semibold text-gray-700 p-2 bg-gray-50 rounded-lg">
                            {resume.fileName || "resume.pdf"} (ATS: {resume.feedback?.overallScore || 0})
                        </div>
                    ))}
                </div>
            </div>
            <div>
                <button
                    className="bg-red-500 hover:bg-red-600 text-white font-bold px-4 py-2.5 rounded-xl text-xs uppercase tracking-wider cursor-pointer"
                    onClick={handleDelete}
                >
                    Wipe All Data
                </button>
            </div>
        </div>
    );
};

export default WipeApp;
