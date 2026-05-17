import { useEffect } from "react";
import { useNavigate, useParams } from "react-router";

export const meta = () => ([
    { title: 'Resume Analysis | JobMate AI' },
    { name: 'description', content: 'Your resume analysis results' },
])

const ResumeAnalysis = () => {
    const { id } = useParams();
    const navigate = useNavigate();

    useEffect(() => {
        if (id) {
            navigate(`/resume/${id}`, { replace: true });
        } else {
            navigate('/dashboard', { replace: true });
        }
    }, [id, navigate]);

    return null;
};

export default ResumeAnalysis;
