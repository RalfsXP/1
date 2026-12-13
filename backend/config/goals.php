<?php

/*
 * Goal options shared with the frontend (frontend/src/lib/goals.js keeps the
 * same lists). Icons are Heroicons names in kebab-case.
 */
return [

    'periods' => ['day', 'week', 'month', 'year', 'custom'],

    'priorities' => ['low', 'high', 'important'],

    'icons' => [
        'flag', 'star', 'heart', 'bolt', 'fire', 'trophy', 'sun', 'moon',
        'book-open', 'academic-cap', 'briefcase', 'home', 'shopping-cart', 'banknotes',
        'musical-note', 'camera', 'globe-europe-africa', 'paper-airplane', 'light-bulb',
        'puzzle-piece', 'rocket-launch', 'sparkles', 'face-smile', 'user-group',
        'calendar', 'clock', 'check-badge', 'beaker', 'cake', 'gift',
    ],

    'default_styles' => [
        'day' => ['color' => '#7a68d8', 'icon' => 'sun'],
        'week' => ['color' => '#3a82c9', 'icon' => 'bolt'],
        'month' => ['color' => '#c98a0e', 'icon' => 'star'],
        'year' => ['color' => '#2e9367', 'icon' => 'trophy'],
        'custom' => ['color' => '#d9662f', 'icon' => 'flag'],
        // Not a goal period: the default badge for events (Events page).
        'event' => ['color' => '#cf4f7d', 'icon' => 'calendar'],
    ],

];
