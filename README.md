# Body Fuel

A mobile-first fuel gauge for your body. Log everyday and weekly actions to refill the tank, and get a clear warning before it runs dry.

Body Fuel is an installable, offline-capable PWA built with Vite, React, and TypeScript. All state, business rules, persistence, and device side effects live in pure TypeScript modules under `src/domain`, `src/state`, and `src/services`; the React components are presentational.

## How it works

- **Fuel drains continuously.** The tank burns about **18% per day**: 16% spread across each day plus 14% spread across each week. It never drops below 0%.
- **Filling up.** Logging a completion adds fuel immediately. Going past the minimum still adds fuel — the minimum is a goal, not a cap.
  - Caffeine-free drink: +6%
  - Meal equivalent: +12%
  - Shower: +10%
  - Laundry: +10%
  - Custom daily action: +8%
  - Custom weekly action: +10%
- **Warnings.**
  - At **20% or less**: a low-fuel warning banner appears, with a warning tone, vibration, and an optional local push notification.
  - At **0%**: the gauge turns empty, a red danger banner appears with stronger copy, a descending buzz plays, and the screen shakes/flashes.
  - Tones, vibration, and notifications fire once when crossing a threshold, then re-arm after refueling above 20%.
- **Periods.** Daily counts reset at local midnight. Weekly counts start on Sunday (US convention).
- **Presets.**
  - **Critical**: Caffeine-free drink 2×/day and Meal equivalent 2×/day.
  - **Basics**: adds Shower 1×/week and Laundry 1×/week.
  - Custom actions are kept when switching presets.
- **Setup.** Enable or disable actions, change their icon and name, switch daily/weekly period, set the minimum completions, add custom actions, toggle push notifications and warning tone, send a test warning, preview low/empty/full states, and start fresh or restore sample data.
- **Report.** A 7-day or 30-day chart shows fuel over time with the 20% warning line. Trend detection labels the direction as **Trending up**, **Trending down**, **Holding steady**, or **Not enough data**, with a points-per-day rate. Summary tiles and per-action consistency bars show how you did.

## First launch and data

- On first launch, the app generates a two-week **sample history** by replaying the real drain/fill rules, so the report and trend are populated right away. Today starts with no logged actions.
- Data is stored on-device in `localStorage` under `body-fuel:state:v1`. Nothing is sent to a server.
- Use **Setup → Data → Start fresh** to clear history and start at 100%, or **Restore sample** to reload the sample.
- Notifications are local only (Notifications API + service worker `showNotification` with a `Notification` fallback). Notification permission is off until you enable it in Setup.

## Official assets and colors

- **Fuel image:** The official fuel pump emoji artwork (U+26FD) from [Twemoji / jdecked](https://github.com/jdecked/twemoji) is stored unmodified at `public/fuel-pump.svg` (with an attribution comment) and used near the gauge, in the header mark, and in every warning banner. Twemoji graphics are licensed under [CC-BY 4.0](https://creativecommons.org/licenses/by/4.0/).
- **Warning color:** The low-fuel warning uses **Signal Yellow `#F9A900`** (ISO 3864-4 / RAL 1003).
- **Empty/danger color:** The empty-tank state uses **Signal Red `#9B2423`** (ISO 3864-4 / RAL 3001).

## Development

Requires Node.js 20+.

```bash
npm install
npm run dev        # start Vite dev server
npm run test       # run domain/state/report tests (Vitest)
npm run typecheck  # TypeScript check
npm run build      # typecheck + production build with PWA service worker
npm run preview    # serve production build locally
```

The production build uses `vite-plugin-pwa` with an `injectManifest` service worker (`src/sw.ts`) that precaches the app shell, fonts, icons, and fuel artwork, so the app opens offline. Add the app to your home screen for a standalone, full-screen experience.

## Project layout

```
src/
  domain/       Pure rules: types, constants, dates, fuel math, actions/presets, history, report/trends
  state/        Pure transitions, seed/sample generator, localStorage sanitization, React controller hook
  services/     Browser side effects: notifications, synthesized Web Audio tones, vibration
  components/   Presentational React components and icons
  __tests__/    Domain, state, and report unit tests
  App.tsx       Tab wiring and controller hookup
  sw.ts         Service worker (precache, update, notification click handling)
public/
  fuel-pump.svg Official fuel image (Twemoji U+26FD)
  icons/        PWA icons (192, 512, maskable 512, apple-touch-icon, badge-72)
```
