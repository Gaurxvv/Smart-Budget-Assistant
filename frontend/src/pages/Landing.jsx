import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import Navbar from "../components/Navbar";
import { ArrowRight, ChartPieSlice, DeviceMobile, FileArrowUp, Lightbulb, Target, Robot, TwitterLogo, GithubLogo, EnvelopeSimple } from "@phosphor-icons/react";
import { useAuth } from "../context/AuthContext";
import { usePwaInstall } from "../hooks/usePwaInstall";

const FEATURES = [
    { icon: ChartPieSlice, title: "Clear Spending Lens", body: "Every rupee categorized automatically into Food, Transport, Bills and more — with crisp pie and trend charts." },
    { icon: FileArrowUp, title: "Bulk Import JSON & PDF", body: "Upload bank statements or JSON exports. We parse, de-duplicate, and preview before saving." },
    { icon: Lightbulb, title: "Insights That Act", body: "We point out where money leaks — high food delivery, surging subscriptions, budget pacing." },
    { icon: Target, title: "Budget With Teeth", body: "Set a monthly cap. We alert you the moment discretionary spend starts crowding essentials." },
];

const AI_DEMOS = [
    {
        label: "Run Budget Pacing Check",
        query: "Run a pacing check on my ₹50,000 budget.",
        response: `### Monthly Budget Audit

* **Status**: You have spent **₹42,180** of your **₹50,000** budget (84% utilized).
* **Pace Alert**: You are on day 15 of the month. At this rate, you will overspend by **₹34,360**.
* **Recommendation**: Restrict discretionary shopping and dining out for the next 7 days to stabilize your pace.`
    },
    {
        label: "Trim Food Delivery Spend",
        query: "How can I trim my Swiggy and Zomato spending?",
        response: `### Food Delivery Optimization

* **Insight**: You ordered **18 times** last month, totaling **₹7,800**.
* **Hack**: Prep 2 extra meals a week at home. That alone trims **₹2,400/month**.
* **Action**: Set a strict weekly food-delivery cap of ₹1,000 in your transaction settings.`
    },
    {
        label: "Find Subscription Leaks",
        query: "Am I leaking money on subscriptions?",
        response: `### Subscription Audit

* **OTT Footprint**: You currently pay for Netflix, Prime, and Spotify (₹1,148/month).
* **Usage Leak**: Spotify and Netflix show active usage, but Prime has not been used in 45 days.
* **Action**: Pause Prime this month. Re-activate only when a specific show releases.`
    }
];

