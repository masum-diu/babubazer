import { Head, Link, router } from '@inertiajs/react';
import {
    Download,
    FileText,
    Printer,
    Receipt,
    Truck,
    Wallet,
} from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { ReportPagination } from '@/components/ReportPagination';
import { StatusBadge } from '@/components/StatusBadge';
import AdminLayout from '@/layouts/AdminLayout';
import { formatBdt } from '@/lib/money';

type Invoice = {
    id: number;
    invoice_no: string;
    date: string;
    customer_name: string;
    customer_phone: string;
    payment_method: string;
    status: string;
    items: number;
    subtotal: number;
    shipping_fee: number;
    total: number;
};

const statuses = [
    'all',
    'pending',
    'confirmed',
    'shipped',
    'delivered',
    'cancelled',
];

export default function InvoiceReport({
    filters,
    invoices,
    summary,
}: {
    filters: { from: string; to: string; status: string; q: string };
    invoices: {
        data: Invoice[];
        links: Array<{ url: string | null; label: string; active: boolean }>;
        from: number | null;
        to: number | null;
        total: number;
    };
    summary: {
        invoices: number;
        cancelled: number;
        subtotal: number;
        shipping: number;
        total: number;
    };
}) {
    const [from, setFrom] = useState(filters.from);
    const [to, setTo] = useState(filters.to);
    const [status, setStatus] = useState(filters.status);
    const [q, setQ] = useState(filters.q);

    const query = new URLSearchParams({
        from: filters.from,
        to: filters.to,
        status: filters.status,
        q: filters.q,
    }).toString();

    const apply = (event: FormEvent<HTMLFormElement>) => {
        event.preventDefault();
        router.get(
            '/admin/reports/invoices',
            { from, to, status, q },
            { preserveState: true, preserveScroll: true },
        );
    };

    const field =
        'rounded-xl border border-line bg-white px-3 py-2 text-sm outline-none focus:border-leaf';

    const cards = [
        { label: 'Invoices', value: summary.invoices, icon: Receipt },
        {
            label: 'Billed total',
            value: formatBdt(summary.total),
            icon: Wallet,
        },
        {
            label: 'Items subtotal',
            value: formatBdt(summary.subtotal),
            icon: FileText,
        },
        {
            label: 'Delivery charges',
            value: formatBdt(summary.shipping),
            icon: Truck,
        },
    ];

    return (
        <AdminLayout title="Invoice report">
            <Head title="Admin · Invoice report" />

            <section className="mb-6 flex flex-col gap-4 rounded-3xl border border-line bg-white p-5 print:hidden">
                <form
                    onSubmit={apply}
                    className="flex flex-wrap items-end gap-3"
                >
                    <label className="grid gap-1 text-sm font-medium text-ink">
                        From
                        <input
                            required
                            type="date"
                            value={from}
                            max={to}
                            onChange={(e) => setFrom(e.target.value)}
                            className={field}
                        />
                    </label>
                    <label className="grid gap-1 text-sm font-medium text-ink">
                        To
                        <input
                            required
                            type="date"
                            value={to}
                            min={from}
                            onChange={(e) => setTo(e.target.value)}
                            className={field}
                        />
                    </label>
                    <label className="grid gap-1 text-sm font-medium text-ink">
                        Status
                        <select
                            value={status}
                            onChange={(e) => setStatus(e.target.value)}
                            className={`${field} capitalize`}
                        >
                            {statuses.map((item) => (
                                <option key={item} value={item}>
                                    {item === 'all' ? 'All statuses' : item}
                                </option>
                            ))}
                        </select>
                    </label>
                    <label className="grid min-w-48 flex-1 gap-1 text-sm font-medium text-ink">
                        Search
                        <input
                            value={q}
                            onChange={(e) => setQ(e.target.value)}
                            placeholder="Invoice no, name, phone, email"
                            className={field}
                        />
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
                        href={`/admin/reports/invoices/export?${query}`}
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

            <p className="mb-4 text-sm text-ink-soft">
                {filters.from} to {filters.to}. Totals exclude cancelled
                invoices
                {summary.cancelled > 0
                    ? ` (${summary.cancelled} cancelled in this list)`
                    : ''}
                .
            </p>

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
                                <th className="px-4 py-3">Invoice</th>
                                <th className="px-4 py-3">Date</th>
                                <th className="px-4 py-3">Customer</th>
                                <th className="px-4 py-3 text-right">Items</th>
                                <th className="px-4 py-3 text-right">
                                    Subtotal
                                </th>
                                <th className="px-4 py-3 text-right">
                                    Delivery
                                </th>
                                <th className="px-4 py-3 text-right">Total</th>
                                <th className="px-4 py-3">Status</th>
                            </tr>
                        </thead>
                        <tbody>
                            {invoices.data.map((invoice) => (
                                <tr
                                    key={invoice.id}
                                    className="border-t border-line"
                                >
                                    <td className="px-4 py-3 font-semibold">
                                        <Link
                                            href={`/admin/orders/${invoice.id}`}
                                            className="text-leaf-deep underline-offset-4 hover:underline"
                                        >
                                            {invoice.invoice_no}
                                        </Link>
                                    </td>
                                    <td className="px-4 py-3 whitespace-nowrap text-ink-soft">
                                        {invoice.date}
                                    </td>
                                    <td className="px-4 py-3">
                                        <p className="font-medium text-ink">
                                            {invoice.customer_name}
                                        </p>
                                        <p className="text-xs text-ink-soft">
                                            {invoice.customer_phone}
                                        </p>
                                    </td>
                                    <td className="px-4 py-3 text-right">
                                        {invoice.items}
                                    </td>
                                    <td className="px-4 py-3 text-right">
                                        {formatBdt(invoice.subtotal)}
                                    </td>
                                    <td className="px-4 py-3 text-right">
                                        {formatBdt(invoice.shipping_fee)}
                                    </td>
                                    <td className="px-4 py-3 text-right font-semibold text-leaf-deep">
                                        {formatBdt(invoice.total)}
                                    </td>
                                    <td className="px-4 py-3">
                                        <StatusBadge status={invoice.status} />
                                    </td>
                                </tr>
                            ))}
                            {invoices.data.length === 0 && (
                                <tr>
                                    <td
                                        colSpan={8}
                                        className="px-4 py-10 text-center text-ink-soft"
                                    >
                                        No invoices found for these filters.
                                    </td>
                                </tr>
                            )}
                        </tbody>
                    </table>
                </div>
            </section>

            <ReportPagination
                links={invoices.links}
                from={invoices.from}
                to={invoices.to}
                total={invoices.total}
                noun="invoices"
            />
        </AdminLayout>
    );
}
