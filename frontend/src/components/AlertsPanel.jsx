import { WarningCircle, Warning, Info } from "@phosphor-icons/react";

const SEV = {
    danger: {
        bg: "bg-alertwarn-bg",
        border: "border-alertwarn-text/30",
        text: "text-alertwarn-text",
        icon: WarningCircle,
    },
    warning: {
        bg: "bg-[#FDF6E3]",
        border: "border-[#B07A2B]/30",
        text: "text-[#8A5A0F]",
        icon: Warning,
    },
    info: {
        bg: "bg-brand-soft",
        border: "border-brand/20",
        text: "text-brand",
        icon: Info,
    },
};

export default function AlertsPanel({ alerts }) {
    if (!alerts || alerts.length === 0) return null;
    return (
        <section className="mb-6" data-testid="alerts-panel">
            <div className="flex items-center gap-2 mb-3">
                <div className="text-xs tracking-[0.2em] uppercase font-bold text-ink-400">Alerts</div>
                <span className="text-xs font-mono text-ink-400">· {alerts.length}</span>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {alerts.map((a, i) => {
                    const s = SEV[a.severity] || SEV.info;
                    const Icon = s.icon;
                    return (
                        <div
                            key={i}
                            data-testid={`alert-${a.type}`}
                            className={`border ${s.border} ${s.bg} rounded-sm p-4 flex gap-3`}
                        >
                            <Icon size={20} weight="duotone" className={`${s.text} flex-shrink-0 mt-0.5`} />
                            <div className="flex-1 min-w-0">
                                <div className={`text-sm font-medium ${s.text}`}>{a.title}</div>
                                <div className="text-xs text-ink-500 leading-relaxed mt-1">{a.message}</div>
                            </div>
                        </div>
                    );
                })}
            </div>
        </section>
    );
}
