<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Attributes\Hidden;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

/**
 * A browser/device that allowed notifications. The endpoint is unique: when another account
 * signs in on the same device and turns notifications on, the row moves to that account.
 */
#[Fillable(['user_id', 'endpoint', 'p256dh', 'auth', 'user_agent'])]
#[Hidden(['p256dh', 'auth'])]
class PushSubscription extends Model
{
    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }
}
