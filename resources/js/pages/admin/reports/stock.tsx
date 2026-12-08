import { Head, router } from '@inertiajs/react';
import {
    Boxes,
    Download,
    PackageX,
    Printer,
    TriangleAlert,
    Wallet,
} from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { ReportPagination } from '@/components/ReportPagination';
import AdminLayout from '@/layouts/AdminLayout';
import { formatBdt } from '@/lib/money';

type Row = {
    product_id: number;
    name: string;
    sku: string | null;
    variant: string | null;
    category: string | null;
    stock: number;
    status: 'in' | 'low' | 'out';
    cost_price: number | null;
    price: number;
    cost_value: number;
    retail_value: number;
};

const stockStyle = {
    in: 'bg-leaf/15 text-leaf-deep',
    low: 'bg-sun/25 text-ink',
    out: 'bg-coral/10 text-coral-deep',
} as const;

export default function StockReport({
    filters,
    categories,
    threshold,
    rows,
    summary,
}: {
    filters: { status: string; q: string; category: number | null };
    categories: Array<{ id: number; name: string }>;
    threshold: number;
    rows: {
        data: Row[];
        links: Array<{ url: string | null; label: string; active: boolean }>;
        from: number | null;
        to: number | null;
        total: number;
    };
    summary: {
        items: number;
        units: number;
        cost_value: number;
        retail_value: number;
        in: number;
        low: number;
        out: number;
        missing_cost: number;
    };
}) {
    const [q, setQ] = useState(filters.q);
    const [status, setStatus] = useState(filters.status);
    const [category, setCategory] = useState(
        filters.category ? String(filters.category) : '',
    );

    const exportQuery = new URLSearchParams({
        status: filters.status,
        q: filters.q,
        category: filters.category ? String(filters.category) : '',
    }).toString();

    const apply = (event: FormEvent<HTMLFormElement>) => {
        event.preventDefault();
        router.get(
            '/admin/reports/stock',
            { q, status, category },
            { preserveState: true, preserveScroll: true },
        );
    };

    const field =
        'rounded-xl border border-line bg-white px-3 py-2 text-sm outline-none focus:border-leaf';

    const cards = [
        { label: 'Units in stock', value: summary.units, icon: Boxes },
        {
            label: 'Stock value (cost)',
            value: formatBdt(summary.cost_value),
            icon: Wallet,
        },
        {
            label: 'Stock value (selling)',
            value: formatBdt(summary.retail_value),
            icon: Wallet,
        },
        {
            label: `Low (≤ ${threshold}) / Out`,
            value: `${summary.low} / ${summary.out}`,
            icon: PackageX,
        },
    ];

    return (
        <AdminLayout title="Stock report">
            <Head title="Admin · Stock report" />

            <section className="mb-6 flex flex-col gap-4 rounded-3xl border border-line bg-white p-5 print:hidden">
                <form
                    onSubmit={apply}
                    className="flex flex-wrap items-end gap-3"
                >
                    <label className="grid min-w-48 flex-1 gap-1 text-sm font-medium text-ink">
                        Search
                        <input
                            value={q}
                            onChange={(e) => setQ(e.target.value)}
                            placeholder="Product name or SKU"
                            className={field}
                        />
                    </label>
                    <label className="grid gap-1 text-sm font-medium text-ink">
                        Category
                        <select
                            value={category}
                            onChange={(e) => setCategory(e.target.value)}
                            className={field}
                        >
                            <option value="">All categories</option>
                            {categories.map((item) => (
                                <option key={item.id} value={item.id}>
                                    {item.name}
                                </option>
                            ))}
                        </select>
                    </label>
                    <label className="grid gap-1 text-sm font-medium text-ink">
                        Stock level
                        <select
                            value={status}
                            onChange={(e) => setStatus(e.target.value)}
                            className={field}
                        >
                            <option value="all">All</option>
                            <option value="in">In stock</option>
                            <option value="low">Low stock</option>
                            <option value="out">Out of stock</option>
                        </select>
                    </label>
                    <button
                        type="submit"
                        className="rounded-full bg-ink px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-leaf-deep"
                    >
                        Apply
                    </button>
                </form>

                <div className="flex flex-wrap gap-2">
                    <a
                        href={`/admin/reports/stock/export?${exportQuery}`}
                        className="inline-flex items-center gap-2 rounded-full bg-foam px-5 py-2.5 text-sm font-semibold text-leaf-deep transition hover:bg-leaf hover:text-white"
                    >
                        <Download className="size-4" />
                        Export CSV
                    </a>
                    <button
                        type="button"
                        onClick={() => window.print()}
                        className="inline-flex items-center gap-2 rounded-full border border-line px-5 py-2.5 text-sm font-semibold text-ink transition hover:bg-mist"
                    >
                        <Printer className="size-4" />
                        Print
                    </button>
                </div>
            </section>

            {summary.missing_cost > 0 && (
                <p className="mb-4 flex items-start gap-2 rounded-2xl bg-sun/20 px-4 py-3 text-sm text-ink">
                    <TriangleAlert className="mt-0.5 size-4 shrink-0" />
                    {summary.missing_cost} line(s) in stock have no cost price,
                    so the cost value is understated. Add a cost price in the
                    product form.
                </p>
            )}

            <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
                {cards.map((card) => (
                    <article
                        key={card.label}
                        className="rounded-3xl border border-line bg-white p-5"
                    >
                        <div className="flex items-center justify-between">
                            <p className="text-sm text-ink-soft">
                                {card.label}
                            </p>
                            <card.icon className="size-5 text-leaf-deep" />
                        </div>
                        <p className="mt-3 font-display text-3xl text-ink">
                            {card.value}
                        </p>
                    </article>
                ))}
            </div>

            <section className="mt-6 overflow-hidden rounded-3xl border border-line bg-white">
                <div className="overflow-x-auto">
                    <table className="min-w-full text-left text-sm">
                        <thead className="bg-mist text-xs text-ink-soft uppercase">
                            <tr>
                                <th className="px-4 py-3">Product</th>
                                <th className="px-4 py-3">Category</th>
                                <th className="px-4 py-3 text-right">Stock</th>
                                <th className="px-4 py-3 text-right">Cost</th>
                                <th className="px-4 py-3 text-right">
                                    Selling
                                </th>
                                <th className="px-4 py-3 text-right">
                                    Value (cost)
                                </th>
                                <th className="px-4 py-3 text-right">
                                    Value (selling)
                                </th>
                            </tr>
                        </thead>
                        <tbody>
                            {rows.data.map((row, index) => (
                                <tr
                                    key={`${row.product_id}-${row.variant}-${index}`}
                                    className="border-t border-line"
                                >
                                    <td className="px-4 py-3">
                                        <p className="font-medium text-ink">
                                            {row.name}
                                            {row.variant && (
                                                <span className="font-normal text-ink-soft">
                                                    {' '}
                                                    · {row.variant}
                                                </span>
                                            )}
                                        </p>
                                        {row.sku && (
                                            <p className="font-mono text-xs text-ink-soft">
                                                {row.sku}
                                            </p>
                                        )}
                                    </td>
                                    <td className="px-4 py-3 text-ink-soft">
                                        {row.category || '—'}
                                    </td>
                                    <td className="px-4 py-3 text-right">
                                        <span
                                            className={`inline-flex min-w-10 justify-center rounded-full px-2.5 py-1 text-xs font-semibold ${stockStyle[row.status]}`}
                                        >
                                            {row.stock}
                                        </span>
                                    </td>
                                    <td className="px-4 py-3 text-right text-ink-soft">
                                        {row.cost_price !== null
                                            ? formatBdt(row.cost_price)
                                            : '—'}
                                    </td>
                                    <td className="px-4 py-3 text-right">
                                        {formatBdt(row.price)}
                                    </td>
                                    <td className="px-4 py-3 text-right">
                                        {formatBdt(row.cost_value)}
                                    </td>
                                    <td className="px-4 py-3 text-right font-semibold text-leaf-deep">
                                        {formatBdt(row.retail_value)}
                                    </td>
                                </tr>
                            ))}
                            {rows.data.length === 0 && (
                                <tr>
                                    <td
                                        colSpan={7}
                                        className="px-4 py-10 text-center text-ink-soft"
                                    >
                                        No stock lines match these filters.
                                    </td>
                                </tr>
                            )}
                        </tbody>
                    </table>
                </div>
            </section>

            <ReportPagination
                links={rows.links}
                from={rows.from}
                to={rows.to}
                total={rows.total}
                noun="stock lines"
            />
        </AdminLayout>
    );
}
