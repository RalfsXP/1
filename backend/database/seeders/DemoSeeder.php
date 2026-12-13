<?php

namespace Database\Seeders;

use App\Models\Goal;
use App\Models\User;
use Illuminate\Database\Seeder;
use Illuminate\Support\Carbon;
use RuntimeException;

/**
 * A presentable demo account: habits with weeks of history, goals around
 * today, weekly/monthly/yearly/custom goals, custom badges and events.
 * Every date is relative to today, so the demo always looks current.
 *
 *   DEMO_PASSWORD='…' php artisan db:seed --class=DemoSeeder --force
 *
 * Re-runnable: it replaces only the demo user (and, by cascade, its data).
 */
class DemoSeeder extends Seeder
{
    public const EMAIL = 'demo@demo.lv';

    public function run(): void
    {
        $password = getenv('DEMO_PASSWORD') ?: env('DEMO_PASSWORD');
        if (! $password) {
            throw new RuntimeException('Set DEMO_PASSWORD to the demo account password.');
        }

        User::where('email', self::EMAIL)->delete();

        $user = User::create([
            'name' => 'Demo',
            'email' => self::EMAIL,
            'password' => $password,
            'locale' => 'en',
            'goal_styles' => [
                'day' => ['color' => '#7a68d8', 'icon' => 'sun'],
                'week' => ['color' => '#3a82c9', 'icon' => 'bolt'],
                'month' => ['color' => '#c98a0e', 'icon' => 'star'],
                'year' => ['color' => '#2e9367', 'icon' => 'trophy'],
                'custom' => ['color' => '#d9662f', 'icon' => 'flag'],
            ],
        ]);
        $user->forceFill(['email_verified_at' => now()])->save();

        $today = Carbon::today();
        $this->habits($user, $today);
        $this->dayGoals($user, $today);
        $this->longerGoals($user, $today);
        $this->events($user, $today);
    }

    /** Repeating daily goals with ~6 weeks of mostly-kept history (today still open). */
    private function habits(User $user, Carbon $today): void
    {
        $start = $today->copy()->subWeeks(6)->startOfWeek(Carbon::MONDAY);
        $habits = [
            ['Drink 2 l of water', 'low', '#2e9367', 'beaker', null, 0.9],
            ['Read 20 minutes', 'low', '#d9662f', 'book-open', null, 0.75],
            ['Gym', 'high', '#cf4f7d', 'bolt', [1, 3, 5], 0.85],
            ['Meditate 10 minutes', 'low', null, null, [2, 4, 6, 7], 0.6],
        ];

        foreach ($habits as $i => [$title, $priority, $color, $icon, $days, $rate]) {
            $goal = $this->goal($user, 'day', $start, $title, $priority, $color, $icon, ['repeats' => true, 'repeat_days' => $days]);
            for ($d = $start->copy(); $d->lt($today); $d->addDay()) {
                if ($days && ! in_array($d->dayOfWeekIso, $days, true)) {
                    continue;
                }
                // Deterministic "mostly kept" pattern, a bit better on recent days.
                $kept = (($d->dayOfYear * 7 + $i * 13) % 100) / 100 < ($rate + ($today->diffInDays($d, true) < 7 ? 0.1 : 0));
                if ($kept) {
                    $this->done($goal, $d, $d->copy()->setTime(7 + ($d->day + $i * 3) % 13, ($d->day * 7) % 60));
                }
            }
        }
    }

    /** One-off daily goals around today: done, overdue, due today, coming up. */
    private function dayGoals(User $user, Carbon $today): void
    {
        $yesterday = $today->copy()->subDay();

        $invoice = $this->goal($user, 'day', $yesterday, 'Send the invoice to the client', 'high', '#7a68d8', 'banknotes');
        $this->done($invoice, $yesterday, $yesterday->copy()->setTime(16, 40));
        $this->goal($user, 'day', $yesterday, 'Book a dentist appointment', 'important', null, 'heart');

        $run = $this->goal($user, 'day', $today, 'Run 5 km', 'important', '#7a68d8', 'fire');
        $this->done($run, $today, $today->copy()->setTime(7, 15));
        $this->goal($user, 'day', $today, 'Team meeting', 'high', '#3a82c9', 'user-group', ['due_at' => $today->copy()->setTime(17, 0)]);
        $this->goal($user, 'day', $today, 'Buy a present for Anna', 'low', '#d9662f', 'gift');

        $this->goal($user, 'day', $today->copy()->addDay(), 'Submit the report', 'important', '#7a68d8', 'briefcase');
        $this->goal($user, 'day', $today->copy()->addDays(2), 'Guitar lesson', 'low', '#cf4f7d', 'musical-note');
        $this->goal($user, 'day', $today->copy()->addDays(4), 'Bake a cake', 'low', '#c98a0e', 'cake');
        $this->goal($user, 'day', $today->copy()->addDays(6), 'Hike in Sigulda', 'high', '#2e9367', 'globe-europe-africa');
    }

