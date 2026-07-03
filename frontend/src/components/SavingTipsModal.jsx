import { useState, useEffect } from "react";
import { X, PiggyBank, CheckCircle } from "@phosphor-icons/react";
import { CATEGORY_COLORS } from "./categoryColors";
import { api } from "../lib/api";
import Skeleton from "./ui/skeleton";

export default function SavingTipsModal({ open, onClose, month }) {
    const [tips, setTips] = useState({});
    const [loading, setLoading] = useState(false);
    const [active, setActive] = useState("_general");

    useEffect(() => {
        if (open) {
            const fetchTips = async () => {
                setLoading(true);
                try {
                    const { data } = await api.get(`/dashboard/tips?month=${month}`);
                    setTips(data || {});
                    const categories = Object.keys(data || {}).filter((k) => k !== "_general");
                    setActive("_general");
                } catch (e) {
                    console.error("Failed to load saving tips", e);
                } finally {
                    setLoading(false);
                }
            };
            fetchTips();
        }
    }, [open, month]);

    if (!open) return null;

    const categories = Object.keys(tips || {}).filter((k) => k !== "_general");
    const current = tips[active] || [];

    return (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-stone-900/40 backdrop-blur-sm p-4" data-testid="saving-tips-modal">
            <div className="w-full max-w-3xl bg-white border border-sand-200 rounded-sm max-h-[90vh] flex flex-col">
                <div className="flex items-center justify-between px-6 py-4 border-b border-sand-200">
                    <div className="flex items-center gap-3">
                        <div className="h-9 w-9 bg-brand-soft text-brand rounded-sm flex items-center justify-center">
                            <PiggyBank size={18} weight="duotone" />
                        </div>
                        <div>
                            <h3 className="font-heading text-xl tracking-tight font-medium text-ink-900">Ways to save more</h3>
                            <p className="text-xs text-ink-400 mt-0.5">Personalized to your spending categories for the selected period.</p>
                        </div>
                    </div>
                    <button onClick={onClose} data-testid="tips-modal-close" className="text-ink-400 hover:text-ink-900"><X size={20} /></button>
                </div>

                <div className="flex-1 overflow-hidden flex flex-col md:flex-row min-h-[350px]">
                    {loading ? (
                        <div className="flex-1 p-6 space-y-4">
                            <Skeleton className="h-4 w-40 mb-6" />
                            <Skeleton className="h-16 w-full" />
                            <Skeleton className="h-16 w-full" />
                            <Skeleton className="h-16 w-full" />
                        </div>
                    ) : (
                        <>
                            {/* Tabs */}
                            <div className="md:w-56 border-b md:border-b-0 md:border-r border-sand-200 overflow-auto">
                                <div className="p-3 flex md:flex-col flex-row gap-1 md:gap-0">
                                    <TabBtn label="General" cat="_general" active={active} setActive={setActive} />
                                    {categories.map((c) => (
                                        <TabBtn key={c} label={c} cat={c} active={active} setActive={setActive} color={CATEGORY_COLORS[c]} />
                                    ))}
                                </div>
                            </div>

                            <div className="flex-1 overflow-auto p-6">
                                <div className="text-xs tracking-[0.2em] uppercase font-bold text-ink-400 mb-4">
                                    {active === "_general" ? "General money habits" : `${active} — saving playbook`}
                                </div>
                                {current.length === 0 ? (
                                    <div className="text-sm text-ink-400 py-10 text-center">No specialized tips for this category. Check again later.</div>
                                ) : (
                                    <ul className="space-y-4">
                                        {current.map((tip, i) => (
                                            <li key={i} className="flex gap-3 items-start p-4 bg-sand-50 border border-sand-200 rounded-sm animate-fade-in" data-testid={`tip-${active}-${i}`}>
                                                <div className="h-7 w-7 flex-shrink-0 bg-brand text-white rounded-sm flex items-center justify-center">
                                                    <CheckCircle size={14} weight="bold" />
                                                </div>
                                                <p className="text-sm text-ink-700 leading-relaxed">{tip}</p>
                                            </li>
                                        ))}
                                    </ul>
                                )}
                            </div>
                        </>
                    )}
                </div>
            </div>
        </div>
    );
}

function TabBtn({ label, cat, active, setActive, color }) {
    const isActive = active === cat;
    return (
        <button
            onClick={() => setActive(cat)}
            data-testid={`tips-tab-${cat}`}
            className={`flex items-center gap-2 px-3 py-2.5 rounded-sm text-sm text-left w-full transition ${
                isActive ? "bg-brand text-white font-semibold" : "text-ink-700 hover:bg-sand-100"
            }`}
        >
            {color && <span className="h-2 w-2 rounded-full" style={{ backgroundColor: color }} />}
            <span className="font-medium">{label === "_general" ? "General" : label}</span>
        </button>
    );
}
