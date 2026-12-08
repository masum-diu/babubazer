import { Head, useForm } from '@inertiajs/react';
import { Save } from 'lucide-react';
import { useMemo, useRef, useState, type FormEvent } from 'react';
import { formatBdt } from '@/lib/money';
import AdminLayout from '@/layouts/AdminLayout';

type ExistingImage = { id: number; path: string };
/** One picture of a color: already saved (id) or newly chosen (file). */
type ImageDraft = { key: string; id?: number; file?: File; url: string };
/** A size offered for one specific color, with its own stock. */
type ColorSizeDraft = { key: string; name: string; stock: number };
type ColorDraft = {
    key: string;
    id?: number;
    name: string;
    hex: string;
    images: ImageDraft[];
    sizes: ColorSizeDraft[];
};
type SizeDraft = { key: string; id?: number; name: string };

type Product = {
    id: number;
    category_id: number;
    name: string;
    description?: string | null;
    sku?: string | null;
    cost_price?: number | string | null;
    age_range?: string | null;
    price: number | string;
    compare_at_price?: number | string | null;
    stock: number;
    image?: string | null;
    size_guide_image?: string | null;
    is_featured: boolean;
    is_active: boolean;
    colors?: Array<{
        id: number;
        name: string;
        hex?: string | null;
        images?: ExistingImage[];
    }>;
    sizes?: Array<{ id: number; name: string }>;
    variants?: Array<{
        product_color_id?: number | null;
        product_size_id?: number | null;
        stock: number;
    }>;
};

function uid(prefix: string) {
    return `${prefix}_${Math.random().toString(36).slice(2, 9)}`;
}

function initialOriginalPrice(product: Product | null): number {
    if (!product) return 0;
    const compare = Number(product.compare_at_price || 0);
    const price = Number(product.price || 0);
    return compare > price ? compare : price;
}

function initialDiscount(product: Product | null): number {
    if (!product) return 0;
    const compare = Number(product.compare_at_price || 0);
    const price = Number(product.price || 0);
    if (compare > price && compare > 0) {
        return Math.min(
            90,
            Math.max(0, Math.round(((compare - price) / compare) * 100)),
        );
    }
    return 0;
}

function buildVariantDrafts(product: Product | null): {
    colors: ColorDraft[];
    sizes: SizeDraft[];
    stocks: Record<string, number>;
} {
    const sizeNameById = new Map(
        (product?.sizes || []).map((size) => [size.id, size.name]),
    );

    const colors: ColorDraft[] = (product?.colors || []).map((color) => ({
        key: uid('color'),
        id: color.id,
        name: color.name,
        hex: color.hex || '#cccccc',
        images: (color.images || []).map((image) => ({
            key: `saved_${image.id}`,
            id: image.id,
            url: image.path,
        })),
        // Sizes this color actually has (from its saved variants).
        sizes: (product?.variants || [])
            .filter(
                (variant) =>
                    variant.product_color_id === color.id &&
                    variant.product_size_id &&
                    sizeNameById.has(variant.product_size_id),
            )
            .map((variant) => ({
                key: uid('csize'),
                name: sizeNameById.get(variant.product_size_id as number) || '',
                stock: variant.stock,
            })),
    }));

    // Product-level sizes are only used when the product has no colors.
    const sizes: SizeDraft[] = (
        product?.colors?.length ? [] : product?.sizes || []
    ).map((size) => ({
        key: uid('size'),
        id: size.id,
        name: size.name,
    }));

    const colorKeyById = new Map(colors.map((c) => [c.id as number, c.key]));
    const sizeKeyById = new Map(sizes.map((s) => [s.id as number, s.key]));

    const stocks: Record<string, number> = {};
    (product?.variants || []).forEach((variant) => {
        const colorKey = variant.product_color_id
            ? colorKeyById.get(variant.product_color_id) || ''
            : '';
        const sizeKey = variant.product_size_id
            ? sizeKeyById.get(variant.product_size_id) || ''
            : '';
        stocks[`${colorKey}|${sizeKey}`] = variant.stock;
    });

    return { colors, sizes, stocks };
}

