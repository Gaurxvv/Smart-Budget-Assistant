import { BarChart, Bar, XAxis, YAxis, ResponsiveContainer, Tooltip, CartesianGrid } from "recharts";
import { fmtINR } from "../lib/api";

export default function TrendBarChart({ data }) {
    if (!data || data.length === 0) {
        return <div className="h-64 flex items-center justify-center text-sm text-ink-400">No daily spend yet.</div>;
    }
    const display = data.map((d) => ({
        ...d,
        day: new Date(d.date).toLocaleDateString("en-IN", { day: "2-digit", month: "short" }),
    }));
    return (
        <div className="h-64" data-testid="trend-bar-chart">
            <ResponsiveContainer>
                <BarChart data={display} margin={{ top: 8, right: 8, bottom: 0, left: -20 }}>
                    <CartesianGrid strokeDasharray="2 4" vertical={false} stroke="#EAE7E1" />
                    <XAxis dataKey="day" tick={{ fill: "#8A8D8C", fontSize: 11, fontFamily: "IBM Plex Mono" }} axisLine={false} tickLine={false} />
                    <YAxis tick={{ fill: "#8A8D8C", fontSize: 11, fontFamily: "IBM Plex Mono" }} axisLine={false} tickLine={false} />
                    <Tooltip
                        cursor={{ fill: "#2C554510" }}
                        contentStyle={{ background: "#1A1C1A", border: "none", borderRadius: 2, color: "#fff", fontSize: 12 }}
                        formatter={(v) => fmtINR(v)}
                    />
                    <Bar dataKey="amount" fill="#2C5545" radius={[2, 2, 0, 0]} />
                </BarChart>
            </ResponsiveContainer>
        </div>
    );
}
