<?php

use App\Http\Controllers\Api\AuthController;
use App\Http\Controllers\Api\EventController;
use App\Http\Controllers\Api\GoalController;
use App\Http\Controllers\Api\GoalStyleController;
use App\Http\Controllers\Api\HealthController;
use App\Http\Controllers\Api\MusicController;
use App\Http\Controllers\Api\PushController;
use App\Http\Controllers\Api\PushTickController;
use App\Http\Controllers\Api\SystemHealthController;
use App\Http\Controllers\Api\WhiteboardController;
use Illuminate\Support\Facades\Route;

Route::get('/health', HealthController::class);

// Music prototype (/music, public): lyric snippet → songs + 30 s previews. Each search costs ~7 outside calls.
Route::get('/music/search', [MusicController::class, 'search'])->middleware('throttle:20,1');

// Daily notifications: Supabase pg_cron posts here every minute with X-Cron-Secret (404 without it).
Route::post('/push/tick', PushTickController::class)->middleware('throttle:30,1');

Route::middleware('throttle:10,1')->group(function () {
    Route::post('/register', [AuthController::class, 'register']);
    Route::post('/login', [AuthController::class, 'login']);
});

Route::middleware('auth:sanctum')->group(function () {
    Route::get('/user', [AuthController::class, 'user']);
    Route::patch('/user/locale', [AuthController::class, 'updateLocale']);
    Route::put('/user/goal-styles', [GoalStyleController::class, 'update']);
    Route::get('/admin/health', SystemHealthController::class);
    Route::post('/admin/migrate', [SystemHealthController::class, 'migrate'])->middleware('throttle:3,1');
    Route::post('/logout', [AuthController::class, 'logout']);

    Route::get('/push/config', [PushController::class, 'config']);
    Route::post('/push/subscriptions', [PushController::class, 'subscribe']);
    Route::delete('/push/subscriptions', [PushController::class, 'unsubscribe']);
    Route::post('/push/test', [PushController::class, 'test'])->middleware('throttle:3,1');

    Route::apiResource('goals', GoalController::class)->except('show');
    Route::apiResource('whiteboards', WhiteboardController::class);
    Route::apiResource('events', EventController::class)->except('show');
    Route::put('/goals/{goal}/completions/{date}', [GoalController::class, 'complete']);
    Route::delete('/goals/{goal}/completions/{date}', [GoalController::class, 'uncomplete']);
});
