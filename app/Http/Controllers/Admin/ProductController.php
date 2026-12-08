<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Models\AttributeColor;
use App\Models\AttributeSize;
use App\Models\Category;
use App\Models\Product;
use App\Services\StockService;
use App\Support\ImageUpload;
use App\Support\ProductVariantSync;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Str;
use Illuminate\Validation\Rule;
use Inertia\Inertia;
use Inertia\Response;

class ProductController extends Controller
{
    public function index(): Response
    {
        $products = Product::query()
            ->with('category:id,name')
            ->latest()
            ->paginate(15)
            ->withQueryString();

        // cost_price is hidden from the storefront; the admin list shows it.
        $products->getCollection()->each->makeVisible('cost_price');

        return Inertia::render('admin/products/index', [
            'products' => $products,
        ]);
    }

    public function destroyAll(): RedirectResponse
    {
        $deleted = 0;
        $uploadedImages = [];

        Product::query()
            ->with('colors.images')
            ->chunkById(100, function ($products) use (&$deleted, &$uploadedImages): void {
                foreach ($products as $product) {
                    $uploadedImages[] = $product->image;
                    foreach ($product->colors as $color) {
                        foreach ($color->images as $image) {
                            $uploadedImages[] = $image->path;
                        }
                    }

                    $product->delete();
                    $deleted++;
                }
            });

        foreach (array_unique(array_filter($uploadedImages)) as $image) {
            $path = ImageUpload::relativePath($image);
            if ($path && str_starts_with($path, 'products/')) {
                ImageUpload::delete($image);
            }
        }

        return redirect()->route('admin.products.index')
            ->with('success', "{$deleted} products deleted.");
    }

    public function create(): Response
    {
        return Inertia::render('admin/products/form', [
            'product' => null,
            'categories' => $this->categoryOptions(),
            'attributeColors' => $this->attributeColors(),
            'attributeSizes' => $this->attributeSizes(),
        ]);
    }

    public function store(Request $request): RedirectResponse
    {
        $data = $this->validated($request);
        $data['slug'] = $this->uniqueSlug($data['name']);

        if ($request->hasFile('image')) {
            $data['image'] = ImageUpload::store($request->file('image'), 'products');
            $data['gallery'] = [$data['image']];
        } else {
            unset($data['image']);
        }

        if ($request->hasFile('size_guide_image')) {
            $data['size_guide_image'] = ImageUpload::store($request->file('size_guide_image'), 'products/size-guides');
        }

        $product = Product::create($data);
        ProductVariantSync::sync($product, $request);
        StockService::logTotal($product, 0, 'initial', 'Product created', $request->user()?->id);

        return redirect()->route('admin.products.index')->with('success', 'Product created');
    }

    public function edit(Product $product): Response
    {
        $product->load([
            'colors.images',
            'sizes',
            'variants',
        ]);

        return Inertia::render('admin/products/form', [
            'product' => $product->makeVisible('cost_price'),
            'categories' => $this->categoryOptions(),
            'attributeColors' => $this->attributeColors(),
            'attributeSizes' => $this->attributeSizes(),
        ]);
    }

    public function update(Request $request, Product $product): RedirectResponse
    {
        $data = $this->validated($request);

        if ($product->name !== $data['name']) {
            $data['slug'] = $this->uniqueSlug($data['name'], $product->id);
        }

        if ($request->hasFile('image')) {
            ImageUpload::delete($product->image);
            $data['image'] = ImageUpload::store($request->file('image'), 'products');
            $data['gallery'] = [$data['image']];
        } else {
            unset($data['image']);
        }

        if ($request->hasFile('size_guide_image')) {
            ImageUpload::delete($product->size_guide_image);
            $data['size_guide_image'] = ImageUpload::store($request->file('size_guide_image'), 'products/size-guides');
        } elseif ($request->boolean('remove_size_guide')) {
            ImageUpload::delete($product->size_guide_image);
            $data['size_guide_image'] = null;
        }

        $stockBefore = (int) $product->stock;
        $product->update($data);
        ProductVariantSync::sync($product->fresh(), $request);
        StockService::logTotal($product, $stockBefore, 'product_edit', 'Product form', $request->user()?->id);

        return redirect()->route('admin.products.index')->with('success', 'Product updated');
    }

