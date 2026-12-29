<div align="center">
  <img src="public/favicon.svg" alt="Kinetix logo" width="72" height="72" />
  <h1>Kinetix</h1>
  <p><strong>Train with intent. Recover with context. Fuel with clarity.</strong></p>

  <p>
    <img src="https://img.shields.io/badge/React-18-61DAFB?logo=react&logoColor=black" alt="React 18" />
    <img src="https://img.shields.io/badge/TypeScript-5.7-3178C6?logo=typescript&logoColor=white" alt="TypeScript 5.7" />
    <img src="https://img.shields.io/badge/Vite-6-646CFF?logo=vite&logoColor=white" alt="Vite 6" />
    <img src="https://img.shields.io/badge/Tailwind_CSS-4-06B6D4?logo=tailwindcss&logoColor=white" alt="Tailwind CSS 4" />
    <img src="https://img.shields.io/badge/Vitest-3-6E9F18?logo=vitest&logoColor=white" alt="Vitest 3" />
  </p>
</div>

Kinetix is an offline-first fitness tracker for strength training, nutrition, and recovery. Your logs stay in your browser, while optional Gemini-powered food scanning brings AI estimates to meal logging.

## Features

- **Workouts:** Build routines, log sets, and track progressive overload, personal bests, volume, and workout history.
- **Nutrition:** Log meals manually or with AI-assisted photo estimates; account for portion size and oil when calculating macros.
- **Recovery:** Review readiness estimates, logged soreness, and recovery trends without presenting missing data as a positive score.
- **Rest timer:** Drift-resistant rest countdown with completion alerts, isolated from the main app state updates.
- **AI food scanner:** Optional Google Gemini integration for food-photo estimates. Scanned values are sanitized and remain editable before logging.
- **Local-first data:** Workout, meal, and profile data persist in browser `localStorage`. Validated JSON backups support export and confirmed restore.

## Architecture and data safety

- Secondary pages and heavy UI are loaded with `React.lazy` and `Suspense`; route error boundaries provide a recovery screen if a chunk fails.
- `isValidStateShape` strictly validates required backup and persisted-state fields. Optional date maps are accepted only as plain objects; invalid values normalize to empty maps.
- JSON exports blank `geminiApiKey`. Import preserves the current key when the incoming backup has no key, and restore requires confirmation.
- Dialogs use the shared `useFocusTrap` hook for keyboard navigation and Escape handling.
- The reusable `<BrandLogo />` and `public/favicon.svg` use a custom geometric inline SVG mark.
- Rest timer state and stable actions use separate contexts so timer ticks only update timer-state consumers.
- Capacitor mobile layouts use `viewport-fit=cover` and safe-area insets for page content, bottom navigation, dialogs, sheets, and floating controls while preserving desktop spacing.

## Performance and quality

- Latest production build: main app entry is approximately **214 kB (68 kB gzip)**; the charting chunk is lazy-loaded at approximately **389 kB (107 kB gzip)**.
- **28 Vitest tests** currently pass.
- `npx tsc -b` passes; `npm run build` runs the TypeScript project build followed by Vite.

Build sizes are approximate and can change with dependency or source updates.

## Quick start

Requires Node.js and npm.

```sh
npm install
npm run dev
```

Production build and tests:

```sh
npm run build
npm test
```

## Native iOS and Android apps

Capacitor wraps the Vite production build in native projects. Mobile commands require Node.js 24+. Install Android Studio with the Android SDK to build Android, or Xcode on macOS to build iOS. Capacitor 9 removed the legacy `bundledWebRuntime` option and does not bundle a separate web runtime.

```sh
npm run mobile
npm run mobile:android
npm run mobile:ios
```

`npm run mobile` builds and syncs the web app. The platform commands then open the native project in Android Studio or Xcode. To open the IDEs directly, run `npx cap open android` or `npx cap open ios`.

The 1024 × 1024 vector icon source is `resources/icon.svg`, adapted from `public/favicon.svg`. Regenerate the native iOS and Android icons and splash assets with:

```sh
npx capacitor-assets generate --assetPath resources --iconBackgroundColor '#C8F558' --splashBackgroundColor '#0A0A0B' --android --ios
```

Live Gemini food scanning requires a Gemini API key configured in Recovery & Settings and an internet connection. The key is stored in browser `localStorage` and is not encrypted; use it only on a trusted device. Other logging and saved data remain available locally.

## Project structure

```text
public/
  favicon.svg
src/
  components/       Shared UI, dialogs, branding, and route error boundary
  data/             Exercise, routine, meal, and reminder data
  hooks/            App store, focus trap, and isolated rest timer
  pages/            Onboarding and Today, Workout, Fuel, Consistency, Recovery views
  services/         Storage, calculations, notifications, and food scanning
    __tests__/      Vitest coverage
  types/            Shared TypeScript domain types
index.html
vite.config.ts
vitest.config.ts
package.json
```

## License

Kinetix is licensed under the MIT License. See [LICENSE](LICENSE).
