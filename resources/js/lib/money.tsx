import type { ReactNode } from 'react';

/**
 * Formats an amount as a price, e.g. "BDT 2,245.45": a small, softer currency
 * label next to the bold figure. Returns a node, so use it in JSX.
 */
export function formatBdt(amount: number | string): ReactNode {
    const value = Number(amount || 0);

    return (
        <span className="whitespace-nowrap">
            <span className="mr-[0.3em] align-[0.1em] text-[0.7em] font-semibold tracking-wide opacity-60">
                BDT
            </span>
            <span className="tabular-nums">
                {value.toLocaleString('en-BD', {
                    minimumFractionDigits: 0,
                    maximumFractionDigits: 2,
                })}
            </span>
        </span>
    );
}