function parseMarkdown(text) {
    if (!text) return "";
    let html = text;

    // Process lists
    let inList = false;
    const lines = html.split('\n');
    const processedLines = lines.map(line => {
        const match = line.trim().match(/^[\*\-]\s+(.+)$/);
        if (match) {
            let res = '';
            if (!inList) {
                inList = true;
                res += '<ul class="list-disc pl-5 my-2 space-y-1">';
            }
            res += `<li>${match[1]}</li>`;
            return res;
        } else {
            let res = '';
            if (inList) {
                inList = false;
                res += '</ul>';
            }
            return res + line;
        }
    });
    if (inList) {
        processedLines.push('</ul>');
    }
    html = processedLines.join('\n');

    // Headings
    html = html.replace(/^###\s+(.+)$/gm, '<h3 class="text-sm font-bold mt-4 mb-1 text-ink-900">$1</h3>');
    html = html.replace(/^##\s+(.+)$/gm, '<h2 class="text-md font-bold mt-5 mb-2 text-ink-900">$1</h2>');
    html = html.replace(/^#\s+(.+)$/gm, '<h1 class="text-lg font-bold mt-6 mb-3 text-ink-900">$1</h1>');

    // Bold
    html = html.replace(/\*\*([^\*\n]+)\*\*/g, '<strong>$1</strong>');

    // Paragraphs
    const paragraphs = html.split(/\n{2,}/);
    html = paragraphs.map(p => {
        p = p.trim();
        if (!p) return "";
        if (p.startsWith('<h') || p.startsWith('<ul') || p.startsWith('<li')) {
            return p;
        }
        return `<p class="mb-2 leading-relaxed">${p.replace(/\n/g, '<br />')}</p>`;
    }).filter(Boolean).join('');

    return html;
}

export default function Landing() {
    const { login } = useAuth();
    const navigate = useNavigate();
    const { canInstall, install } = usePwaInstall();
    const [demoLoading, setDemoLoading] = useState(false);
    const [demoError, setDemoError] = useState("");

    const handleDemoClick = async () => {
        setDemoLoading(true);
        setDemoError("");
        const res = await login("demo@budget.app", "demo1234");
        if (res.ok) {
            navigate("/dashboard");
        } else {
            setDemoError(res.error || "Failed to log into demo");
            setDemoLoading(false);
        }
    };

    const [activeDemo, setActiveDemo] = useState(0);
    const [chatMessages, setChatMessages] = useState([
        { sender: "user", text: AI_DEMOS[0].query },
        { sender: "ai", text: AI_DEMOS[0].response }
    ]);
    const [typing, setTyping] = useState(false);

    const handleSelectDemo = (idx) => {
        if (typing || idx === activeDemo) return;
        setActiveDemo(idx);
        setTyping(true);
        setChatMessages([
            { sender: "user", text: AI_DEMOS[idx].query }
        ]);

        setTimeout(() => {
            setChatMessages(prev => [
                ...prev,
                { sender: "ai", text: AI_DEMOS[idx].response }
            ]);
            setTyping(false);
        }, 1000);
    };

    return (
        <div className="min-h-screen bg-sand-50" data-testid="landing-page">
            <Navbar />

            {/* HERO */}
            <section className="relative overflow-hidden">
                <div className="max-w-7xl mx-auto px-6 md:px-10 pt-20 pb-24 md:pt-32 md:pb-40 grid md:grid-cols-5 gap-16 items-center">
                    <div className="md:col-span-3">
                        <div className="inline-flex items-center gap-2 text-xs tracking-[0.2em] uppercase font-bold text-brand bg-brand/5 px-3 py-1.5 border border-brand/20 rounded-sm mb-8">
                            <span className="h-1.5 w-1.5 bg-brand" /> PocketPilot
                        </div>
                        <h1 className="font-heading font-light tracking-tighter text-ink-900 text-5xl md:text-6xl lg:text-7xl leading-[1.02]">
                            Know where your <span className="font-handwriting text-brand block sm:inline text-6xl md:text-7xl lg:text-8xl mt-1 sm:mt-0">money really goes.</span>
                        </h1>
                        <p className="mt-8 text-lg text-ink-500 max-w-xl leading-relaxed">
                            A calm, honest budget companion. Log transactions, import statements,
                            and get insights that read like a friend — not a spreadsheet.
                        </p>
                        <div className="mt-10 flex flex-col gap-2">
                            <div className="flex flex-wrap items-center gap-4">
                                <Link
                                    to="/signup"
                                    data-testid="hero-cta-signup"
                                    className="group inline-flex items-center gap-2 h-12 px-7 bg-brand hover:bg-brand-hover text-white rounded-sm text-sm font-medium tracking-wide transition-all hover:-translate-y-px"
                                >
                                    Start for free
                                    <ArrowRight size={16} weight="bold" className="transition group-hover:translate-x-0.5" />
                                </Link>
                                <button
                                    onClick={handleDemoClick}
                                    disabled={demoLoading}
                                    className="inline-flex items-center justify-center h-12 px-7 bg-white border border-sand-300 hover:border-brand hover:text-brand text-ink-700 rounded-sm text-sm font-medium tracking-wide transition-all hover:-translate-y-px disabled:opacity-50"
                                >
                                    {demoLoading ? "Loading Demo…" : "Try Instant Demo"}
                                </button>
                                {canInstall && (
                                    <button
                                        type="button"
                                        onClick={install}
                                        data-testid="hero-cta-install-app"
                                        className="inline-flex items-center justify-center gap-2 h-12 px-7 bg-white border border-sand-300 hover:border-brand hover:text-brand text-ink-700 rounded-sm text-sm font-medium tracking-wide transition-all hover:-translate-y-px"
                                    >
                                        <DeviceMobile size={16} weight="bold" />
                                        Install App
                                    </button>
                                )}
                                <Link
                                    to="/login"
                                    data-testid="hero-cta-login"
                                    className="h-12 px-7 inline-flex items-center text-ink-700 hover:text-brand text-sm font-medium tracking-wide underline underline-offset-4 decoration-sand-300 hover:decoration-brand"
                                >
                                    I already have an account
                                </Link>
                            </div>
                            {demoError && <div className="text-xs text-alertwarn-text font-medium mt-1">{demoError}</div>}
                        </div>
                        <div className="mt-10 flex flex-wrap items-center gap-6 text-xs text-ink-400 tracking-wide">
                            <span>AI-Powered Insights</span>
                            <span className="h-1 w-1 bg-sand-300 rounded-full" />
                            <span>No credit card</span>
                            <span className="h-1 w-1 bg-sand-300 rounded-full" />
                            <span>Works in ₹ / INR</span>
                            <span className="h-1 w-1 bg-sand-300 rounded-full" />
                            <span>Import JSON & PDF statements</span>
                        </div>
                    </div>

                    <div className="md:col-span-2 relative">
                        <div className="relative aspect-[4/5] bg-white border border-sand-200 rounded-sm overflow-hidden grain-overlay">
                            <img
                                src="https://images.pexels.com/photos/950241/pexels-photo-950241.jpeg"
                                alt="calm architectural space"
                                className="absolute inset-0 h-full w-full object-cover opacity-90"
                            />
                            <div className="absolute inset-0 bg-gradient-to-t from-brand/30 via-transparent to-transparent" />
                            <div className="absolute bottom-6 left-6 right-6 bg-white/95 border border-sand-200 rounded-sm p-5">
                                <div className="text-[10px] tracking-[0.2em] uppercase font-bold text-ink-400">This month</div>
                                <div className="font-mono text-3xl text-ink-900 mt-2 tracking-tighter">₹ 42,180</div>
                                <div className="flex items-center justify-between mt-3 text-xs">
                                    <span className="text-ink-500">Budget ₹50,000</span>
                                    <span className="text-alertok-text font-medium">On track</span>
                                </div>
                                <div className="mt-2 h-1 bg-sand-200 overflow-hidden">
                                    <div className="h-full bg-brand" style={{ width: "84%" }} />
                                </div>
                            </div>
                        </div>
                    </div>
                </div>
            </section>

            {/* INTERACTIVE AI FLOW */}
            <section className="bg-sand-100/30 border-t border-sand-200 py-24">
                <div className="max-w-7xl mx-auto px-6 md:px-10 grid md:grid-cols-5 gap-16 items-center">
                    <div className="md:col-span-2">
                        <div className="inline-flex items-center gap-1 text-xs tracking-[0.2em] uppercase font-bold text-brand bg-brand/5 px-2.5 py-1 border border-brand/20 rounded-sm mb-4">
                            <Robot size={12} weight="fill" className="animate-pulse" /> Interactive Demo
                        </div>
                        <h2 className="font-heading text-3xl md:text-4xl tracking-tight font-light text-ink-900 leading-tight">
                            Meet your <span className="italic font-medium text-brand">AI Financial Co-Pilot</span>
                        </h2>
                        <p className="mt-6 text-ink-500 text-sm leading-relaxed">
                            Click on one of the common financial queries below to see how our AI analyzes budgets, logs transactions, and identifies leaks in real-time.
                        </p>
                        
                        <div className="mt-8 space-y-3">
                            {AI_DEMOS.map((demo, idx) => (
                                <button
                                    key={idx}
                                    onClick={() => handleSelectDemo(idx)}
                                    className={`w-full text-left p-4 rounded-sm border transition flex items-center justify-between group ${
                                        activeDemo === idx
                                            ? "bg-white border-brand shadow-sm text-brand font-medium"
                                            : "bg-white/40 border-sand-200 text-ink-700 hover:bg-white hover:border-sand-300"
                                    }`}
                                >
                                    <span className="text-xs md:text-sm font-semibold tracking-wide">{demo.label}</span>
                                    <ArrowRight 
                                        size={14} 
                                        className={`transition-transform duration-200 ${
                                            activeDemo === idx ? "translate-x-0.5" : "opacity-0 group-hover:opacity-100 group-hover:translate-x-0.5"
                                        }`} 
                                    />
                                </button>
                            ))}
                        </div>
                    </div>

                    <div className="md:col-span-3">
                        <div className="bg-white border border-sand-200 rounded-sm shadow-sm overflow-hidden flex flex-col h-[340px]">
                            {/* Chat Header */}
                            <div className="px-5 py-4 border-b border-sand-200 bg-sand-50/50 flex items-center gap-2">
                                <Robot size={14} className="text-brand animate-pulse" />
                                <span className="text-[10px] font-bold text-ink-600 tracking-wider uppercase">AI Financial Advisor</span>
                            </div>
                            
                            {/* Chat Area */}
                            <div className="flex-1 p-5 overflow-y-auto space-y-4 bg-sand-50/20 text-xs flex flex-col">
                                {chatMessages.map((msg, idx) => (
                                    <div
                                        key={idx}
                                        className={`flex gap-3 max-w-[85%] ${
                                            msg.sender === "user" ? "self-end ml-auto" : "self-start mr-auto"
                                        }`}
                                    >
                                        <div className={`p-4 border shadow-sm text-xs leading-relaxed ${
                                            msg.sender === "user"
                                                ? "bg-brand text-white border-brand rounded-2xl rounded-tr-sm"
                                                : "bg-white border-sand-200 text-ink-800 rounded-2xl rounded-tl-sm"
                                        }`}>
                                            {msg.sender === "user" ? (
                                                <div className="whitespace-pre-line font-medium">{msg.text}</div>
                                            ) : (
                                                <div 
                                                    className="prose prose-sm max-w-none text-left text-ink-800" 
                                                    dangerouslySetInnerHTML={{ __html: parseMarkdown(msg.text) }} 
                                                />
                                            )}
                                        </div>
                                    </div>
                                ))}

                                {typing && (
                                    <div className="flex gap-3 max-w-[80%] self-start mr-auto">
                                        <div className="p-3.5 rounded-2xl rounded-tl-sm border bg-white border-sand-200 text-ink-500 flex items-center gap-1 shadow-sm">
                                            <span className="h-1.5 w-1.5 bg-ink-400 rounded-full animate-bounce" style={{ animationDelay: "0ms" }}></span>
                                            <span className="h-1.5 w-1.5 bg-ink-400 rounded-full animate-bounce" style={{ animationDelay: "150ms" }}></span>
                                            <span className="h-1.5 w-1.5 bg-ink-400 rounded-full animate-bounce" style={{ animationDelay: "300ms" }}></span>
                                        </div>
                                    </div>
                                )}
                            </div>
                        </div>
                    </div>
                </div>
            </section>

            {/* FEATURES */}
            <section className="border-t border-sand-200 bg-white">
                <div className="max-w-7xl mx-auto px-6 md:px-10 py-24">
                    <div className="max-w-2xl">
                        <div className="text-xs tracking-[0.2em] uppercase font-bold text-ink-400 mb-4">Features</div>
                        <h2 className="font-heading text-3xl md:text-4xl tracking-tight font-medium text-ink-900">
                            Budgeting, finally at human speed.
                        </h2>
                    </div>
                    <div className="mt-16 grid grid-cols-1 md:grid-cols-2 gap-px bg-sand-200 border border-sand-200">
                        {FEATURES.map((f) => (
                            <div key={f.title} className="bg-white p-8 md:p-10 hover:bg-sand-50 transition">
                                <f.icon size={28} weight="duotone" className="text-brand" />
                                <h3 className="mt-5 font-heading text-xl tracking-tight text-ink-900 font-medium">
                                    {f.title}
                                </h3>
                                <p className="mt-3 text-ink-500 leading-relaxed">{f.body}</p>
                            </div>
                        ))}
                    </div>
                </div>
            </section>

            {/* CTA */}
            <section className="bg-sand-50 border-t border-sand-200">
                <div className="max-w-7xl mx-auto px-6 md:px-10 py-24 text-center">
                    <h2 className="font-heading text-3xl md:text-5xl tracking-tighter font-light text-ink-900 max-w-2xl mx-auto">
                        Start your first month in <span className="font-handwriting text-brand text-4xl md:text-6xl block sm:inline mt-1 sm:mt-0">under 60 seconds.</span>
                    </h2>
                    <Link
                        to="/signup"
                        data-testid="bottom-cta-signup"
                        className="mt-10 inline-flex items-center gap-2 h-12 px-8 bg-brand hover:bg-brand-hover text-white rounded-sm text-sm font-medium tracking-wide"
                    >
                        Create free account
                        <ArrowRight size={16} weight="bold" />
                    </Link>
                </div>
            </section>

            <footer className="bg-white border-t border-sand-200 text-ink-900 pt-24 pb-8 relative overflow-hidden">
                {/* Background Giant Text */}
                <div className="absolute inset-x-0 bottom-16 flex justify-center select-none pointer-events-none">
                    <span className="font-heading text-[12vw] font-black tracking-widest uppercase text-sand-200/60 leading-none">
                        POCKETPILOT
                    </span>
                </div>

                <div className="max-w-7xl mx-auto px-6 md:px-10 relative z-10 flex flex-col items-center">
                    {/* Centered Brand Title */}
                    <h2 className="font-heading text-2xl tracking-tight font-medium text-ink-900">
                        PocketPilot
                    </h2>

                    {/* Subtitle / Description */}
                    <p className="mt-4 text-sm text-ink-500 max-w-md text-center leading-relaxed font-light">
                        The ultimate AI-powered personal finance intelligence for modern professionals.
                        Track your budget, scan receipts, and get smart saving tips.
                    </p>

                    {/* Social Icons */}
                    <div className="mt-8 flex gap-5 text-ink-400">
                        <a href="https://twitter.com" target="_blank" rel="noreferrer" className="hover:text-brand transition">
                            <TwitterLogo size={20} />
                        </a>
                        <a href="https://github.com/Gaurxvv" target="_blank" rel="noreferrer" className="hover:text-brand transition">
                            <GithubLogo size={20} />
                        </a>
                        <a href="mailto:contact@pocketpilot.ai" className="hover:text-brand transition">
                            <EnvelopeSimple size={20} />
                        </a>
                    </div>

                    {/* Quick Links */}
                    <div className="mt-10 flex gap-8 text-[11px] font-semibold tracking-[0.2em] uppercase text-ink-400">
                        <Link to="/dashboard" className="hover:text-brand transition">Dashboard</Link>
                        <Link to="/transactions" className="hover:text-brand transition">Transactions</Link>
                        <Link to="/chat" className="hover:text-brand transition">AI Advisor</Link>
                    </div>

                    {/* Floating Center Circle Logo with Glow */}
                    <div className="mt-16 mb-20 relative flex items-center justify-center">
                        {/* Glow effect */}
                        <div className="absolute h-16 w-16 bg-brand/25 rounded-full blur-xl animate-pulse" />
                        {/* Circle logo */}
                        <img src="/logo.png" alt="PocketPilot Logo" className="relative h-16 w-16 object-contain" />
                    </div>

                    {/* Bottom Metadata */}
                    <div className="w-full border-t border-sand-200 pt-8 mt-4 flex flex-col sm:flex-row justify-between gap-4 text-[10px] font-mono tracking-widest text-ink-400 uppercase">
                        <span>© 2026 PocketPilot. All Rights Reserved.</span>
                        <span>Crafted by Gauravv</span>
                    </div>
                </div>
            </footer>
        </div>
    );
}
