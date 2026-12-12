# Test plan

Vitest runs the logic and component suite, with React Testing Library for user-visible interactions. Playwright drives the integrated app in Chromium. Use the standard project scripts and inspect their exit codes before reporting results.

```sh
npm ci
npm run check
npm test
npx playwright install chromium
npm run test:e2e
npm run build
npm run preview
```

If Chromium is already installed at `/usr/bin/chromium`, Playwright uses that binary. To use a browser in another location, set `PLAYWRIGHT_CHROMIUM_EXECUTABLE` to its executable path.

## Coverage

| Area | Verify |
| --- | --- |
| Mood and session setup | Calm, A bit tense, Very tense and Overwhelmed map to the expected suggestions. Skip and Not sure let users continue. A user can choose another track and change session mode. |
| Audio mixer | Play two to four simultaneous loops. Check independent volume and mute, master volume, duplicate prevention, pause and resume, removal and source cleanup. Native Chromium verifies nonzero PCM. |
| Mix persistence | Save, favorite, replay, edit, overwrite, delete and reopen a named mix. Verify Dexie upgrades from v1 and v2, v1/v2 backup import, the v3 round trip, unavailable tracks and the personal mix limit. |
| Sleep timer | Check pause, resume, cancel, reset, navigation, persisted deadlines and expiry. Verify default fade, AudioParam scheduling and release of stopped voices. |
| Timer and feedback | Gentle, Standard and custom pacing. Remaining time, timestamp drift, pause/resume, restart and stop. Natural completion saves a completed record, early stop stays incomplete, and feedback can be rated or skipped. |
| Journal | Required 1–5 ratings, optional values, one entry per date, editing and persistence on reload. |
| Local date | 17:59 stays on the same date, 18:00 and 23:30 advance one date, 00:30 stays on its local date, and calendar addition works across spring and autumn daylight-saving changes. |
| Insights | Weekly, two-week and monthly windows, recorded-only averages, gaps in chart data, empty state, streaks and wind-down times around midnight. |
| Demo | Deterministic sample for a given local reference date, visible mode indicator, chart data, exit and personal-data isolation. |
| Privacy | Export/import round-trip, malformed JSON, invalid schema, duplicate UUID/date handling, preservation of personal data in demo, and confirmed deletion followed by reload. |
| Reminders | Default off, time and day selection, pause, silent delivery, consent and same-day deduplication. |
| Locales and navigation | Validate dictionaries and placeholders. Check the Chinese default, runtime switching, reload persistence and localized dates/chart labels. Open all seven routes at 320, 375, 390, 430, 768, 1024 and 1440 px. |
| Global mixer and Relax | Open the mixer without changing routes, use keyboard and touch dismissal, and verify that navigation stays reachable. Audition without changing the mix or its timer. Start Relax from the top half of a small screen, then load a recommended mix by merging or replacing. |
| Theme and weather | Verify header and Settings sync, first paint, system preference changes and both palettes at every width. Compare local time with selected-city sunrise and sunset. Exercise location consent, denial, reset, current and cached conditions, offline fallback and reconnect. |
| PWA | Use a fresh production build to check manifest, branded icons, service worker control, the install event contract, offline routes and local records, and update consent with multiple tabs. |

## Manual browser checks

1. Open a clean browser profile at desktop and mobile widths. Follow Relax, Sounds, Journal and Insights from their normal entry points. Check direct route loads and refresh, keyboard navigation and reduced motion.
2. Select each available soundscape with sound output enabled. Add multiple tracks to a mix, adjust both volume levels, mute one track, and pause and resume the mix. Check both immediate stop and fade-out. Let Thunderstorm run beyond its 48-second loop point and listen to the transition.
3. Start a combined session and pause in the middle of a breathing phase. Resume and watch the current phase plus remaining session time, then repeat with an early stop and a natural completion. Verify that only natural completion prompts for optional feedback.
4. Save a journal entry, refresh, edit it and compare the updated insights. Enter and exit demo and confirm the individual entry is visible again.
5. In a dedicated test profile, export a JSON backup, delete test data and restore it. Try an invalid backup and a second import of the same valid one, then verify the expected error and duplicate handling.
6. With Luna open, schedule a reminder just ahead of the local clock. Check the in-app path, the explicitly permitted browser-notification path and reload or open a second tab to verify the daily limit. Confirm OS/browser suppression and closed-tab limitations are described in Settings.

## Physical device checks

The automated browser suite uses Chromium and viewport emulation. Run the following separately on devices when available.

- Install from Android Chrome and Edge, then open from the home screen. Test with the screen off, after backgrounding and after terminating the app.
- Add the app to the iOS home screen from Safari and verify standalone launch, safe areas and offline routes.
- Check Chromium and Edge on Windows for install menus, keyboard mixer controls and Media Session support.
- Compare platform behaviour after backgrounding, reloading or losing network. The web app provides no guarantee of audio playback while shut down.

## Accounts and sync

The default suite runs against local state, mocks and synthetic fixtures. Review coverage for email and code entry, guest and account state, offline reconciliation, sign-out and account deletion. For a live account test, use a dedicated test database and disposable inbox. Check two browser profiles, edit a record offline, reconnect, and verify that the change appears in the second profile. Verify failed deletion preserves local records and confirmed deletion clears the account workspace. See the [account setup](USER_AND_DEPLOYMENT_GUIDE.md#optional-account-and-sync-configuration) and [fixture licences](TEST_LICENSES.md).
