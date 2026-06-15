import { Link } from "react-router-dom";
import Navbar from "../components/Navbar";
import { ArrowRight, ChartPieSlice, FileArrowUp, Lightbulb, Target } from "@phosphor-icons/react";

const FEATURES = [
    { icon: ChartPieSlice, title: "Clear Spending Lens", body: "Every rupee categorized automatically into Food, Transport, Bills and more — with crisp pie and trend charts." },
    { icon: FileArrowUp, title: "Bulk Import JSON & PDF", body: "Upload bank statements or JSON exports. We parse, de-duplicate, and preview before saving." },
    { icon: Lightbulb, title: "Insights That Act", body: "We point out where money leaks — high food delivery, surging subscriptions, budget pacing." },
    { icon: Target, title: "Budget With Teeth", body: "Set a monthly cap. We alert you the moment discretionary spend starts crowding essentials." },
];

export default function Landing() {
    return (
        <div className="min-h-screen bg-sand-50" data-testid="landing-page">
            <Navbar />

            {/* HERO */}
            <section className="relative overflow-hidden">
                <div className="max-w-7xl mx-auto px-6 md:px-10 pt-20 pb-24 md:pt-32 md:pb-40 grid md:grid-cols-5 gap-16 items-center">
                    <div className="md:col-span-3">
                        <div className="inline-flex items-center gap-2 text-xs tracking-[0.2em] uppercase font-bold text-brand bg-brand/5 px-3 py-1.5 border border-brand/20 rounded-sm mb-8">
                            <span className="h-1.5 w-1.5 bg-brand" /> Smart Budget Assistant
                        </div>
                        <h1 className="font-heading font-light tracking-tighter text-ink-900 text-5xl md:text-6xl lg:text-7xl leading-[1.02]">
                            Know where your <span className="italic font-medium text-brand">money really goes.</span>
                        </h1>
                        <p className="mt-8 text-lg text-ink-500 max-w-xl leading-relaxed">
                            A calm, honest budget companion. Log transactions, import statements,
                            and get insights that read like a friend — not a spreadsheet.
                        </p>
                        <div className="mt-10 flex flex-wrap items-center gap-4">
                            <Link
                                to="/signup"
                                data-testid="hero-cta-signup"
                                className="group inline-flex items-center gap-2 h-12 px-7 bg-brand hover:bg-brand-hover text-white rounded-sm text-sm font-medium tracking-wide transition-all hover:-translate-y-px"
                            >
                                Start for free
                                <ArrowRight size={16} weight="bold" className="transition group-hover:translate-x-0.5" />
                            </Link>
                            <Link
                                to="/login"
                                data-testid="hero-cta-login"
                                className="h-12 px-7 inline-flex items-center text-ink-700 hover:text-brand text-sm font-medium tracking-wide underline underline-offset-4 decoration-sand-300 hover:decoration-brand"
                            >
                                I already have an account
                            </Link>
                        </div>
                        <div className="mt-10 flex flex-wrap items-center gap-6 text-xs text-ink-400 tracking-wide">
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
                        Start your first month in <span className="italic text-brand">under 60 seconds.</span>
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

            <footer className="border-t border-sand-200 py-8">
                <div className="max-w-7xl mx-auto px-6 md:px-10 text-xs text-ink-400 tracking-wide flex justify-between">
                    <span>© Smart Budget Assistant</span>
                    <span>Built with calm.</span>
                </div>
            </footer>
        </div>
    );
}
