# Technical architecture

Luna is a client-side React and TypeScript application built by Vite. React Router maps seven routes to the app shell and screens. Tailwind CSS and shared theme styles carry typography, spacing and colour throughout the UI. Lucide provides icons, and Recharts renders charts computed from local records. The build produces static HTML, JavaScript, CSS and decorative assets.

## Runtime

| Layer | Responsibility |
| --- | --- |
| [App shell](../src/App.tsx) | Provides routing, desktop and mobile navigation, a global language control, the mini player, route-independent mixer, and demo status. |
| [Local data](../src/data/database.ts) | Dexie owns the IndexedDB schema and live reads. The data provider exposes personal data or an isolated demo state to screens. Zod validates writes and imported backups. |
| [Audio](../src/audio/AudioService.ts) | A shared audio provider connects playback controls to Web Audio. The catalogue and manifest select a verified local recording or a labeled synthesized source. |
| [Sessions](../src/relax/useRelaxSession.ts) | The relaxation screen selects the mode, pace and duration, drives a timestamp-based timer and saves session outcomes and feedback through the data provider. |
| [Insights](../src/insights/analytics.ts) | Pure calculations group observations by date and compute descriptive metrics. Recharts draws the resulting time series. |
| [Reminders](../src/reminders/ReminderScheduler.tsx) | The scheduler evaluates saved local settings while Luna is open. IndexedDB tracks the last reminder day across tabs. |

## Mixer and timing

The current package ships 11 field recordings alongside synthesized sounds. [The manifest](../audio-manifest.json) maps stable IDs to content-hashed MP3s, gain and one-shot or looping playback. The engine fetches and decodes recordings on demand, coalesces concurrent loads and bounds the idle decoded cache. A recording request or decode error surfaces in the existing mixer. Synthesized sounds are generated locally.

A shared AudioContext manages at most four distinct tracks. Each voice tracks its playback offset, individual gain and a smooth envelope. Mute leaves the track's volume intact. A master gain, output fade envelope and peak protection stage control the summed signal. Pausing saves offsets, while stop and removal release native voice resources. A dedicated eight-second audition bus shares the audio context and output limiter. Relax can explicitly replace or extend the mix. Exercise-owned voices are released at the end while unclaimed voices continue.

The provider exposes the graph across routes and stores durable preferences and recent mixes. The global sleep timer stores a deadline, or paused remaining milliseconds, in local storage. It recalculates from absolute time after navigation, visibility changes and reload. A live AudioContext can schedule the fade with AudioParam automation on its audio clock. If the system suspends or kills the app, Luna reconciles the deadline when execution returns. Reload restores timer state without trying to autoplay. Relax continues to use its separate session clock and original completion rules.

## Locales and mobile

The [i18n provider](../src/i18n/index.tsx) defaults to `zh-CN`, persists the selected language to local storage and sets the root HTML language. Each feature keeps typed messages in [locale catalogs](../src/i18n/messages/). All eight language entries and interpolation fields are checked in tests. Intl formatters localize dates, numeric axes, ratings and percentages, without changing the stored values. User-entered names and notes remain as entered. The shell adapts navigation and player offsets to narrow screens and safe areas.

## IndexedDB and validation

| Store | Primary key | Important fields |
| --- | --- | --- |
| `sessions` | UUID | Actual start and end timestamps, local reflection date, elapsed duration in seconds, mode, completion, optional single sound or a group of sounds and a preset ID, mood and feedback. |
| `dailyReflections` | UUID | Unique local date, sleep quality and daily focus, optional sleep hours, mood and stress. |
| `settings` | Preference key | Track favourites, reminders, master volume, fade duration and a bounded recent mix history. |
| `soundMixes` | UUID | User-provided name, modification timestamp, favorite state and one to four distinct sound IDs with volume and mute. |

Session timestamps are serialized in ISO format and stay separate from `YYYY-MM-DD` local date keys. At creation, the reflection key uses the local time of the session start and advances a calendar day for starts at or beyond 18:00. Advancing calendar components preserves the grouping over daylight-saving transitions. Stored date keys remain stable across timezones. Displayed session clock times follow the current timezone.

