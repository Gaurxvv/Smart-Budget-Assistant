import { useEffect, useState, useCallback, useMemo } from "react";
import { api, fmtINR, formatApiError } from "../lib/api";
import Navbar from "../components/Navbar";
import CategoryBadge from "../components/CategoryBadge";
import TransactionModal from "../components/TransactionModal";
import ImportModal from "../components/ImportModal";
import { Plus, FileArrowUp, PencilSimple, Trash, MagnifyingGlass, Sparkle, X, CalendarBlank, CaretDown } from "@phosphor-icons/react";
import { CATEGORIES } from "../components/categoryColors";
import Skeleton from "../components/ui/skeleton";
import CustomSelect from "../components/CustomSelect";
import { useAuth } from "../context/AuthContext";

export default function Transactions() {
    const { user } = useAuth();
    const [txs, setTxs] = useState([]);
    const [loading, setLoading] = useState(true);
    const [err, setErr] = useState("");
    const [search, setSearch] = useState("");
    const [cat, setCat] = useState("");
    const [modalOpen, setModalOpen] = useState(false);
    const [editing, setEditing] = useState(null);
    const [importOpen, setImportOpen] = useState(false);
    const [scanning, setScanning] = useState(false);

    // Recurring States
    const [activeTab, setActiveTab] = useState("ledger"); // "ledger" or "recurring"
    const [recurringTemplates, setRecurringTemplates] = useState([]);
    const [loadingRecurring, setLoadingRecurring] = useState(false);
    const [recurringModalOpen, setRecurringModalOpen] = useState(false);

    // Month Filter State
    const [monthFilter, setMonthFilter] = useState("");

    // Generate month options dynamically based on all transaction records
    const monthOptions = useMemo(() => {
        const monthsSet = new Set();

        // 1. Add current month
        const currentDate = new Date();
        const currentMonthKey = `${currentDate.getFullYear()}-${String(currentDate.getMonth() + 1).padStart(2, "0")}`;
        monthsSet.add(currentMonthKey);

        // 2. Add any historical months with existing transactions
        txs.forEach((t) => {
            if (t.date && t.date.length >= 7) {
                const monthKey = t.date.slice(0, 7); // YYYY-MM
                monthsSet.add(monthKey);
            }
        });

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
    }, [txs]);

    const handleReceiptScan = async (e) => {
        const file = e.target.files?.[0];
        if (!file) return;
        setScanning(true);
        setErr("");
        try {
            const form = new FormData();
            form.append("file", file);
            const { data } = await api.post("/transactions/scan", form, {
                headers: { "Content-Type": "multipart/form-data" },
            });
            setEditing({
                ...data,
                is_scan: true
            });
            setModalOpen(true);
        } catch (error) {
            setErr(formatApiError(error));
        } finally {
            setScanning(false);
            e.target.value = null;
        }
    };

    const load = useCallback(async () => {
        setLoading(true);
        try {
            const { data } = await api.get("/transactions");
            setTxs(data);
        } catch (e) { setErr(formatApiError(e)); }
        finally { setLoading(false); }
    }, []);

    const loadRecurring = useCallback(async () => {
        setLoadingRecurring(true);
        try {
            const { data } = await api.get("/recurring");
            setRecurringTemplates(data);
        } catch (e) { setErr(formatApiError(e)); }
        finally { setLoadingRecurring(false); }
    }, []);

    useEffect(() => {
        load();
        loadRecurring();
    }, [load, loadRecurring]);

    const [page, setPage] = useState(1);
    const itemsPerPage = 20;

    const filtered = useMemo(() => {
        const q = search.trim().toLowerCase();
        return txs.filter((t) =>
            (!q || t.description.toLowerCase().includes(q)) &&
            (!cat || t.category === cat) &&
            (!monthFilter || t.date.startsWith(monthFilter))
        );
    }, [txs, search, cat, monthFilter]);

    useEffect(() => {
        setPage(1);
    }, [search, cat, monthFilter]);

    const totalPages = Math.ceil(filtered.length / itemsPerPage);

    const paginatedTxs = useMemo(() => {
        const startIdx = (page - 1) * itemsPerPage;
        return filtered.slice(startIdx, startIdx + itemsPerPage);
    }, [filtered, page]);

    // Group paginated transactions month-wise
    const groupedTxs = useMemo(() => {
        const groups = {};
        paginatedTxs.forEach((t) => {
            const dateParts = t.date.split("-");
            if (dateParts.length < 2) return;
            const dateObj = new Date(t.date);
            const monthLabel = isNaN(dateObj.getTime())
                ? "Unknown Period"
                : dateObj.toLocaleDateString("en-US", { month: "long", year: "numeric" });
            if (!groups[monthLabel]) {
                groups[monthLabel] = [];
            }
            groups[monthLabel].push(t);
        });
        return groups;
    }, [paginatedTxs]);

    const total = useMemo(() => filtered.reduce((s, t) => s + t.amount, 0), [filtered]);

    const onDelete = async (id) => {
        if (!window.confirm("Delete this transaction?")) return;
        try {
            await api.delete(`/transactions/${id}`);
            await load();
        } catch (e) { setErr(formatApiError(e)); }
    };

    const deleteRecurring = async (id) => {
        if (!window.confirm("Delete this recurring template? No more automatic transactions will be generated from it.")) return;
        try {
            await api.delete(`/recurring/${id}`);
            await loadRecurring();
        } catch (e) { setErr(formatApiError(e)); }
    };

    return (
        <div className="min-h-screen bg-sand-50" data-testid="transactions-page">
            <Navbar />

            <main className="max-w-7xl mx-auto px-6 md:px-10 py-10 md:py-14">
                <div className="flex flex-col md:flex-row md:items-end md:justify-between gap-6 mb-8">
                    <div>
                        <div className="text-xs tracking-[0.2em] uppercase font-bold text-ink-400">Ledger</div>
                        <h1 className="font-heading text-4xl md:text-5xl tracking-tighter font-light text-ink-900 mt-1">
                            All <span className="italic text-brand">transactions</span>
                        </h1>
                    </div>
                    
                    {activeTab === "ledger" ? (
                        <div className="flex flex-wrap gap-2">
                            <label className="inline-flex items-center justify-center gap-2 h-11 px-5 bg-white border border-sand-300 hover:border-brand hover:text-brand rounded-sm text-sm font-medium cursor-pointer transition">
                                <Sparkle size={16} className="text-brand" /> {scanning ? "Scanning…" : "Scan Receipt"}
                                <input
                                    type="file"
                                    accept="image/*"
                                    className="hidden"
                                    onChange={handleReceiptScan}
                                    disabled={scanning}
                                />
                            </label>
                            <button onClick={() => setImportOpen(true)} data-testid="tx-page-import-btn" className="inline-flex items-center gap-2 h-11 px-5 bg-white border border-sand-300 hover:border-brand hover:text-brand rounded-sm text-sm font-medium">
                                <FileArrowUp size={16} /> Import
                            </button>
                            <button
                                onClick={() => { setEditing(null); setModalOpen(true); }}
                                data-testid="tx-page-add-btn"
                                className="inline-flex items-center gap-2 h-11 px-5 bg-brand hover:bg-brand-hover text-white rounded-sm text-sm font-medium"
                            >
                                <Plus size={16} weight="bold" /> Add transaction
                            </button>
                        </div>
                    ) : (
                        <div className="flex flex-wrap gap-2">
                            <button
                                onClick={() => setRecurringModalOpen(true)}
                                className="inline-flex items-center gap-2 h-11 px-5 bg-brand hover:bg-brand-hover text-white rounded-sm text-sm font-medium"
                            >
                                <Plus size={16} weight="bold" /> Add Recurring Template
                            </button>
                        </div>
                    )}
                </div>

                {/* Tabs */}
                <div className="flex border-b border-sand-200 mb-6">
                    <button
                        onClick={() => setActiveTab("ledger")}
                        className={`px-6 py-3 font-medium text-sm border-b-2 transition ${activeTab === "ledger" ? "border-brand text-brand font-semibold" : "border-transparent text-ink-500 hover:text-ink-900"}`}
                    >
                        Transaction Ledger
                    </button>
                    <button
                        onClick={() => setActiveTab("recurring")}
                        className={`px-6 py-3 font-medium text-sm border-b-2 transition ${activeTab === "recurring" ? "border-brand text-brand font-semibold" : "border-transparent text-ink-500 hover:text-ink-900"}`}
                    >
                        Recurring Templates & Rent
                    </button>
                </div>

                {err && <div className="text-sm text-alertwarn-text bg-alertwarn-bg p-3 rounded-sm mb-4">{err}</div>}

                {activeTab === "ledger" ? (
                    <>
                        {/* Filters */}
                        <div className="bg-white border border-sand-200 rounded-sm p-4 flex flex-col md:flex-row gap-3 md:items-center mb-4">
                            <div className="flex-1 relative">
                                <MagnifyingGlass size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-ink-400" />
                                <input
                                    value={search} onChange={(e) => setSearch(e.target.value)}
                                    placeholder="Search description…"
                                    data-testid="tx-search-input"
                                    className="w-full h-11 pl-9 pr-3 bg-white border border-sand-300 rounded-sm focus:border-brand focus:ring-1 focus:ring-brand outline-none text-sm"
                                />
                            </div>
                            <CustomSelect
                                value={monthFilter}
                                onChange={setMonthFilter}
                                options={[{ value: "", label: "All months" }, ...monthOptions]}
                                placeholder="All months"
                                className="min-w-[160px]"
                            />
                            <CustomSelect
                                value={cat}
                                onChange={setCat}
                                options={[{ value: "", label: "All categories" }, ...CATEGORIES.map(c => ({ value: c, label: c }))]}
                                placeholder="All categories"
                                className="min-w-[160px]"
                            />
                            <div className="text-sm text-ink-500 md:ml-auto">
                                <span className="font-mono">{filtered.length}</span> shown · <span className="font-mono text-ink-900">{fmtINR(total)}</span>
                            </div>
                        </div>

                        <div className="space-y-6">
                            {loading ? (
                                <div className="bg-white border border-sand-200 rounded-sm overflow-hidden divide-y divide-sand-100" data-testid="tx-loading-skeleton">
                                    {[1, 2, 3, 4, 5].map((i) => (
                                        <div key={i} className="flex items-center justify-between p-4">
                                            <Skeleton className="h-4 w-20" />
                                            <Skeleton className="h-4 w-48 ml-4" />
                                            <Skeleton className="h-6 w-16 ml-4" />
                                            <Skeleton className="h-4 w-12 ml-4" />
                                            <Skeleton className="h-4 w-20 ml-auto" />
                                        </div>
                                    ))}
                                </div>
                            ) : filtered.length === 0 ? (
                                <div className="bg-white border border-sand-200 rounded-sm p-12 text-center text-ink-400 text-sm">No transactions match.</div>
                            ) : (
                                Object.entries(groupedTxs).map(([monthLabel, items]) => (
                                    <div key={monthLabel} className="bg-white border border-sand-200 rounded-sm overflow-hidden">
                                        <div className="px-4 py-3 bg-sand-50 border-b border-sand-200 flex justify-between items-center">
                                            <h2 className="font-heading text-sm font-bold tracking-tight text-ink-800">{monthLabel}</h2>
                                            <span className="text-xs text-ink-400 font-mono font-medium">
                                                {items.length} transaction{items.length > 1 ? "s" : ""} · {fmtINR(items.reduce((s, x) => s + x.amount, 0))}
                                            </span>
                                        </div>
                                         {/* Desktop view table */}
                                         <div className="hidden sm:block">
                                             <table className="w-full text-sm" data-testid="transactions-table">
                                                 <thead className="bg-sand-100/50 text-ink-500 text-xs uppercase tracking-[0.15em]">
                                                     <tr>
                                                         <th className="text-left px-2 sm:px-4 py-3 font-semibold">Date</th>
                                                         <th className="text-left px-2 sm:px-4 py-3 font-semibold">Description</th>
                                                         <th className="text-left px-2 sm:px-4 py-3 font-semibold">Category</th>
                                                         <th className="hidden sm:table-cell text-left px-2 sm:px-4 py-3 font-semibold">Source</th>
                                                         <th className="text-right px-2 sm:px-4 py-3 font-semibold">Amount</th>
                                                         <th className="text-right px-2 sm:px-4 py-3 font-semibold w-16 sm:w-24">Actions</th>
                                                     </tr>
                                                 </thead>
                                                 <tbody>
                                                     {items.map((t) => (
                                                         <tr key={t.id} className="border-t border-sand-100 hover:bg-sand-50/40" data-testid={`tx-row-${t.id}`}>
                                                             <td className="px-2 sm:px-4 py-3 font-mono text-xs text-ink-500 whitespace-nowrap">{t.date}</td>
                                                             <td className="px-2 sm:px-4 py-3 text-ink-900 font-medium truncate max-w-[100px] sm:max-w-none" title={t.description}>{t.description}</td>
                                                             <td className="px-2 sm:px-4 py-3"><CategoryBadge category={t.category} /></td>
                                                             <td className="hidden sm:table-cell px-2 sm:px-4 py-3 text-xs text-ink-400 uppercase tracking-wider">{t.import_source}</td>
                                                             <td className="px-2 sm:px-4 py-3 text-right font-mono text-ink-900">{fmtINR(t.amount)}</td>
                                                             <td className="px-2 sm:px-4 py-3 text-right">
                                                                 <div className="inline-flex items-center gap-0.5 sm:gap-1">
                                                                     <button
                                                                         onClick={() => { setEditing(t); setModalOpen(true); }}
                                                                         data-testid={`tx-edit-${t.id}`}
                                                                         className="h-8 w-8 inline-flex items-center justify-center text-ink-500 hover:text-brand hover:bg-sand-100 rounded-sm"
                                                                         title="Edit"
                                                                     >
                                                                         <PencilSimple size={16} />
                                                                     </button>
                                                                     <button
                                                                         onClick={() => onDelete(t.id)}
                                                                         data-testid={`tx-delete-${t.id}`}
                                                                         className="h-8 w-8 inline-flex items-center justify-center text-ink-500 hover:text-alertwarn-text hover:bg-alertwarn-bg rounded-sm"
                                                                         title="Delete"
                                                                     >
                                                                         <Trash size={16} />
                                                                     </button>
                                                                 </div>
                                                             </td>
                                                         </tr>
                                                     ))}
                                                 </tbody>
                                             </table>
                                         </div>

                                         {/* Mobile view list cards */}
                                         <div className="block sm:hidden divide-y divide-sand-100">
                                             {items.map((t) => (
                                                 <div key={t.id} className="p-4 flex flex-col gap-2 hover:bg-sand-50/20" data-testid={`tx-row-mobile-${t.id}`}>
                                                     <div className="flex justify-between items-start gap-2">
                                                         <span className="text-sm font-medium text-ink-900 line-clamp-2" title={t.description}>
                                                             {t.description}
                                                         </span>
                                                         <span className="text-sm font-semibold font-mono text-ink-900 whitespace-nowrap">
                                                             {fmtINR(t.amount)}
                                                         </span>
                                                     </div>
                                                     <div className="flex justify-between items-center text-xs">
                                                         <div className="flex items-center gap-2">
                                                             <span className="font-mono text-ink-400">{t.date}</span>
                                                             <CategoryBadge category={t.category} />
                                                         </div>
                                                         <div className="flex items-center gap-1">
                                                             <button
                                                                 onClick={() => { setEditing(t); setModalOpen(true); }}
                                                                 className="h-8 w-8 inline-flex items-center justify-center text-ink-500 hover:text-brand"
                                                                 title="Edit"
                                                                     >
                                                                 <PencilSimple size={16} />
                                                             </button>
                                                             <button
                                                                 onClick={() => onDelete(t.id)}
                                                                 className="h-8 w-8 inline-flex items-center justify-center text-ink-500 hover:text-alertwarn-text"
                                                                 title="Delete"
                                                             >
                                                                 <Trash size={16} />
                                                             </button>
                                                         </div>
                                                     </div>
                                                 </div>
                                             ))}
                                         </div>
                                     </div>
                                 ))
                             )}
                            {totalPages > 1 && (
                                <div className="mt-6 flex flex-col sm:flex-row items-center justify-between gap-4 bg-white border border-sand-200 rounded-sm p-4 shadow-sm text-sm">
                                    <span className="text-ink-500 font-medium">
                                        Showing {Math.min(filtered.length, (page - 1) * itemsPerPage + 1)}-{Math.min(filtered.length, page * itemsPerPage)} of {filtered.length} transactions
                                    </span>
                                    <div className="flex gap-2">
                                        <button
                                            disabled={page === 1}
                                            onClick={() => setPage(p => Math.max(1, p - 1))}
                                            className="h-9 px-4 bg-white border border-sand-200 text-ink-700 hover:border-brand hover:text-brand rounded-sm disabled:opacity-40 disabled:hover:text-ink-700 disabled:hover:border-sand-200 transition font-medium text-xs shadow-sm"
                                        >
                                            Previous
                                        </button>
                                        <button
                                            disabled={page === totalPages}
                                            onClick={() => setPage(p => Math.min(totalPages, p + 1))}
                                            className="h-9 px-4 bg-white border border-sand-200 text-ink-700 hover:border-brand hover:text-brand rounded-sm disabled:opacity-40 disabled:hover:text-ink-700 disabled:hover:border-sand-200 transition font-medium text-xs shadow-sm"
                                        >
                                            Next
                                        </button>
                                    </div>
                                </div>
                            )}
                        </div>
                    </>
                ) : (
                    <div className="bg-white border border-sand-200 rounded-sm overflow-hidden p-6">
                        <div className="text-sm text-ink-500 mb-4">
                            These templates will automatically generate standard transactions at the start of each month on the designated day.
                        </div>
                        {loadingRecurring ? (
                            <div className="space-y-4">
                                {[1, 2, 3].map((i) => (
                                    <div key={i} className="flex items-center justify-between p-4 border border-sand-100 rounded-sm">
                                        <Skeleton className="h-4 w-32" />
                                        <Skeleton className="h-4 w-20" />
                                        <Skeleton className="h-4 w-12" />
                                    </div>
                                ))}
                            </div>
                        ) : recurringTemplates.length === 0 ? (
                            <div className="p-12 text-center text-ink-400 text-sm border border-dashed border-sand-200 rounded-sm">
                                No recurring templates defined yet. Add one to auto-generate expenses like rent or Netflix subscriptions monthly!
                            </div>
                        ) : (
                            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                {recurringTemplates.map((item) => (
                                    <div key={item.id} className="flex items-center justify-between p-4 border border-sand-200 hover:border-brand rounded-sm bg-sand-50/50 transition">
                                        <div className="space-y-1">
                                            <div className="font-semibold text-ink-900 flex items-center gap-2">
                                                <CalendarBlank size={16} className="text-brand" />
                                                {item.description}
                                            </div>
                                            <div className="text-xs text-ink-500 flex items-center gap-2">
                                                <CategoryBadge category={item.category} />
                                                <span>• Due on Day {item.day_of_month} of every month</span>
                                            </div>
                                        </div>
                                        <div className="flex items-center gap-4">
                                            <span className="font-mono font-bold text-ink-900">{fmtINR(item.amount)}</span>
                                            <button
                                                onClick={() => deleteRecurring(item.id)}
                                                className="h-8 w-8 inline-flex items-center justify-center text-ink-400 hover:text-alertwarn-text hover:bg-alertwarn-bg rounded-sm transition"
                                                title="Remove recurring template"
                                            >
                                                <Trash size={16} />
                                            </button>
                                        </div>
                                    </div>
                                ))}
                            </div>
                        )}
                    </div>
                )}
            </main>

            <TransactionModal
                open={modalOpen} onClose={() => setModalOpen(false)}
                existing={editing} onSaved={() => { load(); loadRecurring(); }}
            />
            <ImportModal
                open={importOpen} onClose={() => setImportOpen(false)}
                onSaved={load}
            />
            <RecurringTemplateModal
                open={recurringModalOpen}
                onClose={() => setRecurringModalOpen(false)}
                onSaved={loadRecurring}
            />
        </div>
    );
}

