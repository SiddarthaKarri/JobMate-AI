import { useState } from "react";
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
            case "Applied":
                return "bg-blue-100 text-blue-800";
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

    const formatDate = (dateString: string) => {
        return new Date(dateString).toLocaleDateString('en-US', {
            year: 'numeric',
            month: 'short',
            day: 'numeric'
        });
    };

    const getRelativeTime = (dateString: string) => {
        const date = new Date(dateString);
        const now = new Date();
        const diffTime = now.getTime() - date.getTime();
        const diffDays = Math.floor(diffTime / (1000 * 60 * 60 * 24));

        if (diffDays === 0) return 'Today';
        if (diffDays === 1) return 'Yesterday';
        if (diffDays < 7) return `${diffDays} days ago`;
        if (diffDays < 30) return `${Math.floor(diffDays / 7)} weeks ago`;
        if (diffDays < 365) return `${Math.floor(diffDays / 30)} months ago`;
        return `${Math.floor(diffDays / 365)} years ago`;
    };

    const handleDelete = () => {
        onDelete(job.id);
        setShowDeleteConfirm(false);
    };

    return (
        <motion.div
            layout
            initial={{ opacity: 0, scale: 0.9 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.9 }}
            whileHover={{ y: -2 }}
            draggable={true}
            onDragStart={(e: any) => {
                // We need to access the native event for dataTransfer
                e.dataTransfer.setData("text/plain", job.id);
                e.dataTransfer.effectAllowed = "move";
            }}
            className={`resume-card ${isCompact
                ? '!h-auto !w-full !min-h-0 p-4 gap-3 cursor-grab active:cursor-grabbing shadow-sm border border-gray-100 hover:shadow-md transition-shadow'
                : '!h-auto min-h-[250px] !w-full lg:!w-[48%] xl:!w-[32%] p-6 gap-6 hover:shadow-lg transition-all duration-300'}`}
        >
            <div className={`resume-card-header ${isCompact ? 'mb-2' : ''}`}>
                <div className="flex flex-col gap-1 flex-1">
                    <h3 className={`${isCompact ? 'text-lg' : 'text-xl'} font-semibold text-black line-clamp-1`}>{job.jobTitle}</h3>
                    <p className="text-dark-200 font-medium text-sm line-clamp-1">{job.company}</p>
                    {!isCompact && <p className="text-sm text-dark-200">{job.location}</p>}
                </div>
                {!isCompact && (
                    <div className="flex flex-col items-end gap-2">
                        <span className={`score-badge ${getStatusBadgeClass(job.status)}`}>
                            {job.status}
                        </span>
                        <p className="text-sm text-dark-200" title={formatDate(job.dateApplied)}>
                            Applied: {getRelativeTime(job.dateApplied)}
                        </p>
                    </div>
                )}
            </div>

            {!isCompact && (
                <div className="flex-1">
                    <h4 className="font-medium text-dark-200 mb-2">Job Description</h4>
                    <div className="bg-gray-50 rounded-lg p-3 max-h-32 overflow-y-auto">
                        <p className="text-sm text-dark-200 line-clamp-6">
                            {job.jobDescription.length > 200
                                ? `${job.jobDescription.substring(0, 200)}...`
                                : job.jobDescription
                            }
                        </p>
                    </div>
                </div>
            )}

            {isCompact && (
                <div className="flex items-center justify-between mt-2 text-xs text-gray-400">
                    <span>{getRelativeTime(job.dateApplied)}</span>
                    <button onClick={() => onEdit(job)} className="text-blue-500 hover:text-blue-700">Edit</button>
                </div>
            )}

            {!isCompact && (
                <div className="flex gap-2 pt-4">
                    <button
                        onClick={() => onEdit(job)}
                        className="flex-1 border border-gray-300 rounded-full px-4 py-2 hover:bg-gray-50 transition-colors text-sm font-medium"
                    >
                        Edit
                    </button>
                    <button
                        onClick={() => setShowDeleteConfirm(true)}
                        className="flex-1 border border-red-300 text-red-600 rounded-full px-4 py-2 hover:bg-red-50 transition-colors text-sm font-medium"
                    >
                        Delete
                    </button>
                </div>
            )}

            {showDeleteConfirm && (
                <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
                    <div className="bg-white rounded-2xl p-6 max-w-md mx-4 shadow-2xl">
                        <h3 className="text-lg font-semibold mb-4">Delete Job Application</h3>
                        <p className="text-dark-200 mb-6">
                            Are you sure you want to delete the application for <strong>{job.jobTitle}</strong>?
                        </p>
                        <div className="flex gap-3">
                            <button
                                onClick={handleDelete}
                                className="flex-1 bg-red-600 text-white rounded-full px-4 py-2 hover:bg-red-700 transition-colors"
                            >
                                Delete
                            </button>
                            <button
                                onClick={() => setShowDeleteConfirm(false)}
                                className="flex-1 border border-gray-300 rounded-full px-4 py-2 hover:bg-gray-50 transition-colors"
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