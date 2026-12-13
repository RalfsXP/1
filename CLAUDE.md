# Merkis.app — project guide for Claude

> Read this first: how the project is built and what already went wrong once. Every change to behaviour, structure, env vars or the version updates this file in the same change. Keep it dense — it is loaded every session.

## What it is
Mērķis = Latvian for "goal". A planner web app, live at **https://merkis.app**. Current version: **v3.0** (`frontend/VERSION`). Owner: Ralfs (GitHub `RalfsXP/1`), uses it mostly as a Home Screen web app on an iPhone 16. Landing, sign up + log in, and signed in: Home (/home), Calendar (Month + Week), Goals (Day/Week/Month/Year/Custom: priorities, recurrence, completion per occurrence, time left, badges), Events (once / weekly / monthly / yearly, countdowns), Settings (theme, Web Push at 09:00 + 21:00 Latvian time, default badges). **English only** (Latvian strings kept in lang/lv.json, switched off: `LOCALES` in lib/i18n.js).

## Stack & hosting (all free tier except the domain)
| Part | Tech | Where |
|---|---|---|
| Frontend | Vue 3 + Vue Router + Vite (plain JS, `<script setup>`) | Vercel project **merkis** (root `frontend/`) → merkis.app |
| Backend | Laravel 13, PHP 8.4, Sanctum (cookie/session SPA auth) | Vercel project **planner-api** (root `backend/`, `vercel-php@0.8.0`, **region `dub1`** = next to Supabase) → `planner-api-ralfs.vercel.app` |
| DB | PostgreSQL | Supabase, project ref `duudrkutiojibyxidaqt`, eu-west-1, **session pooler** (port 5432; direct conn is IPv6-only → unusable from Vercel) |
| Email | Resend via SMTP (`smtp.resend.com:587`, user `resend`) | domain merkis.app verified (DKIM `resend._domainkey`, `send`, `rsend`) |
| Domain/DNS | merkis.app bought on Vercel (Vercel DNS) | team `ralfs` |

Request flow: browser → merkis.app → `frontend/vercel.json` rewrites `/api/*` and `/sanctum/*` to the backend → same origin, so no CORS and cookies just work. Never call the backend URL directly from the browser.


## How it looks (v3.0 "Meadow", built from scratch)
References: Nixtio's "Kids Task Planner" shots on Dribbble (25290173, 25038903) + the owner's own character art. Every older design and its rules are gone — don't bring them back from git history.
- **The character** (`BuddyFigure.vue`): poses `smile` / `wave` (arm = separate layer, rotates at the elbow), blinks (SVG lids over the eyes), breathes, pops up from behind the hill, waves + hops when a goal is ticked (`cheer` in lib/buddy.js, driven by `tickCount` in lib/goals.js). She talks in a `SpeechBubble` — all lines in lang `buddy.*`. She is on landing, login/sign up (text follows the form: hello / one moment / try again), at the top of every page, peeking over every BottomSheet, and above the menu for a cheer when the page is scrolled. She is also the logo (`LogoMark.vue` = round portrait) and every icon.
- Art source: `frontend/scripts/character.webp` → `scripts/build-character.mjs` cuts the layers (one 800 × 780 canvas, neck in the same spot) and draws favicon, Home Screen icons, brand/logo, email/logo. Regenerate, never hand-edit; bump `?v=` (index.html, manifest, sw.js — now 9) when icons change.
- **Loading screen**: `#boot` in index.html = blurred meadow + green spinner; when the first page has its data it mounts underneath and the blur clears (lib/boot.js). The owner rejected a bouncing logo and a character animation here — keep it plain. Picture + iPhone launch images (`public/splash`, read by iOS only when the app is added to the Home Screen): `scripts/build-splash.mjs`, then bump their `?v=`.
- **Scene** (`MeadowScene.vue`): inline SVG sky, clouds, hills, trees, house; colours are tokens, dark theme = night with stars, moon and lit windows. Default slot stands behind the front hill, `over` is in front.
- **Page** = `ScenePage.vue`: sticky scene with title, character and what she says; the white sheet scrolls over it. Props title, sub, say, tall (Home), greet, wide; slots corner, title, hero.
- **Tickets** (`.ticket` in main.css): goals are solid in their badge colour with the time left on the stub, done = pale; events are light with the date on a solid stub. Notches = CSS mask. `oklch(from …)` darkens any picked colour enough for white text.
- **Menu** (AppShell): floating pill at the bottom on every width; the open page shows its name; separate + button runs the page's `useAdd({ goal?, event? })` (lib/editor.js): one = straight to the form, two = a choice.
- Tokens and shared classes in `assets/main.css`; font = the system's rounded one (`ui-rounded`), no webfont. `prefers-reduced-motion` turns all motion off. Icons: Heroicons.

