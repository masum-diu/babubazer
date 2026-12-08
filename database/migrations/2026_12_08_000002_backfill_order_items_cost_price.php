<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\DB;

return new class extends Migration
{
    public function up(): void
    {
        // Best effort for orders placed before cost prices were recorded:
        // use the product's current cost price.
        DB::statement(
            'UPDATE order_items SET cost_price = (SELECT cost_price FROM products WHERE products.id = order_items.product_id) WHERE cost_price IS NULL'
        );
    }

    public function down(): void
    {
        // Nothing to undo: the column itself is managed by its own migration.
    }
};
