import { useState } from "react";
import { api, formatApiError } from "../lib/api";
import { X } from "@phosphor-icons/react";

export default function BudgetModal({ open, onClose, current, onSaved }) {
    const [value, setValue] = useState(String(current || 0));
    const [err, setErr] = useState("");
    const [loading, setLoading] = useState(false);

    if (!open) return null;

    const submit = async (e) => {
        e.preventDefault();
        setLoading(true); setErr("");
        try {
            await api.post("/budget", { monthly_budget: parseFloat(value) || 0 });
            onSaved(parseFloat(value) || 0);
            onClose();
        } catch (e) {
            setErr(formatApiError(e));
        } finally { setLoading(false); }
    };

    return (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-stone-900/40 backdrop-blur-sm p-4" data-testid="budget-modal">
            <div className="w-full max-w-sm bg-white border border-sand-200 rounded-sm">
                <div className="flex items-center justify-between px-6 py-4 border-b border-sand-200">
                    <h3 className="font-heading text-xl tracking-tight font-medium text-ink-900">Monthly budget</h3>
                    <button onClick={onClose} data-testid="budget-modal-close"><X size={20} className="text-ink-400 hover:text-ink-900" /></button>
                </div>
                <form onSubmit={submit} className="p-6 space-y-4">
                    <div>
                        <label className="text-xs tracking-[0.2em] uppercase font-bold text-ink-400">Cap (₹)</label>
                        <input
                            type="number" min="0" step="100" value={value} onChange={(e) => setValue(e.target.value)}
                            data-testid="budget-input"
                            className="mt-2 w-full h-12 px-3 bg-white border border-sand-300 rounded-sm font-mono text-2xl focus:border-brand focus:ring-1 focus:ring-brand outline-none"
                        />
                    </div>
                    {err && <div className="text-sm text-alertwarn-text bg-alertwarn-bg p-2 rounded-sm">{err}</div>}
                    <div className="flex justify-end gap-2">
                        <button type="button" onClick={onClose} className="h-11 px-5 bg-sand-200 hover:bg-sand-300 rounded-sm text-sm font-medium">Cancel</button>
                        <button type="submit" disabled={loading} data-testid="budget-save-btn" className="h-11 px-6 bg-brand hover:bg-brand-hover text-white rounded-sm text-sm font-medium disabled:opacity-60">
                            {loading ? "Saving…" : "Save budget"}
                        </button>
                    </div>
                </form>
            </div>
        </div>
    );
}
