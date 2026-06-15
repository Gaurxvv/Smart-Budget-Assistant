import { CATEGORY_COLORS } from "./categoryColors";

export default function CategoryBadge({ category }) {
    const color = CATEGORY_COLORS[category] || CATEGORY_COLORS.Others;
    return (
        <span
            className="inline-flex items-center gap-1.5 text-xs font-medium px-2 py-0.5 rounded-sm"
            style={{ backgroundColor: `${color}1A`, color }}
        >
            <span className="h-1.5 w-1.5 rounded-full" style={{ backgroundColor: color }} />
            {category}
        </span>
    );
}
