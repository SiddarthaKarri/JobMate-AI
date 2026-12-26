import {type RouteConfig, index, route} from "@react-router/dev/routes";

export default [
    index("routes/home.tsx"),
    route('/upload', 'routes/upload.tsx'),
    route('/match-lab', 'routes/match-lab.tsx'),
    route('/share', 'routes/share.tsx'),
    route('/resume/:id', 'routes/resume.tsx'),
    route('/resume-analysis/:id', 'routes/resume-analysis.tsx'),
    route('/dashboard', 'routes/dashboard.tsx'),
    route('/jobs', 'routes/jobs.tsx'),
    route('/resumes', 'routes/resumes.tsx'),
    route('/auth', 'routes/auth.tsx'),
    route('/wipe', 'routes/wipe.tsx'),
] satisfies RouteConfig;