## Map
```
frontend/
  index.html          theme before first paint; .standalone + viewport-fit=cover when opened from the Home Screen; #boot = the loading screen, all inline, ended by lib/boot.js
  vercel.json         /api + /sanctum proxy to the backend, SPA fallback
  public/             character/*.webp (layers), splash/ (iPhone launch images), brand/, email/logo.png, icons, site.webmanifest, sw.js (push + notificationclick only, no caching on purpose)
  src/App.vue         status strip (opaque sky behind the clock), RouterView (waits for `started` from lib/boot.js)
  src/router.js       / · /login + /register (AuthView, shared viewKey) · AppShell: /home /calendar /goals/:period(daily|weekly|monthly|yearly|custom)?date= /events /settings · anything else → /
  src/lib/            api (axios; 401/419 → 'merkis:signed-out'), auth, i18n, theme, push, nav (NAV + signOut), editor (the one goal/event form + useAdd), form (useSaveForm), goals + events (stores),
                      periods (dates, occurrences; mirrors Goal::occursOn), timeLeft (shared clock, todayISO, stub value/unit), prime (data before the first page), press (tap/hold), input (touchUI, hold hint), motion (expandIn/collapseOut, useSwipe), buddy (cheer, hello), icons (⇄ backend/config/goals.php)
  src/components/     the pieces above + GoalForm/EventForm (in AppShell), DatePicker/DateField, BadgePicker/BadgeField, CalendarMonth/CalendarWeek/CalendarEntry, GoalItem/EventItem, SegmentedControl (sliding pill), AnimatedList/Expand/Fold, StatColumns, ProgressMeter, ConfettiBurst (last daily goal of the day)
  src/views/          Landing, Auth, Dashboard (tabs Daily habits | Goals, Catch up = overdue, Coming up, streak, yesterday, 7 days), Calendar, Goals, Events, Settings
backend/
  api/index.php       Vercel entry; forces SCRIPT_NAME=/index.php (else /api prefix gets stripped → 404s)
  vercel.json         framework:null, all routes → api/index.php, regions ["dub1"] (next to Supabase eu-west-1)
  routes/api.php      health · register/login/logout/user/locale · user/goal-styles · goals + completions · events · push/* · music/search (no page uses it since v3.0)
  app/Http/Controllers/Api/   Goal, GoalStyle, Event, Auth, Push, PushTick, Music; other users' items → 404
  app/Support/        Reminders (the two daily notifications), PushSender/WebPush, Rls
  config/goals.php    periods, priorities, icon names, default_styles (keys must match DEFAULT_STYLES in lib/goals.js; its older colours map to today's through LEGACY)
  config/push.php     VAPID, cron secret, schedule
  resources/views/emails/welcome*   welcome email (logo = frontend email/logo.png)
  database/seeders/DemoSeeder.php   demo@demo.lv, password from DEMO_PASSWORD
  tests/Feature/      Auth, Goal, Event, Music, Push, DemoSeeder
```

