export default function Skeleton({ className, ...props }) {
    return (
        <div
            className={`animate-pulse rounded-sm bg-sand-200/80 ${className || ""}`}
            {...props}
        />
    );
}
