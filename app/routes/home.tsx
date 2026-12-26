import type { Route } from "./+types/home";
import Navbar from "~/components/Navbar";
import ResumeCard from "~/components/ResumeCard";
import { Link } from "react-router";
import { useEffect } from "react";
import { useResumeStore } from "~/lib/resumeStore";
import { useAuthStore } from "~/lib/authStore";


export function meta({ }: Route.MetaArgs) {
  return [
    { title: "JobMate AI" },
    { name: "description", content: "Smart feedback for your dream job!" },
  ];
}

export default function Home() {
  const { resumes, isLoading, loadResumes } = useResumeStore();
  const { user, isAuthenticated } = useAuthStore();

  useEffect(() => {
    loadResumes();
  }, [loadResumes, isAuthenticated, user]);


  return <main className="bg-[url('/images/bg-main.svg')] bg-cover">
    <Navbar />

    <section className="main-section">
      <div className="page-heading py-16">
        <h1>Track Your Applications & Resume Ratings</h1>
        {!isLoading && resumes?.length === 0 ? (
          <h2>No resumes found. Upload your first resume to get feedback.</h2>
        ) : (
          <h2>Review your submissions and check AI-powered feedback.</h2>
        )}
      </div>
      {isLoading && resumes.length === 0 && (
        <div className="flex flex-col items-center justify-center">
          <img src="/images/resume-scan-2.gif" className="w-[200px]" />
        </div>
      )}

      {resumes.length > 0 && (
        <div className="resumes-section">
          {resumes.map((resume) => (
            <ResumeCard key={resume.id} resume={resume} />
          ))}
        </div>
      )}

      {!isLoading && resumes?.length === 0 && (
        <div className="flex flex-wrap items-center justify-center mt-8 gap-3">
          <Link to="/upload" className="primary-button w-fit text-base font-semibold px-6 py-3">
            Analyze a Resume
          </Link>
          <Link to="/match-lab" className="bg-white border border-gray-200 text-gray-800 rounded-full px-6 py-3 text-base font-semibold hover:bg-gray-50 transition-colors">
            Open Match Lab
          </Link>
        </div>
      )}
    </section>
  </main>
}
