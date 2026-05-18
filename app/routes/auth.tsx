import { useState, useEffect } from "react";
import { useLocation, useNavigate } from "react-router";
import { useAuthStore } from "~/lib/authStore";

export const meta = () => ([
    { title: 'JobMate AI | Login & Sign Up' },
    { name: 'description', content: 'Create a free account or log in to unlock full detailed resume metrics and custom roadmaps.' },
])

const Auth = () => {
    const { user, isAuthenticated, isLoading, error, signInWithEmail, signUpWithEmail, signInWithGoogle, clearError } = useAuthStore();
    const location = useLocation();
    
    // Parse redirect route
    const searchParams = new URLSearchParams(location.search);
    const next = searchParams.get("next") || "/";
    const navigate = useNavigate();

    // Local form state
    const [isSignUp, setIsSignUp] = useState(false);
    const [email, setEmail] = useState("");
    const [password, setPassword] = useState("");
    const [localError, setLocalError] = useState<string | null>(null);

    useEffect(() => {
        if (isAuthenticated) {
            navigate(next, { replace: true });
        }
    }, [isAuthenticated, next, navigate]);

    useEffect(() => {
        // Clear errors on page/tab switch
        clearError();
        setLocalError(null);
    }, [isSignUp, clearError]);

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        setLocalError(null);

        if (!email.trim() || !password.trim()) {
            setLocalError("Please fill in all fields.");
            return;
        }

        if (password.length < 6) {
            setLocalError("Password must be at least 6 characters.");
            return;
        }

        try {
            if (isSignUp) {
                await signUpWithEmail(email, password);
            } else {
                await signInWithEmail(email, password);
            }
        } catch (err) {
            // Error is handled in Zustand store and bound to error variable
        }
    };

    const handleGoogleLogin = async () => {
        setLocalError(null);
        try {
            await signInWithGoogle();
        } catch (err) {
            // Error is bound to Zustand store
        }
    };

    return (
        <main className="bg-[url('/images/bg-auth.svg')] bg-cover min-h-screen flex items-center justify-center p-4">
            <div className="gradient-border shadow-2xl max-w-md w-full animate-in fade-in zoom-in-95 duration-500">
                <section className="flex flex-col gap-6 bg-white/95 backdrop-blur-lg rounded-2xl p-8 sm:p-10 border border-white/20">
                    <div className="flex flex-col items-center gap-2 text-center">
                        <h1 className="text-3xl font-extrabold tracking-tight text-gray-900">
                            {isSignUp ? "Create Account" : "Welcome Back"}
                        </h1>
                        <p className="text-sm text-gray-500 font-medium max-w-[280px]">
                            {isSignUp 
                                ? "Register to unlock detailed match insights and step-by-step career roadmaps." 
                                : "Log in to access your dashboard and saved resume versions."
                            }
                        </p>
                    </div>

                    {(error || localError) && (
                        <div className="bg-red-50 border border-red-100/50 text-red-600 rounded-xl p-3 text-xs font-semibold flex items-center gap-2 animate-in slide-in-from-top duration-300">
                            <svg className="w-4 h-4 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
                            </svg>
                            <span>{localError || error}</span>
                        </div>
                    )}

                    <form onSubmit={handleSubmit} className="flex flex-col gap-4">
                        <div className="flex flex-col gap-1.5">
                            <label className="text-xs font-bold text-gray-600 uppercase tracking-wider">Email Address</label>
                            <input
                                type="email"
                                value={email}
                                onChange={(e) => setEmail(e.target.value)}
                                placeholder="name@example.com"
                                className="w-full px-4 py-3 rounded-xl border border-gray-200 focus:outline-none focus:ring-2 focus:ring-black/10 focus:border-black transition-all bg-gray-50/50 text-sm"
                                required
                            />
                        </div>

                        <div className="flex flex-col gap-1.5">
                            <label className="text-xs font-bold text-gray-600 uppercase tracking-wider">Password</label>
                            <input
                                type="password"
                                value={password}
                                onChange={(e) => setPassword(e.target.value)}
                                placeholder="••••••••"
                                className="w-full px-4 py-3 rounded-xl border border-gray-200 focus:outline-none focus:ring-2 focus:ring-black/10 focus:border-black transition-all bg-gray-50/50 text-sm"
                                required
                            />
                        </div>

                        <button
                            type="submit"
                            disabled={isLoading}
                            className="primary-button w-full mt-2 font-bold py-3 text-sm flex items-center justify-center gap-2 hover:scale-[1.01] transition-transform active:scale-[0.99]"
                        >
                            {isLoading ? (
                                <>
                                    <span className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin"></span>
                                    <span>Processing...</span>
                                </>
                            ) : (
                                <span>{isSignUp ? "Sign Up" : "Log In"}</span>
                            )}
                        </button>
                    </form>

                    <div className="flex items-center gap-3 py-1">
                        <div className="h-[1px] bg-gray-100 flex-grow"></div>
                        <span className="text-xs font-bold text-gray-400 uppercase tracking-widest">or</span>
                        <div className="h-[1px] bg-gray-100 flex-grow"></div>
                    </div>

                    <button
                        type="button"
                        onClick={handleGoogleLogin}
                        disabled={isLoading}
                        className="w-full bg-white border border-gray-200 hover:bg-gray-50 text-gray-700 font-bold py-3 px-4 rounded-xl text-sm transition-all flex items-center justify-center gap-2.5 shadow-sm active:scale-[0.99]"
                    >
                        <svg className="w-4 h-4" viewBox="0 0 24 24">
                            <path
                                fill="#EA4335"
                                d="M5.266 9.765A7.077 7.077 0 0 1 12 4.909c1.69 0 3.218.6 4.418 1.582L19.91 3C17.782 1.145 15.055 0 12 0 7.27 0 3.16 2.7 1.145 6.645l4.12 3.12z"
                            />
                            <path
                                fill="#4285F4"
                                d="M23.49 12.275c0-.825-.075-1.62-.21-2.385H12v4.51h6.46a5.525 5.525 0 0 1-2.4 3.62l3.735 2.895C21.98 19.1 23.49 15.96 23.49 12.275z"
                            />
                            <path
                                fill="#FBBC05"
                                d="M5.266 14.235 1.145 17.355C3.16 21.3 7.27 24 12 24c3.155 0 5.82-.1 7.82-2.73l-3.735-2.895A4.248 4.248 0 0 1 12 19.09a7.077 7.077 0 0 1-6.734-4.855z"
                            />
                            <path
                                fill="#34A853"
                                d="M12 4.909a7.03 7.03 0 0 1 4.545 1.636l3.364-3.364A11.948 11.948 0 0 0 12 0c-4.73 0-8.84 2.7-10.855 6.645l4.12 3.12A7.077 7.077 0 0 1 12 4.909z"
                            />
                        </svg>
                        <span>Continue with Google</span>
                    </button>

                    <div className="text-center mt-2">
                        <button
                            type="button"
                            onClick={() => setIsSignUp(!isSignUp)}
                            className="text-xs text-gray-500 hover:text-black font-bold transition-colors uppercase tracking-wider"
                        >
                            {isSignUp ? "Already have an account? Log In" : "New to JobMate AI? Create Account"}
                        </button>
                    </div>
                </section>
            </div>
        </main>
    )
}

export default Auth;
