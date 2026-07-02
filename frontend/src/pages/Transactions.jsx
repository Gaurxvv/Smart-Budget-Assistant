import { useEffect, useState, useCallback, useMemo } from "react";
import { api, fmtINR, formatApiError } from "../lib/api";
import Navbar from "../components/Navbar";
import CategoryBadge from "../components/CategoryBadge";
import TransactionModal from "../components/TransactionModal";
import ImportModal from "../components/ImportModal";
import { Plus, FileArrowUp, PencilSimple, Trash, MagnifyingGlass, Sparkle } from "@phosphor-icons/react";
import { CATEGORIES } from "../components/categoryColors";
import Skeleton from "../components/ui/skeleton";

export default function Transactions() {
    const [txs, setTxs] = useState([]);
    const [loading, setLoading] = useState(true);
    const [err, setErr] = useState("");
    const [search, setSearch] = useState("");
    const [cat, setCat] = useState("");
    const [modalOpen, setModalOpen] = useState(false);
    const [editing, setEditing] = useState(null);
    const [importOpen, setImportOpen] = useState(false);
    const [scanning, setScanning] = useState(false);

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
                description: data.description,
                amount: data.amount,
                date: data.date,
                category: data.category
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

    useEffect(() => { load(); }, [load]);

    const filtered = useMemo(() => {
        const q = search.trim().toLowerCase();
        return txs.filter((t) =>
            (!q || t.description.toLowerCase().includes(q)) &&
            (!cat || t.category === cat)
        );
    }, [txs, search, cat]);

    const total = useMemo(() => filtered.reduce((s, t) => s + t.amount, 0), [filtered]);

    const onDelete = async (id) => {
        if (!window.confirm("Delete this transaction?")) return;
        try {
            await api.delete(`/transactions/${id}`);
            await load();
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
                </div>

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
                    <select
                        value={cat} onChange={(e) => setCat(e.target.value)}
                        data-testid="tx-category-filter"
                        className="h-11 px-3 bg-white border border-sand-300 rounded-sm outline-none text-sm min-w-[160px]"
                    >
                        <option value="">All categories</option>
                        {CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}
                    </select>
                    <div className="text-sm text-ink-500 md:ml-auto">
                        <span className="font-mono">{filtered.length}</span> shown · <span className="font-mono text-ink-900">{fmtINR(total)}</span>
                    </div>
                </div>

                {err && <div className="text-sm text-alertwarn-text bg-alertwarn-bg p-3 rounded-sm mb-4">{err}</div>}

                <div className="bg-white border border-sand-200 rounded-sm overflow-hidden">
                    {loading ? (
                        <div className="divide-y divide-sand-100" data-testid="tx-loading-skeleton">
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
                        <div className="p-12 text-center text-ink-400 text-sm">No transactions match.</div>
                    ) : (
                        <table className="w-full text-sm" data-testid="transactions-table">
                            <thead className="bg-sand-100 text-ink-500 text-xs uppercase tracking-[0.15em]">
                                <tr>
                                    <th className="text-left px-4 py-3 font-semibold">Date</th>
                                    <th className="text-left px-4 py-3 font-semibold">Description</th>
                                    <th className="text-left px-4 py-3 font-semibold">Category</th>
                                    <th className="text-left px-4 py-3 font-semibold">Source</th>
                                    <th className="text-right px-4 py-3 font-semibold">Amount</th>
                                    <th className="text-right px-4 py-3 font-semibold w-24">Actions</th>
                                </tr>
                            </thead>
                            <tbody>
                                {filtered.map((t) => (
                                    <tr key={t.id} className="border-t border-sand-100 hover:bg-sand-50/40" data-testid={`tx-row-${t.id}`}>
                                        <td className="px-4 py-3 font-mono text-xs text-ink-500">{t.date}</td>
                                        <td className="px-4 py-3 text-ink-900 font-medium">{t.description}</td>
                                        <td className="px-4 py-3"><CategoryBadge category={t.category} /></td>
                                        <td className="px-4 py-3 text-xs text-ink-400 uppercase tracking-wider">{t.import_source}</td>
                                        <td className="px-4 py-3 text-right font-mono text-ink-900">{fmtINR(t.amount)}</td>
                                        <td className="px-4 py-3 text-right">
                                            <div className="inline-flex items-center gap-1">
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
                    )}
                </div>
            </main>

            <TransactionModal
                open={modalOpen} onClose={() => setModalOpen(false)}
                existing={editing} onSaved={load}
            />
            <ImportModal
                open={importOpen} onClose={() => setImportOpen(false)}
                onSaved={load}
            />
        </div>
    );
}
