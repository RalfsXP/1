<?php

namespace App\Support;

use App\Models\PushSubscription;
use Illuminate\Support\Facades\Log;
use Minishlink\WebPush\Subscription;
use Minishlink\WebPush\WebPush as Pusher;
use Psr\Http\Client\ClientInterface;

/**
 * Real Web Push (minishlink/web-push, VAPID keys from config/push.php). Push services answer 404/410
 * for a device that turned notifications off or was reset; those subscriptions are deleted.
 */
class WebPush implements PushSender
{
    public function __construct(private ?ClientInterface $client = null) {}

    public static function configured(): bool
    {
        return filled(config('push.vapid.public_key')) && filled(config('push.vapid.private_key'));
    }

    public function send(iterable $subscriptions, array $message): int
    {
        if (! self::configured()) {
            return 0;
        }

        $pusher = new Pusher(
            ['VAPID' => [
                'subject' => config('push.vapid.subject'),
                'publicKey' => config('push.vapid.public_key'),
                'privateKey' => config('push.vapid.private_key'),
            ]],
            // A reminder that can't be delivered within the hour isn't worth showing later.
            ['TTL' => 3600, 'urgency' => 'high'],
            $this->client,
        );

        $payload = json_encode($message, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
        foreach ($subscriptions as $sub) {
            $pusher->queueNotification(new Subscription($sub->endpoint, $sub->p256dh, $sub->auth, 'aes128gcm'), $payload);
        }

        $sent = 0;
        $expired = [];
        foreach ($pusher->flush() as $report) {
            if ($report->isSuccess()) {
                $sent++;
            } elseif ($report->isSubscriptionExpired()) {
                $expired[] = $report->getEndpoint();
            } else {
                // Never log the endpoint itself: it works as a capability URL for that device.
                Log::warning('Web push failed', [
                    'host' => parse_url($report->getEndpoint(), PHP_URL_HOST),
                    'status' => $report->getResponse()?->getStatusCode(),
                    'reason' => $report->getReason(),
                ]);
            }
        }

        if ($expired) {
            PushSubscription::whereIn('endpoint', $expired)->delete();
        }

        return $sent;
    }
}
