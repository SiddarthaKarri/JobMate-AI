import { Link, useLocation, useNavigate } from "react-router";
import { useAuthStore } from "~/lib/authStore";

const Navbar = ({ hideUpload = false }: { hideUpload?: boolean }) => {
    const { user, isAuthenticated, signOut } = useAuthStore();
    const navigate = useNavigate();
    const { pathname } = useLocation();

    const handleSignOut = async () => {
        try {
            await signOut();
            navigate("/");
        } catch (err) {
            console.error("Sign out failed:", err);
        }
    };

    const navLinkClass = (path: string) =>
        `flex items-center px-3 py-1.5 rounded-full text-sm font-medium transition-colors whitespace-nowrap ${
            pathname === path
                ? "bg-gray-100 text-gray-900 font-semibold"
                : "text-dark-200 hover:text-gray-900 hover:bg-gray-50"
        }`;

    return (
        <nav className="navbar flex-wrap gap-3 shadow-sm border border-gray-100/80">
            <Link to="/" className="shrink-0">
                <p className="text-2xl font-bold text-gradient tracking-tight">JobMate AI</p>
            </Link>

            <div className="flex flex-wrap gap-1.5 sm:gap-2 items-center justify-end">
                <Link to="/" className={navLinkClass("/")}>
                    Home
                </Link>
                <Link to="/match-lab" className={navLinkClass("/match-lab")}>
                    Match Lab
                </Link>
                <Link to="/jobs" className={navLinkClass("/jobs")}>
                    Jobs
                </Link>

                {isAuthenticated && (
                    <Link to="/resumes" className={navLinkClass("/resumes")}>
                        My Resumes
                    </Link>
                )}

                {!hideUpload && (
                    <Link
                        to="/upload"
                        className="primary-button w-fit text-sm font-semibold flex items-center justify-center px-4 py-2 whitespace-nowrap hover:opacity-95 transition-opacity"
                    >
                        Upload Resume
                    </Link>
                )}

                {isAuthenticated && user ? (
                    <div className="flex items-center gap-3 pl-3 ml-1 border-l border-gray-200">
                        <span className="text-xs font-semibold text-dark-200 truncate max-w-[110px] hidden sm:inline">
                            {user.email?.split("@")[0] || "User"}
                        </span>
                        <button
                            type="button"
                            onClick={handleSignOut}
                            className="text-xs font-semibold text-red-600 hover:text-red-700 transition-colors cursor-pointer"
                        >
                            Log Out
                        </button>
                    </div>
                ) : (
                    <Link to="/auth" className={navLinkClass("/auth")}>
                        Log In
                    </Link>
                )}
            </div>
        </nav>
    );
};

export default Navbar;
