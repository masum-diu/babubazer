import { Head, Link } from '@inertiajs/react';
import {
    AlertTriangle,
    ArrowRight,
    ArrowUpRight,
    Clock3,
    Package,
    PackagePlus,
    ShoppingBag,
    TrendingUp,
    Users,
    Wallet,
} from 'lucide-react';
import { formatBdt } from '@/lib/money';
import AdminLayout from '@/layouts/AdminLayout';

const statusTone: Record<string, string> = {
    pending: 'bg-sun/20 text-ink',
    confirmed: 'bg-leaf/15 text-leaf-deep',
    shipped: 'bg-foam text-leaf-deep',
    delivered: 'bg-leaf text-white',
    cancelled: 'bg-coral/15 text-coral-deep',
};

export default function AdminDashboard({
    stats,
    stockSummary,
    lowStock,
    recentOrders,
}: {
    stockSummary: { in: number; low: number; out: number };
    lowStock: Array<{
        product_id: number;
        name: string;
        variant: string | null;
        stock: number;
    }>;
    stats: {
        products: number;
        orders: number;
        pending_orders: number;
        customers: number;
        revenue: number;
        profit: number;
    };
    recentOrders: Array<{
        id: number;
        order_number: string;
        customer_name: string;
        status: string;
        total: number | string;
    }>;
}) {
    const cards = [
        {
            label: 'Sales',
            value: formatBdt(stats.revenue),
            tone: 'from-[#ffb23d] via-[#ffa11f] to-[#f08a1c]',
            note: 'Selling price × qty',
            icon: Wallet,
            href: '/admin/reports/sales',
            dark: true,
        },
        {
            label: 'Profit',
            value: formatBdt(stats.profit),
            tone: 'from-[#27a98a] via-[#1f8a70] to-[#16665a]',
            note: 'Sales − cost price',
            icon: TrendingUp,
            href: '/admin/reports/sales',
        },
        {
            label: 'Orders',
            value: stats.orders,
            tone: 'from-[#235a69] via-[#17414c] to-[#0f2f38]',
            note: 'All time',
            icon: ShoppingBag,
            href: '/admin/orders',
        },
        {
            label: 'Pending',
            value: stats.pending_orders,
            tone: 'from-[#ff8a73] via-[#ff6b57] to-[#e24d3b]',
            note: 'Needs action',
            icon: Clock3,
            href: '/admin/orders?status=pending',
        },
        {
            label: 'Products',
            value: stats.products,
            tone: 'from-[#3fbf9f] via-[#2aa085] to-[#1f8a70]',
            note: 'Live catalog',
            icon: Package,
            href: '/admin/products',
        },
        {
            label: 'Customers',
            value: stats.customers,
            tone: 'from-[#3a8fa0] via-[#2a6f7a] to-[#1b4f5c]',
            note: 'Registered',
            icon: Users,
            href: '/admin/reports/customers',
        },
    ];

    return (
        <AdminLayout title="Overview">
            <Head title="Admin Overview" />

            <div className="mb-6 overflow-hidden rounded-[1.5rem] bg-gradient-to-r from-ink via-[#164048] to-leaf p-5 text-white sm:p-6">
                <p className="text-[11px] tracking-[0.2em] text-white/55 uppercase">
                    Today at BabuuBazaar
                </p>
                <h2 className="font-display mt-2 max-w-xl text-2xl sm:text-3xl">
                    Keep the catalog stocked and sales moving.
                </h2>
                <div className="mt-5 flex flex-wrap gap-2">
                    <Link
                        href="/admin/products/create"
                        className="inline-flex items-center gap-2 rounded-full bg-white px-4 py-2 text-sm font-semibold text-ink"
                    >
                        <PackagePlus className="h-4 w-4" />
                        Add product
                    </Link>
                    <Link
                        href="/admin/orders"
                        className="inline-flex items-center gap-2 rounded-full border border-white/30 px-4 py-2 text-sm font-medium text-white"
                    >
                        <ShoppingBag className="h-4 w-4" />
                        Review sales
                    </Link>
                </div>
            </div>

            <div className="grid grid-cols-1 gap-4 min-[480px]:grid-cols-2 xl:grid-cols-3">
                {cards.map((card) => {
                    const Icon = card.icon;
                    const muted = card.dark ? 'text-ink/60' : 'text-white/70';

                    return (
                        <Link
                            key={card.label}
                            href={card.href}
                            className={`group relative isolate overflow-hidden rounded-[1.6rem] bg-gradient-to-br ${card.tone} p-5 shadow-[0_22px_44px_-26px_rgba(12,36,43,0.7)] ring-1 ring-white/20 transition duration-300 hover:-translate-y-1 hover:shadow-[0_28px_50px_-24px_rgba(12,36,43,0.8)] ${
                                card.dark ? 'text-ink' : 'text-white'
                            }`}
                        >
                            {/* soft decorative circles */}
                            <span className="pointer-events-none absolute -top-10 -right-8 -z-10 size-36 rounded-full bg-white/15 blur-[1px] transition duration-500 group-hover:scale-110" />
                            <span className="pointer-events-none absolute -right-2 -bottom-14 -z-10 size-32 rounded-full bg-white/10" />

                            <div className="flex items-start justify-between gap-3">
                                <p
                                    className={`text-[11px] font-semibold tracking-[0.18em] uppercase ${muted}`}
                                >
                                    {card.label}
                                </p>
                                <span
                                    className={`flex size-10 items-center justify-center rounded-2xl backdrop-blur-sm ${
                                        card.dark
                                            ? 'bg-ink/10 text-ink'
                                            : 'bg-white/20 text-white'
                                    }`}
                                >
                                    <Icon
                                        className="size-5"
                                        strokeWidth={2.1}
                                    />
                                </span>
                            </div>

                            <p className="font-display mt-4 text-4xl leading-none tabular-nums sm:text-[2.6rem]">
                                {card.value}
                            </p>

                            <div className="mt-5 flex items-center justify-between gap-2">
                                <span
                                    className={`rounded-full px-3 py-1 text-xs font-medium ${
                                        card.dark
                                            ? 'bg-ink/10 text-ink/70'
                                            : 'bg-white/15 text-white/85'
                                    }`}
                                >
                                    {card.note}
                                </span>
                                <ArrowUpRight
                                    className={`size-4 transition duration-300 group-hover:translate-x-0.5 group-hover:-translate-y-0.5 ${muted}`}
                                />
                            </div>
                        </Link>
                    );
                })}
            </div>

            <div className="mt-6 overflow-hidden rounded-[1.5rem] border border-line bg-white">
                <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line px-5 py-4">
                    <div className="flex items-center gap-3">
                        <AlertTriangle className="h-5 w-5 text-coral-deep" />
                        <div>
                            <h2 className="font-display text-2xl">Low stock</h2>
                            <p className="text-sm text-ink-soft">
                                {stockSummary.low} low · {stockSummary.out} out
                                of stock
                            </p>
                        </div>
                    </div>
                    <Link
                        href="/admin/inventory"
                        className="inline-flex items-center gap-1.5 rounded-full bg-foam px-4 py-2 text-sm font-medium text-leaf-deep"
                    >
                        Open inventory
                        <ArrowRight className="h-3.5 w-3.5" />
                    </Link>
                </div>
                <div className="divide-y divide-line">
                    {lowStock.length === 0 && (
                        <p className="px-5 py-6 text-sm text-ink-soft">
                            Everything is well stocked.
                        </p>
                    )}
                    {lowStock.map((item, index) => (
                        <Link
                            key={`${item.product_id}-${index}`}
                            href={`/admin/inventory?q=${encodeURIComponent(item.name)}`}
                            className="flex items-center justify-between gap-3 px-5 py-3 transition hover:bg-mist/80"
                        >
                            <span className="text-sm text-ink">
                                {item.name}
                                {item.variant && (
                                    <span className="text-ink-soft">
                                        {' '}
                                        · {item.variant}
                                    </span>
                                )}
                            </span>
                            <span
                                className={`rounded-full px-2.5 py-1 text-xs font-semibold ${
                                    item.stock <= 0
                                        ? 'bg-coral/15 text-coral-deep'
                                        : 'bg-sun/25 text-ink'
                                }`}
                            >
                                {item.stock <= 0
                                    ? 'Out of stock'
                                    : `${item.stock} left`}
                            </span>
                        </Link>
                    ))}
                </div>
            </div>

            <div className="mt-6 overflow-hidden rounded-[1.5rem] border border-line bg-white">
                <div className="flex items-center justify-between border-b border-line px-5 py-4">
                    <div>
                        <h2 className="font-display text-2xl">Recent orders</h2>
                        <p className="text-sm text-ink-soft">
                            Latest activity from checkout
                        </p>
                    </div>
                    <Link
                        href="/admin/orders"
                        className="inline-flex items-center gap-1.5 rounded-full bg-foam px-4 py-2 text-sm font-medium text-leaf-deep"
                    >
                        View all
                        <ArrowRight className="h-3.5 w-3.5" />
                    </Link>
                </div>

                <div className="divide-y divide-line">
                    {recentOrders.length === 0 && (
                        <p className="px-5 py-8 text-sm text-ink-soft">
                            No orders yet.
                        </p>
                    )}
                    {recentOrders.map((order) => (
                        <Link
                            key={order.id}
                            href={`/admin/orders/${order.id}`}
                            className="flex flex-col gap-3 px-5 py-4 transition hover:bg-mist/80 sm:flex-row sm:items-center sm:justify-between"
                        >
                            <div>
                                <p className="font-semibold text-ink">
                                    {order.order_number}
                                </p>
                                <p className="mt-0.5 text-sm text-ink-soft">
                                    {order.customer_name}
                                </p>
                            </div>
                            <div className="flex items-center gap-3">
                                <span
                                    className={`rounded-full px-2.5 py-1 text-[11px] font-semibold tracking-wide uppercase ${
                                        statusTone[order.status] ||
                                        'bg-mist text-ink-soft'
                                    }`}
                                >
                                    {order.status}
                                </span>
                                <span className="font-display text-lg text-leaf-deep">
                                    {formatBdt(order.total)}
                                </span>
                            </div>
                        </Link>
                    ))}
                </div>
            </div>
        </AdminLayout>
    );
}
