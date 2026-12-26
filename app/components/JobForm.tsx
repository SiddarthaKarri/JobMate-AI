import { useState, useEffect } from "react";
import JobUrlImporter from "~/components/JobUrlImporter";
import type { ScrapedJobResponse } from "~/lib/api";

interface JobFormProps {
    job?: JobApplication;
    onSubmit: (data: JobFormData) => Promise<void>;
    onCancel: () => void;
    isLoading?: boolean;
}

const JobForm = ({ job, onSubmit, onCancel, isLoading = false }: JobFormProps) => {
    const [formData, setFormData] = useState<JobFormData>({
        jobTitle: "",
        company: "",
        location: "",
        dateApplied: new Date().toISOString().split("T")[0],
        status: "Saved",
        jobDescription: "",
        jobUrl: "",
        notes: "",
    });

    const [errors, setErrors] = useState<Partial<Record<keyof JobFormData, string>>>({});

    useEffect(() => {
        if (job) {
            setFormData({
                jobTitle: job.jobTitle,
                company: job.company,
                location: job.location,
                dateApplied: job.dateApplied,
                status: job.status,
                jobDescription: job.jobDescription,
                jobUrl: job.jobUrl || "",
                linkedResumeId: job.linkedResumeId,
                linkedResumeName: job.linkedResumeName,
                atsScore: job.atsScore,
                notes: job.notes || "",
            });
        }
    }, [job]);

    const handleJobImported = (data: ScrapedJobResponse) => {
        setFormData((prev) => ({
            ...prev,
            jobTitle: data.job_title || prev.jobTitle,
            company: data.company_name || prev.company,
            location: data.location || prev.location || "Remote / Not specified",
            jobDescription: data.job_description || prev.jobDescription,
            jobUrl: data.url || prev.jobUrl,
        }));
        setErrors({});
    };

    const validateForm = (): boolean => {
        const newErrors: Partial<Record<keyof JobFormData, string>> = {};
        if (!formData.jobTitle.trim()) newErrors.jobTitle = "Job title is required";
        if (!formData.company.trim()) newErrors.company = "Company is required";
        if (!formData.location.trim()) newErrors.location = "Location is required";
        if (!formData.dateApplied) newErrors.dateApplied = "Date is required";
        if (!formData.jobDescription.trim()) newErrors.jobDescription = "Job description is required";
        setErrors(newErrors);
        return Object.keys(newErrors).length === 0;
    };

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!validateForm()) return;
        await onSubmit(formData);
    };

    const handleChange = (field: keyof JobFormData, value: string) => {
        setFormData((prev) => ({ ...prev, [field]: value }));
        if (errors[field]) {
            setErrors((prev) => ({ ...prev, [field]: undefined }));
        }
    };

    const inputCls =
        "w-full px-3.5 py-2.5 rounded-xl border border-gray-200 bg-white text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 !shadow-none";

    return (
        <div className="bg-white border border-gray-200 rounded-2xl p-6 shadow-sm w-full max-w-2xl">
            <form onSubmit={handleSubmit} className="flex flex-col gap-4 w-full">
                <h2 className="text-2xl font-bold text-gray-900">
                    {job ? "Edit Job Application" : "Add New Job Application"}
                </h2>

                <JobUrlImporter initialUrl={formData.jobUrl} onImported={handleJobImported} compact />

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 w-full">
                    <div className="form-div">
                        <label htmlFor="jobTitle" className="text-xs font-bold uppercase tracking-wider text-gray-600">Job Title *</label>
                        <input
                            id="jobTitle"
                            type="text"
                            value={formData.jobTitle}
                            onChange={(e) => handleChange("jobTitle", e.target.value)}
                            placeholder="e.g. Software Engineer"
                            className={`${inputCls} ${errors.jobTitle ? "border-rose-400" : ""}`}
                        />
                        {errors.jobTitle && <span className="text-rose-600 text-xs">{errors.jobTitle}</span>}
                    </div>

                    <div className="form-div">
                        <label htmlFor="company" className="text-xs font-bold uppercase tracking-wider text-gray-600">Company *</label>
                        <input
                            id="company"
                            type="text"
                            value={formData.company}
                            onChange={(e) => handleChange("company", e.target.value)}
                            placeholder="e.g. Stripe"
                            className={`${inputCls} ${errors.company ? "border-rose-400" : ""}`}
                        />
                        {errors.company && <span className="text-rose-600 text-xs">{errors.company}</span>}
                    </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 w-full">
                    <div className="form-div">
                        <label htmlFor="location" className="text-xs font-bold uppercase tracking-wider text-gray-600">Location *</label>
                        <input
                            id="location"
                            type="text"
                            value={formData.location}
                            onChange={(e) => handleChange("location", e.target.value)}
                            placeholder="Bengaluru / Remote"
                            className={`${inputCls} ${errors.location ? "border-rose-400" : ""}`}
                        />
                        {errors.location && <span className="text-rose-600 text-xs">{errors.location}</span>}
                    </div>

                    <div className="form-div">
                        <label htmlFor="dateApplied" className="text-xs font-bold uppercase tracking-wider text-gray-600">Date *</label>
                        <input
                            id="dateApplied"
                            type="date"
                            value={formData.dateApplied}
                            onChange={(e) => handleChange("dateApplied", e.target.value)}
                            className={inputCls}
                        />
                    </div>

                    <div className="form-div">
                        <label htmlFor="status" className="text-xs font-bold uppercase tracking-wider text-gray-600">Status</label>
                        <select
                            id="status"
                            value={formData.status}
                            onChange={(e) => handleChange("status", e.target.value as JobStatus)}
                            className={inputCls}
                        >
                            <option value="Saved">Saved</option>
                            <option value="Applied">Applied</option>
                            <option value="OA">Online Assessment</option>
                            <option value="Interviewing">Interviewing</option>
                            <option value="Accepted">Offer / Accepted</option>
                            <option value="Rejected">Rejected</option>
                        </select>
                    </div>
                </div>

                <div className="form-div">
                    <label htmlFor="jobUrl" className="text-xs font-bold uppercase tracking-wider text-gray-600">Job Link (optional)</label>
                    <input
                        id="jobUrl"
                        type="url"
                        value={formData.jobUrl}
                        onChange={(e) => handleChange("jobUrl", e.target.value)}
                        placeholder="https://..."
                        className={inputCls}
                    />
                </div>

                <div className="form-div">
                    <label htmlFor="jobDescription" className="text-xs font-bold uppercase tracking-wider text-gray-600">Job Description *</label>
                    <textarea
                        id="jobDescription"
                        value={formData.jobDescription}
                        onChange={(e) => handleChange("jobDescription", e.target.value)}
                        placeholder="Paste the job description here..."
                        rows={5}
                        className={`${inputCls} resize-y ${errors.jobDescription ? "border-rose-400" : ""}`}
                    />
                    {errors.jobDescription && <span className="text-rose-600 text-xs">{errors.jobDescription}</span>}
                </div>

                <div className="form-div">
                    <label htmlFor="notes" className="text-xs font-bold uppercase tracking-wider text-gray-600">Notes (optional)</label>
                    <textarea
                        id="notes"
                        value={formData.notes}
                        onChange={(e) => handleChange("notes", e.target.value)}
                        placeholder="Referral contact, follow-up reminder, OA deadline..."
                        rows={2}
                        className={`${inputCls} resize-y`}
                    />
                </div>

                <div className="flex gap-3 pt-2 w-full">
                    <button
                        type="submit"
                        disabled={isLoading}
                        className="primary-button flex-1 py-2.5 font-semibold text-sm disabled:opacity-50"
                    >
                        {isLoading ? "Saving..." : job ? "Update Job" : "Save Job"}
                    </button>
                    <button
                        type="button"
                        onClick={onCancel}
                        disabled={isLoading}
                        className="border border-gray-300 rounded-full px-6 py-2.5 hover:bg-gray-50 transition-colors flex-1 text-sm font-semibold disabled:opacity-50 cursor-pointer"
                    >
                        Cancel
                    </button>
                </div>
            </form>
        </div>
    );
};

export default JobForm;
