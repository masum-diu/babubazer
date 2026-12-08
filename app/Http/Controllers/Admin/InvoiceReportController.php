<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Models\Order;
use App\Support\BusinessTime;
use App\Support\ReportRange;
use Carbon\CarbonImmutable;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response;
use Symfony\Component\HttpFoundation\StreamedResponse;

class InvoiceReportController extends Controller
{
    private const STATUSES = ['pending', 'confirmed', 'shipped', 'delivered', 'cancelled'];

    public function index(Request $request): Response
    {
        [$from, $to] = ReportRange::fromRequest($request);
        $status = $this->status($request);
        $search = trim($request->string('q')->toString());

        $base = $this->query($from, $to, $status, $search);

        $totals = (clone $base)->toBase()->selectRaw(
            "COUNT(*) as invoices,
             COALESCE(SUM(CASE WHEN status != 'cancelled' THEN subtotal ELSE 0 END), 0) as subtotal,
             COALESCE(SUM(CASE WHEN status != 'cancelled' THEN shipping_fee ELSE 0 END), 0) as shipping,
             COALESCE(SUM(CASE WHEN status != 'cancelled' THEN total ELSE 0 END), 0) as total,
             COALESCE(SUM(CASE WHEN status = 'cancelled' THEN 1 ELSE 0 END), 0) as cancelled"
        )->first();

        $invoices = (clone $base)
            ->withSum('items as items_qty', 'quantity')
            ->latest('created_at')
            ->latest('id')
            ->paginate(25)
            ->withQueryString();

        $invoices->getCollection()->transform(fn (Order $order) => [
            'id' => $order->id,
            'invoice_no' => $order->order_number,
            'date' => BusinessTime::dateOf($order->created_at),
            'customer_name' => $order->customer_name,
            'customer_phone' => $order->customer_phone,
            'payment_method' => $order->payment_method,
            'status' => $order->status,
            'items' => (int) $order->items_qty,
            'subtotal' => (float) $order->subtotal,
            'shipping_fee' => (float) $order->shipping_fee,
            'total' => (float) $order->total,
        ]);

        return Inertia::render('admin/reports/invoices', [
            'filters' => [
                'from' => $from->toDateString(),
                'to' => $to->toDateString(),
                'status' => $status,
                'q' => $search,
            ],
            'invoices' => $invoices,
            'summary' => [
                'invoices' => (int) $totals->invoices,
                'cancelled' => (int) $totals->cancelled,
                'subtotal' => (float) $totals->subtotal,
                'shipping' => (float) $totals->shipping,
                'total' => (float) $totals->total,
            ],
        ]);
    }

    public function export(Request $request): StreamedResponse
    {
        [$from, $to] = ReportRange::fromRequest($request);
        $query = $this->query($from, $to, $this->status($request), trim($request->string('q')->toString()))
            ->withSum('items as items_qty', 'quantity')
            ->orderBy('created_at');

        return response()->streamDownload(function () use ($query): void {
            $output = fopen('php://output', 'wb');
            fputcsv($output, ['Invoice no', 'Date', 'Customer', 'Phone', 'Payment', 'Status', 'Items', 'Subtotal', 'Delivery', 'Total']);

            $query->chunk(200, function ($batch) use ($output): void {
                foreach ($batch as $order) {
                    fputcsv($output, [
                        $order->order_number,
                        BusinessTime::dateOf($order->created_at),
                        $order->customer_name,
                        $order->customer_phone,
                        $order->payment_method,
                        $order->status,
                        (int) $order->items_qty,
                        $order->subtotal,
                        $order->shipping_fee,
                        $order->total,
                    ]);
                }
            });

            fclose($output);
        }, "invoice-report-{$from->toDateString()}-to-{$to->toDateString()}.csv", [
            'Content-Type' => 'text/csv; charset=UTF-8',
        ]);
    }

    private function status(Request $request): string
    {
        $status = $request->string('status')->toString();

        return in_array($status, self::STATUSES, true) ? $status : 'all';
    }

    private function query(CarbonImmutable $from, CarbonImmutable $to, string $status, string $search): Builder
    {
        return Order::query()
            ->whereBetween('orders.created_at', [BusinessTime::dayStart($from), BusinessTime::dayEnd($to)])
            ->when($status !== 'all', fn ($q) => $q->where('status', $status))
            ->when($search !== '', function ($q) use ($search) {
                $q->where(function ($inner) use ($search) {
                    $inner->where('order_number', 'like', "%{$search}%")
                        ->orWhere('customer_name', 'like', "%{$search}%")
                        ->orWhere('customer_phone', 'like', "%{$search}%")
                        ->orWhere('customer_email', 'like', "%{$search}%");
                });
            });
    }
}