## Commands
```bash
cd backend && php artisan test            # sqlite :memory: (phpunit.xml sets SANCTUM_STATEFUL_DOMAINS=localhost:5173)
npm --prefix frontend run build           # build check
npm --prefix frontend run dev             # :5173, proxies /api,/sanctum → :8000
```
Local backend against a throwaway DB (preferred — see "DANGER" below):
```bash
cd backend/public && DB_CONNECTION=sqlite DB_URL= DB_DATABASE=<scratch>/dev.sqlite SESSION_DRIVER=cookie \
  SANCTUM_STATEFUL_DOMAINS=localhost:5173,127.0.0.1:5173 MAIL_MAILER=log FRONTEND_URL=http://localhost:5173 \
  php -S 127.0.0.1:8000 ../vendor/laravel/framework/src/Illuminate/Foundation/resources/server.php
```
(Run from `public/`; migrate the scratch DB first with the same DB_* vars + `php artisan migrate --force`.)
Demo account (prod or scratch): `DEMO_PASSWORD='…' php artisan db:seed --class=DemoSeeder --force` — owner runs it on prod.


## Env vars (backend, Vercel → planner-api; secrets never in repo)
APP_KEY, APP_ENV=production, APP_DEBUG=false, APP_NAME, APP_URL, FRONTEND_URL=https://merkis.app, DB_CONNECTION=pgsql, DB_URL (Supabase session pooler), DB_SSLMODE=require, SANCTUM_STATEFUL_DOMAINS=`merkis.app,www.merkis.app` (hosts only — no `https://`), SESSION_DRIVER=cookie, CACHE_STORE=array, QUEUE_CONNECTION=sync, LOG_CHANNEL=stderr, VIEW_COMPILED_PATH=/tmp, APP_{CONFIG,EVENTS,PACKAGES,ROUTES,SERVICES}_CACHE=/tmp/*.php, MAIL_MAILER=resend (HTTP API, one request; resend/resend-php) + RESEND_API_KEY (Secret) — the SMTP vars MAIL_HOST=smtp.resend.com, MAIL_PORT=587, MAIL_USERNAME=resend, MAIL_PASSWORD stay as a fallback (MAIL_MAILER=smtp), MAIL_FROM_ADDRESS=hello@merkis.app, MAIL_FROM_NAME=Merkis.app, optional GENIUS_ACCESS_TOKEN (Secret; free "Client Access Token" from genius.com/api-clients — only for the music search API, which no page uses since v3.0), VAPID_PUBLIC_KEY + VAPID_PRIVATE_KEY (Secret; `php artisan push:vapid`) + optional VAPID_SUBJECT (default mailto:hello@merkis.app), CRON_SECRET (Secret; random 40 chars, also stored in Supabase Vault) — without the VAPID keys Settings says notifications aren't available and the tick sends nothing. Env changes need a **Redeploy**.



## DANGER / rules of engagement
- **`backend/.env` points at PRODUCTION Supabase.** Any `php artisan migrate|tinker|db:*` without DB overrides hits live data. Never run `db:show` (prints the DB URL incl. password). Destructive DB ops (truncate/drop/delete) → give the owner the SQL; don't run them.
- **Supabase Data API is locked (v1.4.2):** RLS on every `public` table with NO policies + anon/authenticated privileges revoked (also default privileges). Laravel connects as owner `postgres` (BYPASSRLS) so the app is unaffected. **Every migration that creates a table must call `App\Support\Rls::enable('table')`** (no-op on SQLite).
- Deploy order for schema changes: run `php artisan migrate` on Supabase **before** merging to `main` (new columns must exist before new code ships). Additive migrations only.
- Git: owner commits & pushes himself. Work on a `version/x.y` branch from `main`; never commit/push unless asked. Exclude `.idea/` and `.claude/` from suggested `git add` (use `git add backend frontend README.md CLAUDE.md`).
- Merging to `main` = production deploy of both Vercel projects.
- **Notification cron lives in Supabase, not Vercel** (Hobby cron = once a day): pg_cron job `merkis-push-tick` (`* * * * *`) does `net.http_post('https://merkis.app/api/push/tick')` with header X-Cron-Secret read from Vault secret `merkis_cron_secret`. Changing CRON_SECRET = update both. `select * from cron.job_run_details order by start_time desc limit 5;` shows recent runs.
  No notifications at all → first check `select jobname, active from cron.job;` (the job was missing from 4 Dec 2026, recreated 13 Dec 2026), then `select status_code, content, created from net._http_response order by created desc limit 5;` (200 = fine, 404 = wrong secret). Recreate:
  `select cron.schedule('merkis-push-tick', '* * * * *', $$ select net.http_post(url := 'https://merkis.app/api/push/tick', headers := jsonb_build_object('Content-Type', 'application/json', 'X-Cron-Secret', (select decrypted_secret from vault.decrypted_secrets where name = 'merkis_cron_secret')), body := '{}'::jsonb); $$);`


