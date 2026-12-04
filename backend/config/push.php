<?php

/*
 * Web Push notifications (v1.9). Keys come from `php artisan push:vapid`; without them the feature
 * stays off (Settings shows it as unavailable, the tick sends nothing).
 */
return [

    'vapid' => [
        'public_key' => env('VAPID_PUBLIC_KEY'),
        'private_key' => env('VAPID_PRIVATE_KEY'),
        // Apple rejects localhost mailto subjects — keep a real address.
        'subject' => env('VAPID_SUBJECT', 'mailto:hello@merkis.app'),
    ],

    // Shared secret for POST /api/push/tick (Supabase pg_cron sends it as X-Cron-Secret). Empty = tick disabled.
    'cron_secret' => env('CRON_SECRET'),

    // Two notifications a day for everyone, at these Latvian times (texts: lang/*/push.php, key = kind).
    'timezone' => 'Europe/Riga',
    'schedule' => [
        'morning' => '09:00',
        'evening' => '21:00',
    ],

    // A notification whose time passed less than this many minutes ago is still sent (a late or skipped tick catches up).
    'catch_up_minutes' => 10,

];
