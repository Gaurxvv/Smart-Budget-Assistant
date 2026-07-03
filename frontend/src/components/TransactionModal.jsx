import { useEffect, useState } from "react";
import { api, formatApiError } from "../lib/api";
import { CATEGORIES } from "./categoryColors";
import { X, Sparkle, CaretDown } from "@phosphor-icons/react";
import CustomSelect from "./CustomSelect";

export default function TransactionModal({ open, onClose, onSaved, existing }) {
    const [description, setDescription] = useState("");
    const [amount, setAmount] = useState("");
    const [date, setDate] = useState(new Date().toISOString().slice(0, 10));
    const [category, setCategory] = useState("");
    const [err, setErr] = useState("");
    const [loading, setLoading] = useState(false);
    const [scanning, setScanning] = useState(false);
    const [scanMeta, setScanMeta] = useState(null);

    // Recurring state
    const [isRecurring, setIsRecurring] = useState(false);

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
            setScanMeta({
                description: data.description,
                normalized_merchant: data.normalized_merchant,
                alternative_categories: data.alternative_categories,
                confidence: data.confidence,
                is_duplicate: data.is_duplicate,
                duplicate_reason: data.duplicate_reason
            });
        } catch (error) {
            setErr(formatApiError(error));
        } finally {
            setScanning(false);
            e.target.value = null;
        }
    };

    useEffect(() => {
        setIsRecurring(false);
        if (existing) {
            setDescription(existing.description);
            setAmount(String(existing.amount));
            setDate(existing.date);
            setCategory(existing.category);
            if (existing.is_scan) {
                setScanMeta({
                    description: existing.description,
                    normalized_merchant: existing.normalized_merchant,
                    alternative_categories: existing.alternative_categories,
                    confidence: existing.confidence,
                    is_duplicate: existing.is_duplicate,
                    duplicate_reason: existing.duplicate_reason
                });
            } else {
                setScanMeta(null);
            }
        } else {
            setDescription(""); setAmount(""); setDate(new Date().toISOString().slice(0, 10)); setCategory("");
            setScanMeta(null);
        }
        setErr("");
    }, [existing, open]);

    if (!open) return null;

    const submit = async (e) => {
        e.preventDefault();
        setErr("");
        setLoading(true);
        try {
            const day = new Date(date).getDate();
            const payload = {
                description: description.trim(),
                amount: parseFloat(amount),
                date,
                category: category || null,
                is_recurring: isRecurring,
                day_of_month: isNaN(day) ? 1 : day,
            };
            if (existing && existing.id) {
                await api.put(`/transactions/${existing.id}`, payload);
            } else {
                await api.post("/transactions", payload);
            }
            onSaved();
            onClose();
        } catch (e) {
            setErr(formatApiError(e));
        } finally { setLoading(false); }
    };

    const renderConfidence = (field) => {
        if (!scanMeta || !scanMeta.confidence || scanMeta.confidence[field] === undefined) return null;
        const score = scanMeta.confidence[field];
        let color = "text-rose-600 bg-rose-50 border border-rose-100";
        let label = "Low";
        if (score >= 0.8) {
            color = "text-emerald-700 bg-emerald-50 border border-emerald-100";
            label = "High";
        } else if (score >= 0.5) {
            color = "text-amber-700 bg-amber-50 border border-amber-100";
            label = "Medium";
        }
        return (
            <span className={`inline-flex items-center px-1.5 py-0.5 rounded text-[10px] font-semibold ml-2 ${color}`}>
                {label} ({Math.round(score * 100)}%)
            </span>
        );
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

                    {scanMeta?.is_duplicate && (
                        <div className="p-3 bg-amber-50 border border-amber-200 text-amber-800 text-xs rounded-sm space-y-1">
                            <div className="font-bold flex items-center gap-1">
                                ⚠️ Potential Duplicate Detected
                            </div>
                            <div>{scanMeta.duplicate_reason}</div>
                        </div>
                    )}

                    <div>
                        <div className="flex items-center justify-between">
                            <label className="text-xs tracking-[0.2em] uppercase font-bold text-ink-400">
                                Description {renderConfidence("description")}
                            </label>
                            {scanMeta?.normalized_merchant && scanMeta.normalized_merchant !== description && (
                                <button
                                    type="button"
                                    onClick={() => setDescription(scanMeta.normalized_merchant)}
                                    className="text-xs text-brand hover:underline font-semibold"
                                >
                                    Use Normalized: "{scanMeta.normalized_merchant}"
                                </button>
                            )}
                        </div>
                        <input
                            required value={description} onChange={(e) => setDescription(e.target.value)}
                            data-testid="tx-description-input"
                            placeholder="e.g., Swiggy dinner"
                            className="mt-2 w-full h-11 px-3 bg-white border border-sand-300 rounded-sm focus:border-brand focus:ring-1 focus:ring-brand outline-none"
                        />
                    </div>
                    <div className="grid grid-cols-2 gap-4">
                        <div>
                            <label className="text-xs tracking-[0.2em] uppercase font-bold text-ink-400">
                                Amount (₹) {renderConfidence("amount")}
                            </label>
                            <input
                                type="number" min="0" step="0.01" required value={amount}
                                onChange={(e) => setAmount(e.target.value)}
                                data-testid="tx-amount-input"
                                className="mt-2 w-full h-11 px-3 bg-white border border-sand-300 rounded-sm focus:border-brand focus:ring-1 focus:ring-brand outline-none font-mono"
                            />
                        </div>
                        <div>
                            <label className="text-xs tracking-[0.2em] uppercase font-bold text-ink-400">
                                Date {renderConfidence("date")}
                            </label>
                            <input
                                type="date" required value={date} onChange={(e) => setDate(e.target.value)}
                                data-testid="tx-date-input"
                                className="mt-2 w-full h-11 px-3 bg-white border border-sand-300 rounded-sm focus:border-brand focus:ring-1 focus:ring-brand outline-none"
                            />
                        </div>
                    </div>
                    <div>
                        <label className="text-xs tracking-[0.2em] uppercase font-bold text-ink-400">
                            Category (auto if empty) {renderConfidence("category")}
                        </label>
                        <CustomSelect
                            value={category}
                            onChange={setCategory}
                            options={[{ value: "", label: "Auto-detect" }, ...CATEGORIES.map(c => ({ value: c, label: c }))]}
                            placeholder="Auto-detect"
                            className="mt-2"
                        />

                        {scanMeta?.alternative_categories && scanMeta.alternative_categories.length > 0 && (
                            <div className="mt-2 flex flex-wrap gap-2 items-center">
                                <span className="text-[11px] text-ink-400 uppercase font-semibold">Suggested Alternatives:</span>
                                {scanMeta.alternative_categories.map((altCat) => (
                                    <button
                                        key={altCat}
                                        type="button"
                                        onClick={() => setCategory(altCat)}
                                        className="inline-flex items-center px-2 py-0.5 rounded border border-sand-200 text-xs bg-sand-50 hover:bg-sand-100 text-ink-700 transition font-medium"
                                    >
                                        {altCat}
                                    </button>
                                ))}
                            </div>
                        )}
                    </div>

                    {!(existing && existing.id) && (
                        <div className="flex items-center gap-2 py-1">
                            <input
                                type="checkbox"
                                id="is-recurring-checkbox"
                                checked={isRecurring}
                                onChange={(e) => setIsRecurring(e.target.checked)}
                                className="h-4 w-4 text-brand focus:ring-brand border-sand-300 rounded-sm cursor-pointer"
                            />
                            <label htmlFor="is-recurring-checkbox" className="text-sm text-ink-700 select-none cursor-pointer font-medium">
                                Repeat this transaction every month
                            </label>
                        </div>
                    )}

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