function RecurringTemplateModal({ open, onClose, onSaved }) {
    const [description, setDescription] = useState("");
    const [amount, setAmount] = useState("");
    const [category, setCategory] = useState("");
    const [dayOfMonth, setDayOfMonth] = useState("1");
    const [err, setErr] = useState("");
    const [loading, setLoading] = useState(false);

    useEffect(() => {
        if (open) {
            setDescription("");
            setAmount("");
            setCategory("");
            setDayOfMonth("1");
            setErr("");
        }
    }, [open]);

    if (!open) return null;

    const submit = async (e) => {
        e.preventDefault();
        setErr("");
        setLoading(true);
        try {
            await api.post("/recurring", {
                description: description.trim(),
                amount: parseFloat(amount),
                category: category || "Others",
                day_of_month: parseInt(dayOfMonth),
            });
            onSaved();
            onClose();
        } catch (e) {
            setErr(formatApiError(e));
        } finally {
            setLoading(false);
        }
    };

    return (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-stone-900/40 backdrop-blur-sm p-4">
            <div className="w-full max-w-md bg-white border border-sand-200 rounded-sm">
                <div className="flex items-center justify-between px-6 py-4 border-b border-sand-200">
                    <h3 className="font-heading text-xl tracking-tight text-ink-900 font-medium">Add Recurring Template</h3>
                    <button onClick={onClose} className="text-ink-400 hover:text-ink-900"><X size={20} /></button>
                </div>
                <form onSubmit={submit} className="p-6 space-y-4">
                    <div>
                        <label className="text-xs tracking-[0.2em] uppercase font-bold text-ink-400">Description</label>
                        <input
                            required value={description} onChange={(e) => setDescription(e.target.value)}
                            placeholder="e.g., Monthly Rent"
                            className="mt-2 w-full h-11 px-3 bg-white border border-sand-300 rounded-sm focus:border-brand focus:ring-1 focus:ring-brand outline-none"
                        />
                    </div>
                    <div className="grid grid-cols-2 gap-4">
                        <div>
                            <label className="text-xs tracking-[0.2em] uppercase font-bold text-ink-400">Amount (₹)</label>
                            <input
                                type="number" min="0" step="0.01" required value={amount}
                                onChange={(e) => setAmount(e.target.value)}
                                className="mt-2 w-full h-11 px-3 bg-white border border-sand-300 rounded-sm focus:border-brand focus:ring-1 focus:ring-brand outline-none font-mono"
                            />
                        </div>
                        <div>
                            <label className="text-xs tracking-[0.2em] uppercase font-bold text-ink-400">Day of Month</label>
                            <input
                                type="number" min="1" max="31" required value={dayOfMonth}
                                onChange={(e) => setDayOfMonth(e.target.value)}
                                className="mt-2 w-full h-11 px-3 bg-white border border-sand-300 rounded-sm focus:border-brand focus:ring-1 focus:ring-brand outline-none font-mono"
                            />
                        </div>
                    </div>
                    <div>
                        <label className="text-xs tracking-[0.2em] uppercase font-bold text-ink-400">Category</label>
                        <select
                            required value={category} onChange={(e) => setCategory(e.target.value)}
                            className="mt-2 w-full h-11 px-3 bg-white border border-sand-300 rounded-sm focus:border-brand focus:ring-1 focus:ring-brand outline-none"
                        >
                            <option value="">Select Category</option>
                            {CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}
                        </select>
                    </div>
                    {err && <div className="text-sm text-alertwarn-text bg-alertwarn-bg p-2 rounded-sm">{err}</div>}
                    <div className="flex justify-end gap-2 pt-2">
                        <button type="button" onClick={onClose} className="h-11 px-5 bg-sand-200 hover:bg-sand-300 rounded-sm text-sm font-medium">Cancel</button>
                        <button type="submit" disabled={loading} className="h-11 px-6 bg-brand hover:bg-brand-hover disabled:opacity-60 text-white rounded-sm text-sm font-medium">
                            {loading ? "Adding…" : "Add"}
                        </button>
                    </div>
                </form>
            </div>
        </div>
    );
}
