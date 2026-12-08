<?php

namespace App\Support;

use Illuminate\Support\Facades\DB;

/**
 * Revenue and profit figures built from the order lines:
 *   revenue = selling price x quantity (delivery fees are not revenue)
 *   cost    = cost price snapshot x quantity
 *   profit  = revenue - cost
 * Only confirmed, shipped and delivered orders count.
 */
class SalesFigures
{
    public const STATUSES = ['confirmed', 'shipped', 'delivered'];

    /** @return array{revenue: float, cost: float, profit: float} */
    public static function totals(): array
    {
        $row = DB::table('order_items')
            ->join('orders', 'orders.id', '=', 'order_items.order_id')
            ->leftJoin('products', 'products.id', '=', 'order_items.product_id')
            ->whereIn('orders.status', self::STATUSES)
            ->selectRaw('COALESCE(SUM(order_items.line_total), 0) as revenue')
            // Cost saved on the order line; products' current cost if none was saved.
            ->selectRaw('COALESCE(SUM(COALESCE(order_items.cost_price, products.cost_price, 0) * order_items.quantity), 0) as cost')
            ->first();

        $revenue = (float) $row->revenue;
        $cost = (float) $row->cost;

        return ['revenue' => $revenue, 'cost' => $cost, 'profit' => $revenue - $cost];
    }
}
