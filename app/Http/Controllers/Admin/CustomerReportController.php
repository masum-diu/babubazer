<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Models\Order;
use App\Support\BusinessTime;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Inertia\Inertia;
use Inertia\Response;

class CustomerReportController extends Controller
{
    public function index(Request $request): Response
    {
        $search = trim($request->string('q')->toString());
        $selectedEmail = mb_strtolower(trim($request->string('customer')->toString()));

        $customers = DB::table('orders')
            ->selectRaw(
                "LOWER(customer_email) as email,
                 MAX(customer_name) as name,
                 MAX(customer_phone) as phone,
                 COUNT(*) as orders_count,
                 COALESCE(SUM(CASE WHEN status != 'cancelled' THEN total ELSE 0 END), 0) as spent,
                 MAX(created_at) as last_order_at"
            )
            ->when($search !== '', function ($q) use ($search) {
                $q->where(function ($inner) use ($search) {
                    $inner->where('customer_name', 'like', "%{$search}%")
                        ->orWhere('customer_email', 'like', "%{$search}%")
                        ->orWhere('customer_phone', 'like', "%{$search}%");
                });
            })
            ->groupBy(DB::raw('LOWER(customer_email)'))
            ->orderByDesc('spent')
            ->paginate(15)
            ->withQueryString();

        $customers->getCollection()->transform(fn ($row) => [
            'email' => $row->email,
            'name' => $row->name,
            'phone' => $row->phone,
            'orders_count' => (int) $row->orders_count,
            'spent' => (float) $row->spent,
            'last_order' => $row->last_order_at
                ? BusinessTime::dateOf(\Carbon\CarbonImmutable::parse($row->last_order_at))
                : null,
        ]);

        return Inertia::render('admin/reports/customers', [
            'filters' => ['q' => $search, 'customer' => $selectedEmail],
            'customers' => $customers,
            'selected' => $selectedEmail !== '' ? $this->detail($selectedEmail) : null,
        ]);
    }

    /** @return array<string, mixed>|null */
    private function detail(string $email): ?array
    {
        $orders = Order::query()
            ->whereRaw('LOWER(customer_email) = ?', [$email])
            ->with('items:id,order_id,product_name,color_name,size_name,quantity,unit_price,line_total')
            ->orderByDesc('created_at')
            ->get();

        if ($orders->isEmpty()) {
            return null;
        }

        $latest = $orders->first();
        $billed = $orders->where('status', '!=', 'cancelled');

        $products = $billed
            ->flatMap(fn (Order $order) => $order->items)
            ->groupBy('product_name')
            ->map(fn ($rows, $name) => [
                'name' => $name,
                'quantity' => (int) $rows->sum('quantity'),
                'amount' => (float) $rows->sum('line_total'),
            ])
            ->sortByDesc('amount')
            ->values();

        return [
            'name' => $latest->customer_name,
            'email' => $email,
            'phone' => $latest->customer_phone,
            'address' => trim($latest->shipping_address.', '.$latest->city, ', '),
            'orders_count' => $orders->count(),
            'cancelled_count' => $orders->count() - $billed->count(),
            'spent' => (float) $billed->sum('total'),
            'average_order' => $billed->count() > 0 ? (float) $billed->sum('total') / $billed->count() : 0,
            'items_bought' => (int) $billed->sum(fn (Order $o) => $o->items->sum('quantity')),
            'first_order' => BusinessTime::dateOf($orders->last()->created_at),
            'last_order' => BusinessTime::dateOf($latest->created_at),
            'orders' => $orders->map(fn (Order $order) => [
                'id' => $order->id,
                'invoice_no' => $order->order_number,
                'date' => BusinessTime::dateOf($order->created_at),
                'status' => $order->status,
                'items' => (int) $order->items->sum('quantity'),
                'total' => (float) $order->total,
            ])->values(),
            'products' => $products,
        ];
    }
}
