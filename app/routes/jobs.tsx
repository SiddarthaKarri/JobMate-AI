import { useEffect, useState } from "react";
import type { Route } from "./+types/jobs";
import Navbar from "~/components/Navbar";
import JobCard from "~/components/JobCard";
import JobForm from "~/components/JobForm";
import { useJobStore } from "~/lib/jobStore";

export function meta({ }: Route.MetaArgs) {
    return [
        { title: "Jobs - AI Analyzer" },
        { name: "description", content: "Manage your job applications" },
    ];
}

export default function Jobs() {
    const { jobs, isLoading, error, loadJobs, addJob, updateJob, deleteJob, clearError } = useJobStore();

    const [showForm, setShowForm] = useState(false);
    const [editingJob, setEditingJob] = useState<JobApplication | null>(null);
    const [sortBy, setSortBy] = useState<"date" | "status">("date");
    const [viewMode, setViewMode] = useState<"list" | "board">("list");

    useEffect(() => {
        loadJobs();
    }, []);

    const handleAddJob = async (jobData: JobFormData) => {
        await addJob(jobData);
        setShowForm(false);
    };

    const handleUpdateJob = async (jobData: JobFormData) => {
        if (editingJob) {
            await updateJob(editingJob.id, jobData);
            setEditingJob(null);
            setShowForm(false);
        }
    };

    const handleEditJob = (job: JobApplication) => {
        setEditingJob(job);
        setShowForm(true);
    };

    const handleDeleteJob = async (id: string) => {
        await deleteJob(id);
    };

    const handleCancelForm = () => {
        setShowForm(false);
        setEditingJob(null);
    };

    const sortedJobs = [...jobs].sort((a, b) => {
        if (sortBy === "date") {
            return new Date(b.dateApplied).getTime() - new Date(a.dateApplied).getTime();
        } else {
            const statusOrder: Record<JobApplication['status'], number> = {
                "Interviewing": 0,
                "OA": 1,
                "Applied": 2,
                "Saved": 3,
                "Accepted": 4,
                "Rejected": 5,
            };
            return statusOrder[a.status] - statusOrder[b.status];
        }
    });

    const getJobStats = () => {
        const total = jobs.length;
        const saved = jobs.filter((job: JobApplication) => job.status === "Saved").length;
        const applied = jobs.filter((job: JobApplication) => job.status === "Applied").length;
        const oa = jobs.filter((job: JobApplication) => job.status === "OA").length;
        const interviewing = jobs.filter((job: JobApplication) => job.status === "Interviewing").length;
        const accepted = jobs.filter((job: JobApplication) => job.status === "Accepted").length;
        const rejected = jobs.filter((job: JobApplication) => job.status === "Rejected").length;

        return { total, saved, applied, oa, interviewing, accepted, rejected };
    };

    const stats = getJobStats();

    return (
        <main className="bg-[url('/images/bg-main.svg')] bg-cover min-h-screen">
            <Navbar />

            <section className="main-section">
                {error && (
                    <div className="bg-red-50 border border-red-200 rounded-lg p-4 mb-6 max-w-4xl">
                        <p className="text-red-800">{error}</p>
                        <button
                            onClick={clearError}
                            className="text-red-600 underline text-sm mt-2"
                        >
                            Dismiss
                        </button>
                    </div>
                )}

                {!showForm && (
                    <>
                        <div className="page-heading py-16">
                            <h1>Job Applications</h1>
                            <h2>Track and manage your job applications in one place</h2>
                        </div>

                        {/* Stats Dashboard */}
                        {jobs.length > 0 && (
                            <div className="w-full max-w-4xl mb-8">
                                <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-6 gap-3">
                                    <div className="bg-white border border-gray-100 rounded-2xl p-4 text-center shadow-sm">
                                        <div className="text-2xl font-bold text-gradient tabular-nums">{stats.total}</div>
                                        <div className="text-xs font-medium text-dark-200">Total</div>
                                    </div>
                                    <div className="bg-white border border-gray-100 rounded-2xl p-4 text-center shadow-sm">
                                        <div className="text-2xl font-bold text-gray-700 tabular-nums">{stats.saved}</div>
                                        <div className="text-xs font-medium text-dark-200">Saved</div>
                                    </div>
                                    <div className="bg-white border border-gray-100 rounded-2xl p-4 text-center shadow-sm">
                                        <div className="text-2xl font-bold text-blue-600 tabular-nums">{stats.applied}</div>
                                        <div className="text-xs font-medium text-dark-200">Applied</div>
                                    </div>
                                    <div className="bg-white border border-gray-100 rounded-2xl p-4 text-center shadow-sm">
                                        <div className="text-2xl font-bold text-purple-600 tabular-nums">{stats.oa}</div>
                                        <div className="text-xs font-medium text-dark-200">OA</div>
                                    </div>
                                    <div className="bg-white border border-gray-100 rounded-2xl p-4 text-center shadow-sm">
                                        <div className="text-2xl font-bold text-badge-yellow-text tabular-nums">{stats.interviewing}</div>
                                        <div className="text-xs font-medium text-dark-200">Interviewing</div>
                                    </div>
                                    <div className="bg-white border border-gray-100 rounded-2xl p-4 text-center shadow-sm">
                                        <div className="text-2xl font-bold text-badge-green-text tabular-nums">{stats.accepted}</div>
                                        <div className="text-xs font-medium text-dark-200">Accepted</div>
                                    </div>
                                </div>
                            </div>
                        )}

                        {/* Controls */}
                        <div className="flex justify-between items-center w-full max-w-[1850px] mb-6 max-md:flex-col max-md:gap-4">
                            <div className="flex items-center gap-4 max-md:flex-col max-md:w-full">
                                <button
                                    onClick={() => setShowForm(true)}
                                    className="primary-button w-fit max-md:w-full"
                                >
                                    Add New Job
                                </button>

                                {jobs.length > 0 && (
                                    <div className="bg-gray-100 p-1 rounded-lg flex items-center">
                                        <button
                                            onClick={() => setViewMode("list")}
                                            className={`px-3 py-1.5 rounded-md text-sm font-medium transition-all ${viewMode === "list" ? "bg-white text-blue-600 shadow-sm" : "text-gray-500 hover:text-gray-900"}`}
                                        >
                                            <div className="flex items-center gap-2">
                                                <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 6h16M4 12h16M4 18h16" /></svg>
                                                List
                                            </div>
                                        </button>
                                        <button
                                            onClick={() => setViewMode("board")}
                                            className={`px-3 py-1.5 rounded-md text-sm font-medium transition-all ${viewMode === "board" ? "bg-white text-blue-600 shadow-sm" : "text-gray-500 hover:text-gray-900"}`}
                                        >
                                            <div className="flex items-center gap-2">
                                                <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 11H5m14 0a2 2 0 012 2v6a2 2 0 01-2 2H5a2 2 0 01-2-2v-6a2 2 0 012-2m14 0V9a2 2 0 00-2-2M5 11V9a2 2 0 012-2m0 0V5a2 2 0 012-2h6a2 2 0 012 2v2M7 7h10" /></svg>
                                                Board
                                            </div>
                                        </button>
                                    </div>
                                )}

                                {viewMode === "list" && jobs.length > 1 && (
                                    <div className="flex items-center gap-2">
                                        <label className="text-sm text-dark-200">Sort by:</label>
                                        <select
                                            value={sortBy}
                                            onChange={(e) => setSortBy(e.target.value as "date" | "status")}
                                            className="px-3 py-1 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                                        >
                                            <option value="date">Date Applied</option>
                                            <option value="status">Status</option>
                                        </select>
                                    </div>
                                )}
                            </div>

                            {jobs.length > 0 && (
                                <div className="text-sm text-dark-200 max-md:w-full max-md:text-center">
                                    {jobs.length} application{jobs.length !== 1 ? 's' : ''} total
                                </div>
                            )}
                        </div>

                        {/* Loading State */}
                        {isLoading && (
                            <div className="flex flex-col items-center justify-center py-16">
                                <img src="/images/resume-scan-2.gif" className="w-[200px]" alt="Loading" />
                                <p className="text-dark-200 mt-4">Loading your job applications...</p>
                            </div>
                        )}

                        {/* Empty State */}
                        {!isLoading && jobs.length === 0 && (
                            <div className="flex flex-col items-center justify-center py-16 text-center">
                                <div className="text-6xl mb-4">💼</div>
                                <h3 className="text-xl font-semibold mb-2">No job applications yet</h3>
                                <p className="text-dark-200 mb-6 max-w-md">
                                    Start tracking your job applications to stay organized and never miss a follow-up.
                                </p>
                                <button
                                    onClick={() => setShowForm(true)}
                                    className="primary-button w-fit"
                                >
                                    Add Your First Job
                                </button>
                            </div>
                        )}

                        {/* Grid / Board Views */}
                        {!isLoading && sortedJobs.length > 0 && (
                            <>
                                {viewMode === "list" ? (
                                    <div className="resumes-section">
                                        {sortedJobs.map((job) => (
                                            <JobCard
                                                key={job.id}
                                                job={job}
                                                onEdit={handleEditJob}
                                                onDelete={handleDeleteJob}
                                            />
                                        ))}
                                    </div>
                                ) : (
                                    <div className="flex gap-4 overflow-x-auto pb-8 items-start px-2 w-full">
                                        {(["Saved", "Applied", "OA", "Interviewing", "Accepted", "Rejected"] as const).map((status) => (
                                            <div
                                                key={status}
                                                className="flex-shrink-0 w-72 flex flex-col gap-3"
                                                onDragOver={(e) => {
                                                    e.preventDefault();
                                                    e.currentTarget.classList.add("bg-gray-50", "ring-2", "ring-blue-100");
                                                }}
                                                onDragLeave={(e) => {
                                                    e.preventDefault();
                                                    e.currentTarget.classList.remove("bg-gray-50", "ring-2", "ring-blue-100");
                                                }}
                                                onDrop={async (e) => {
                                                    e.preventDefault();
                                                    e.currentTarget.classList.remove("bg-gray-50", "ring-2", "ring-blue-100");
                                                    const jobId = e.dataTransfer.getData("text/plain");
                                                    if (jobId) {
                                                        const job = jobs.find(j => j.id === jobId);
                                                        if (job && job.status !== status) {
                                                            await updateJob(jobId, { status });
                                                        }
                                                    }
                                                }}
                                            >
                                                <div className="flex items-center justify-between px-1">
                                                    <h3 className="font-bold text-gray-700 text-sm">{status}</h3>
                                                    <span className={`text-xs px-2 py-0.5 rounded-full font-semibold ${
                                                        status === 'Saved' ? 'bg-gray-100 text-gray-700' :
                                                        status === 'Applied' ? 'bg-blue-50 text-blue-600' :
                                                        status === 'OA' ? 'bg-purple-50 text-purple-700' :
                                                        status === 'Interviewing' ? 'bg-yellow-50 text-yellow-700' :
                                                        status === 'Accepted' ? 'bg-green-50 text-green-700' :
                                                        'bg-red-50 text-red-700'
                                                    }`}>
                                                        {jobs.filter(j => j.status === status).length}
                                                    </span>
                                                </div>
                                                <div className="rounded-xl min-h-[500px] flex flex-col gap-3 transition-all duration-200">
                                                    {jobs.filter(j => j.status === status).map((job) => (
                                                        <JobCard
                                                            key={job.id}
                                                            job={job}
                                                            onEdit={handleEditJob}
                                                            onDelete={handleDeleteJob}
                                                            isCompact
                                                        />
                                                    ))}
                                                    {jobs.filter(j => j.status === status).length === 0 && (
                                                        <div className="h-full flex flex-col items-center justify-center text-gray-400 text-sm italic py-12 border-2 border-dashed border-gray-100 rounded-xl bg-gray-50/50">
                                                            <span>Drop here</span>
                                                        </div>
                                                    )}
                                                </div>
                                            </div>
                                        ))}
                                    </div>
                                )}
                            </>
                        )}
                    </>
                )}

                {/* Job Form */}
                {showForm && (
                    <div className="w-full max-w-2xl">
                        <JobForm
                            job={editingJob || undefined}
                            onSubmit={editingJob ? handleUpdateJob : handleAddJob}
                            onCancel={handleCancelForm}
                            isLoading={isLoading}
                        />
                    </div>
                )}
            </section>
        </main>
    );
}