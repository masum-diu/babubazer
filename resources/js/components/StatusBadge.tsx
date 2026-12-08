const styles: Record<string, string> = {
    pending: 'bg-sun/20 text-ink',
    confirmed: 'bg-sky/60 text-ink',
    shipped: 'bg-foam text-leaf-deep',
    delivered: 'bg-leaf/15 text-leaf-deep',
    cancelled: 'bg-coral/10 text-coral-deep',
};

export function StatusBadge({ status }: { status: string }) {
    return (
        <span
            className={`inline-flex rounded-full px-2.5 py-1 text-xs font-semibold capitalize ${
                styles[status] || 'bg-mist text-ink-soft'
            }`}
        >
            {status}
        </span>
    );
}
