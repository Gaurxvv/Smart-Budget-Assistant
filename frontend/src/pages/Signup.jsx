import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import { Wallet } from "@phosphor-icons/react";

export default function Signup() {
    const { signup } = useAuth();
    const nav = useNavigate();
    const [name, setName] = useState("");
    const [email, setEmail] = useState("");
    const [password, setPassword] = useState("");
    const [err, setErr] = useState("");
    const [loading, setLoading] = useState(false);

    const submit = async (e) => {
        e.preventDefault();
        setErr("");
        if (password.length < 6) { setErr("Password must be at least 6 characters."); return; }
        setLoading(true);
        const r = await signup(name.trim(), email.trim().toLowerCase(), password);
        setLoading(false);
        if (r.ok) nav("/dashboard");
        else setErr(r.error);
    };

    return (
        <div className="min-h-screen bg-sand-50 flex" data-testid="signup-page">
            <div className="flex-1 flex items-center justify-center px-6 py-16">
                <div className="w-full max-w-sm">
                    <Link to="/" className="flex items-center gap-2 mb-10">
                        <div className="h-8 w-8 bg-brand text-white flex items-center justify-center rounded-sm">
                            <Wallet size={18} weight="duotone" />
                        </div>
                        <span className="font-heading text-lg tracking-tight text-ink-900">Smart Budget</span>
                    </Link>
                    <h1 className="font-heading text-3xl tracking-tight font-medium text-ink-900">Create account</h1>
                    <p className="mt-2 text-sm text-ink-500">60 seconds. No card, no fluff.</p>

                    <form onSubmit={submit} className="mt-8 space-y-5" data-testid="signup-form">
                        <div>
                            <label className="text-xs tracking-[0.2em] uppercase font-bold text-ink-400">Name</label>
                            <input
                                required value={name} onChange={(e) => setName(e.target.value)}
                                data-testid="signup-name-input"
                                className="mt-2 w-full h-12 px-4 bg-white border border-sand-300 rounded-sm focus:outline-none focus:border-brand focus:ring-1 focus:ring-brand"
                            />
                        </div>
                        <div>
                            <label className="text-xs tracking-[0.2em] uppercase font-bold text-ink-400">Email</label>
                            <input
                                type="email" required value={email} onChange={(e) => setEmail(e.target.value)}
                                data-testid="signup-email-input"
                                className="mt-2 w-full h-12 px-4 bg-white border border-sand-300 rounded-sm focus:outline-none focus:border-brand focus:ring-1 focus:ring-brand"
                            />
                        </div>
                        <div>
                            <label className="text-xs tracking-[0.2em] uppercase font-bold text-ink-400">Password</label>
                            <input
                                type="password" required value={password} onChange={(e) => setPassword(e.target.value)}
                                data-testid="signup-password-input"
                                className="mt-2 w-full h-12 px-4 bg-white border border-sand-300 rounded-sm focus:outline-none focus:border-brand focus:ring-1 focus:ring-brand"
                            />
                        </div>
                        {err && <div data-testid="signup-error" className="text-sm text-alertwarn-text bg-alertwarn-bg p-3 rounded-sm">{err}</div>}
                        <button
                            type="submit" disabled={loading}
                            data-testid="signup-submit-btn"
                            className="w-full h-12 bg-brand hover:bg-brand-hover disabled:opacity-60 text-white rounded-sm text-sm font-medium tracking-wide"
                        >
                            {loading ? "Creating…" : "Create account"}
                        </button>
                    </form>
                    <div className="mt-6 text-sm text-ink-500 text-center">
                        Already have an account?{" "}
                        <Link to="/login" className="text-brand underline underline-offset-4" data-testid="signup-to-login-link">Log in</Link>
                    </div>
                </div>
            </div>
            <div className="hidden md:flex w-1/2 relative overflow-hidden border-l border-sand-200">
                <img
                    src="https://images.pexels.com/photos/31726563/pexels-photo-31726563.jpeg"
                    alt=""
                    className="absolute inset-0 h-full w-full object-cover"
                />
                <div className="absolute inset-0 bg-brand/45" />
                <div className="relative z-10 self-end p-10 text-white max-w-md">
                    <div className="text-xs tracking-[0.2em] uppercase font-bold opacity-80">Start today</div>
                    <h2 className="font-heading text-4xl tracking-tight font-light mt-3">
                        A quieter <span className="italic">relationship with money.</span>
                    </h2>
                </div>
            </div>
        </div>
    );
}
