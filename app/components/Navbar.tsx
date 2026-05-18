import { Link, useNavigate } from "react-router";
import { useAuthStore } from "~/lib/authStore";

const Navbar = ({ hideUpload = false }: { hideUpload?: boolean }) => {
    const { user, isAuthenticated, signOut } = useAuthStore();
    const navigate = useNavigate();

    const handleSignOut = async () => {
        try {
            await signOut();
            navigate("/");
        } catch (err) {
            console.error("Sign out failed:", err);
        }
    };

    return (
        <nav className="navbar">
            <Link to="/">
                <p className="text-2xl font-bold text-gradient">JobMate AI</p>
            </Link>
            
            <div className="flex gap-4 items-center">
                <Link to="/" className="flex items-center px-4 py-2 text-dark-200 hover:text-black transition-colors font-medium">
                    Home
                </Link>
                <Link to="/jobs" className="flex items-center px-4 py-2 text-dark-200 hover:text-black transition-colors font-medium">
                    Jobs
                </Link>

                {/* Show My Resumes dashboard link when logged in */}
                {isAuthenticated && (
                    <Link to="/resumes" className="flex items-center px-4 py-2 text-dark-200 hover:text-black transition-colors font-medium">
                        My Resumes
                    </Link>
                )}

                {!hideUpload && (
                    <Link to="/upload" className="primary-button w-fit text-sm font-semibold flex items-center justify-center">
                        Upload Resume
                    </Link>
                )}

                {/* Secure Auth states with zero clutter */}
                {isAuthenticated && user ? (
                    <div className="flex items-center gap-4 pl-4 border-l border-gray-200 h-6">
                        <span className="text-sm font-semibold text-dark-200 truncate max-w-[120px]">
                            {user.email?.split("@")[0] || "User"}
                        </span>
                        <button
                            type="button"
                            onClick={handleSignOut}
                            className="text-xs font-bold text-red-500 hover:text-red-700 transition-colors cursor-pointer"
                        >
                            Log Out
                        </button>
                    </div>
                ) : (
                    <Link 
                        to="/auth" 
                        className="flex items-center px-4 py-2 text-dark-200 hover:text-black transition-colors font-medium"
                    >
                        Log In
                    </Link>
                )}
            </div>
        </nav>
    );
};

export default Navbar;