## Known gotchas (each cost real time once)
- Login "works" with wrong passwords even if session auth is broken. Real check: `POST https://merkis.app/api/login` **without** X-XSRF-TOKEN must return **419**; 422 means SANCTUM_STATEFUL_DOMAINS is wrong/missing → successful logins 500.
- vercel-php: `/api/*` 404s unless `api/index.php` fakes SCRIPT_NAME; FS is read-only except `/tmp`; `framework: null` required. Slow prod = check `x-vercel-id`: the middle region must be dub1.
- **Home Screen web app (iOS 26):** after the keyboard has been open, 100% / 100dvh / fixed `inset: 0` / fixed `bottom:` stay short by the status bar. Only `100lvh` is the real screen → size full-height things with `--app-h`; the menu is absolute inside the shell, never `position: fixed; bottom`.
- `position: fixed` layers can be cut short at the bottom of a Home Screen app while it starts → `#boot` is absolute, taller than the screen, and `html.booting` has the picture's lower colour.
- iOS 26 blurs the top edge of a Home Screen app unless something opaque and fixed covers it → `.status-strip` in App.vue (`--sky-top`; the scene's gradient starts flat with the same colour). Use `--top-inset`, not env(safe-area-inset-top) directly.
- Safari tab: `viewport-fit=cover` lets the toolbar cover sheets → only added when standalone. In the shell only `<main>` scrolls; the window is locked and snapped back (main.js) because the login keyboard leaves it shifted.
- iOS shows `:active` only with a touchstart listener (main.js); hover styles go inside `@media (hover: hover)`; inputs ≥ 16px or iOS zooms.
- Vue scoped CSS: `:global(…) .x` is silently broken — use a token that differs per theme, or `[data-theme='dark'] .x`.
- CSS `animation: a, b`: the last one wins for the same property (hop after breathe in BuddyFigure). Entry animations use `backwards`, never `both`.
- GoalForm: type switching runs in `choosePeriod()` (the tap), never a watcher on `form.period` — loading a goal changes it too and a watcher wiped saved dates.
- GoalsView follows route params only while `route.name` is still 'goals'.
- Touch: tap anywhere on a goal ticks it, hold edits. Desktop: the check ticks, a click edits. Don't add click-to-edit on touch.
- Web Push: iPhone only in the Home Screen app, and `requestPermission()` must run straight from the tap, before any await. Apple rejects VAPID subjects like mailto:…@localhost. Notification URLs have no `/home/` prefix (`/events`, `/goals/daily`).
- Dates: SQLite (tests) stores dates as text → bind `toDateString()`, never Carbon. JS week numbers: round the day diff (DST).
- `localhost` can hold stale session cookies → bogus 401s; log out/in once after re-seeding. Vite listens on `localhost` only. New DNS names: check with `dig @1.1.1.1`.
- Email clients: table layout + inline styles; logo must be an absolute PNG URL.

## Working with the owner
Learning hosting — give click-by-click steps for dashboards. Commits and pushes himself. After backend changes: `php artisan test`; after frontend changes: a build — unless he says he'll test himself.

## Changelog
- **v3.0** — everything visual rebuilt from zero: meadow scene, the animated character with speech bubbles, ticket-style goals and events, floating menu with a + button, new logo + icons from the character. /music and /spotify removed (frontend only; the music API is still there), design-options/ deleted. Blurred loading screen + iPhone launch images; signed out → welcome page instead of /login. Not built or tested by Claude at the owner's request.
- **v2.3** — (never committed on its own) Site health, Whiteboards and Guide removed, forms moved into AppShell (lib/editor.js), data loaded before the first page (lib/prime.js).
- **v0–v2.2** — see git history.
