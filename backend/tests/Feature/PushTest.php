<?php

namespace Tests\Feature;

use App\Models\PushSubscription;
use App\Models\User;
use App\Support\PushSender;
use App\Support\WebPush;
use Carbon\CarbonImmutable;
use GuzzleHttp\Psr7\Response;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Minishlink\WebPush\VAPID;
use Psr\Http\Client\ClientInterface;
use Psr\Http\Message\RequestInterface;
use Psr\Http\Message\ResponseInterface;
use Tests\TestCase;

class PushTest extends TestCase
{
    use RefreshDatabase;

    private User $user;

    /** @var list<array{endpoints: list<string>, message: array}> */
    private array $sent = [];

    protected function setUp(): void
    {
        parent::setUp();
        config([
            'push.cron_secret' => 'tick-secret',
            'push.vapid.public_key' => 'BPublicKeyForTests',
            'push.vapid.private_key' => 'private-key-for-tests',
        ]);

        $sent = &$this->sent;
        $this->app->instance(PushSender::class, new class($sent) implements PushSender
        {
            public function __construct(private array &$sent) {}

            public function send(iterable $subscriptions, array $message): int
            {
                $endpoints = collect($subscriptions)->pluck('endpoint')->all();
                $this->sent[] = ['endpoints' => $endpoints, 'message' => $message];

                return count($endpoints);
            }
        });

        $this->user = User::factory()->create();
    }

    protected function tearDown(): void
    {
        CarbonImmutable::setTestNow();
        parent::tearDown();
    }

    private function spa(?User $as = null): static
    {
        return $this->actingAs($as ?? $this->user)->withHeaders([
            'Origin' => 'http://localhost:5173',
            'Referer' => 'http://localhost:5173/',
        ]);
    }

    private function device(?User $user = null, string $endpoint = 'https://web.push.apple.com/device-1'): PushSubscription
    {
        return PushSubscription::create([
            'user_id' => ($user ?? $this->user)->id,
            'endpoint' => $endpoint,
            'p256dh' => 'key',
            'auth' => 'auth',
        ]);
    }

    /** Runs a cron tick at a Riga wall-clock time and returns the titles sent by it. */
    private function tickAt(string $rigaTime): array
    {
        CarbonImmutable::setTestNow(CarbonImmutable::parse($rigaTime, 'Europe/Riga'));
        $before = count($this->sent);
        $this->postJson('/api/push/tick', [], ['X-Cron-Secret' => 'tick-secret'])->assertOk();

        return array_map(fn ($s) => $s['message']['title'], array_slice($this->sent, $before));
    }

    public function test_push_endpoints_require_authentication(): void
    {
        $this->getJson('/api/push/config')->assertUnauthorized();
        $this->postJson('/api/push/subscriptions')->assertUnauthorized();
        $this->postJson('/api/push/test')->assertUnauthorized();
    }

    public function test_a_device_subscribes_moves_between_accounts_and_unsubscribes(): void
    {
        $payload = ['endpoint' => 'https://web.push.apple.com/abc', 'keys' => ['p256dh' => 'BKey', 'auth' => 'secret']];

        $this->spa()->getJson('/api/push/config')
            ->assertOk()
            ->assertJsonPath('public_key', 'BPublicKeyForTests')
            ->assertJsonPath('devices', 0);

        $this->spa()->postJson('/api/push/subscriptions', $payload)->assertCreated()->assertJsonPath('devices', 1);

        // Same device, another account: the row moves instead of duplicating.
        $other = User::factory()->create();
        $this->spa($other)->postJson('/api/push/subscriptions', $payload)->assertCreated();
        $this->assertSame(1, PushSubscription::count());
        $this->assertSame($other->id, PushSubscription::first()->user_id);

        // The first account can't remove it any more; its owner can.
        $this->spa()->deleteJson('/api/push/subscriptions', ['endpoint' => $payload['endpoint']])->assertNoContent();
        $this->assertSame(1, PushSubscription::count());
        $this->spa($other)->deleteJson('/api/push/subscriptions', ['endpoint' => $payload['endpoint']])->assertNoContent();
        $this->assertSame(0, PushSubscription::count());

        $this->spa()->postJson('/api/push/subscriptions', ['endpoint' => 'http://insecure.test/x', 'keys' => []])
            ->assertUnprocessable()
            ->assertJsonValidationErrors(['endpoint', 'keys.p256dh', 'keys.auth']);
    }

    public function test_config_has_no_key_until_vapid_is_set_up(): void
    {
        config(['push.vapid.private_key' => null]);
        $this->spa()->getJson('/api/push/config')->assertOk()->assertJsonPath('public_key', null);
    }

    public function test_the_test_button_reaches_every_device(): void
    {
        $this->device();
        $this->device(endpoint: 'https://fcm.googleapis.com/fcm/send/2');

        $this->spa()->postJson('/api/push/test')->assertOk()->assertJsonPath('sent', 2);
        $this->assertSame('Notifications are on', $this->sent[0]['message']['title']);
        $this->assertSame('/settings', $this->sent[0]['message']['url']);
    }

