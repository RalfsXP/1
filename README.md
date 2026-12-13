<p align="center">
  <a href="https://merkis.app">
    <img src="frontend/public/brand/logo.png" alt="Merkis" width="112">
  </a>
</p>

<p align="center">A focused planner for daily goals.</p>

<p align="center">
  <a href="https://merkis.app"><img src="https://img.shields.io/badge/live-merkis.app-4c956c?style=flat-square" alt="Live at merkis.app"></a>
  <img src="https://img.shields.io/badge/version-v3.0-557c33?style=flat-square" alt="Version v3.0">
  <img src="https://img.shields.io/badge/Vue_3-42b883?style=flat-square&logo=vuedotjs&logoColor=white" alt="Vue 3">
  <img src="https://img.shields.io/badge/Laravel_13-FF2D20?style=flat-square&logo=laravel&logoColor=white" alt="Laravel 13">
  <img src="https://img.shields.io/badge/Supabase-3FCF8E?style=flat-square&logo=supabase&logoColor=white" alt="Supabase">
  <img src="https://img.shields.io/badge/Vercel-000000?style=flat-square&logo=vercel&logoColor=white" alt="Vercel">
</p>

## Overview

Merkis (from the Latvian *mērķis*, "goal") is a full-stack web application with a Vue 3 single-page frontend and a Laravel API, deployed on Vercel with a PostgreSQL database on Supabase.

## Features

- A friendly animated character who greets you, tells you how the day is going and cheers when you finish something
- Home: today's habits and longer goals, what was left behind, the next events, a streak and the last 7 days
- Calendar: month and week views with every goal and event; swipe between them
- Daily, weekly, monthly, yearly and custom-period goals with priorities, repeats and the time left on every ticket
- Events: birthdays, appointments and other dates (once, weekly, monthly or yearly) with countdowns
- On phones: tap a goal to complete it, hold it to edit
- Notifications in the morning and evening (Web Push)
- Light and dark theme: the meadow by day and by night
- Works as a Home Screen app on iPhone and Android

## Architecture

```
Browser ──▶ merkis.app (Vue, Vercel) ──/api──▶ Laravel API (Vercel) ──▶ PostgreSQL (Supabase)
```

The frontend proxies `/api` and `/sanctum` to the backend, so the browser communicates with a single origin and session cookies work without CORS configuration.

| Layer | Technology |
|---|---|
| Frontend | Vue 3, Vue Router, Vite |
| Backend | Laravel 13, PHP 8.4, Laravel Sanctum |
| Database | PostgreSQL (Supabase) |
| Hosting | Vercel |

## Project structure

```
backend/     Laravel API (authentication, health check, tests)
frontend/    Vue application (views, components, static assets)
```

## Deployment

The backend and frontend are deployed as separate Vercel projects from this repository, using `backend` and `frontend` as their root directories. Merging into `main` deploys to production.

## Versioning

The application version is defined in [`frontend/VERSION`](frontend/VERSION) and displayed in the interface.

<p align="center"><sub><a href="https://merkis.app">merkis.app</a></sub></p>
