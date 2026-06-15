import { PieChart, Pie, Cell, ResponsiveContainer, Tooltip } from "recharts";
import { CATEGORY_COLORS } from "./categoryColors";
import { fmtINR } from "../lib/api";

export default function CategoryPieChart({ totals }) {
    const entries = Object.entries(totals || {}).filter(([, v]) => v > 0);
    const data = entries.map(([k, v]) => ({ name: k, value: v }));
    if (data.length === 0) {
        return (
            <div className="h-64 flex items-center justify-center text-sm text-ink-400">
                No spending yet this month.
            </div>
        );
    }
    return (
        <div className="h-64" data-testid="category-pie-chart">
            <ResponsiveContainer>
                <PieChart>
                    <Pie
                        data={data} dataKey="value" nameKey="name"
                        innerRadius={55} outerRadius={90}
                        stroke="#F9F8F6" strokeWidth={2}
                        paddingAngle={2}
                    >
                        {data.map((e, i) => (
                            <Cell key={i} fill={CATEGORY_COLORS[e.name] || CATEGORY_COLORS.Others} />
                        ))}
                    </Pie>
                    <Tooltip
                        contentStyle={{ background: "#1A1C1A", border: "none", borderRadius: 2, color: "#fff", fontSize: 12 }}
                        formatter={(v, n) => [fmtINR(v), n]}
                    />
                </PieChart>
            </ResponsiveContainer>
        </div>
    );
}