    public function test_the_tick_is_hidden_without_the_secret(): void
    {
        $this->postJson('/api/push/tick')->assertNotFound();
        $this->postJson('/api/push/tick', [], ['X-Cron-Secret' => 'wrong'])->assertNotFound();

        config(['push.cron_secret' => '']);
        $this->postJson('/api/push/tick', [], ['X-Cron-Secret' => ''])->assertNotFound();
    }

    public function test_good_morning_at_nine_and_check_in_at_nine_pm_latvian_time(): void
    {
        $this->device();

        $this->assertSame([], $this->tickAt('2026-12-05 08:59'));
        $this->assertSame(['Good morning'], $this->tickAt('2026-12-05 09:00'));
        $this->assertSame(['/home'], [end($this->sent)['message']['url']]);
        $this->assertSame([], $this->tickAt('2026-12-05 09:01')); // once a day
        $this->assertSame([], $this->tickAt('2026-12-05 20:59'));
        $this->assertSame(['Evening check-in'], $this->tickAt('2026-12-05 21:00'));
        $this->assertSame('Did you finish all of today’s goals?', end($this->sent)['message']['body']);
        $this->assertSame('/goals/daily', end($this->sent)['message']['url']);
        $this->assertSame('evening:2026-12-05', end($this->sent)['message']['tag']);

        // Next day again.
        $this->assertSame(['Good morning'], $this->tickAt('2026-12-06 09:00'));
    }

    public function test_times_follow_latvian_summer_time(): void
    {
        $this->device();

        // Winter: 09:00 Riga = 07:00 UTC; summer: 09:00 Riga = 06:00 UTC.
        CarbonImmutable::setTestNow(CarbonImmutable::parse('2026-12-05 07:00', 'UTC'));
        $this->postJson('/api/push/tick', [], ['X-Cron-Secret' => 'tick-secret'])->assertOk()->assertJsonPath('sent', 1);
        CarbonImmutable::setTestNow(CarbonImmutable::parse('2027-07-01 06:00', 'UTC'));
        $this->postJson('/api/push/tick', [], ['X-Cron-Secret' => 'tick-secret'])->assertOk()->assertJsonPath('sent', 1);
        CarbonImmutable::setTestNow(CarbonImmutable::parse('2027-07-01 07:00', 'UTC'));
        $this->postJson('/api/push/tick', [], ['X-Cron-Secret' => 'tick-secret'])->assertOk()->assertJsonPath('sent', 0);
    }

    public function test_a_late_tick_catches_up_within_ten_minutes_only(): void
    {
        $this->device();

        $this->assertSame(['Good morning'], $this->tickAt('2026-12-05 09:09'));
        $this->assertSame([], $this->tickAt('2026-12-06 09:10'));
    }

    public function test_every_user_with_a_device_gets_it_and_others_get_nothing(): void
    {
        $other = User::factory()->create();
        User::factory()->create(); // no device
        $this->device();
        $this->device($other, 'https://web.push.apple.com/other');

        $this->assertSame(['Good morning', 'Good morning'], $this->tickAt('2026-12-05 09:00'));
        $this->assertSame(2, \DB::table('push_deliveries')->count());
    }

    public function test_expired_devices_are_removed_by_the_real_sender(): void
    {
        $vapid = VAPID::createVapidKeys();
        $device = VAPID::createVapidKeys(); // a valid P-256 public key, like a browser's p256dh
        config(['push.vapid.public_key' => $vapid['publicKey'], 'push.vapid.private_key' => $vapid['privateKey']]);

        $gone = $this->device(endpoint: 'https://web.push.apple.com/gone');
        $gone->update(['p256dh' => $device['publicKey'], 'auth' => rtrim(strtr(base64_encode(random_bytes(16)), '+/', '-_'), '=')]);
        $alive = $this->device(endpoint: 'https://web.push.apple.com/alive');
        $alive->update(['p256dh' => $gone->p256dh, 'auth' => $gone->auth]);

        $client = new class implements ClientInterface
        {
            public array $requests = [];

            public function sendRequest(RequestInterface $request): ResponseInterface
            {
                $this->requests[] = $request;

                return new Response(str_ends_with((string) $request->getUri(), '/gone') ? 410 : 201);
            }
        };

        $sent = (new WebPush($client))->send($this->user->pushSubscriptions, ['title' => 'Hi', 'body' => 'b', 'url' => '/home', 'tag' => 't']);

        $this->assertSame(1, $sent);
        $this->assertCount(2, $client->requests);
        $this->assertStringStartsWith('vapid t=', $client->requests[0]->getHeaderLine('Authorization'));
        $this->assertSame(['https://web.push.apple.com/alive'], PushSubscription::pluck('endpoint')->all());
    }
}