The timer derives progress from elapsed time, excluding pauses. It recalculates phase and countdown from the clock at each tick, so a delayed rendering callback cannot add accumulated drift. The UI cleans up scheduled callbacks at unmount. A completed session is determined by the timer. Stopping early follows a separate incomplete path, with no completion rating required.

## Analytics semantics

The 7-, 14- and 30-day views are local calendar windows ending today. Average sleep quality and focus use the ratings actually recorded in the selected window. A gap in recording produces a missing point rather than a score. The recording streak counts consecutive journal dates, beginning with today if present or yesterday if today's entry is still open.

The wind-down timeline plots recorded completed session starts against their saved reflection dates. The clock axis runs from noon to the following noon, so an evening start and an after-midnight start appear in order. Average clock time accounts for the circular day. The timeline also shows the duration of each completed session. The charts describe logged activity and self-reports, and do not estimate when users fell asleep.

## Demo and backup

The first-run choice and current experience mode are stored locally. Demo Mode loads 14 reproducible synthetic dates anchored to the current local date. Demo edits live in memory and a fresh sample is generated on re-entry or restart. Exit switches the app back to personal records. Personal import, export and deletion are unavailable while demo is active.

Dexie schema 2 adds the mix store and merges audio defaults into existing settings. The migration preserves original session and reflection records. Dexie schema 3 adds saved mix favorites. V3 backups preserve favorites and optional multi-track practice details. The importer also accepts V1 and V2. Missing V1 audio fields leave current audio preferences and mixes intact. Retired track IDs survive backup and editing, and unavailable tracks are skipped with a notice during playback. Import validates the payload before writing, then merges in a transaction. Deduplication by record identity and reflection date retains existing matches. The most recent reminder delivery date wins. Personal deletion clears stored data and signals other tabs on the same origin to discard pending mix writes and reset playback and the timer. Copies exported to separate files remain outside the app.

## Accounts and sync

The [cloud transport](../src/cloud/transport.ts) opens the optional Dexie Cloud replica with email code sign-in. The [account controller](../src/cloud/controller.ts) selects and reconciles a separate IndexedDB workspace for the authenticated account. A persisted pending queue and record revisions support reconciliation after reconnecting. Guest records stay device-local, and the demo uses separate in-memory state. Device location, the active timer and media caches are device-local.

The account deletion flow keeps pending data until the server confirms deletion. Confirmed deletion purges the account workspace on this device. See [account setup](USER_AND_DEPLOYMENT_GUIDE.md#optional-account-and-sync-configuration).

## Reminders

Reminders default to disabled. The scheduler uses the browser's current local day and time, applies the weekday/weekend and pause settings, then claims the local reminder date in IndexedDB before delivery. A silent reminder is in-app. Browser permission is requested only through a user action. Delivery depends on the page being open and on browser and device behaviour. The app uses no background push service.

## Installation, caching and updates

The [PWA build plugin](../vite/) emits a release-specific service worker that precaches the application shell, route chunks, styles, fonts and packaged artwork. Same-origin navigation can use cached HTML when offline. Browser records stay in IndexedDB. The shell cache is versioned by release. The on-demand audio cache accepts complete, same-origin content-hashed MP3 responses and retains up to sixteen files and 64 MiB across consented app updates. An install button uses the native browser prompt when offered, and other supported platforms receive menu-based guidance. The service worker runs in secure contexts for production builds.

Serve the Vite output from a static HTTPS origin with an application-route fallback to `index.html`. The build base, manifest scope and router must agree on the public path. IndexedDB is origin-specific. Move records between origins with JSON export and import. See [deployment instructions](USER_AND_DEPLOYMENT_GUIDE.md#deploy).


## Theme and environment

The initial HTML applies the stored theme before CSS is painted. A React provider updates the document, browser theme color and device-mode listener. Shared palette tokens allow both themes without reloading routes or resetting playback.

The Home backdrop derives its phase from the chosen area's forecast sunrise and sunset or falls back to an IANA timezone clock. The independent weather provider uses Open-Meteo forecast and city search. BigDataCloud reverse geocoding uses rounded current coordinates once after explicit device permission. The chosen place and timezone can be restored after the latest weather conditions expire. Recent forecast data can be reused offline. Personal location and weather cache stay outside backup and service worker storage.
