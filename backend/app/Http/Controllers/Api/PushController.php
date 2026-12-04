<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\PushSubscription;
use App\Support\PushSender;
use App\Support\Reminders;
use App\Support\WebPush;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Response;
use Illuminate\Support\Str;

/**
 * Settings → Notifications: devices that get the two daily notifications (App\Support\Reminders).
 */
class PushController extends Controller
{
    public function config(Request $request): JsonResponse
    {
        return response()->json([
            'public_key' => WebPush::configured() ? config('push.vapid.public_key') : null,
            'devices' => $request->user()->pushSubscriptions()->count(),
        ]);
    }

    /**
     * Save this device's PushSubscription (upsert by endpoint: another account on the same device takes it over).
     */
    public function subscribe(Request $request): JsonResponse
    {
        $data = $request->validate([
            'endpoint' => ['required', 'string', 'max:1000', 'url:https'],
            'keys.p256dh' => ['required', 'string', 'max:200'],
            'keys.auth' => ['required', 'string', 'max:100'],
        ]);

        $user = $request->user();
        PushSubscription::updateOrCreate(['endpoint' => $data['endpoint']], [
            'user_id' => $user->id,
            'p256dh' => $data['keys']['p256dh'],
            'auth' => $data['keys']['auth'],
            'user_agent' => Str::limit((string) $request->userAgent(), 290, ''),
        ]);

        return response()->json(['devices' => $user->pushSubscriptions()->count()], 201);
    }

    public function unsubscribe(Request $request): Response
    {
        $data = $request->validate(['endpoint' => ['required', 'string', 'max:1000']]);
        $request->user()->pushSubscriptions()->where('endpoint', $data['endpoint'])->delete();

        return response()->noContent();
    }

    /**
     * "Send a test" in Settings: one notification to every device of this user.
     */
    public function test(Request $request, PushSender $sender, Reminders $reminders): JsonResponse
    {
        $user = $request->user();
        $sent = $sender->send($user->pushSubscriptions, $reminders->payload([
            'key' => 'test',
            'title' => __('push.test_title', [], Reminders::LOCALE),
            'body' => __('push.test_body', [], Reminders::LOCALE),
            'url' => '/settings',
        ]));

        return response()->json(['sent' => $sent]);
    }
}
