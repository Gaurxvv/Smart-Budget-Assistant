import { Link, NavLink, useNavigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import { Wallet, SignOut, List } from "@phosphor-icons/react";
import { useState } from "react";

export default function Navbar() {
    const { user, logout } = useAuth();
    const nav = useNavigate();
    const [open, setOpen] = useState(false);

    const onLogout = async () => {
        await logout();
        nav("/");
    };

    const linkCls = ({ isActive }) =>
        `text-sm font-medium tracking-wide transition-colors ${
            isActive ? "text-brand" : "text-ink-500 hover:text-brand"
        }`;

    return (
        <header
            className="sticky top-0 z-40 border-b border-sand-200 bg-[#F9F8F6]/85 backdrop-blur-xl"
            data-testid="app-navbar"
        >
            <div className="max-w-7xl mx-auto px-6 md:px-10 h-16 flex items-center justify-between">
                <Link to={user ? "/dashboard" : "/"} className="flex items-center gap-2 group" data-testid="nav-logo">
                    <div className="h-8 w-8 bg-brand text-white flex items-center justify-center rounded-sm">
                        <Wallet size={18} weight="duotone" />
                    </div>
                    <span className="font-heading text-lg tracking-tight text-ink-900">
                        Smart Budget
                    </span>
                </Link>

                {user ? (
                    <>
                        <nav className="hidden md:flex items-center gap-8">
                            <NavLink to="/dashboard" className={linkCls} data-testid="nav-dashboard">Dashboard</NavLink>
                            <NavLink to="/transactions" className={linkCls} data-testid="nav-transactions">Transactions</NavLink>
                            <NavLink to="/chat" className={linkCls} data-testid="nav-chat">AI Advisor</NavLink>
                        </nav>
                        <div className="hidden md:flex items-center gap-4">
                            <span className="text-sm text-ink-500 font-mono">{user.email}</span>
                            <button
                                onClick={onLogout}
                                data-testid="logout-btn"
                                className="inline-flex items-center gap-2 h-10 px-4 bg-sand-200 hover:bg-sand-300 text-ink-900 rounded-sm text-sm font-medium transition"
                            >
                                <SignOut size={16} /> Logout
                            </button>
                        </div>
                        <button
                            className="md:hidden p-2 text-ink-700"
                            onClick={() => setOpen((v) => !v)}
                            data-testid="mobile-menu-btn"
                        >
                            <List size={22} />
                        </button>
                    </>
                ) : (
                    <div className="flex items-center gap-4">
                        <Link to="/login" className="text-sm font-medium text-ink-700 hover:text-brand" data-testid="nav-login">
                            Login
                        </Link>
                        <Link
                            to="/signup"
                            data-testid="nav-signup"
                            className="h-10 px-5 inline-flex items-center bg-brand hover:bg-brand-hover text-white rounded-sm text-sm font-medium transition"
                        >
                            Get started
                        </Link>
                    </div>
                )}
            </div>
            {user && open && (
                <div className="md:hidden border-t border-sand-200 bg-[#F9F8F6] px-6 py-3 flex flex-col gap-3" data-testid="mobile-menu">
                    <NavLink onClick={() => setOpen(false)} to="/dashboard" className={linkCls}>Dashboard</NavLink>
                    <NavLink onClick={() => setOpen(false)} to="/transactions" className={linkCls}>Transactions</NavLink>
                    <NavLink onClick={() => setOpen(false)} to="/chat" className={linkCls}>AI Advisor</NavLink>
                    <button onClick={onLogout} className="text-left text-sm font-medium text-red-700">Logout</button>
                </div>
            )}
        </header>
    );
}
