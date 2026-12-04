<?php

use Illuminate\Foundation\Inspiring;
use Illuminate\Support\Facades\Artisan;
use Minishlink\WebPush\VAPID;

Artisan::command('inspire', function () {
    $this->comment(Inspiring::quote());
})->purpose('Display an inspiring quote');

// v1.9 reminders: prints a VAPID key pair for Vercel → planner-api env (VAPID_PUBLIC_KEY / VAPID_PRIVATE_KEY).
// Generate once; a new pair cuts off every device that subscribed with the old one.
Artisan::command('push:vapid', function () {
    $keys = VAPID::createVapidKeys();
    $this->line('VAPID_PUBLIC_KEY='.$keys['publicKey']);
    $this->line('VAPID_PRIVATE_KEY='.$keys['privateKey']);
})->purpose('Generate VAPID keys for Web Push reminders');
