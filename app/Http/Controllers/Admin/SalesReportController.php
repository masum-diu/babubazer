<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Models\Order;
use App\Support\BusinessTime;
use Carbon\CarbonImmutable;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Inertia\Inertia;
use Inertia\Response;
use Symfony\Component\HttpFoundation\StreamedResponse;

class SalesReportController extends Controller
{
    private const REVENUE_STATUSES = ['confirmed', 'shipped', 'delivered'];

    public function index(Request $request): Response
    {
        [$from, $to] = $this->dateRange($request);
        $orders = $this->ordersForRange($from, $to)
            ->with(['items:id,order_id,product_id,quantity,line_total,cost_price', 'items.product:id,cost_price'])
            ->get(['orders.id', 'orders.created_at']);

        // Revenue = selling price x quantity (delivery fees excluded);
        // cost uses the cost price snapshotted on each order line.
        $revenueOf = fn (Order $order) => (float) $order->items->sum('line_total');
        // Saved cost on the order line, else the product's current cost price.
        $unitCost = fn ($item) => (float) ($item->cost_price ?? $item->product?->cost_price ?? 0);
        $costOf = fn (Order $order) => (float) $order->items->sum(
            fn ($item) => $unitCost($item) * $item->quantity,
        );

        $revenue = (float) $orders->sum($revenueOf);
        $cost = (float) $orders->sum($costOf);
        $ordersCount = $orders->count();

        // Grouped per shop-day (Bangladesh time) rather than per UTC day.
        $dailySales = $orders
            ->groupBy(fn (Order $order) => BusinessTime::dateOf($order->created_at))
            ->map(fn ($group, $date) => [
                'date' => $date,
                'orders_count' => $group->count(),
                'revenue' => (float) $group->sum($revenueOf),
                'profit' => (float) $group->sum($revenueOf) - (float) $group->sum($costOf),
            ])
            ->sortKeysDesc()
            ->values();

        $topProducts = DB::table('order_items')
            ->join('orders', 'orders.id', '=', 'order_items.order_id')
            ->leftJoin('products', 'products.id', '=', 'order_items.product_id')
            ->whereIn('orders.status', self::REVENUE_STATUSES)
            ->whereBetween('orders.created_at', [BusinessTime::dayStart($from), BusinessTime::dayEnd($to)])
            ->selectRaw('order_items.product_name, SUM(order_items.quantity) as quantity, SUM(order_items.line_total) as revenue, SUM(order_items.line_total) - SUM(COALESCE(order_items.cost_price, products.cost_price, 0) * order_items.quantity) as profit')
            ->groupBy('order_items.product_name')
            ->orderByDesc('revenue')
            ->limit(10)
            ->get();

        return Inertia::render('admin/reports/sales', [
            'filters' => [
                'from' => $from->toDateString(),
                'to' => $to->toDateString(),
            ],
            'summary' => [
                'orders' => $ordersCount,
                'revenue' => $revenue,
                'cost' => $cost,
                'profit' => $revenue - $cost,
                'items_sold' => (int) $orders->sum(fn (Order $order) => $order->items->sum('quantity')),
                'items_missing_cost' => (int) $orders->sum(
                    fn (Order $order) => $order->items->filter(
                        fn ($item) => $item->cost_price === null && $item->product?->cost_price === null,
                    )->count(),
                ),
                'average_order' => $ordersCount > 0 ? $revenue / $ordersCount : 0,
            ],
            'dailySales' => $dailySales,
            'topProducts' => $topProducts,
        ]);
    }

    public function export(Request $request): StreamedResponse
    {
        [$from, $to] = $this->dateRange($request);
        $orders = $this->ordersForRange($from, $to)->orderBy('created_at');

        return response()->streamDownload(function () use ($orders): void {
            $output = fopen('php://output', 'wb');
            fputcsv($output, ['Date', 'Order number', 'Customer', 'Status', 'Items', 'Revenue', 'Cost', 'Profit']);

            $orders->with(['items', 'items.product:id,cost_price'])->chunk(200, function ($batch) use ($output): void {
                foreach ($batch as $order) {
                    $revenue = (float) $order->items->sum('line_total');
                    $cost = (float) $order->items->sum(
                        fn ($item) => (float) ($item->cost_price ?? $item->product?->cost_price ?? 0) * $item->quantity,
                    );
                    fputcsv($output, [
                        BusinessTime::dateOf($order->created_at),
                        $order->order_number,
                        $order->customer_name,
                        $order->status,
                        $order->items->sum('quantity'),
                        $revenue,
                        $cost,
                        $revenue - $cost,
                    ]);
                }
            });

            fclose($output);
        }, "sales-report-{$from->toDateString()}-to-{$to->toDateString()}.csv", [
            'Content-Type' => 'text/csv; charset=UTF-8',
        ]);
    }

    /**
     * @return array{0: CarbonImmutable, 1: CarbonImmutable}
     */
    private function dateRange(Request $request): array
    {
        $validated = $request->validate([
            'from' => ['nullable', 'date_format:Y-m-d'],
            'to' => ['nullable', 'date_format:Y-m-d', 'after_or_equal:from'],
        ]);

        $today = BusinessTime::today();
        $from = isset($validated['from'])
            ? CarbonImmutable::createFromFormat('Y-m-d', $validated['from'], BusinessTime::timezone())
            : $today->startOfMonth();
        $to = isset($validated['to'])
            ? CarbonImmutable::createFromFormat('Y-m-d', $validated['to'], BusinessTime::timezone())
            : $today;

        return [$from, $to];
    }

    private function ordersForRange(CarbonImmutable $from, CarbonImmutable $to): Builder
    {
        return Order::query()
            ->whereIn('status', self::REVENUE_STATUSES)
            ->whereBetween('orders.created_at', [BusinessTime::dayStart($from), BusinessTime::dayEnd($to)]);
    }
}
