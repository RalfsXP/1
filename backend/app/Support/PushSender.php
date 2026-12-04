<?php

namespace App\Support;

use App\Models\PushSubscription;

/**
 * Sends one notification to some devices. Bound to WebPush in AppServiceProvider; tests swap in a fake.
 */
interface PushSender
{
    /**
     * @param  iterable<PushSubscription>  $subscriptions
     * @param  array{title: string, body: string, url: string, tag: string}  $message
     * @return int how many devices accepted it
     */
    public function send(iterable $subscriptions, array $message): int;
}
