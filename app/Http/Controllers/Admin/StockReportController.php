<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Models\Category;
use App\Models\Product;
use App\Services\StockService;
use Illuminate\Http\Request;
use Illuminate\Pagination\LengthAwarePaginator;
use Illuminate\Support\Collection;
use Inertia\Inertia;
use Inertia\Response;
use Symfony\Component\HttpFoundation\StreamedResponse;

class StockReportController extends Controller
{
    public function index(Request $request): Response
    {
        $status = $this->status($request);
        $search = trim($request->string('q')->toString());
        $categoryId = $request->integer('category') ?: null;

        $all = $this->rows($search, $categoryId);
        $rows = $status === 'all' ? $all : $all->where('status', $status)->values();

        $perPage = 25;
        $page = max(1, $request->integer('page', 1));
        $paginator = new LengthAwarePaginator(
            $rows->forPage($page, $perPage)->values(),
            $rows->count(),
            $perPage,
            $page,
            ['path' => $request->url(), 'query' => $request->query()],
        );

        return Inertia::render('admin/reports/stock', [
            'filters' => ['status' => $status, 'q' => $search, 'category' => $categoryId],
            'categories' => Category::query()->orderBy('name')->get(['id', 'name']),
            'threshold' => StockService::threshold(),
            'rows' => $paginator,
            'summary' => [
                'items' => $all->count(),
                'units' => (int) $all->sum('stock'),
                'cost_value' => (float) $all->sum('cost_value'),
                'retail_value' => (float) $all->sum('retail_value'),
                'in' => $all->where('status', 'in')->count(),
                'low' => $all->where('status', 'low')->count(),
                'out' => $all->where('status', 'out')->count(),
                'missing_cost' => $all->where('stock', '>', 0)->whereNull('cost_price')->count(),
            ],
        ]);
    }

    public function export(Request $request): StreamedResponse
    {
        $status = $this->status($request);
        $all = $this->rows(
            trim($request->string('q')->toString()),
            $request->integer('category') ?: null,
        );
        $rows = $status === 'all' ? $all : $all->where('status', $status)->values();

        return response()->streamDownload(function () use ($rows): void {
            $output = fopen('php://output', 'wb');
            fputcsv($output, ['Product', 'SKU', 'Variant', 'Category', 'Stock', 'Status', 'Cost price', 'Selling price', 'Stock value (cost)', 'Stock value (selling)']);

            foreach ($rows as $row) {
                fputcsv($output, [
                    $row['name'],
                    $row['sku'],
                    $row['variant'],
                    $row['category'],
                    $row['stock'],
                    $row['status'],
                    $row['cost_price'],
                    $row['price'],
                    $row['cost_value'],
                    $row['retail_value'],
                ]);
            }

            fclose($output);
        }, 'stock-report-'.now()->format('Y-m-d').'.csv', [
            'Content-Type' => 'text/csv; charset=UTF-8',
        ]);
    }

    private function status(Request $request): string
    {
        $status = $request->string('status')->toString();

        return in_array($status, ['in', 'low', 'out'], true) ? $status : 'all';
    }

    /**
     * One row per variant (or per product when it has no variants).
     *
     * @return Collection<int, array<string, mixed>>
     */
    private function rows(string $search, ?int $categoryId): Collection
    {
        $threshold = StockService::threshold();

        $products = Product::query()
            ->with(['category:id,name', 'variants.color', 'variants.size'])
            ->when($search !== '', function ($q) use ($search) {
                $q->where(function ($inner) use ($search) {
                    $inner->where('name', 'like', "%{$search}%")
                        ->orWhere('sku', 'like', "%{$search}%");
                });
            })
            ->when($categoryId, fn ($q) => $q->where('category_id', $categoryId))
            ->orderBy('name')
            ->get();

        $rows = collect();

        foreach ($products as $product) {
            $cost = $product->cost_price !== null ? (float) $product->cost_price : null;
            $price = (float) $product->price;

            $entries = $product->variants->isNotEmpty()
                ? $product->variants->map(fn ($variant) => [
                    StockService::variantLabel($variant),
                    (int) $variant->stock,
                ])
                : collect([[null, (int) $product->stock]]);

            foreach ($entries as [$label, $stock]) {
                $rows->push([
                    'product_id' => $product->id,
                    'name' => $product->name,
                    'sku' => $product->sku,
                    'variant' => $label,
                    'category' => $product->category?->name,
                    'stock' => $stock,
                    'status' => $stock <= 0 ? 'out' : ($stock <= $threshold ? 'low' : 'in'),
                    'cost_price' => $cost,
                    'price' => $price,
                    'cost_value' => $cost !== null ? round($cost * $stock, 2) : 0.0,
                    'retail_value' => round($price * $stock, 2),
                ]);
            }
        }

        return $rows;
    }
}
