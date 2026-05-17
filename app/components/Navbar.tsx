import { Link } from "react-router";

const Navbar = ({ hideUpload = false }: { hideUpload?: boolean }) => {
    return (
        <nav className="navbar">
            <Link to="/">
                <p className="text-2xl font-bold text-gradient">JobMate AI</p>
            </Link>
            <div className="flex gap-4">
                <Link to="/" className="flex items-center px-4 py-2 text-dark-200 hover:text-black transition-colors">
                    Home
                </Link>
                <Link to="/jobs" className="flex items-center px-4 py-2 text-dark-200 hover:text-black transition-colors">
                    Jobs
                </Link>
                {!hideUpload && (
                    <Link to="/upload" className="primary-button w-fit">
                        Upload Resume
                    </Link>
                )}
            </div>
        </nav>
    )
}
export default Navbar
