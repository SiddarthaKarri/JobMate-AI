import { useState } from "react";
import { Link } from "react-router";
import { motion } from "framer-motion";

interface JobCardProps {
    job: JobApplication;
    onEdit: (job: JobApplication) => void;
    onDelete: (id: string) => void;
    isCompact?: boolean;
}

const JobCard = ({ job, onEdit, onDelete, isCompact = false }: JobCardProps) => {
    const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);

    const getStatusBadgeClass = (status: JobApplication["status"]) => {
        switch (status) {
            case "Saved":
                return "bg-gray-100 text-gray-700";
            case "Applied":
                return "bg-blue-100 text-blue-800";
            case "OA":
                return "bg-purple-100 text-purple-800";
            case "Interviewing":
                return "bg-badge-yellow text-badge-yellow-text";
            case "Accepted":
                return "bg-badge-green text-badge-green-text";
            case "Rejected":
                return "bg-badge-red text-badge-red-text";
            default:
                return "bg-gray-100 text-gray-800";
        }
    };

    const getScoreClass = (score: number) =>
        score >= 75
            ? "bg-emerald-50 text-emerald-700 border-emerald-200"
            : score >= 50
            ? "bg-amber-50 text-amber-700 border-amber-200"
            : "bg-rose-50 text-rose-700 border-rose-200";

    const getRelativeTime = (dateString: string) => {
        const date = new Date(dateString);
        const now = new Date();
        const diffDays = Math.floor((now.getTime() - date.getTime()) / (1000 * 60 * 60 * 24));
        if (diffDays <= 0) return "Today";
        if (diffDays === 1) return "Yesterday";
        if (diffDays < 7) return `${diffDays}d ago`;
        if (diffDays < 30) return `${Math.floor(diffDays / 7)}w ago`;
        return `${Math.floor(diffDays / 30)}mo ago`;
    };

    const analyzeLink = `/upload?company=${encodeURIComponent(job.company)}&title=${encodeURIComponent(job.jobTitle)}&url=${encodeURIComponent(job.jobUrl || "")}&jobId=${encodeURIComponent(job.id)}`;

    return (
        <motion.div
            layout
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.95 }}
            draggable={true}
            onDragStart={(e: any) => {
                e.dataTransfer.setData("text/plain", job.id);
                e.dataTransfer.effectAllowed = "move";
            }}
            className={`bg-white border border-gray-200 rounded-2xl flex flex-col ${
                isCompact
                    ? "w-full p-4 gap-2 cursor-grab active:cursor-grabbing shadow-sm hover:shadow-md transition-shadow"
                    : "w-full lg:w-[48%] xl:w-[32%] p-5 gap-4 shadow-sm hover:shadow-md transition-shadow"
            }`}
        >
            <div className="flex items-start justify-between gap-2">
                <div className="min-w-0 flex-1">
                    <h3 className={`${isCompact ? "text-sm" : "text-lg"} font-bold text-gray-900 truncate`}>
                        {job.jobTitle}
                    </h3>
                    <p className="text-dark-200 font-medium text-xs truncate">{job.company}</p>
                    {!isCompact && <p className="text-xs text-gray-500 mt-0.5">{job.location}</p>}
                </div>

                <div className="flex flex-col items-end gap-1.5 shrink-0">
                    {!isCompact && (
                        <span className={`px-2.5 py-0.5 rounded-full text-xs font-semibold ${getStatusBadgeClass(job.status)}`}>
                            {job.status}
                        </span>
                    )}
                    {typeof job.atsScore === "number" && (
                        <span className={`px-2 py-0.5 rounded-full border text-[11px] font-bold tabular-nums ${getScoreClass(job.atsScore)}`}>
                            ATS {job.atsScore}
                        </span>
                    )}
                </div>
            </div>

            {!isCompact && (
                <>
                    <div className="bg-gray-50 rounded-xl p-3 max-h-28 overflow-y-auto border border-gray-100">
                        <p className="text-xs text-gray-600 leading-relaxed line-clamp-4">
                            {job.jobDescription}
                        </p>
                    </div>

                    {job.notes && (
                        <p className="text-xs text-indigo-700 bg-indigo-50/70 border border-indigo-100 rounded-lg px-2.5 py-1.5">
                            {job.notes}
                        </p>
                    )}

                    <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-gray-500">
                        <span>{getRelativeTime(job.dateApplied)}</span>
                        <div className="flex items-center gap-3">
                            {job.jobUrl && (
                                <a
                                    href={job.jobUrl}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="text-indigo-600 hover:underline font-medium"
                                >
                                    Job Link ↗
                                </a>
                            )}
                            {job.linkedResumeName && (
                                <span className="truncate max-w-[120px]" title={job.linkedResumeName}>
                                    {job.linkedResumeName}
                                </span>
                            )}
                        </div>
                    </div>

                    <div className="flex flex-wrap gap-2 pt-2 border-t border-gray-100">
                        {job.linkedResumeId ? (
                            <Link
                                to={`/resume/${job.linkedResumeId}`}
                                className="flex-1 text-center bg-gray-900 text-white rounded-full px-3 py-1.5 text-xs font-semibold hover:bg-gray-800 transition-colors"
                            >
                                View Report
                            </Link>
                        ) : (
                            <Link
                                to={analyzeLink}
                                className="flex-1 text-center bg-gray-900 text-white rounded-full px-3 py-1.5 text-xs font-semibold hover:bg-gray-800 transition-colors"
                            >
                                Match Resume
                            </Link>
                        )}
                        <button
                            onClick={() => onEdit(job)}
                            className="border border-gray-300 rounded-full px-3.5 py-1.5 hover:bg-gray-50 transition-colors text-xs font-semibold cursor-pointer"
                        >
                            Edit
                        </button>
                        <button
                            onClick={() => setShowDeleteConfirm(true)}
                            className="border border-rose-200 text-rose-600 rounded-full px-3.5 py-1.5 hover:bg-rose-50 transition-colors text-xs font-semibold cursor-pointer"
                        >
                            Delete
                        </button>
                    </div>
                </>
            )}

            {isCompact && (
                <div className="flex items-center justify-between text-[11px] text-gray-500 pt-1">
                    <span>{getRelativeTime(job.dateApplied)}</span>
                    <div className="flex items-center gap-2">
                        {job.linkedResumeId ? (
                            <Link to={`/resume/${job.linkedResumeId}`} className="text-indigo-600 font-semibold hover:underline">
                                Report
                            </Link>
                        ) : (
                            <Link to={analyzeLink} className="text-indigo-600 font-semibold hover:underline">
                                Match
                            </Link>
                        )}
                        <button onClick={() => onEdit(job)} className="text-gray-600 hover:text-gray-900 font-medium cursor-pointer">
                            Edit
                        </button>
                    </div>
                </div>
            )}

            {showDeleteConfirm && (
                <div className="fixed inset-0 bg-black/40 flex items-center justify-center z-50">
                    <div className="bg-white rounded-2xl p-6 max-w-md mx-4 shadow-2xl border border-gray-100">
                        <h3 className="text-lg font-bold mb-2">Delete Job Application</h3>
                        <p className="text-sm text-gray-600 mb-5">
                            Delete <strong>{job.jobTitle}</strong> at <strong>{job.company}</strong>?
                        </p>
                        <div className="flex gap-3">
                            <button
                                onClick={() => {
                                    onDelete(job.id);
                                    setShowDeleteConfirm(false);
                                }}
                                className="flex-1 bg-rose-600 text-white rounded-full px-4 py-2 text-sm font-semibold hover:bg-rose-700 cursor-pointer"
                            >
                                Delete
                            </button>
                            <button
                                onClick={() => setShowDeleteConfirm(false)}
                                className="flex-1 border border-gray-300 rounded-full px-4 py-2 text-sm font-semibold hover:bg-gray-50 cursor-pointer"
                            >
                                Cancel
                            </button>
                        </div>
                    </div>
                </div>
            )}
        </motion.div>
    );
};

export default JobCard;