    public function destroy(Product $product): RedirectResponse
    {
        ImageUpload::delete($product->image);
        ImageUpload::delete($product->size_guide_image);
        $product->delete();

        return back()->with('success', 'Product deleted');
    }

    protected function validated(Request $request): array
    {
        $data = $request->validate([
            'category_id' => ['required', 'exists:categories,id'],
            'name' => ['required', 'string', 'max:180'],
            'description' => ['nullable', 'string'],
            'sku' => [
                'nullable',
                'string',
                'max:50',
                Rule::unique('products', 'sku')->ignore($request->route('product')),
            ],
            'age_range' => ['nullable', 'string', 'max:50'],
            'cost_price' => ['nullable', 'numeric', 'min:0'],
            'price' => ['required', 'numeric', 'min:0'],
            'compare_at_price' => ['nullable', 'numeric', 'min:0'],
            'stock' => ['required', 'integer', 'min:0'],
            'image' => ['nullable', 'image', 'mimes:jpg,jpeg,png,webp', 'max:1024'],
            'size_guide_image' => ['nullable', 'image', 'mimes:jpg,jpeg,png,webp', 'max:2048'],
            'remove_size_guide' => ['sometimes', 'boolean'],
            'is_featured' => ['sometimes', 'boolean'],
            'is_active' => ['sometimes', 'boolean'],
            'colors_json' => ['nullable', 'string'],
            'sizes_json' => ['nullable', 'string'],
            'stocks_json' => ['nullable', 'string'],
        ]);

        $data['sku'] = filled($data['sku'] ?? null) ? trim($data['sku']) : null;
        if ($data['sku'] === null && $request->route('product')) {
            unset($data['sku']); // keep the existing SKU when left blank on edit
        }

        if (($data['cost_price'] ?? null) === '') {
            $data['cost_price'] = null;
        }

        if (($data['compare_at_price'] ?? null) === '' || ($data['compare_at_price'] ?? null) === null) {
            $data['compare_at_price'] = null;
        }

        $data['is_featured'] = filter_var(
            $data['is_featured'] ?? false,
            FILTER_VALIDATE_BOOLEAN,
        );
        $data['is_active'] = filter_var(
            $data['is_active'] ?? true,
            FILTER_VALIDATE_BOOLEAN,
        );

        unset($data['colors_json'], $data['sizes_json'], $data['stocks_json']);
        // Size guide upload/removal are handled in store() and update().
        unset($data['size_guide_image'], $data['remove_size_guide']);

        return $data;
    }

    protected function uniqueSlug(string $name, ?int $ignoreId = null): string
    {
        $base = Str::slug($name) ?: 'product';
        $slug = $base;
        $i = 1;

        while (
            Product::query()
                ->when($ignoreId, fn ($q) => $q->where('id', '!=', $ignoreId))
                ->where('slug', $slug)
                ->exists()
        ) {
            $slug = $base.'-'.$i++;
        }

        return $slug;
    }

    /** @return array<int, array{id:int,name:string,hex:string}> */
    protected function attributeColors(): array
    {
        return AttributeColor::query()
            ->where('is_active', true)
            ->orderByDesc('sort_order')
            ->orderByDesc('id')
            ->get(['id', 'name', 'hex'])
            ->all();
    }

    /** @return array<int, array{id:int,name:string}> */
    protected function attributeSizes(): array
    {
        return AttributeSize::query()
            ->where('is_active', true)
            ->orderByDesc('sort_order')
            ->orderByDesc('id')
            ->get(['id', 'name'])
            ->all();
    }

    /** @return array<int, array{id:int,name:string,group:string}> */
    protected function categoryOptions(): array
    {
        $parents = Category::query()
            ->whereNull('parent_id')
            ->with([
                'children' => fn ($q) => $q->orderByDesc('sort_order')->orderByDesc('id'),
            ])
            ->orderByDesc('sort_order')
            ->orderByDesc('id')
            ->get();

        $options = [];

        foreach ($parents as $parent) {
            if ($parent->children->isEmpty()) {
                $options[] = [
                    'id' => $parent->id,
                    'name' => $parent->name,
                    'group' => $parent->name,
                ];

                continue;
            }

            foreach ($parent->children as $child) {
                $options[] = [
                    'id' => $child->id,
                    'name' => $child->name,
                    'group' => $parent->name,
                ];
            }
        }

        return $options;
    }
}
