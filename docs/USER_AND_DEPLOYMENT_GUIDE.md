# Luna usage and deployment guide

## Run locally

Use Node.js 24 and npm. The repository pins the CI version in [.node-version](../.node-version).

Use a checkout of the 2.9.2 source before installing the locked dependencies.

```sh
npm ci
npm run dev -- --host localhost --port 3000 --strictPort
```

Open the URL printed by Vite. The interface starts in Simplified Chinese. Use the globe at the top right to switch languages. The choice is saved on this device. Select Dark, Light or System next to the language control to change the interface. On first use, choose email sign-in, full guest access or the 14-day Demo. To revisit the Demo later, open Settings. Demo changes are kept in memory and separate from personal records.

## What you can do

- **Home** shows the device clock, optional weather, five recommended mixes, the three most recent mixes, today's reflection and the latest relaxation session.
- **Relax** offers guided breathing, one sound or a curated multi-track practice. The mood prompt and completion rating are optional.
- **Sounds** mixes up to four tracks, including 11 verified CC0 environmental recordings. The library labels recordings and synthesized tracks. Set independent track volumes and mutes, adjust the overall volume, and save named mixes. Add and Remove manage membership in the mix. Preview pauses an active mix before playing, and you can resume the paused mix from the player.
- **Player and sleep timer** stay available between screens. The player opens the mixer on the current page. Set a timer from 1 to 180 minutes, then pause it, resume it or cancel it. Choose a 15-, 30- or 60-second fade in Settings or stop the sound immediately.
- **Journal and Insights** support editing past check-ins, recording optional details and viewing trends. A wind-down start reflects logged activity. Luna does not measure sleep onset.
- **Settings and Privacy** provide local reminder controls, installation guidance, versioned JSON backups and guest data deletion. The top bar and Settings offer email sign-in, private sync, account export and safe sign-out when a Dexie Cloud database is configured.

Luna supports Simplified Chinese, English, Japanese, Korean, Traditional Chinese, Spanish, French and German.

## Home background

The header clock uses the device date, time and timezone. Open the Home weather control to find a city, request location or refresh the forecast. Open-Meteo provides forecasts, city search and localized names. BigDataCloud resolves a rough city from a rounded, permissioned device location. In **Settings**, choose Time, Weather or Fixed for the backdrop. Weather mode uses local city art where available or a verified and attributed Wikimedia photo. An offline launch can use the cached forecast and any previously downloaded city photo. Theme and backdrop preferences are independent.

## Install on a phone

Open a production build served over HTTPS in your phone's regular browser. The Vite development server is for development and does not register the offline service worker.

- **Android Chrome** Open Luna online. Go to **Settings → Install Luna** and use the install button when offered. The Chrome menu may also show **Install app** or **Add to Home screen**. Confirm, then launch Luna from its icon. Edge for Android offers a similar menu when installation is supported.
- **iOS Safari** Open Luna, tap **Share → Add to Home Screen** and confirm **Add**. Open the icon once while online so the browser can finish caching app resources.
- **Desktop Chrome and Edge** Use **Install Luna** in Settings when available, or the browser's install icon or app menu.

After the first successful online load, the cached production release can open all seven pages offline. Local records, saved mixes, and synthesized sounds remain available. Previously fetched recordings can play from the bounded audio cache while retained. A recording that has never been fetched needs connectivity. If the browser clears site storage, open Luna online again. Keep a JSON backup to protect personal records.

## Test and build

```sh
npm run check
npm test
npx playwright install chromium
npm run test:e2e
npm run build
npm run preview
```

The PWA browser tests build and serve an isolated production preview. See the [test plan](TEST_PLAN.md) for coverage, release results and device checks.

## Optional account and sync configuration

The blank [environment example](../.env.example) enables local guest and Demo use. For private account testing, copy it to `.env.local` and set `VITE_DEXIE_CLOUD_DATABASE_URL` to the HTTPS base URL of a dedicated development database. Restart Vite or rebuild after setting the variable.

The browser sends the email sign-in request to Dexie Cloud. Test account deletion with a disposable account on the isolated test database. The browser sends the signed-in user's access token to the configured service, and Luna clears local account data after that service confirms deletion. Keep management credentials outside the project and the frontend build.

## Deploy

The live portfolio demo runs the standalone account-enabled build on Cloudflare Pages. For its deployment and physical-device acceptance record, see [the production report](DEMO_CLOUD_PRODUCTION_DEPLOYMENT.md).

For a fresh guest-only deployment, create a separate Cloudflare Pages project on a fresh origin. Set the Node version from `.node-version`, set the build command to `npm run build -- --mode portfolio-demo`, and publish `dist/` over HTTPS. Validate the separate project's preview before enabling its public URL. This mode disables cloud accounts even if a `VITE_` database setting is inherited. The welcome screen offers a local guest workspace and a Demo with synthetic journal entries and insights.

Configure an `index.html` fallback for application routes such as `/journal` and `/privacy`. Serve static assets directly and let `sw.js` revalidate so Luna can detect updates.

Guest records are tied to the site's origin and browser profile. Export a backup from the original origin and import it at the new one when moving the app. Luna exports version 3 JSON and accepts versions 1, 2 and 3. Backups with more than 20 mixes from a cloud merge can be restored in a signed-in account. Signed-in users can export data and remove their account from Settings. See [account configuration](#optional-account-and-sync-configuration) and the [test plan](TEST_PLAN.md).

### Optional cloud accounts for the portfolio Demo

1. In an empty directory outside the checkout, run `npx dexie-cloud create` and complete the provider's email verification. Record the new database ID in your private deployment notes and compare it with production and private test IDs. Keep the generated management files outside the checkout. [Dexie Cloud CLI](https://dexie.org/docs/cloud/cli)
2. With the CLI pointed at the newly created database, whitelist only the dedicated Demo origin and its approved preview origin. Use disposable synthetic data on the new database. [Dexie Cloud CLI](https://dexie.org/docs/cloud/cli)
3. For a gated preview, set `LUNA_DEMO_DATABASE_URL` to the new hosted database URL and `LUNA_PROTECTED_DATABASE_IDS` to the comma-separated IDs of the production and private testing databases. Set these in the separate project's build environment or in an ignored `.env.portfolio-demo-cloud.local`. The build exposes the Demo URL to the browser and uses protected IDs only during build validation. Use `npm run build -- --mode portfolio-demo-cloud` so missing or conflicting configuration fails the build.
4. Inspect the resulting bundle and browser traffic for the single approved Demo database. Test email codes, account creation, two-profile sync, separation between two accounts, sign-out and deletion using disposable accounts. Review the deployed privacy wording and approve public registration only after these checks pass. [Publication checklist](PUBLICATION_CHECKLIST.md)

## Privacy and browser limits

Guest records, playback preferences and reminder settings stay on the device. Signed-in accounts use a separate IndexedDB workspace and can sync private records and preferences through Dexie Cloud. An account can sync its manually selected city. The active timer, device location, cache and browser permissions stay device-local. Weather sends the city search term or rounded location to Open-Meteo. A user-initiated device location request can also send rounded coordinates to BigDataCloud. Use **Forget location** in Settings to clear the saved location and forecast. Store exported backups somewhere you control.

Audio requires a browser interaction to start. Installability and system media controls depend on the browser. Background or lock-screen playback can be suspended, and a closed or terminated app cannot guarantee delivery of a timer or reminder. Luna checks the saved timer against the clock when the app returns. A still-running browser may complete the fade on its Web Audio clock.