    /** Weekly, monthly, yearly and custom-period goals. */
    private function longerGoals(User $user, Carbon $today): void
    {
        $week = $today->copy()->startOfWeek(Carbon::MONDAY);
        $lastWeek = $week->copy()->subWeek();

        $slides = $this->goal($user, 'week', $lastWeek, 'Prepare the presentation', 'important', '#7a68d8', 'light-bulb');
        $this->done($slides, $lastWeek, $lastWeek->copy()->addDays(2)->setTime(18, 5));
        $this->goal($user, 'week', $week, 'Read 3 chapters', 'high', '#d9662f', 'book-open');
        $this->goal($user, 'week', $week, 'Clean the garage', 'low', null, 'home');

        $training = $this->goal($user, 'week', $week->copy()->subWeeks(5), 'Work out 3 times', 'high', '#1f94a0', 'fire', ['repeats' => true]);
        for ($w = $week->copy()->subWeeks(5); $w->lt($week); $w->addWeek()) {
            if ($w->weekOfYear % 4 !== 0) {
                $this->done($training, $w, $w->copy()->addDays(5)->setTime(19, 30));
            }
        }

        $month = $today->copy()->startOfMonth();
        $budget = $this->goal($user, 'month', $month->copy()->subMonths(3), 'Budget review', 'high', '#2e9367', 'banknotes', ['repeats' => true]);
        for ($m = $month->copy()->subMonths(3); $m->lt($month); $m->addMonth()) {
            $this->done($budget, $m, $m->copy()->addDays(24)->setTime(20, 0));
        }
        $this->goal($user, 'month', $month, 'Save €300', 'high', '#c98a0e', 'banknotes');
        $this->goal($user, 'month', $month, 'Read 2 books', 'low', null, 'book-open');

        $year = $today->copy()->startOfYear();
        $this->goal($user, 'year', $year, 'Run a half marathon', 'important', '#7a68d8', 'trophy');
        $this->goal($user, 'year', $year, 'Learn Spanish', 'high', '#d9662f', 'academic-cap');
        $trip = $this->goal($user, 'year', $year, 'Visit 3 new countries', 'low', '#7a68d8', 'paper-airplane');
        $this->done($trip, $year, $today->copy()->subDays(20)->setTime(12, 0));

        $this->goal($user, 'custom', $today->copy()->subDays(5), 'Kitchen renovation', 'high', '#c98a0e', 'home', ['period_end' => $today->copy()->addDays(5)]);
        $this->goal($user, 'custom', $today->copy()->addDays(10), 'Holiday in Italy', 'low', '#d9662f', 'paper-airplane', ['period_end' => $today->copy()->addDays(17)]);
    }

    /** Birthdays and a few one-off events spread around today, so the countdown list has a mix. */
    private function events(User $user, Carbon $today): void
    {
        $events = [
            ["Anna's birthday", $today->copy()->addDays(27)->subYears(31), null, 'year', '#cf4f7d', 'cake'],
            ["Mum's birthday", $today->copy()->addDays(74)->subYears(58), null, 'year', '#c98a0e', 'gift'],
            ['Wedding anniversary', $today->copy()->addDays(160)->subYears(4), null, 'year', '#cf4f7d', 'heart'],
            ['Rent payment', $today->copy()->startOfMonth()->addDays(14), null, 'month', '#2e9367', 'banknotes'],
            ['Football with friends', $today->copy()->subWeeks(3)->addDays(2), '19:30', 'week', '#1f94a0', 'user-group'],
            ['Dentist', $today->copy()->addDays(3), '09:15', null, null, null],
            ['Concert at Arena Riga', $today->copy()->addDays(19), '20:00', null, '#7a68d8', 'musical-note'],
            ['Flight to Rome', $today->copy()->addDays(10), '06:40', null, '#3a82c9', 'paper-airplane'],
        ];

        foreach ($events as [$title, $date, $time, $repeat, $color, $icon]) {
            $user->events()->create([
                'title' => $title,
                'date' => $date->toDateString(),
                'time' => $time,
                'repeat' => $repeat,
                'badge_color' => $color,
                'badge_icon' => $icon,
            ]);
        }
    }

    private function goal(User $user, string $period, Carbon $start, string $title, string $priority, ?string $color, ?string $icon, array $extra = []): Goal
    {
        return $user->goals()->create([
            'period' => $period,
            'period_start' => Goal::normaliseStart($period, $start)->toDateString(),
            'title' => $title,
            'priority' => $priority,
            'badge_color' => $color,
            'badge_icon' => $icon,
            ...array_map(fn ($v) => $v instanceof Carbon ? ($period === 'custom' && $v->isStartOfDay() ? $v->toDateString() : $v) : $v, $extra),
        ]);
    }

    private function done(Goal $goal, Carbon $occursOn, Carbon $at): void
    {
        $goal->completions()->create([
            'occurs_on' => Goal::normaliseStart($goal->period, $occursOn)->toDateString(),
            'completed_at' => $at,
        ]);
    }
}
