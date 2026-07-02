import { useEffect, useState } from "react";
import { api, formatApiError } from "../lib/api";
import { CATEGORIES } from "./categoryColors";
import { X, Sparkle } from "@phosphor-icons/react";

export default function TransactionModal({ open, onClose, onSaved, existing }) {
    const [description, setDescription] = useState("");
    const [amount, setAmount] = useState("");
    const [date, setDate] = useState(new Date().toISOString().slice(0, 10));
    const [category, setCategory] = useState("");
    const [err, setErr] = useState("");
    const [loading, setLoading] = useState(false);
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
            setDescription(data.description);
            setAmount(String(data.amount));
            setDate(data.date);
            setCategory(data.category);
        } catch (error) {
            setErr(formatApiError(error));
        } finally {
            setScanning(false);
            e.target.value = null;
        }
    };

    useEffect(() => {
        if (existing) {
            setDescription(existing.description);
            setAmount(String(existing.amount));
            setDate(existing.date);
            setCategory(existing.category);
        } else {
            setDescription(""); setAmount(""); setDate(new Date().toISOString().slice(0, 10)); setCategory("");
        }
        setErr("");
    }, [existing, open]);

    if (!open) return null;

    const submit = async (e) => {
        e.preventDefault();
        setErr("");
        setLoading(true);
        try {
            const payload = {
                description: description.trim(),
                amount: parseFloat(amount),
                date,
                category: category || null,
            };
            if (existing && existing.id) await api.put(`/transactions/${existing.id}`, payload);
            else await api.post("/transactions", payload);
            onSaved();
            onClose();
        } catch (e) {
            setErr(formatApiError(e));
        } finally { setLoading(false); }
    };

    return (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-stone-900/40 backdrop-blur-sm p-4" data-testid="transaction-modal">
            <div className="w-full max-w-md bg-white border border-sand-200 rounded-sm">
                <div className="flex items-center justify-between px-6 py-4 border-b border-sand-200">
                    <h3 className="font-heading text-xl tracking-tight text-ink-900 font-medium">
                        {existing && existing.id ? "Edit transaction" : "Add transaction"}
                    </h3>
                    <button onClick={onClose} data-testid="tx-modal-close" className="text-ink-400 hover:text-ink-900"><X size={20} /></button>
                </div>
                <form onSubmit={submit} className="p-6 space-y-4">
                    {!(existing && existing.id) && (
                        <div className="mb-2">
                            <label className="flex items-center justify-center gap-2 w-full h-11 border border-dashed border-sand-300 hover:border-brand hover:text-brand bg-sand-50 rounded-sm text-sm font-medium cursor-pointer transition">
                                <Sparkle size={16} className={scanning ? "text-brand animate-spin" : "text-brand"} />
                                {scanning ? "AI Scanning receipt…" : "Scan Receipt to Pre-fill"}
                                <input
                                    type="file"
                                    accept="image/*"
                                    className="hidden"
                                    onChange={handleReceiptScan}
                                    disabled={scanning}
                                />
                            </label>
                        </div>
                    )}
                    <div>
                        <label className="text-xs tracking-[0.2em] uppercase font-bold text-ink-400">Description</label>
                        <input
                            required value={description} onChange={(e) => setDescription(e.target.value)}
                            data-testid="tx-description-input"
                            placeholder="e.g., Swiggy dinner"
                            className="mt-2 w-full h-11 px-3 bg-white border border-sand-300 rounded-sm focus:border-brand focus:ring-1 focus:ring-brand outline-none"
                        />
                    </div>
                    <div className="grid grid-cols-2 gap-4">
                        <div>
                            <label className="text-xs tracking-[0.2em] uppercase font-bold text-ink-400">Amount (₹)</label>
                            <input
                                type="number" min="0" step="0.01" required value={amount}
                                onChange={(e) => setAmount(e.target.value)}
                                data-testid="tx-amount-input"
                                className="mt-2 w-full h-11 px-3 bg-white border border-sand-300 rounded-sm focus:border-brand focus:ring-1 focus:ring-brand outline-none font-mono"
                            />
                        </div>
                        <div>
                            <label className="text-xs tracking-[0.2em] uppercase font-bold text-ink-400">Date</label>
                            <input
                                type="date" required value={date} onChange={(e) => setDate(e.target.value)}
                                data-testid="tx-date-input"
                                className="mt-2 w-full h-11 px-3 bg-white border border-sand-300 rounded-sm focus:border-brand focus:ring-1 focus:ring-brand outline-none"
                            />
                        </div>
                    </div>
                    <div>
                        <label className="text-xs tracking-[0.2em] uppercase font-bold text-ink-400">Category (auto if empty)</label>
                        <select
                            value={category} onChange={(e) => setCategory(e.target.value)}
                            data-testid="tx-category-select"
                            className="mt-2 w-full h-11 px-3 bg-white border border-sand-300 rounded-sm focus:border-brand focus:ring-1 focus:ring-brand outline-none"
                        >
                            <option value="">Auto-detect</option>
                            {CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}
                        </select>
                    </div>
                    {err && <div className="text-sm text-alertwarn-text bg-alertwarn-bg p-2 rounded-sm">{err}</div>}
                    <div className="flex justify-end gap-2 pt-2">
                        <button type="button" onClick={onClose} className="h-11 px-5 bg-sand-200 hover:bg-sand-300 rounded-sm text-sm font-medium" data-testid="tx-cancel-btn">Cancel</button>
                        <button type="submit" disabled={loading} data-testid="tx-save-btn" className="h-11 px-6 bg-brand hover:bg-brand-hover disabled:opacity-60 text-white rounded-sm text-sm font-medium">
                            {loading ? "Saving…" : "Save"}
                        </button>
                    </div>
                </form>
            </div>
        </div>
    );
}
