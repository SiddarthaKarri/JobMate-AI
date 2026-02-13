import { Link } from "react-router";

const Footer = () => {
    return (
        <footer className="bg-[#0f111a] border-t border-white/10 py-10 mt-auto relative overflow-hidden">
            {/* Background Glow Effects - Reduced intensity/size for compaction */}
            <div className="absolute top-1/2 left-1/4 w-64 h-64 bg-blue-500/5 rounded-full blur-[96px] pointer-events-none -translate-y-1/2" />
            <div className="absolute top-1/2 right-1/4 w-64 h-64 bg-purple-500/5 rounded-full blur-[96px] pointer-events-none -translate-y-1/2" />

            <div className="container mx-auto px-6 relative z-10">
                <div className="flex flex-col md:flex-row justify-between items-center gap-6">

                    {/* Left: Brand & Copyright */}
                    <div className="flex flex-col items-center md:items-start gap-1">
                        <Link to="/" className="w-fit group">
                            <h3 className="text-2xl font-bold bg-clip-text text-transparent bg-gradient-to-r from-blue-400 via-purple-400 to-pink-400 group-hover:opacity-80 transition-opacity">
                                JobMate AI
                            </h3>
                        </Link>
                        <p className="text-gray-500 text-sm">
                            &copy; 2026. All rights reserved.
                        </p>
                    </div>

                    {/* Center: Social Links */}
                    <div className="flex items-center gap-4">
                        <SocialLink href="https://github.com/siddarthakarri" label="GitHub">
                            <svg className="w-5 h-5" fill="currentColor" viewBox="0 0 24 24" aria-hidden="true"><path fillRule="evenodd" d="M12 2C6.477 2 2 6.484 2 12.017c0 4.425 2.865 8.18 6.839 9.504.5.092.682-.217.682-.483 0-.237-.008-.868-.013-1.703-2.782.605-3.369-1.343-3.369-1.343-.454-1.158-1.11-1.466-1.11-1.466-.908-.62.069-.608.069-.608 1.003.07 1.531 1.032 1.531 1.032.892 1.53 2.341 1.088 2.91.832.092-.647.35-1.088.636-1.338-2.22-.253-4.555-1.113-4.555-4.951 0-1.093.39-1.988 1.029-2.688-.103-.253-.446-1.272.098-2.65 0 0 .84-.27 2.75 1.026A9.564 9.564 0 0112 6.844c.85.004 1.705.115 2.504.337 1.909-1.296 2.747-1.027 2.747-1.027.546 1.379.202 2.398.1 2.651.64.7 1.028 1.595 1.028 2.688 0 3.848-2.339 4.695-4.566 4.943.359.309.678.92.678 1.855 0 1.338-.012 2.419-.012 2.747 0 .268.18.58.688.482A10.019 10.019 0 0022 12.017C22 6.484 17.522 2 12 2z" clipRule="evenodd" /></svg>
                        </SocialLink>
                        <SocialLink href="https://linkedin.com/in/siddarthakarri" label="LinkedIn">
                            <svg className="w-5 h-5" fill="currentColor" viewBox="0 0 24 24" aria-hidden="true"><path fillRule="evenodd" d="M19 0h-14c-2.761 0-5 2.239-5 5v14c0 2.761 2.239 5 5 5h14c2.762 0 5-2.239 5-5v-14c0-2.761-2.238-5-5-5zm-11 19h-3v-11h3v11zm-1.5-12.268c-.966 0-1.75-.79-1.75-1.764s.784-1.764 1.75-1.764 1.75.79 1.75 1.764-.783 1.764-1.75 1.764zm13.5 12.268h-3v-5.604c0-3.368-4-3.113-4 0v5.604h-3v-11h3v1.765c1.396-2.586 7-2.777 7 2.476v6.759z" clipRule="evenodd" /></svg>
                        </SocialLink>
                        <SocialLink href="https://siddartha-karri.vercel.app/" label="Portfolio">
                            <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 12a9 9 0 01-9 9m9-9a9 9 0 00-9-9m9 9H3m9 9a9 9 0 01-9-9m9 9c1.657 0 3-4.03 3-9s-1.343-9-3-9m0 18c-1.657 0-3-4.03-3-9s1.343-9 3-9m-9 9a9 9 0 019-9" /></svg>
                        </SocialLink>
                    </div>

                    {/* Right: Credits */}
                    <div className="flex items-center gap-2 px-4 py-2 rounded-full bg-white/5 border border-white/10 backdrop-blur-sm hover:bg-white/10 transition-colors">
                        <span className="text-gray-400 text-sm">Made with</span>
                        <span className="text-red-500 animate-pulse text-base">❤️</span>
                        <span className="text-gray-400 text-sm">by</span>
                        <a href="https://siddarthakarri.com" target="_blank" rel="noopener noreferrer" className="text-gray-300 hover:text-white text-sm font-medium transition-colors">
                            Siddartha Karri
                        </a>
                    </div>
                </div>
            </div>
        </footer>
    );
};

const SocialLink = ({ href, children, label }: { href: string; children: React.ReactNode; label: string }) => (
    <a
        href={href}
        target="_blank"
        rel="noopener noreferrer"
        aria-label={label}
        className="w-10 h-10 flex items-center justify-center rounded-full bg-white/5 border border-white/10 text-gray-400 hover:text-white hover:bg-white/10 hover:border-white/20 transition-all duration-300 hover:-translate-y-1"
    >
        {children}
    </a>
);

export default Footer;
