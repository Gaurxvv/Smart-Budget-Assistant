import { useEffect, useState, useCallback, useMemo } from "react";
import { api, fmtINR } from "../lib/api";
import { useAuth } from "../context/AuthContext";
import Navbar from "../components/Navbar";
import CategoryPieChart from "../components/CategoryPieChart";
import TrendBarChart from "../components/TrendBarChart";
import CategoryBadge from "../components/CategoryBadge";
import BudgetModal from "../components/BudgetModal";
import ImportModal from "../components/ImportModal";
import TransactionModal from "../components/TransactionModal";
import AlertsPanel from "../components/AlertsPanel";
import SavingTipsModal from "../components/SavingTipsModal";
import { toast } from "sonner";
import { Link } from "react-router-dom";
import Skeleton from "../components/ui/skeleton";
import CustomSelect from "../components/CustomSelect";
import {
    Wallet, TrendUp, Target, ListBullets, Lightbulb,
    WarningCircle, Plus, FileArrowUp, DownloadSimple, PiggyBank, CaretDown,
} from "@phosphor-icons/react";

export default function Dashboard() {
    const { user, refreshUser } = useAuth();
    const [summary, setSummary] = useState(null);
    const [budgetOpen, setBudgetOpen] = useState(false);
    const [importOpen, setImportOpen] = useState(false);
    const [txOpen, setTxOpen] = useState(false);
    const [tipsOpen, setTipsOpen] = useState(false);
    const [downloading, setDownloading] = useState(false);

    // Selected month state (YYYY-MM)
    const [selectedMonth, setSelectedMonth] = useState(() => new Date().toISOString().slice(0, 7));

    // Generate month options dynamically based on active transactions
    const monthOptions = useMemo(() => {
        const monthsSet = new Set();

        // 1. Add current month
        const currentDate = new Date();
        const currentMonthKey = `${currentDate.getFullYear()}-${String(currentDate.getMonth() + 1).padStart(2, "0")}`;
        monthsSet.add(currentMonthKey);

        // 2. Add any historical months with existing transactions
        if (summary?.active_months) {
            summary.active_months.forEach(m => {
                if (m && m.length === 7) monthsSet.add(m);
            });
        }

        // Sort keys descending (latest month first)
        const sortedKeys = Array.from(monthsSet).sort().reverse();
        return sortedKeys.map((key) => {
            const [year, month] = key.split("-");
            const date = new Date(parseInt(year), parseInt(month) - 1, 1);
            return {
                value: key,
                label: date.toLocaleDateString("en-US", { month: "long", year: "numeric" })
            };
        });
    }, [summary]);

    const load = useCallback(async () => {
        const { data } = await api.get(`/dashboard/summary?month=${selectedMonth}`);
        setSummary(data);
    }, [selectedMonth]);

    useEffect(() => {
        setSummary(null);
        load();
    }, [selectedMonth, load]);

    // Fire a toast when new summary shows danger alerts (budget exceeded)
    useEffect(() => {
        if (!summary) return;
        const danger = (summary.alerts || []).find((a) => a.severity === "danger");
        if (danger) {
            toast.error(danger.title, { description: danger.message, duration: 5000 });
        }
    }, [summary]);

    const downloadReport = async () => {
        setDownloading(true);
        try {
            const res = await api.get(`/report/monthly?month=${selectedMonth}`, {
                responseType: "blob",
            });
            const url = URL.createObjectURL(res.data);
            const a = document.createElement("a");
            a.href = url;
            a.download = `smart-budget-${selectedMonth}.pdf`;
            document.body.appendChild(a);
            a.click();
            a.remove();
            URL.revokeObjectURL(url);
            toast.success("Report downloaded");
        } catch (e) {
            console.error("Could not download report", e);
        } finally {
            setDownloading(false);
        }
    };

    if (!summary) {
        return (
            <div className="min-h-screen bg-sand-50">
                <Navbar />
                <main className="max-w-7xl mx-auto px-6 md:px-10 py-10 md:py-14">
                    {/* Header Skeleton */}
                    <div className="flex flex-col md:flex-row md:items-end md:justify-between gap-6 mb-10">
                        <div>
                            <Skeleton className="h-4 w-24 mb-2" />
                            <Skeleton className="h-10 w-64 mb-2" />
                            <Skeleton className="h-4 w-48" />
                        </div>
                        <div className="flex flex-wrap gap-2">
                            <Skeleton className="h-11 w-28" />
                            <Skeleton className="h-11 w-24" />
                            <Skeleton className="h-11 w-36" />
                            <Skeleton className="h-11 w-36" />
                        </div>
                    </div>

                    {/* Cards Skeleton */}
                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
                        {[1, 2, 3, 4].map((i) => (
                            <div key={i} className="bg-white border border-sand-200 rounded-sm p-6">
                                <div className="flex items-center justify-between">
                                    <Skeleton className="h-3 w-28" />
                                    <Skeleton className="h-4 w-4" />
                                </div>
                                <Skeleton className="h-9 w-36 mt-4" />
                            </div>
                        ))}
                    </div>

                    {/* Charts Skeleton */}
                    <div className="grid grid-cols-1 lg:grid-cols-5 gap-6 mt-8">
                        <div className="lg:col-span-2 bg-white border border-sand-200 rounded-sm p-6">
                            <Skeleton className="h-6 w-32 mb-4" />
                            <div className="flex justify-center py-6">
                                <Skeleton className="h-40 w-40 rounded-full" />
                            </div>
                            <div className="space-y-3 mt-4">
                                {[1, 2, 3].map((i) => (
                                    <div key={i} className="flex justify-between">
                                        <Skeleton className="h-4 w-20" />
                                        <Skeleton className="h-4 w-12" />
                                    </div>
                                ))}
                            </div>
                        </div>
                        <div className="lg:col-span-3 bg-white border border-sand-200 rounded-sm p-6">
                            <Skeleton className="h-6 w-32 mb-2" />
                            <Skeleton className="h-3 w-40 mb-6" />
                            <Skeleton className="h-48 w-full" />
                        </div>
                    </div>

                    {/* Insights & Suggestions Skeleton */}
                    <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 mt-6">
                        <div className="bg-white border border-sand-200 rounded-sm p-6">
                            <Skeleton className="h-6 w-24 mb-4" />
                            <div className="space-y-3">
                                <Skeleton className="h-4 w-full" />
                                <Skeleton className="h-4 w-5/6" />
                                <Skeleton className="h-4 w-4/5" />
                            </div>
                        </div>
                        <div className="bg-[#1A1C1A] rounded-sm p-6">
                            <Skeleton className="h-6 w-36 mb-4 bg-white/10" />
                            <div className="space-y-3">
                                <Skeleton className="h-4 w-full bg-white/10" />
                                <Skeleton className="h-4 w-11/12 bg-white/10" />
                                <Skeleton className="h-4 w-4/5 bg-white/10" />
                            </div>
                        </div>
                    </div>
                </main>
            </div>
        );
    }

    const budget = summary.monthly_budget;
    const pct = budget > 0 ? Math.min(100, (summary.total_spending / budget) * 100) : 0;

    return (
        <div className="min-h-screen bg-sand-50" data-testid="dashboard-page">
            <Navbar />

            {/* Alert banner */}
            {summary.budget_exceeded && (
                <div className="bg-alertwarn-bg border-b border-alertwarn-text/20" data-testid="budget-alert">
                    <div className="max-w-7xl mx-auto px-6 md:px-10 py-3 flex items-center gap-3 text-sm">
                        <WarningCircle size={18} weight="duotone" className="text-alertwarn-text" />
                        <span className="text-alertwarn-text font-medium">
                            You've exceeded your monthly budget by {fmtINR(summary.total_spending - budget)}.
                        </span>
                    </div>
                </div>
            )}

            <main className="max-w-7xl mx-auto px-6 md:px-10 py-10 md:py-14">
                {/* Header */}
                <div className="flex flex-col md:flex-row md:items-end md:justify-between gap-6 mb-10">
                    <div>
                        <div className="text-xs tracking-[0.2em] uppercase font-bold text-ink-400">
                            {monthOptions.find(o => o.value === selectedMonth)?.label}
                        </div>
                        <h1 className="font-heading text-4xl md:text-5xl tracking-tighter font-light text-ink-900 mt-1">
                            Hello, <span className="italic font-medium text-brand">{user?.name?.split(" ")[0]}</span><span className="ml-0.5">.</span>
                        </h1>
                        <p className="text-ink-500 mt-2">Here's where your money went in {monthOptions.find(o => o.value === selectedMonth)?.label}.</p>
                    </div>
                    <div className="flex flex-wrap gap-2">
                        <CustomSelect
                            value={selectedMonth}
                            onChange={setSelectedMonth}
                            options={monthOptions}
                            btnClassName="!h-11 !px-4 !rounded-sm !text-sm !font-medium !text-ink-700 !border-sand-300 hover:!border-brand hover:!text-brand"
                            className="min-w-[150px]"
                        />
                        <button onClick={() => setBudgetOpen(true)} data-testid="set-budget-btn" className="inline-flex items-center gap-2 h-11 px-5 bg-white border border-sand-300 hover:border-brand hover:text-brand rounded-sm text-sm font-medium transition">
                            <Target size={16} /> {budget > 0 ? "Edit budget" : "Set budget"}
                        </button>
                        <button onClick={() => setImportOpen(true)} data-testid="dashboard-import-btn" className="inline-flex items-center gap-2 h-11 px-5 bg-white border border-sand-300 hover:border-brand hover:text-brand rounded-sm text-sm font-medium transition">
                            <FileArrowUp size={16} /> Import
                        </button>
                        <button
                            onClick={downloadReport} disabled={downloading}
                            data-testid="download-report-btn"
                            className="inline-flex items-center gap-2 h-11 px-5 bg-white border border-sand-300 hover:border-brand hover:text-brand disabled:opacity-50 rounded-sm text-sm font-medium transition"
                        >
                            <DownloadSimple size={16} /> {downloading ? "Preparing…" : "Download report"}
                        </button>
                        <button onClick={() => setTxOpen(true)} data-testid="dashboard-add-tx-btn" className="inline-flex items-center gap-2 h-11 px-5 bg-brand hover:bg-brand-hover text-white rounded-sm text-sm font-medium transition">
                            <Plus size={16} weight="bold" /> Add transaction
                        </button>
                    </div>
                </div>

                <AlertsPanel alerts={summary.alerts} />

                {/* Summary cards */}
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 stagger" data-testid="summary-cards">
                    <SummaryCard label="Total spending" value={fmtINR(summary.total_spending)} icon={Wallet} testId="card-total" />
                    <SummaryCard
                        label="Remaining budget"
                        value={budget > 0 ? fmtINR(summary.remaining_budget) : "—"}
                        icon={Target}
                        intent={summary.budget_exceeded ? "warn" : "ok"}
                        testId="card-remaining"
                        sub={
                            budget > 0 ? (
                                <div className="mt-3 h-1 bg-sand-200 overflow-hidden">
                                    <div className="h-full" style={{ width: `${pct}%`, backgroundColor: summary.budget_exceeded ? "#C84C31" : "#2C5545" }} />
                                </div>
                            ) : null
                        }
                    />
                    <SummaryCard label="Highest category" value={summary.highest_category || "—"} icon={TrendUp} testId="card-highest" />
                    <SummaryCard label="Transactions" value={String(summary.transactions_count)} icon={ListBullets} testId="card-count" />
                </div>

                {/* Charts */}
                <div className="grid grid-cols-1 lg:grid-cols-5 gap-6 mt-8">
                    <div className="lg:col-span-2 bg-white border border-sand-200 rounded-sm p-6">
                        <div className="flex items-center justify-between mb-4">
                            <h3 className="font-heading text-xl tracking-tight font-medium text-ink-900">By category</h3>
                            <span className="text-xs text-ink-400 font-mono">{fmtINR(summary.total_spending)}</span>
                        </div>
                        <CategoryPieChart totals={summary.category_totals} />
                        <div className="mt-4 space-y-2">
                            {Object.entries(summary.category_totals).sort((a, b) => b[1] - a[1]).map(([k, v]) => (
                                <div key={k} className="flex items-center justify-between text-sm">
                                    <CategoryBadge category={k} />
                                    <div className="flex items-center gap-3">
                                        <span className="text-ink-400 text-xs font-mono">
                                            {(summary.category_percentages[k] || 0).toFixed(1)}%
                                        </span>
                                        <span className="font-mono text-ink-900">{fmtINR(v)}</span>
                                    </div>
                                </div>
                            ))}
                        </div>
                    </div>
                    <div className="lg:col-span-3 bg-white border border-sand-200 rounded-sm p-6">
                        <h3 className="font-heading text-xl tracking-tight font-medium text-ink-900">Daily spend</h3>
                        <p className="text-xs text-ink-400 mt-1">For the selected month period.</p>
                        <div className="mt-4">
                            <TrendBarChart data={summary.daily_trend} />
                        </div>
                    </div>
                </div>

                {/* Insights + Suggestions */}
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 mt-6">
                    <div className="bg-white border border-sand-200 rounded-sm p-6" data-testid="insights-card">
                        <div className="flex items-center gap-3 mb-4">
                            <div className="h-9 w-9 bg-brand-soft text-brand flex items-center justify-center rounded-sm">
                                <WarningCircle size={18} weight="duotone" />
                            </div>
                            <h3 className="font-heading text-xl tracking-tight font-medium text-ink-900">Insights</h3>
                        </div>
                        <ul className="space-y-3">
                            {summary.insights.map((i, idx) => (
                                <li key={idx} className="flex gap-3 text-sm text-ink-700 leading-relaxed">
                                    <span className="mt-1.5 h-1.5 w-1.5 rounded-full bg-brand flex-shrink-0" />
                                    {i}
                                </li>
                            ))}
                        </ul>
                    </div>
                    <div className="bg-[#1A1C1A] text-white rounded-sm p-6 relative overflow-hidden" data-testid="suggestions-card">
                        <div className="flex items-center justify-between mb-4">
                            <div className="flex items-center gap-3">
                                <div className="h-9 w-9 bg-white/10 text-yellow-200 flex items-center justify-center rounded-sm">
                                    <Lightbulb size={18} weight="duotone" />
                                </div>
                                <h3 className="font-heading text-xl tracking-tight font-medium">Smart suggestions</h3>
                            </div>
                            <button
                                onClick={() => setTipsOpen(true)}
                                data-testid="more-saving-tips-btn"
                                className="inline-flex items-center gap-1.5 h-9 px-3 bg-white/10 hover:bg-white/20 text-white/90 rounded-sm text-xs font-medium transition"
                            >
                                <PiggyBank size={14} /> More tips
                            </button>
                        </div>
                        <ul className="space-y-3">
                            {summary.suggestions.map((s, idx) => (
                                <li key={idx} className="flex gap-3 text-sm text-white/80 leading-relaxed">
                                    <span className="font-mono text-yellow-200 flex-shrink-0">{String(idx + 1).padStart(2, "0")}</span>
                                    {s}
                                </li>
                            ))}
                        </ul>
                    </div>
                </div>

                {/* Recent transactions */}
                <div className="bg-white border border-sand-200 rounded-sm p-6 mt-6" data-testid="recent-transactions">
                    <div className="flex items-center justify-between mb-4">
                        <h3 className="font-heading text-xl tracking-tight font-medium text-ink-900">Recent activity</h3>
                        <Link to="/transactions" className="text-sm text-brand hover:underline underline-offset-4">View all →</Link>
                    </div>
                    {summary.recent_transactions.length === 0 ? (
                        <div className="text-sm text-ink-400 py-10 text-center">No transactions yet. Add your first one.</div>
                    ) : (
                        <div className="divide-y divide-sand-100">
                            {summary.recent_transactions.map((t) => (
                                <div key={t.id} className="flex items-center justify-between py-3 text-sm">
                                    <div className="flex-1 min-w-0">
                                        <div className="font-medium text-ink-900 truncate">{t.description}</div>
                                        <div className="text-xs text-ink-400 font-mono mt-0.5">{t.date} · {t.import_source}</div>
                                    </div>
                                    <div className="flex items-center gap-4">
                                        <CategoryBadge category={t.category} />
                                        <span className="font-mono text-ink-900 w-24 text-right">{fmtINR(t.amount)}</span>
                                    </div>
                                </div>
                            ))}
                        </div>
                    )}
                </div>
            </main>

            <BudgetModal
                open={budgetOpen} onClose={() => setBudgetOpen(false)}
                current={budget}
                onSaved={async () => { await refreshUser(); await load(); }}
            />
            <ImportModal
                open={importOpen} onClose={() => setImportOpen(false)}
                onSaved={() => load()}
            />
            <TransactionModal
                open={txOpen} onClose={() => setTxOpen(false)}
                existing={null} onSaved={load}
            />
            <SavingTipsModal
                open={tipsOpen} onClose={() => setTipsOpen(false)}
                month={selectedMonth}
            />
        </div>
    );
}

function SummaryCard({ label, value, icon: Icon, intent, sub, testId }) {
    const tone = intent === "warn" ? "text-alertwarn-text" : intent === "ok" ? "text-alertok-text" : "text-ink-900";
    return (
        <div
            data-testid={testId}
            className="bg-white border border-sand-200 rounded-sm p-6 hover:-translate-y-px hover:shadow-sm transition-all"
        >
            <div className="flex items-center justify-between">
                <div className="text-xs tracking-[0.2em] uppercase font-bold text-ink-400">{label}</div>
                <Icon size={18} className="text-ink-400" weight="duotone" />
            </div>
            <div className={`mt-4 font-mono text-3xl tracking-tighter font-medium ${tone}`}>{value}</div>
            {sub}
        </div>
    );
}
