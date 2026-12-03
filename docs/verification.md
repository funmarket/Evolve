# Verification
- On a fresh copy without node_modules or dist: npm ci succeeded; npm run check passed (TypeScript, 4 tests, Vite production build).
- Served the fresh production bundle locally and smoke-tested with headless Chromium: opened the account drawer and Settings, checked all six palettes, checked saved Light and Arabic after reload, and confirmed fixed bottom navigation positions in Arabic.
- Checked widths 320, 360, 375, 390, 393, 412, 430 and 1280 CSS pixels for horizontal overflow; checked the shared /telegram browser entry, Escape and focus return for Create, unknown route and uncaught page errors.
- Not tested inside the Telegram host or on physical phones. No GitHub repository, cloud service, or production traffic was created.

## Palette update
- npm run check passed: TypeScript, six tests and production build.
- Chromium smoke verified all nine palettes via Settings, saved appearance and Arabic after reload, fixed navigation order, and checked seven mobile widths plus desktop.

## Gigs and Notifications navigation update
- npm run check passed: TypeScript, nine tests, production build.
- Chromium smoke verified five ordered navigation items, Find Work and Find Talent switching and refresh, and opening Notifications via the bell then returning with browser Back. Rechecked appearance, Arabic navigation positions, widths 320–430 and desktop, and the shared web /telegram route.
- Live listings, applications, contracts and notification delivery are not connected in this build.

## Scroll and locale update
- npm run check passed: TypeScript, twelve tests, production build.
- Chromium with touch emulation at 320 px: mobile scrollbar hidden, page scroll preserved, bottom bar slides out on downward scroll and returns on upward scroll. Checked all ten Settings locale choices; no horizontal overflow, unchanged navigation slots, Persian persisted after reload, and the web /telegram route used the same layout.
- This was Chromium emulation, not a physical phone or Telegram host test.

## Icon colors and EVOLVE palette names
- npm run check passed: TypeScript, 16 tests, production build.
- Chromium checked all eleven palettes, old preference migration, five distinct icon colors in every dark palette, adapted light icon colors, new card styles and Gigs controls at eight viewport widths. Inspected Pillars Dark and Carbon Dark at 390 px.
