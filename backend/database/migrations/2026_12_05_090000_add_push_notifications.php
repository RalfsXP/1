<?php

use App\Support\Rls;
use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        // One row per device/browser that allowed notifications (the browser's PushSubscription).
        Schema::create('push_subscriptions', function (Blueprint $table) {
            $table->id();
            $table->foreignId('user_id')->constrained()->cascadeOnDelete();
            $table->string('endpoint', 1000)->unique();
            $table->string('p256dh', 200);
            $table->string('auth', 100);
            $table->string('user_agent', 300)->nullable();
            $table->timestamps();
        });

        // What was already sent ("morning:2026-12-05", "evening:2026-12-05") — makes every tick idempotent.
        Schema::create('push_deliveries', function (Blueprint $table) {
            $table->id();
            $table->foreignId('user_id')->constrained()->cascadeOnDelete();
            $table->string('key', 80);
            $table->timestamp('sent_at');

            $table->unique(['user_id', 'key']);
            $table->index('sent_at');
        });

        Rls::enable('push_subscriptions');
        Rls::enable('push_deliveries');
    }

    public function down(): void
    {
        Schema::dropIfExists('push_deliveries');
        Schema::dropIfExists('push_subscriptions');
    }
};
