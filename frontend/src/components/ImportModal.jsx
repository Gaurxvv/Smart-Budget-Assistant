import { useState } from "react";
import { api, formatApiError, fmtINR } from "../lib/api";
import { CATEGORY_COLORS } from "./categoryColors";
import { X, FileArrowUp, CheckCircle, WarningCircle } from "@phosphor-icons/react";

export default function ImportModal({ open, onClose, onSaved }) {
    const [file, setFile] = useState(null);
    const [preview, setPreview] = useState(null);
    const [loading, setLoading] = useState(false);
    const [err, setErr] = useState("");
    const [saving, setSaving] = useState(false);

    if (!open) return null;

    const reset = () => { setFile(null); setPreview(null); setErr(""); };

    const handleFile = (f) => {
        setErr("");
        if (!f) return;
        const ok = f.name.toLowerCase().endsWith(".json") || f.name.toLowerCase().endsWith(".pdf");
        if (!ok) { setErr("Only .json and .pdf files are supported."); return; }
        setFile(f);
        setPreview(null);
    };

    const doPreview = async () => {
        if (!file) return;
        setLoading(true); setErr("");
        try {
            const form = new FormData();
            form.append("file", file);
            const { data } = await api.post("/transactions/import", form, {
                headers: { "Content-Type": "multipart/form-data" },
            });
            setPreview(data);
        } catch (e) {
            setErr(formatApiError(e));
        } finally { setLoading(false); }
    };

    const doSave = async () => {
        if (!preview) return;
        setSaving(true); setErr("");
        try {
            const { data } = await api.post("/transactions/import/save", {
                items: preview.items, source: preview.source,
            });
            onSaved(data);
            reset();
            onClose();
        } catch (e) {
            setErr(formatApiError(e));
        } finally { setSaving(false); }
    };

    const handleClose = () => { reset(); onClose(); };

    return (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-stone-900/40 backdrop-blur-sm p-4" data-testid="import-modal">
            <div className="w-full max-w-3xl bg-white border border-sand-200 rounded-sm max-h-[90vh] flex flex-col">
                <div className="flex items-center justify-between px-6 py-4 border-b border-sand-200">
                    <div>
                        <h3 className="font-heading text-xl tracking-tight text-ink-900 font-medium">Import transactions</h3>
                        <p className="text-xs text-ink-400 mt-0.5">Upload a JSON or PDF statement. Duplicates are detected automatically.</p>
                    </div>
                    <button onClick={handleClose} data-testid="import-modal-close" className="text-ink-400 hover:text-ink-900"><X size={20} /></button>
                </div>

                <div className="p-6 overflow-auto flex-1">
                    {!preview ? (
                        <div>
                            <label className="block border border-dashed border-sand-300 rounded-sm p-10 text-center cursor-pointer hover:border-brand transition" data-testid="import-dropzone">
                                <input
                                    type="file" accept=".json,.pdf" className="hidden"
                                    onChange={(e) => handleFile(e.target.files?.[0])}
                                    data-testid="import-file-input"
                                />
                                <FileArrowUp size={36} weight="duotone" className="mx-auto text-brand" />
                                <div className="mt-3 font-medium text-ink-900">
                                    {file ? file.name : "Click to choose a .json or .pdf file"}
                                </div>
                                <div className="text-xs text-ink-400 mt-1">JSON: list of {"{description, amount, date}"}. PDF: text-based statements.</div>
                            </label>
                            {err && <div className="mt-4 text-sm text-alertwarn-text bg-alertwarn-bg p-3 rounded-sm">{err}</div>}
                            <div className="mt-6 flex justify-end">
                                <button
                                    onClick={doPreview} disabled={!file || loading}
                                    data-testid="import-preview-btn"
                                    className="h-11 px-6 bg-brand hover:bg-brand-hover disabled:opacity-60 text-white rounded-sm text-sm font-medium"
                                >
                                    {loading ? "Parsing…" : "Preview"}
                                </button>
                            </div>
                        </div>
                    ) : (
                        <div>
                            <div className="grid grid-cols-3 gap-3 mb-4">
                                <Stat label="Parsed" value={preview.total_parsed} />
                                <Stat label="New" value={preview.total_parsed - preview.duplicates} intent="ok" />
                                <Stat label="Duplicates" value={preview.duplicates} intent="warn" />
                            </div>
                            <div className="border border-sand-200 rounded-sm overflow-hidden">
                                <table className="w-full text-sm" data-testid="import-preview-table">
                                    <thead className="bg-sand-100 text-ink-500 text-xs uppercase tracking-[0.15em]">
                                        <tr>
                                            <th className="text-left px-3 py-2 font-semibold">Date</th>
                                            <th className="text-left px-3 py-2 font-semibold">Description</th>
                                            <th className="text-left px-3 py-2 font-semibold">Category</th>
                                            <th className="text-right px-3 py-2 font-semibold">Amount</th>
                                            <th className="text-center px-3 py-2 font-semibold">Status</th>
                                        </tr>
                                    </thead>
                                    <tbody>
                                        {preview.items.map((it, i) => (
                                            <tr key={i} className="border-t border-sand-100">
                                                <td className="px-3 py-2 font-mono text-xs text-ink-500">{it.date}</td>
                                                <td className="px-3 py-2 text-ink-900 truncate max-w-[220px]">{it.description}</td>
                                                <td className="px-3 py-2">
                                                    <span
                                                        className="inline-flex items-center gap-1.5 text-xs px-2 py-0.5 rounded-sm"
                                                        style={{
                                                            backgroundColor: (CATEGORY_COLORS[it.category] || "#ddd") + "1A",
                                                            color: CATEGORY_COLORS[it.category] || "#666",
                                                        }}
                                                    >
                                                        {it.category}
                                                    </span>
                                                </td>
                                                <td className="px-3 py-2 text-right font-mono">{fmtINR(it.amount)}</td>
                                                <td className="px-3 py-2 text-center">
                                                    {it.is_duplicate ? (
                                                        <span className="inline-flex items-center gap-1 text-xs text-alertwarn-text">
                                                            <WarningCircle size={14} /> Duplicate
                                                        </span>
                                                    ) : (
                                                        <span className="inline-flex items-center gap-1 text-xs text-alertok-text">
                                                            <CheckCircle size={14} /> New
                                                        </span>
                                                    )}
                                                </td>
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>
                            </div>
                            {err && <div className="mt-4 text-sm text-alertwarn-text bg-alertwarn-bg p-3 rounded-sm">{err}</div>}
                            <div className="mt-6 flex justify-between">
                                <button
                                    onClick={reset} className="h-11 px-5 bg-sand-200 hover:bg-sand-300 rounded-sm text-sm font-medium" data-testid="import-back-btn">
                                    Choose another file
                                </button>
                                <button
                                    onClick={doSave} disabled={saving || preview.total_parsed - preview.duplicates === 0}
                                    data-testid="import-save-btn"
                                    className="h-11 px-6 bg-brand hover:bg-brand-hover disabled:opacity-60 text-white rounded-sm text-sm font-medium"
                                >
                                    {saving ? "Saving…" : `Save ${preview.total_parsed - preview.duplicates} new transactions`}
                                </button>
                            </div>
                        </div>
                    )}
                </div>
            </div>
        </div>
    );
}

function Stat({ label, value, intent }) {
    const cls = intent === "ok" ? "bg-alertok-bg text-alertok-text" : intent === "warn" ? "bg-alertwarn-bg text-alertwarn-text" : "bg-sand-100 text-ink-700";
    return (
        <div className={`p-4 rounded-sm ${cls}`}>
            <div className="text-xs uppercase tracking-[0.15em] font-semibold opacity-80">{label}</div>
            <div className="mt-1 font-mono text-2xl tracking-tight">{value}</div>
        </div>
    );
}
