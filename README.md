# Body Fuel

A dark, mobile-first fuel gauge for your body. Log everyday and weekly actions to refill the tank, and get a clear warning before it runs dry.

Body Fuel is an installable, offline-capable PWA built with Vite, React, and TypeScript. All state, business rules, persistence, and device side effects live in pure TypeScript modules under `src/domain`, `src/state`, and `src/services`; the React components are presentational.

## How it works

- **Gauge.** The Gauge view shows only the official fuel pump image and a fan of 10 discrete bars. Fuel is displayed in whole bars only — no needle, no percentage, no continuous arc, and no "level", "left", or "good" copy. The gauge card has a solid black background. Lit bars are mint when healthy, Signal Yellow when low, and empty bars dim to red when the tank is empty.
- **Minimal navigation.** A compact bottom nav switches between **Gauge**, **Fill up**, **Report**, and **Setup**. The Fill up action list lives on its own screen, separate from the gauge.
- **Install prompt.** When Body Fuel is not running as an installed app, the Gauge screen offers an install card. Supported browsers show an **Install app** button that opens the native install dialog; iOS shows Share → Add to Home Screen instructions; other browsers show a browser-menu hint. Dismissing hides the prompt on that device, and installed/standalone launches hide it automatically.
- **Every task is required.** Each enabled daily action must reach its target within the day, and each enabled weekly action must reach its target within the week. Extra completions of one action never count toward another. If any active target is missed, that window ends empty.
- **Smooth drain and refill.** While a window is open, its fuel drains evenly from full to empty over the window. Required completions raise the tank immediately, and finishing every target in a window fills it to 100% until the window closes.
- **Daily and weekly together.** The gauge shows the weakest active window. Daily and weekly windows are both mandatory; a period with no enabled actions imposes no constraint.
- **Carryover.** A kept window starts the next one full. A missed window ends empty, so the next window starts empty and only refills as you complete its targets.
- **Filling up.** On the Fill up screen, logging a completion records it against that action's target. The screen shows progress and a check when a target is met. There are no per-action fuel percentages.
- **Warnings.**
  - At **20% or less**: a low-fuel warning banner appears, with a warning tone, vibration, and an optional local push notification.
  - At **0%**: all gauge bars go dark, a red danger banner appears with stronger copy, a descending buzz plays, and the screen shakes/flashes.
  - Tones, vibration, and notifications fire once when crossing a threshold, then re-arm after refueling above 20%.
  - Push notifications use a black-background pump icon colored to match the alert: pure amber `#FFBF00` for low fuel and danger-bright `#FF9086` for empty.
  - Refueling dismisses resolved notifications: empty closes once fuel rises above 0%, and low closes once fuel rises above 20%.
- **Periods.** Daily counts reset at local midnight. Weekly counts start on Sunday (US convention).
- **Presets.**
  - **Critical**: Caffeine-free drink 2×/day and Meal equivalent 2×/day.
  - **Basics**: adds Shower 1×/week and Laundry 1×/week.
  - Custom actions are kept when switching presets.
- **Setup.** Enable or disable actions, change their icon and name, switch daily/weekly period, set the minimum completions, add custom actions, toggle push notifications and warning tone, send a test warning, preview low/empty/full states, and start fresh or restore sample data.
- **Report.** A 7-day or 30-day Fuel history chart shows fuel over time with the 20% warning line. Trend detection labels the direction as **Trending up**, **Trending down**, **Holding steady**, or **Not enough data**, with a points-per-day rate. Summary tiles and per-action consistency bars show how you did.
- **Dark mode.** The whole app, sheet, PWA manifest, and theme-color use a dark palette with a warm off-white text color.

## First launch and data

- On first launch, the tank starts full with the Basics preset and no logged actions.
- Use **Setup → Data → Restore sample** to load a two-week **sample history** evaluated with the real compliance rules, so the report and trend are populated right away.
- Data is stored on-device in `localStorage` under `body-fuel:state:v1`. Nothing is sent to a server.
- Use **Setup → Data → Start fresh** to clear history and start a new full tank, or **Restore sample** to reload the sample.
- Notifications are local only (Notifications API + service worker `showNotification` with a `Notification` fallback). Notification permission is off until you enable it in Setup.

## Official assets and colors

- **Fuel image:** The official standard fuel-gauge symbol is **ISO 7000:2019 reference no. 0245 “Fuel”** (to indicate low fuel and identify the fuel gauge). Its geometry is stored at `public/fuel-pump.svg` and rendered in the header mark, next to the gauge bars, and in every warning banner.
- **Warning color:** The low-fuel warning banner uses **Signal Yellow `#F9A900`** (ISO 3864-4 / RAL 1003). Its fuel icon is pure amber **`#FFBF00`** on a black tile.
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
  services/     Browser side effects: notifications, install prompt, synthesized Web Audio tones, vibration
  components/   Presentational React components and icons
  __tests__/    Domain, state, and report unit tests
  App.tsx       Tab wiring and controller hookup
  sw.ts         Service worker (precache, update, notification click handling)
public/
  fuel-pump.svg Official ISO 7000 no. 0245 fuel symbol
  favicon.svg   Dark favicon using the ISO 7000 no. 0245 symbol
  icons/        PWA icons (192, 512, maskable 512, apple-touch-icon, badge-72) and notification icons
```
