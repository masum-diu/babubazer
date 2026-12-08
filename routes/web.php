<?php

use App\Http\Controllers\AboutController;
use App\Http\Controllers\AccountController;
use App\Http\Controllers\Admin\AttributeColorController as AdminColorController;
use App\Http\Controllers\Admin\AttributeSizeController as AdminSizeController;
use App\Http\Controllers\Admin\BulkProductController;
use App\Http\Controllers\Admin\CategoryController as AdminCategoryController;
use App\Http\Controllers\Admin\CustomerReportController;
use App\Http\Controllers\Admin\DashboardController;
use App\Http\Controllers\Admin\InvoiceReportController;
use App\Http\Controllers\Admin\MediaController;
use App\Http\Controllers\Admin\OrderController as AdminOrderController;
use App\Http\Controllers\Admin\ProductController as AdminProductController;
use App\Http\Controllers\Admin\SalesReportController;
use App\Http\Controllers\Admin\StockReportController;
use App\Http\Controllers\Admin\InventoryController;
use App\Http\Controllers\Admin\SitePageController as AdminSitePageController;
use App\Http\Controllers\AuthController;
use App\Http\Controllers\CartController;
use App\Http\Controllers\CheckoutController;
use App\Http\Controllers\ContactController;
use App\Http\Controllers\HomeController;
use App\Http\Controllers\NewsletterController;
use App\Http\Controllers\PasswordResetController;
use App\Http\Controllers\ShopController;
use App\Http\Controllers\TrackOrderController;
use App\Http\Controllers\WishlistController;
use Illuminate\Support\Facades\Route;

Route::get('/', HomeController::class)->name('home');

Route::get('/about', AboutController::class)->name('about');
Route::get('/contact', ContactController::class)->name('contact');

Route::get('/shop', [ShopController::class, 'index'])->name('shop.index');
Route::get('/products/{slug}', [ShopController::class, 'show'])->name('products.show');

Route::post('/newsletter', [NewsletterController::class, 'store'])->middleware('throttle:6,1')->name('newsletter.store');

// Bag and checkout need a signed-in customer (no guest shopping).
Route::middleware('customer')->group(function () {
    Route::get('/cart', [CartController::class, 'index'])->name('cart.index');
    Route::post('/cart', [CartController::class, 'store'])->name('cart.store');
    Route::patch('/cart/{cartItem}', [CartController::class, 'update'])->name('cart.update');
    Route::delete('/cart/{cartItem}', [CartController::class, 'destroy'])->name('cart.destroy');

    Route::get('/checkout', [CheckoutController::class, 'create'])->name('checkout.create');
    Route::post('/checkout', [CheckoutController::class, 'store'])->name('checkout.store');
});
Route::get('/order-confirmed/{order}', [CheckoutController::class, 'confirmed'])->name('orders.confirmed');
Route::get('/orders/{order}', [CheckoutController::class, 'show'])->name('orders.show');

Route::middleware('guest')->group(function () {
    Route::get('/login', [AuthController::class, 'showLogin'])->name('login');
    Route::post('/login', [AuthController::class, 'login']);
    Route::post('/guest', [AuthController::class, 'continueAsGuest'])->name('guest.continue');
    Route::get('/forgot-password', [PasswordResetController::class, 'request'])->name('password.request');
    Route::post('/forgot-password', [PasswordResetController::class, 'email'])->middleware('throttle:5,1')->name('password.email');
    Route::get('/reset-password/{token}', [PasswordResetController::class, 'reset'])->name('password.reset');
    Route::post('/reset-password', [PasswordResetController::class, 'update'])->middleware('throttle:5,1')->name('password.update');
    Route::get('/register', [AuthController::class, 'showRegister'])->name('register');
    Route::post('/register', [AuthController::class, 'register']);
});

Route::get('/admin', [AuthController::class, 'showAdminLogin'])->name('admin.login');
Route::post('/admin/login', [AuthController::class, 'adminLogin'])->name('admin.login.submit');

Route::post('/guest/leave', [AuthController::class, 'leaveGuest'])->name('guest.leave');

Route::post('/logout', [AuthController::class, 'logout'])->middleware('auth')->name('logout');