export default function AdminProductForm({
    product,
    categories,
    attributeColors = [],
    attributeSizes = [],
}: {
    product: Product | null;
    categories: Array<{ id: number; name: string; group: string }>;
    attributeColors?: Array<{ id: number; name: string; hex: string }>;
    attributeSizes?: Array<{ id: number; name: string }>;
}) {
    const [preview, setPreview] = useState<string | null>(null);
    const [originalPrice, setOriginalPrice] = useState(
        initialOriginalPrice(product),
    );
    const [discountPercent, setDiscountPercent] = useState(
        initialDiscount(product),
    );

    const initialVariants = useRef(buildVariantDrafts(product));
    const [colors, setColors] = useState<ColorDraft[]>(
        initialVariants.current.colors,
    );
    const [sizes, setSizes] = useState<SizeDraft[]>(
        initialVariants.current.sizes,
    );
    const [stocks, setStocks] = useState<Record<string, number>>(
        initialVariants.current.stocks,
    );

    // Rows with no name yet (e.g. a freshly added empty size) are ignored.
    const activeColors = colors.filter((color) => color.name.trim());
    const activeSizes = sizes.filter((size) => size.name.trim());

    // Drag-and-drop ordering of a color's pictures.
    const dragImage = useRef<{ color: number; image: number } | null>(null);
    const moveColorImage = (colorIndex: number, from: number, to: number) => {
        if (from === to) return;
        setColors((prev) =>
            prev.map((item, i) => {
                if (i !== colorIndex) return item;
                const images = [...item.images];
                const [moved] = images.splice(from, 1);
                images.splice(to, 0, moved);
                return { ...item, images };
            }),
        );
    };

    const updateColorSizes = (
        colorIndex: number,
        update: (list: ColorSizeDraft[]) => ColorSizeDraft[],
    ) =>
        setColors((prev) =>
            prev.map((item, i) =>
                i === colorIndex
                    ? { ...item, sizes: update(item.sizes) }
                    : item,
            ),
        );

    const stockKey = (colorKey: string, sizeKey: string) =>
        `${colorKey}|${sizeKey}`;

    const form = useForm({
        category_id: product?.category_id || categories[0]?.id || '',
        name: product?.name || '',
        description: product?.description || '',
        sku: product?.sku || '',
        cost_price:
            product?.cost_price != null ? String(product.cost_price) : '',
        age_range: product?.age_range || '',
        stock: product?.stock ?? 0,
        image: null as File | null,
        is_featured: product?.is_featured ?? false,
        is_active: product?.is_active ?? true,
    });

    const fieldClass =
        'box-border block w-full min-w-0 rounded-2xl border border-line bg-white px-4 py-3 text-sm outline-none focus:border-leaf';

    const shownImage = preview || product?.image || null;

    // Size guide picture (shown in a popup on the product page).
    const [guideFile, setGuideFile] = useState<File | null>(null);
    const [guidePreview, setGuidePreview] = useState<string | null>(null);
    const [removeGuide, setRemoveGuide] = useState(false);
    const [guideError, setGuideError] = useState<string | null>(null);
    const shownGuide =
        guidePreview ||
        (removeGuide ? null : product?.size_guide_image) ||
        null;

    const guideServerError = (form.errors as Record<string, string | undefined>)
        .size_guide_image;

    const onGuideChange = (file: File | null) => {
        setGuideError(null);
        if (!file) return;
        if (file.size > 2 * 1024 * 1024) {
            setGuideError('Size guide image must be 2MB or smaller');
            return;
        }
        setGuideFile(file);
        setGuidePreview(URL.createObjectURL(file));
        setRemoveGuide(false);
    };

    const salePrice = useMemo(() => {
        if (originalPrice <= 0) return 0;
        if (discountPercent <= 0) return originalPrice;
        return Math.round(originalPrice * (1 - discountPercent / 100));
    }, [originalPrice, discountPercent]);

    const savings = Math.max(0, originalPrice - salePrice);
    const costPrice = Number(form.data.cost_price) || 0;

    const variantStockTotal = useMemo(() => {
        if (activeColors.length === 0 && activeSizes.length === 0) {
            return form.data.stock;
        }
        let total = 0;
        if (activeColors.length) {
            activeColors.forEach((color) => {
                const named = color.sizes.filter((size) => size.name.trim());
                if (named.length) {
                    total += named.reduce(
                        (sum, size) => sum + (size.stock || 0),
                        0,
                    );
                } else {
                    total += stocks[stockKey(color.key, '')] || 0;
                }
            });
        } else {
            activeSizes.forEach((size) => {
                total += stocks[stockKey('', size.key)] || 0;
            });
        }
        return total;
    }, [activeColors, activeSizes, stocks, form.data.stock]);

    const onImageChange = (file: File | null) => {
        if (!file) {
            form.setData('image', null);
            setPreview(null);
            return;
        }
        if (file.size > 1024 * 1024) {
            form.setError('image', 'Image must be 1MB or smaller');
            return;
        }
        form.clearErrors('image');
        form.setData('image', file);
        setPreview(URL.createObjectURL(file));
    };

    const submit = (e: FormEvent) => {
        e.preventDefault();

        const namedColors = colors.filter((color) => color.name.trim());

        const colorsPayload = namedColors.map((color) => ({
            key: color.key,
            id: color.id,
            name: color.name.trim(),
            hex: color.hex,
            existing_images: color.images
                .filter((image) => image.id)
                .map((image) => ({ id: image.id })),
            // Final picture order: saved ones by id, new ones by upload index.
            image_order: (() => {
                let newIndex = 0;
                return color.images.map((image) =>
                    image.id ? `e:${image.id}` : `n:${newIndex++}`,
                );
            })(),
        }));

        const colorsHaveSizes = namedColors.some((color) =>
            color.sizes.some((size) => size.name.trim()),
        );

        // With colors, sizes belong to each color; the product-level size
        // list is just the unique set of those names.
        const sizeKeyOf = (name: string) => `size_${name.trim().toLowerCase()}`;
        const existingSizeIds = new Map(
            (product?.sizes || []).map((size) => [
                size.name.trim().toLowerCase(),
                size.id,
            ]),
        );

        const sizesPayload: Array<{ key: string; id?: number; name: string }> =
            colorsHaveSizes
                ? Array.from(
                      new Map(
                          namedColors
                              .flatMap((color) => color.sizes)
                              .filter((size) => size.name.trim())
                              .map((size) => [
                                  sizeKeyOf(size.name),
                                  {
                                      key: sizeKeyOf(size.name),
                                      id: existingSizeIds.get(
                                          size.name.trim().toLowerCase(),
                                      ),
                                      name: size.name.trim(),
                                  },
                              ]),
                      ).values(),
                  )
                : namedColors.length
                  ? []
                  : sizes
                        .filter((size) => size.name.trim())
                        .map((size) => ({
                            key: size.key,
                            id: size.id,
                            name: size.name.trim(),
                        }));

        const stocksPayload: Array<{
            color_key: string;
            size_key: string;
            stock: number;
        }> = [];

        if (colorsPayload.length && colorsHaveSizes) {
            namedColors.forEach((color) => {
                const seen = new Set<string>();
                color.sizes.forEach((size) => {
                    const sizeKey = sizeKeyOf(size.name);
                    if (!size.name.trim() || seen.has(sizeKey)) return;
                    seen.add(sizeKey);
                    stocksPayload.push({
                        color_key: color.key,
                        size_key: sizeKey,
                        stock: Math.max(0, Math.floor(size.stock || 0)),
                    });
                });
            });
        } else if (colorsPayload.length) {
            colorsPayload.forEach((color) => {
                stocksPayload.push({
                    color_key: color.key,
                    size_key: '',
                    stock: stocks[stockKey(color.key, '')] || 0,
                });
            });
        } else if (sizesPayload.length) {
            sizesPayload.forEach((size) => {
                stocksPayload.push({
                    color_key: '',
                    size_key: size.key,
                    stock: stocks[stockKey('', size.key)] || 0,
                });
            });
        }

        const hasVariants = colorsPayload.length > 0 || sizesPayload.length > 0;

        const payload: Record<string, unknown> = {
            category_id: form.data.category_id,
            name: form.data.name,
            description: form.data.description,
            sku: form.data.sku,
            cost_price: form.data.cost_price,
            age_range: form.data.age_range,
            price: salePrice,
            compare_at_price:
                discountPercent > 0 && originalPrice > salePrice
                    ? originalPrice
                    : null,
            stock: hasVariants ? variantStockTotal : form.data.stock,
            is_featured: form.data.is_featured,
            is_active: form.data.is_active,
            colors_json: JSON.stringify(colorsPayload),
            sizes_json: JSON.stringify(sizesPayload),
            stocks_json: JSON.stringify(stocksPayload),
        };

        if (guideFile) {
            payload.size_guide_image = guideFile;
        } else if (removeGuide) {
            payload.remove_size_guide = true;
        }

        if (form.data.image) {
            payload.image = form.data.image;
        }

        colors.forEach((color) => {
            const newFiles = color.images
                .filter((image) => image.file)
                .map((image) => image.file as File);
            if (newFiles.length) {
                payload[`color_images_${color.key}`] = newFiles;
            }
        });

        if (product) {
            form.transform(() => ({ ...payload, _method: 'put' }));
            form.post(`/admin/products/${product.id}`, { forceFormData: true });
            return;
        }

        form.transform(() => payload);
        form.post('/admin/products', { forceFormData: true });
    };

    return (
        <AdminLayout
            title={product ? 'Modify product' : 'Add product'}
            backHref="/admin/products"
            backLabel="Back to catalog"
        >
            <Head title={product ? 'Modify Product' : 'Add Product'} />

            <form
                className="w-full space-y-4 rounded-[1.35rem] border border-line bg-white p-5 sm:p-6"
                onSubmit={submit}
                encType="multipart/form-data"
            >
                <label className="block w-full space-y-1.5 text-sm">
                    <span className="font-medium text-ink">Category</span>
                    <select
                        value={form.data.category_id}
                        onChange={(e) =>
                            form.setData('category_id', Number(e.target.value))
                        }
                        className={fieldClass}
                    >
                        {Object.entries(
                            categories.reduce<
                                Record<
                                    string,
                                    Array<{ id: number; name: string }>
                                >
                            >((groups, category) => {
                                groups[category.group] ??= [];
                                groups[category.group].push(category);
                                return groups;
                            }, {}),
                        ).map(([group, items]) => (
                            <optgroup key={group} label={group}>
                                {items.map((category) => (
                                    <option
                                        key={category.id}
                                        value={category.id}
                                    >
                                        {category.name}
                                    </option>
                                ))}
                            </optgroup>
                        ))}
                    </select>
                </label>

                <label className="block w-full space-y-1.5 text-sm">
                    <span className="font-medium text-ink">Name</span>
                    <input
                        required
                        placeholder="Product name"
                        value={form.data.name}
                        onChange={(e) => form.setData('name', e.target.value)}
                        className={fieldClass}
                    />
                </label>

                <div className="grid w-full gap-4 sm:grid-cols-2">
                    <label className="block w-full space-y-1.5 text-sm">
                        <span className="font-medium text-ink">SKU</span>
                        <input
                            placeholder="Auto-generated if empty"
                            value={form.data.sku}
                            onChange={(e) =>
                                form.setData('sku', e.target.value)
                            }
                            className={fieldClass}
                        />
                    </label>
                    <label className="block w-full space-y-1.5 text-sm">
                        <span className="font-medium text-ink">Age range</span>
                        <input
                            placeholder="e.g. 0-12 months"
                            value={form.data.age_range}
                            onChange={(e) =>
                                form.setData('age_range', e.target.value)
                            }
                            className={fieldClass}
                        />
                    </label>
                </div>

                <div className="grid w-full grid-cols-1 gap-4 sm:grid-cols-2">
                    <label className="block w-full space-y-1.5 text-sm">
                        <span className="font-medium text-ink">
                            Selling price (BDT)
                        </span>
                        <input
                            required
                            type="number"
                            min={0}
                            placeholder="e.g. 5000"
                            value={originalPrice || ''}
                            onChange={(e) =>
                                setOriginalPrice(Number(e.target.value) || 0)
                            }
                            className={fieldClass}
                        />
                    </label>

                    <label className="block w-full space-y-1.5 text-sm">
                        <span className="font-medium text-ink">
                            Cost price (BDT)
                        </span>
                        <input
                            type="number"
                            min={0}
                            step="0.01"
                            placeholder="What you pay per unit"
                            value={form.data.cost_price}
                            onChange={(e) =>
                                form.setData('cost_price', e.target.value)
                            }
                            className={fieldClass}
                        />
                        {form.errors.cost_price && (
                            <span className="text-xs text-coral">
                                {form.errors.cost_price}
                            </span>
                        )}
                    </label>

                    {activeColors.length === 0 && activeSizes.length === 0 ? (
                        <label className="block w-full space-y-1.5 text-sm">
                            <span className="font-medium text-ink">Stock</span>
                            <input
                                type="number"
                                min={0}
                                placeholder="0"
                                value={form.data.stock || ''}
                                onChange={(e) =>
                                    form.setData(
                                        'stock',
                                        Number(e.target.value),
                                    )
                                }
                                className={fieldClass}
                            />
                        </label>
                    ) : (
                        <div className="rounded-2xl border border-line bg-mist px-4 py-3 text-sm">
                            <p className="font-medium text-ink">Total stock</p>
                            <p className="font-display mt-1 text-2xl text-leaf-deep">
                                {variantStockTotal}
                            </p>
                            <p className="text-xs text-ink-soft">
                                From color/size combinations
                            </p>
                        </div>
                    )}
                </div>

                <div className="w-full space-y-3 rounded-2xl border border-line bg-mist/70 p-4">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                        <div>
                            <p className="text-sm font-medium text-ink">
                                Discount percentage
                            </p>
                            <p className="text-xs text-ink-soft">
                                Example: 5000 with 5% → customer pays 4750
                            </p>
                        </div>
                        <div className="flex items-center gap-2">
                            <input
                                type="number"
                                min={0}
                                max={90}
                                placeholder="0"
                                value={discountPercent || ''}
                                onChange={(e) =>
                                    setDiscountPercent(
                                        Math.min(
                                            90,
                                            Math.max(
                                                0,
                                                Number(e.target.value) || 0,
                                            ),
                                        ),
                                    )
                                }
                                className="w-20 rounded-xl border border-line bg-white px-3 py-2 text-center text-sm"
                            />
                            <span className="font-semibold text-coral">%</span>
                        </div>
                    </div>
                    <input
                        type="range"
                        min={0}
                        max={90}
                        value={discountPercent}
                        onChange={(e) =>
                            setDiscountPercent(Number(e.target.value))
                        }
                        className="w-full accent-coral"
                    />
                    <div className="rounded-2xl border border-line bg-white p-4">
                        <p className="text-xs uppercase text-ink-soft">
                            Customer will see
                        </p>
                        <p className="font-display mt-1 text-3xl text-leaf-deep">
                            {formatBdt(salePrice)}
                        </p>
                        {discountPercent > 0 && originalPrice > 0 && (
                            <p className="mt-1 text-sm text-ink-soft">
                                <span className="line-through">
                                    {formatBdt(originalPrice)}
                                </span>
                                <span className="ml-2 text-coral">
                                    -{discountPercent}% · Save{' '}
                                    {formatBdt(savings)}
                                </span>
                            </p>
                        )}
                        {costPrice > 0 && salePrice > 0 && (
                            <p
                                className={`mt-2 text-sm font-medium ${
                                    salePrice >= costPrice
                                        ? 'text-leaf-deep'
                                        : 'text-coral'
                                }`}
                            >
                                Profit per unit:{' '}
                                {formatBdt(salePrice - costPrice)} (
                                {Math.round(
                                    ((salePrice - costPrice) / salePrice) * 100,
                                )}
                                % margin)
                            </p>
                        )}
                    </div>
                </div>

                <div className="w-full space-y-2">
                    <p className="text-sm font-medium text-ink">
                        Main image (optional)
                    </p>
                    <input
                        type="file"
                        accept="image/jpeg,image/png,image/webp"
                        onChange={(e) =>
                            onImageChange(e.target.files?.[0] || null)
                        }
                        className="box-border block w-full rounded-2xl border border-line bg-white px-4 py-2.5 text-sm file:mr-3 file:rounded-full file:border-0 file:bg-foam file:px-3 file:py-1.5 file:text-xs file:font-semibold file:text-leaf-deep"
                    />
                    {shownImage && (
                        <img
                            src={shownImage}
                            alt=""
                            className="h-40 w-full rounded-2xl object-cover"
                        />
                    )}
                </div>

                <div className="w-full space-y-2">
                    <p className="text-sm font-medium text-ink">
                        Size guide image (optional)
                    </p>
                    <p className="text-xs text-ink-soft">
                        Customers see this in a popup when they tap “Size guide”
                        on the product page. Max 2MB.
                    </p>
                    <input
                        type="file"
                        accept="image/jpeg,image/png,image/webp"
                        onChange={(e) => {
                            onGuideChange(e.target.files?.[0] || null);
                            e.target.value = '';
                        }}
                        className="box-border block w-full rounded-2xl border border-line bg-white px-4 py-2.5 text-sm file:mr-3 file:rounded-full file:border-0 file:bg-foam file:px-3 file:py-1.5 file:text-xs file:font-semibold file:text-leaf-deep"
                    />
                    {(guideError || guideServerError) && (
                        <p className="text-xs text-coral">
                            {guideError || guideServerError}
                        </p>
                    )}
                    {shownGuide && (
                        <div className="relative inline-block">
                            <img
                                src={shownGuide}
                                alt="Size guide"
                                className="max-h-48 rounded-2xl border border-line object-contain"
                            />
                            <button
                                type="button"
                                aria-label="Remove size guide image"
                                onClick={() => {
                                    setGuideFile(null);
                                    setGuidePreview(null);
                                    setRemoveGuide(true);
                                }}
                                className="absolute -top-1 -right-1 rounded-full bg-coral px-1.5 text-[10px] text-white"
                            >
                                ×
                            </button>
                        </div>
                    )}
                </div>

                <div className="space-y-4 rounded-[1.35rem] border border-line bg-mist/50 p-4">
                    <div className="flex items-center justify-between gap-3">
                        <div>
                            <h3 className="font-display text-xl text-ink">
                                Colors
                            </h3>
                            <p className="text-xs text-ink-soft">
                                Pick from Colors list or add custom. Each color
                                can have multiple images.
                            </p>
                        </div>
                        <button
                            type="button"
                            onClick={() =>
                                setColors((prev) => [
                                    ...prev,
                                    {
                                        key: uid('color'),
                                        name: '',
                                        hex: '#cccccc',
                                        images: [],
                                        sizes: [],
                                    },
                                ])
                            }
                            className="rounded-full bg-ink px-4 py-2 text-sm font-semibold text-white"
                        >
                            Add custom
                        </button>
                    </div>

                    {attributeColors.length > 0 && (
                        <div className="flex flex-wrap gap-2">
                            {attributeColors.map((preset) => {
                                const used = colors.some(
                                    (c) =>
                                        c.name.toLowerCase() ===
                                        preset.name.toLowerCase(),
                                );
                                return (
                                    <button
                                        key={preset.id}
                                        type="button"
                                        disabled={used}
                                        onClick={() =>
                                            setColors((prev) => [
                                                ...prev,
                                                {
                                                    key: uid('color'),
                                                    name: preset.name,
                                                    hex:
                                                        preset.hex || '#cccccc',
                                                    images: [],
                                                    sizes: [],
                                                },
                                            ])
                                        }
                                        className="inline-flex items-center gap-2 rounded-full border border-line bg-white px-3 py-1.5 text-sm disabled:opacity-40"
                                    >
                                        <span
                                            className="h-4 w-4 rounded-full border border-line"
                                            style={{
                                                backgroundColor: preset.hex,
                                            }}
                                        />
                                        {preset.name}
                                    </button>
                                );
                            })}
                        </div>
                    )}

                    {colors.length === 0 && (
                        <p className="text-sm text-ink-soft">
                            No colors yet. Create colors in Admin → Colors, then
                            pick them here.
                        </p>
                    )}

                    <div className="space-y-4">
                        {colors.map((color, index) => (
                            <div
                                key={color.key}
                                className="rounded-2xl border border-line bg-white p-4"
                            >
                                <div className="grid gap-3 sm:grid-cols-[1fr_auto_auto]">
                                    <input
                                        placeholder="Color name (e.g. Red)"
                                        value={color.name}
                                        onChange={(e) =>
                                            setColors((prev) =>
                                                prev.map((item, i) =>
                                                    i === index
                                                        ? {
                                                              ...item,
                                                              name: e.target
                                                                  .value,
                                                          }
                                                        : item,
                                                ),
                                            )
                                        }
                                        className={fieldClass}
                                    />
                                    <input
                                        type="color"
                                        value={color.hex}
                                        onChange={(e) =>
                                            setColors((prev) =>
                                                prev.map((item, i) =>
                                                    i === index
                                                        ? {
                                                              ...item,
                                                              hex: e.target
                                                                  .value,
                                                          }
                                                        : item,
                                                ),
                                            )
                                        }
                                        className="h-[3.05rem] w-16 rounded-2xl border border-line bg-white p-1"
                                    />
                                    <button
                                        type="button"
                                        onClick={() =>
                                            setColors((prev) =>
                                                prev.filter(
                                                    (_, i) => i !== index,
                                                ),
                                            )
                                        }
                                        className="rounded-full px-3 text-sm text-coral hover:bg-coral/10"
                                    >
                                        Remove
                                    </button>
                                </div>

                                <div className="mt-3 space-y-2">
                                    <p className="text-xs font-medium text-ink">
                                        Images for this color (max 1MB each)
                                    </p>
                                    <input
                                        type="file"
                                        accept="image/jpeg,image/png,image/webp"
                                        multiple
                                        onChange={(e) => {
                                            const files = Array.from(
                                                e.target.files || [],
                                            ).filter(
                                                (file) =>
                                                    file.size <= 1024 * 1024,
                                            );
                                            setColors((prev) =>
                                                prev.map((item, i) =>
                                                    i === index
                                                        ? {
                                                              ...item,
                                                              images: [
                                                                  ...item.images,
                                                                  ...files.map(
                                                                      (
                                                                          file,
                                                                      ) => ({
                                                                          key: uid(
                                                                              'img',
                                                                          ),
                                                                          file,
                                                                          url: URL.createObjectURL(
                                                                              file,
                                                                          ),
                                                                      }),
                                                                  ),
                                                              ],
                                                          }
                                                        : item,
                                                ),
                                            );
                                            e.target.value = '';
                                        }}
                                        className="w-full rounded-2xl border border-line px-3 py-2 text-sm"
                                    />
                                    <p className="text-[11px] text-ink-soft">
                                        Drag the pictures to change their order.
                                        The first one is shown first.
                                    </p>
                                    <div className="flex flex-wrap gap-2">
                                        {color.images.map(
                                            (image, imageIndex) => (
                                                <div
                                                    key={image.key}
                                                    draggable
                                                    onDragStart={(e) => {
                                                        dragImage.current = {
                                                            color: index,
                                                            image: imageIndex,
                                                        };
                                                        e.dataTransfer.effectAllowed =
                                                            'move';
                                                    }}
                                                    onDragOver={(e) => {
                                                        if (
                                                            dragImage.current
                                                                ?.color ===
                                                            index
                                                        ) {
                                                            e.preventDefault();
                                                        }
                                                    }}
                                                    onDrop={(e) => {
                                                        e.preventDefault();
                                                        const from =
                                                            dragImage.current;
                                                        dragImage.current =
                                                            null;
                                                        if (
                                                            !from ||
                                                            from.color !== index
                                                        )
                                                            return;
                                                        moveColorImage(
                                                            index,
                                                            from.image,
                                                            imageIndex,
                                                        );
                                                    }}
                                                    onDragEnd={() => {
                                                        dragImage.current =
                                                            null;
                                                    }}
                                                    className="relative cursor-grab active:cursor-grabbing"
                                                >
                                                    <img
                                                        src={image.url}
                                                        alt=""
                                                        draggable={false}
                                                        className="h-16 w-16 rounded-xl object-cover"
                                                    />
                                                    <button
                                                        type="button"
                                                        aria-label="Remove image"
                                                        className="absolute -top-1 -right-1 rounded-full bg-coral px-1.5 text-[10px] text-white"
                                                        onClick={() =>
                                                            setColors((prev) =>
                                                                prev.map(
                                                                    (
                                                                        item,
                                                                        i,
                                                                    ) =>
                                                                        i ===
                                                                        index
                                                                            ? {
                                                                                  ...item,
                                                                                  images: item.images.filter(
                                                                                      (
                                                                                          img,
                                                                                      ) =>
                                                                                          img.key !==
                                                                                          image.key,
                                                                                  ),
                                                                              }
                                                                            : item,
                                                                ),
                                                            )
                                                        }
                                                    >
                                                        ×
                                                    </button>
                                                </div>
                                            ),
                                        )}
                                    </div>
                                </div>

                                <div className="mt-4 space-y-3 rounded-2xl bg-mist/60 p-3">
                                    <div className="flex flex-wrap items-center justify-between gap-2">
                                        <p className="text-xs font-medium text-ink">
                                            Sizes &amp; stock for{' '}
                                            {color.name || 'this color'}
                                        </p>
                                        <button
                                            type="button"
                                            onClick={() =>
                                                updateColorSizes(
                                                    index,
                                                    (list) => [
                                                        ...list,
                                                        {
                                                            key: uid('csize'),
                                                            name: '',
                                                            stock: 0,
                                                        },
                                                    ],
                                                )
                                            }
                                            className="rounded-full bg-ink px-3 py-1.5 text-xs font-semibold text-white"
                                        >
                                            Add size
                                        </button>
                                    </div>

                                    {attributeSizes.length > 0 && (
                                        <div className="flex flex-wrap gap-1.5">
                                            {attributeSizes.map((preset) => {
                                                const used = color.sizes.some(
                                                    (s) =>
                                                        s.name.toLowerCase() ===
                                                        preset.name.toLowerCase(),
                                                );
                                                return (
                                                    <button
                                                        key={preset.id}
                                                        type="button"
                                                        disabled={used}
                                                        onClick={() =>
                                                            updateColorSizes(
                                                                index,
                                                                (list) => [
                                                                    ...list,
                                                                    {
                                                                        key: uid(
                                                                            'csize',
                                                                        ),
                                                                        name: preset.name,
                                                                        stock: 0,
                                                                    },
                                                                ],
                                                            )
                                                        }
                                                        className="rounded-full border border-line bg-white px-2.5 py-1 text-xs font-medium disabled:opacity-40"
                                                    >
                                                        {preset.name}
                                                    </button>
                                                );
                                            })}
                                        </div>
                                    )}

                                    {color.sizes.map((size, sizeIndex) => (
                                        <div
                                            key={size.key}
                                            className="grid grid-cols-[1fr_110px_auto] items-center gap-2"
                                        >
                                            <input
                                                placeholder="Size (e.g. 0-3M)"
                                                value={size.name}
                                                onChange={(e) =>
                                                    updateColorSizes(
                                                        index,
                                                        (list) =>
                                                            list.map((s, i) =>
                                                                i === sizeIndex
                                                                    ? {
                                                                          ...s,
                                                                          name: e
                                                                              .target
                                                                              .value,
                                                                      }
                                                                    : s,
                                                            ),
                                                    )
                                                }
                                                className={fieldClass}
                                            />
                                            <input
                                                type="number"
                                                min={0}
                                                step={1}
                                                inputMode="numeric"
                                                placeholder="0"
                                                aria-label={`Stock for size ${size.name || ''}`}
                                                value={size.stock || ''}
                                                onChange={(e) =>
                                                    updateColorSizes(
                                                        index,
                                                        (list) =>
                                                            list.map((s, i) =>
                                                                i === sizeIndex
                                                                    ? {
                                                                          ...s,
                                                                          stock: Math.max(
                                                                              0,
                                                                              Math.floor(
                                                                                  Number(
                                                                                      e
                                                                                          .target
                                                                                          .value,
                                                                                  ) ||
                                                                                      0,
                                                                              ),
                                                                          ),
                                                                      }
                                                                    : s,
                                                            ),
                                                    )
                                                }
                                                className={fieldClass}
                                            />
                                            <button
                                                type="button"
                                                onClick={() =>
                                                    updateColorSizes(
                                                        index,
                                                        (list) =>
                                                            list.filter(
                                                                (_, i) =>
                                                                    i !==
                                                                    sizeIndex,
                                                            ),
                                                    )
                                                }
                                                className="rounded-full px-2 text-sm text-coral hover:bg-coral/10"
                                            >
                                                ×
                                            </button>
                                        </div>
                                    ))}

                                    {color.sizes.length === 0 &&
                                        (colors.some((c) => c.sizes.length) ? (
                                            <p className="text-xs text-coral">
                                                No sizes for this color — add at
                                                least one or it can&apos;t be
                                                bought.
                                            </p>
                                        ) : (
                                            <label className="grid grid-cols-[1fr_110px] items-center gap-2 text-xs text-ink-soft">
                                                No sizes — stock for this color
                                                <input
                                                    type="number"
                                                    min={0}
                                                    step={1}
                                                    inputMode="numeric"
                                                    placeholder="0"
                                                    value={
                                                        stocks[
                                                            stockKey(
                                                                color.key,
                                                                '',
                                                            )
                                                        ] || ''
                                                    }
                                                    onChange={(e) =>
                                                        setStocks((prev) => ({
                                                            ...prev,
                                                            [stockKey(
                                                                color.key,
                                                                '',
                                                            )]: Math.max(
                                                                0,
                                                                Math.floor(
                                                                    Number(
                                                                        e.target
                                                                            .value,
                                                                    ) || 0,
                                                                ),
                                                            ),
                                                        }))
                                                    }
                                                    className={fieldClass}
                                                />
                                            </label>
                                        ))}
                                </div>
                            </div>
                        ))}
                    </div>
                </div>

                {colors.length === 0 && (
                    <div className="space-y-4 rounded-[1.35rem] border border-line bg-mist/50 p-4">
                        <div className="flex items-center justify-between gap-3">
                            <div>
                                <h3 className="font-display text-xl text-ink">
                                    Sizes
                                </h3>
                                <p className="text-xs text-ink-soft">
                                    Pick from Sizes list or add custom
                                </p>
                            </div>
                            <button
                                type="button"
                                onClick={() =>
                                    setSizes((prev) => [
                                        ...prev,
                                        { key: uid('size'), name: '' },
                                    ])
                                }
                                className="rounded-full bg-ink px-4 py-2 text-sm font-semibold text-white"
                            >
                                Add custom
                            </button>
                        </div>

                        {attributeSizes.length > 0 && (
                            <div className="flex flex-wrap gap-2">
                                {attributeSizes.map((preset) => {
                                    const used = sizes.some(
                                        (s) =>
                                            s.name.toLowerCase() ===
                                            preset.name.toLowerCase(),
                                    );
                                    return (
                                        <button
                                            key={preset.id}
                                            type="button"
                                            disabled={used}
                                            onClick={() =>
                                                setSizes((prev) => [
                                                    ...prev,
                                                    {
                                                        key: uid('size'),
                                                        name: preset.name,
                                                    },
                                                ])
                                            }
                                            className="rounded-full border border-line bg-white px-3 py-1.5 text-sm font-medium disabled:opacity-40"
                                        >
                                            {preset.name}
                                        </button>
                                    );
                                })}
                            </div>
                        )}

                        <div className="space-y-2">
                            {sizes.map((size, index) => (
                                <div key={size.key} className="flex gap-2">
                                    <input
                                        placeholder="Size name"
                                        value={size.name}
                                        onChange={(e) =>
                                            setSizes((prev) =>
                                                prev.map((item, i) =>
                                                    i === index
                                                        ? {
                                                              ...item,
                                                              name: e.target
                                                                  .value,
                                                          }
                                                        : item,
                                                ),
                                            )
                                        }
                                        className={fieldClass}
                                    />
                                    <input
                                        type="number"
                                        min={0}
                                        step={1}
                                        inputMode="numeric"
                                        placeholder="0"
                                        aria-label="Stock"
                                        value={
                                            stocks[stockKey('', size.key)] || ''
                                        }
                                        onChange={(e) =>
                                            setStocks((prev) => ({
                                                ...prev,
                                                [stockKey('', size.key)]:
                                                    Math.max(
                                                        0,
                                                        Math.floor(
                                                            Number(
                                                                e.target.value,
                                                            ) || 0,
                                                        ),
                                                    ),
                                            }))
                                        }
                                        className={`${fieldClass} w-28! shrink-0`}
                                    />
                                    <button
                                        type="button"
                                        onClick={() =>
                                            setSizes((prev) =>
                                                prev.filter(
                                                    (_, i) => i !== index,
                                                ),
                                            )
                                        }
                                        className="rounded-full px-3 text-sm text-coral"
                                    >
                                        Remove
                                    </button>
                                </div>
                            ))}
                        </div>
                    </div>
                )}

                <label className="block w-full space-y-1.5 text-sm">
                    <span className="font-medium text-ink">Description</span>
                    <textarea
                        rows={5}
                        placeholder="Write product details..."
                        value={form.data.description}
                        onChange={(e) =>
                            form.setData('description', e.target.value)
                        }
                        className={`${fieldClass} min-h-32 resize-y`}
                    />
                </label>

                <div className="flex w-full flex-wrap gap-5">
                    <label className="flex items-center gap-2 text-sm">
                        <input
                            type="checkbox"
                            checked={form.data.is_featured}
                            onChange={(e) =>
                                form.setData('is_featured', e.target.checked)
                            }
                            className="accent-leaf"
                        />
                        Featured
                    </label>
                    <label className="flex items-center gap-2 text-sm">
                        <input
                            type="checkbox"
                            checked={form.data.is_active}
                            onChange={(e) =>
                                form.setData('is_active', e.target.checked)
                            }
                            className="accent-leaf"
                        />
                        Active
                    </label>
                </div>

                <button
                    type="submit"
                    disabled={form.processing || originalPrice <= 0}
                    className="inline-flex items-center gap-2 rounded-full bg-leaf px-6 py-3 text-sm font-semibold text-white hover:bg-leaf-deep disabled:opacity-50"
                >
                    <Save className="h-4 w-4" />
                    Save product
                </button>
            </form>
        </AdminLayout>
    );
}
