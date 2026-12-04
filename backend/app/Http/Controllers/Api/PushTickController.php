<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Support\Reminders;
use App\Support\WebPush;
use Carbon\CarbonImmutable;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

/**
 * POST /api/push/tick — called every minute by Supabase pg_cron (Vercel Hobby cron only runs daily).
 * Needs the X-Cron-Secret header (CRON_SECRET); anything else gets a 404 so the route stays invisible.
 */
class PushTickController extends Controller
{
    public function __invoke(Request $request, Reminders $reminders): JsonResponse
    {
        $secret = (string) config('push.cron_secret');
        if ($secret === '' || ! hash_equals($secret, (string) $request->header('X-Cron-Secret'))) {
            abort(404);
        }

        if (! WebPush::configured()) {
            return response()->json(['sent' => 0, 'configured' => false]);
        }

        return response()->json(['sent' => $reminders->run(CarbonImmutable::now())]);
    }
}