Route::middleware('auth')->group(function () {
    Route::get('/account/orders', [AccountController::class, 'orders'])->name('account.orders');
    Route::get('/track-order/{number}', [TrackOrderController::class, 'show'])->name('track.show');
    Route::get('/wishlist', [WishlistController::class, 'index'])->name('wishlist.index');
    Route::post('/wishlist/{product}', [WishlistController::class, 'toggle'])->name('wishlist.toggle');
});

Route::middleware(['auth', 'admin'])->prefix('admin')->name('admin.')->group(function () {
    Route::get('/dashboard', DashboardController::class)->name('dashboard');

    Route::get('/media', [MediaController::class, 'index'])->name('media.index');
    Route::post('/media', [MediaController::class, 'store'])->name('media.store');
    Route::get('/products/import', [BulkProductController::class, 'index'])->name('products.import');
    Route::get('/products/import/template', [BulkProductController::class, 'template'])->name('products.import.template');
    Route::post('/products/import', [BulkProductController::class, 'upload'])->name('products.import.upload');
    Route::get('/products', [AdminProductController::class, 'index'])->name('products.index');
    Route::delete('/products', [AdminProductController::class, 'destroyAll'])->name('products.destroy-all');
    Route::get('/products/create', [AdminProductController::class, 'create'])->name('products.create');
    Route::post('/products', [AdminProductController::class, 'store'])->name('products.store');
    Route::get('/products/{product}/edit', [AdminProductController::class, 'edit'])->name('products.edit');
    Route::put('/products/{product}', [AdminProductController::class, 'update'])->name('products.update');
    Route::delete('/products/{product}', [AdminProductController::class, 'destroy'])->name('products.destroy');

    Route::get('/inventory', [InventoryController::class, 'index'])->name('inventory.index');
    Route::patch('/inventory/stock', [InventoryController::class, 'update'])->name('inventory.update');
    Route::get('/inventory/history', [InventoryController::class, 'history'])->name('inventory.history');

    Route::get('/categories', [AdminCategoryController::class, 'index'])->name('categories.index');
    Route::post('/categories', [AdminCategoryController::class, 'store'])->name('categories.store');
    Route::put('/categories/{category}', [AdminCategoryController::class, 'update'])->name('categories.update');
    Route::delete('/categories/{category}', [AdminCategoryController::class, 'destroy'])->name('categories.destroy');

    Route::get('/colors', [AdminColorController::class, 'index'])->name('colors.index');
    Route::post('/colors', [AdminColorController::class, 'store'])->name('colors.store');
    Route::put('/colors/{color}', [AdminColorController::class, 'update'])->name('colors.update');
    Route::delete('/colors/{color}', [AdminColorController::class, 'destroy'])->name('colors.destroy');

    Route::get('/sizes', [AdminSizeController::class, 'index'])->name('sizes.index');
    Route::post('/sizes', [AdminSizeController::class, 'store'])->name('sizes.store');
    Route::put('/sizes/{size}', [AdminSizeController::class, 'update'])->name('sizes.update');
    Route::delete('/sizes/{size}', [AdminSizeController::class, 'destroy'])->name('sizes.destroy');

    Route::get('/orders', [AdminOrderController::class, 'index'])->name('orders.index');
    Route::get('/orders/export', [AdminOrderController::class, 'export'])->name('orders.export');
    Route::get('/orders/{order}', [AdminOrderController::class, 'show'])->name('orders.show');
    Route::patch('/orders/{order}', [AdminOrderController::class, 'update'])->name('orders.update');
    Route::get('/reports/sales/export', [SalesReportController::class, 'export'])->name('reports.sales.export');
    Route::get('/reports/sales', [SalesReportController::class, 'index'])->name('reports.sales');
    Route::get('/reports/invoices/export', [InvoiceReportController::class, 'export'])->name('reports.invoices.export');
    Route::get('/reports/invoices', [InvoiceReportController::class, 'index'])->name('reports.invoices');
    Route::get('/reports/customers', [CustomerReportController::class, 'index'])->name('reports.customers');
    Route::get('/reports/stock/export', [StockReportController::class, 'export'])->name('reports.stock.export');
    Route::get('/reports/stock', [StockReportController::class, 'index'])->name('reports.stock');

    Route::get('/pages', [AdminSitePageController::class, 'edit'])->name('pages.edit');
    Route::put('/pages/{page}', [AdminSitePageController::class, 'update'])->name('pages.update');
});
