import { Head, Link, router } from '@inertiajs/react';
import { Printer, Receipt, ShoppingBag, UserRound, Wallet } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { ReportPagination } from '@/components/ReportPagination';
import { StatusBadge } from '@/components/StatusBadge';
import AdminLayout from '@/layouts/AdminLayout';
import { formatBdt } from '@/lib/money';

type CustomerRow = {
    email: string;
    name: string;
    phone: string;
    orders_count: number;
    spent: number;
    last_order: string | null;
};

type Selected = {
    name: string;
    email: string;
    phone: string;
    address: string;
    orders_count: number;
    cancelled_count: number;
    spent: number;
    average_order: number;
    items_bought: number;
    first_order: string;
    last_order: string;
    orders: Array<{
        id: number;
        invoice_no: string;
        date: string;
        status: string;
        items: number;
        total: number;
    }>;
    products: Array<{ name: string; quantity: number; amount: number }>;
};

export default function CustomerReport({
    filters,
    customers,
    selected,
}: {
    filters: { q: string; customer: string };
    customers: {
        data: CustomerRow[];
        links: Array<{ url: string | null; label: string; active: boolean }>;
        from: number | null;
        to: number | null;
        total: number;
    };
    selected: Selected | null;
}) {
    const [q, setQ] = useState(filters.q);

    const search = (event: FormEvent<HTMLFormElement>) => {
        event.preventDefault();
        router.get(
            '/admin/reports/customers',
            { q },
            { preserveState: true, preserveScroll: true },
        );
    };

    const field =
        'rounded-xl border border-line bg-white px-3 py-2 text-sm outline-none focus:border-leaf';

    return (
        <AdminLayout title="Customer report">
            <Head title="Admin · Customer report" />

            {selected && (
                <section className="mb-8 space-y-4">
                    <div className="flex flex-wrap items-start justify-between gap-3 rounded-3xl border border-line bg-white p-5">
                        <div className="flex items-start gap-3">
                            <span className="flex size-12 items-center justify-center rounded-2xl bg-foam text-leaf-deep">
                                <UserRound className="size-6" />
                            </span>
                            <div>
                                <h2 className="font-display text-2xl text-ink">
                                    {selected.name}
                                </h2>
                                <p className="text-sm text-ink-soft">
                                    {selected.phone} · {selected.email}
                                </p>
                                <p className="mt-1 text-sm text-ink-soft">
                                    {selected.address}
                                </p>
                                <p className="mt-1 text-xs text-ink-soft">
                                    Customer since {selected.first_order} · last
                                    order {selected.last_order}
                                </p>
                            </div>
                        </div>
                        <div className="flex gap-2 print:hidden">
                            <button
                                type="button"
                                onClick={() => window.print()}
                                className="inline-flex items-center gap-2 rounded-full border border-line px-4 py-2 text-sm font-semibold text-ink transition hover:bg-mist"
                            >
                                <Printer className="size-4" />
                                Print
                            </button>
                            <Link
                                href={`/admin/reports/customers${filters.q ? `?q=${encodeURIComponent(filters.q)}` : ''}`}
                                className="inline-flex items-center rounded-full bg-ink px-4 py-2 text-sm font-semibold text-white"
                            >
                                Close
                            </Link>
                        </div>
                    </div>

                    <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
                        {[
                            {
                                label: 'Total spent',
                                value: formatBdt(selected.spent),
                                icon: Wallet,
                            },
                            {
                                label: 'Orders',
                                value: `${selected.orders_count}${
                                    selected.cancelled_count > 0
                                        ? ` (${selected.cancelled_count} cancelled)`
                                        : ''
                                }`,
                                icon: Receipt,
                            },
                            {
                                label: 'Items bought',
                                value: selected.items_bought,
                                icon: ShoppingBag,
                            },
                            {
                                label: 'Average order',
                                value: formatBdt(selected.average_order),
                                icon: Wallet,
                            },
                        ].map((card) => (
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
                                <p className="mt-3 font-display text-2xl text-ink">
                                    {card.value}
                                </p>
                            </article>
                        ))}
                    </div>

                    <div className="grid gap-4 xl:grid-cols-[1.2fr_0.8fr]">
                        <div className="overflow-hidden rounded-3xl border border-line bg-white">
                            <h3 className="border-b border-line px-5 py-4 font-display text-xl text-ink">
                                Invoices
                            </h3>
                            <div className="overflow-x-auto">
                                <table className="min-w-full text-left text-sm">
                                    <thead className="bg-mist text-xs text-ink-soft uppercase">
                                        <tr>
                                            <th className="px-4 py-3">
                                                Invoice
                                            </th>
                                            <th className="px-4 py-3">Date</th>
                                            <th className="px-4 py-3 text-right">
                                                Items
                                            </th>
                                            <th className="px-4 py-3 text-right">
                                                Total
                                            </th>
                                            <th className="px-4 py-3">
                                                Status
                                            </th>
                                        </tr>
                                    </thead>
                                    <tbody>
                                        {selected.orders.map((order) => (
                                            <tr
                                                key={order.id}
                                                className="border-t border-line"
                                            >
                                                <td className="px-4 py-3 font-semibold">
                                                    <Link
                                                        href={`/admin/orders/${order.id}`}
                                                        className="text-leaf-deep underline-offset-4 hover:underline"
                                                    >
                                                        {order.invoice_no}
                                                    </Link>
                                                </td>
                                                <td className="px-4 py-3 whitespace-nowrap text-ink-soft">
                                                    {order.date}
                                                </td>
                                                <td className="px-4 py-3 text-right">
                                                    {order.items}
                                                </td>
                                                <td className="px-4 py-3 text-right font-semibold text-leaf-deep">
                                                    {formatBdt(order.total)}
                                                </td>
                                                <td className="px-4 py-3">
                                                    <StatusBadge
                                                        status={order.status}
                                                    />
                                                </td>
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>
                            </div>
                        </div>

                        <div className="overflow-hidden rounded-3xl border border-line bg-white">
                            <h3 className="border-b border-line px-5 py-4 font-display text-xl text-ink">
                                Products bought
                            </h3>
                            <div className="divide-y divide-line">
                                {selected.products.map((product) => (
                                    <div
                                        key={product.name}
                                        className="flex items-center justify-between gap-3 px-5 py-3.5"
                                    >
                                        <div className="min-w-0">
                                            <p className="truncate font-medium text-ink">
                                                {product.name}
                                            </p>
                                            <p className="text-xs text-ink-soft">
                                                {product.quantity} pcs
                                            </p>
                                        </div>
                                        <p className="shrink-0 font-semibold text-leaf-deep">
                                            {formatBdt(product.amount)}
                                        </p>
                                    </div>
                                ))}
                                {selected.products.length === 0 && (
                                    <p className="px-5 py-8 text-center text-sm text-ink-soft">
                                        No completed purchases yet.
                                    </p>
                                )}
                            </div>
                        </div>
                    </div>
                </section>
            )}

            <section className="rounded-3xl border border-line bg-white p-5 print:hidden">
                <form
                    onSubmit={search}
                    className="flex flex-wrap items-end gap-3"
                >
                    <label className="grid min-w-56 flex-1 gap-1 text-sm font-medium text-ink">
                        Find a customer
                        <input
                            value={q}
                            onChange={(e) => setQ(e.target.value)}
                            placeholder="Name, phone or email"
                            className={field}
                        />
                    </label>
                    <button
                        type="submit"
                        className="rounded-full bg-ink px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-leaf-deep"
                    >
                        Search
                    </button>
                </form>
            </section>

            <section className="mt-4 overflow-hidden rounded-3xl border border-line bg-white print:hidden">
                <div className="overflow-x-auto">
                    <table className="min-w-full text-left text-sm">
                        <thead className="bg-mist text-xs text-ink-soft uppercase">
                            <tr>
                                <th className="px-4 py-3">Customer</th>
                                <th className="px-4 py-3">Contact</th>
                                <th className="px-4 py-3 text-right">Orders</th>
                                <th className="px-4 py-3 text-right">
                                    Total spent
                                </th>
                                <th className="px-4 py-3">Last order</th>
                                <th className="px-4 py-3" />
                            </tr>
                        </thead>
                        <tbody>
                            {customers.data.map((customer) => (
                                <tr
                                    key={customer.email}
                                    className={`border-t border-line ${
                                        filters.customer === customer.email
                                            ? 'bg-foam/60'
                                            : ''
                                    }`}
                                >
                                    <td className="px-4 py-3 font-medium text-ink">
                                        {customer.name}
                                    </td>
                                    <td className="px-4 py-3 text-ink-soft">
                                        <p>{customer.phone}</p>
                                        <p className="text-xs">
                                            {customer.email}
                                        </p>
                                    </td>
                                    <td className="px-4 py-3 text-right">
                                        {customer.orders_count}
                                    </td>
                                    <td className="px-4 py-3 text-right font-semibold text-leaf-deep">
                                        {formatBdt(customer.spent)}
                                    </td>
                                    <td className="px-4 py-3 whitespace-nowrap text-ink-soft">
                                        {customer.last_order || '—'}
                                    </td>
                                    <td className="px-4 py-3 text-right">
                                        <Link
                                            href={`/admin/reports/customers?customer=${encodeURIComponent(customer.email)}${filters.q ? `&q=${encodeURIComponent(filters.q)}` : ''}`}
                                            className="rounded-full bg-foam px-3.5 py-1.5 text-xs font-semibold text-leaf-deep transition hover:bg-leaf hover:text-white"
                                        >
                                            View report
                                        </Link>
                                    </td>
                                </tr>
                            ))}
                            {customers.data.length === 0 && (
                                <tr>
                                    <td
                                        colSpan={6}
                                        className="px-4 py-10 text-center text-ink-soft"
                                    >
                                        No customers found.
                                    </td>
                                </tr>
                            )}
                        </tbody>
                    </table>
                </div>
            </section>

            <ReportPagination
                links={customers.links}
                from={customers.from}
                to={customers.to}
                total={customers.total}
                noun="customers"
            />
        </AdminLayout>
    );
}
