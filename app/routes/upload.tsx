import {type FormEvent, useEffect, useState} from 'react'
import Navbar from "~/components/Navbar";
import FileUploader from "~/components/FileUploader";
import {usePuterStore} from "~/lib/puter";
import {useNavigate} from "react-router";
import {convertPdfToImage} from "~/lib/pdf2img";
import {generateUUID} from "~/lib/utils";
import {prepareInstructions} from "../../constants";
import { normalizeBackendAnalysis } from "~/lib/analysisAdapter";

const LAST_RESUME_KEY = 'jobmate:lastResumeId';

const Upload = () => {
    const { fs, ai, kv } = usePuterStore();
    const navigate = useNavigate();
    const [isProcessing, setIsProcessing] = useState(false);
    const [statusText, setStatusText] = useState('');
    const [file, setFile] = useState<File | null>(null);

    const handleAnalyze = async ({ companyName, jobTitle, jobDescription, file }: { companyName: string, jobTitle: string, jobDescription: string, file: File  }) => {
        let success = false;
        try {
            setIsProcessing(true);
            setStatusText('Uploading file...');
            const uploadedFile = await fs.upload([file]);
            if (!uploadedFile) throw new Error('Failed to upload PDF to Puter');

            setStatusText('Converting PDF to image...');
            const imageFile = await convertPdfToImage(file);
            if (!imageFile.file) throw new Error('Failed to convert PDF page to image');

            setStatusText('Uploading preview image...');
            const uploadedImage = await fs.upload([imageFile.file]);
            if (!uploadedImage) throw new Error('Failed to upload preview image');

            setStatusText('Preparing data...');
            const uuid = generateUUID();
            const data: any = {
                id: uuid,
                resumePath: uploadedFile.path,
                imagePath: uploadedImage.path,
                companyName, jobTitle, jobDescription,
                feedback: '',
            };
            // Save basic metadata in KV early for compatibility
            await kv.set(`resume:${uuid}`, JSON.stringify(data));

            // Send PDF to backend parse endpoint
            setStatusText('Parsing resume (backend)...');
            const BACKEND_URL = (import.meta as any).env?.VITE_BACKEND_URL || 'http://localhost:8000';
            const form = new FormData();
            form.append('file', file, file.name);
            if (jobTitle) form.append('job_title', jobTitle);
            if (jobDescription) form.append('job_description', jobDescription);

            const parseResp = await fetch(`${BACKEND_URL}/api/parse`, {
                method: 'POST',
                body: form,
            });

            if (!parseResp.ok) {
                const txt = await parseResp.text();
                console.error('Parse error', txt);
                setStatusText('Error: Failed to parse resume');
                return;
            }

            const parseJson = await parseResp.json();
            const parsed = parseJson.parsed;

            setStatusText('Computing matches and ATS score...');
            const matchResp = await fetch(`${BACKEND_URL}/api/match`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    resume_text: parsed.full_text,
                    job_title: jobTitle,
                    job_description: jobDescription,
                    resume_skills: parsed.skills || [],
                }),
            });

            if (!matchResp.ok) {
                console.error('Match error', await matchResp.text());
                setStatusText('Error: Failed to compute match');
                return;
            }

            const analysis = await matchResp.json();
            const legacyFeedback = normalizeBackendAnalysis(analysis);

            // Persist analysis into KV as feedback (keeps existing UX)
            data.feedback = legacyFeedback;
            data.backendAnalysis = analysis;
            data.createdAt = new Date().toISOString();
            await kv.set(`resume:${uuid}`, JSON.stringify(data));

            setStatusText('Analysis complete, redirecting...');
            success = true;
            navigate(`/resume/${uuid}`, { replace: true });

            // Mirror to backend DB in the background so navigation is not blocked.
            fetch(`${BACKEND_URL}/api/compat/import`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(data),
            }).catch((err) => {
                console.error('Background import failed', err);
            });
        } catch (err) {
            console.error(err);
            setStatusText(err instanceof Error ? err.message : 'Unexpected error');
        } finally {
            if (!success) {
                setIsProcessing(false);
            }
        }
    }

    const handleFileSelect = (selectedFile: File | null) => {
        setFile(selectedFile);
    }

    const handleStartAnalysis = () => {
        const companyName = (document.getElementById('company-name') as HTMLInputElement)?.value || '';
        const jobTitle = (document.getElementById('job-title') as HTMLInputElement)?.value || '';
        const jobDescription = (document.getElementById('job-description') as HTMLTextAreaElement)?.value || '';

        if (!file) {
            alert("Please upload your resume PDF first");
            return;
        }

        handleAnalyze({ companyName, jobTitle, jobDescription, file });
    }

    return (
        <main className="bg-[url('/images/bg-main.svg')] bg-cover">
            <Navbar />

            <section className="main-section">
                <div className="page-heading py-16">
                    <h1>Smart feedback for your dream job</h1>
                    {isProcessing ? (
                        <>
                            <h2>{statusText}</h2>
                            <img src="/images/resume-scan.gif" className="w-full" />
                        </>
                    ) : (
                        <h2>Drop your resume for an ATS score and improvement tips</h2>
                    )}
                    <div 
                        id="upload-form" 
                        className="flex flex-col gap-4 mt-8 w-full max-w-xl mx-auto"
                        style={{ display: isProcessing ? 'none' : 'flex' }}
                    >
                        <div className="form-div">
                            <label htmlFor="company-name">Company Name</label>
                            <input type="text" name="company-name" placeholder="Company Name" id="company-name" />
                        </div>
                        <div className="form-div">
                            <label htmlFor="job-title">Job Title</label>
                            <input type="text" name="job-title" placeholder="Job Title" id="job-title" />
                        </div>
                        <div className="form-div">
                            <label htmlFor="job-description">Job Description</label>
                            <textarea rows={5} name="job-description" placeholder="Job Description" id="job-description" />
                        </div>

                        <div className="form-div">
                            <label htmlFor="uploader">Upload Resume</label>
                            <FileUploader onFileSelect={handleFileSelect} />
                        </div>

                        <button 
                            className="primary-button cursor-pointer" 
                            type="button"
                            onClick={handleStartAnalysis}
                        >
                            Analyze Resume
                        </button>
                    </div>
                </div>
            </section>
        </main>
    )
}
export default Upload
