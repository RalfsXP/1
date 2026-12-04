<?php

namespace App\Support;

use App\Models\User;
use Carbon\CarbonImmutable;
use Illuminate\Support\Facades\DB;

/**
 * The two daily notifications, the same for everyone, at fixed Latvian times (config push.schedule, push.timezone):
 * "Good morning" at 09:00 and the evening check-in at 21:00.
 * A tick up to `push.catch_up_minutes` late still sends them; push_deliveries (unique user + key) makes sure
 * each goes out only once per user and day.
 */
class Reminders
{
    // The UI is English-only since v1.6.3; use $user->preferredLocale() once Latvian is back.
    public const LOCALE = 'en';

    public function __construct(private PushSender $sender) {}

    /**
     * One cron tick: send what is due to every user with a device. Returns how many users got something.
     */
    public function run(CarbonImmutable $now): int
    {
        $due = $this->due($now);
        $sent = 0;

        if ($due) {
            foreach (User::whereHas('pushSubscriptions')->with('pushSubscriptions')->get() as $user) {
                foreach ($due as $message) {
                    $claimed = DB::table('push_deliveries')->insertOrIgnore([
                        'user_id' => $user->id,
                        'key' => $message['key'],
                        'sent_at' => $now->utc(),
                    ]);
                    if ($claimed && $this->sender->send($user->pushSubscriptions, $this->payload($message)) > 0) {
                        $sent++;
                    }
                }
            }
        }

        // Keys only need to outlive the catch-up window; keep a few days for debugging.
        if ($now->minute === 0) {
            DB::table('push_deliveries')->where('sent_at', '<', $now->utc()->subDays(3))->delete();
        }

        return $sent;
    }

    /**
     * Notifications due at $now: each scheduled time that passed less than `catch_up_minutes` ago.
     *
     * @return list<array{key: string, title: string, body: string, url: string}>
     */
    public function due(CarbonImmutable $now): array
    {
        $now = $now->setTimezone(config('push.timezone'));
        $after = $now->subMinutes(config('push.catch_up_minutes'));
        $items = [];

        // Yesterday too: a 23:58 time would still be caught at 00:03.
        foreach ([$now->subDay()->startOfDay(), $now->startOfDay()] as $day) {
            foreach (config('push.schedule') as $kind => $time) {
                [$h, $m] = array_map('intval', explode(':', $time));
                $at = $day->setTime($h, $m);
                if ($at->lte($now) && $at->gt($after)) {
                    $items[] = [
                        'key' => $kind.':'.$day->toDateString(),
                        'title' => __("push.$kind.title", [], self::LOCALE),
                        'body' => __("push.$kind.body", [], self::LOCALE),
                        'url' => $kind === 'evening' ? '/goals/daily' : '/home',
                    ];
                }
            }
        }

        return $items;
    }

    /**
     * What goes to the device: the tag replaces an older notification with the same key.
     */
    public function payload(array $message): array
    {
        return [
            'title' => $message['title'],
            'body' => $message['body'],
            'url' => $message['url'],
            'tag' => $message['key'],
        ];
    }
}
