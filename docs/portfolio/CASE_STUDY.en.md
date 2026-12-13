# Luna 2.9.2 Product Case Study

[简体中文](CASE_STUDY.zh-CN.md) · [Live demo](https://luna-portfolio-demo.pages.dev/) · [Project and screenshots](../../README.md#产品截图--screenshots)

## Project overview

Luna is a cross-device web app for students and anyone building a wind-down routine. Users can play ambient sounds or follow a breathing exercise, then record a short reflection. The goal was to make it easy to start winding down and give people who choose to journal a way to revisit their self-reported sleep quality and focus.

**Timeline and role.** This case study covers versions 2.0 through 2.9.2. The standalone account-enabled demo went live on December 13, 2026. I owned the product concept, requirements analysis, priorities, interaction reviews, release coordination and manual acceptance. Codex assisted with implementation, test authoring and technical troubleshooting. [Changelog](../../CHANGELOG.md) · [Deployment and manual acceptance](../DEMO_CLOUD_PRODUCTION_DEPLOYMENT.md)

## Product strategy

- **Make it easy to start.** Home prioritizes the breathing exercise, recommended mixes and recent playback. Users can start with a preset or build their own soundscape.
- **Give users a reason to return to their records.** Journaling is optional and entries can be backdated or edited. Sleep quality and focus are plotted separately, with gaps where entries are missing.
- **Offer an account when users need sync.** Guests can start with device-local storage or try 14 days of built-in synthetic data. Email-code sign-in lets users continue recording across devices.

| Phase | Iteration focus |
| --- | --- |
| 2.0 → 2.6 | Connected relaxation, sounds, journaling and insights, and expanded multitrack playback and local records. |
| 2.7 → 2.8.1 | Verified recording sources, improved looping and previews, added on-demand caching and email-verified sync, and maintained saved mix compatibility. |
| 2.9.0 → 2.9.1 | Refined guest and account workspaces, offline sync and sign-out, and corrected offline navigation caching. |
| 2.9.2 | Refined mobile mix cards, localized city names and photo fallbacks, separated the two trends, completed self-service account deletion and delivered an isolated account-enabled demo. |

## UX/UI and core features

| Screen | Experience and design decision |
| --- | --- |
| Home and Relax | Start from a recent or recommended mix. Use the breathing guide on its own or with sound. Home uses local time or optional weather to set the scene. |
| Sound library and mixer | Browse by category, search, preview and favorite recorded and synthesized sounds. Layer up to four tracks, adjust or mute each track, save a mix or resume a recent one. The persistent mini player keeps controls available across screens, including a sleep timer and fade-out. |
| Sleep Journal and Insights | Log or backdate sleep quality and daytime focus, then review 7-, 14- or 30-day views. Each score has its own series, with gaps for missing dates. |
| Settings, account and privacy | Sign in with an email code, sync, sign out or delete an account through dedicated controls. Guests can work locally and export a backup. Compatible browsers can install the PWA and reopen cached content after an online visit. |

Desktop uses side navigation. Mobile uses bottom navigation and safe-area spacing. The mini player is available across routes. The app supports eight interface languages, including Simplified Chinese and English, with localized dates and chart labels. The dark theme uses visual hierarchy to distinguish playback state, key actions and trends. A light theme is also available. [Product screenshots](../../README.md#产品截图--screenshots)

### Sound exploration

The sound page puts featured mixes first, followed by search, category filters and the full library. Users can preview or favorite a sound and add it as a track. The [mixer](assets/04-sound-mixer.png) lets them adjust, mute or remove tracks. This layout supports both quick playback and building a mix from scratch.

![Desktop sound exploration with featured mixes, search and category filters](assets/sound-exploration-desktop-top.png)

![Lower desktop sound library with preview, favorite and add-track controls](assets/sound-exploration-desktop-library.png)

### Guest access, email OTP and accounts

The welcome screen offers guest access, a sample demo and sign-in. Guests keep records on-device. To continue across devices, users verify a one-time email code and enter an account workspace that can sync. The screenshot shows the empty email form before the code is requested.

![Desktop welcome screen with guest, demo and account options](assets/account-login-welcome-desktop.png)

![Desktop email OTP sign-in form with an empty email field](assets/account-email-otp-desktop.png)

### Android home and PWA installation

Mobile moves navigation to the bottom and stacks the home cards for a narrow screen. A compatible Android browser can offer a PWA installation prompt. The screenshot on the right shows the home page in an Android browser.

| Android browser PWA installation prompt | Responsive home in an Android browser |
| --- | --- |
| ![Luna installation prompt on Android](assets/pwa-install-prompt-mobile.jpg) | ![Luna home and bottom navigation in an Android browser](assets/mobile-homepage-browser-view.jpg) |

## Technical architecture

- **Frontend.** React, TypeScript, React Router, Tailwind CSS and Vite. The Web Audio API drives multitrack playback, and Recharts renders trends derived from local records.
- **Storage and accounts.** Dexie and IndexedDB separate the guest and account workspaces. Built-in demo data lives in memory. Dexie Cloud sends the email OTP. After verification, the sync controller and cloud replica reconcile account-scoped journal entries, mixes and selected preferences, with pending offline changes queued until reconnection. Device location, the timer and media caches stay on-device.
- **PWA and deployment.** A versioned service worker caches the app shell and caches recordings on demand. A separate Cloudflare Pages project serves the static build over HTTPS and provides a route fallback. The standalone Dexie Cloud instance is isolated from the original product. The build rejects protected database IDs and exposes the standalone database's public URL to the browser.
- **Testing.** Vitest covers data rules, state and components. Playwright Chromium covers user flows, narrow viewports and the production PWA. CI installs locked dependencies, checks types, runs both suites and builds the guest variant.

[Architecture](../TECHNICAL_ARCHITECTURE.md) · [Test plan](../TEST_PLAN.md)

## Testing and results

| Validation | Recorded result for 2.9.2 |
| --- | --- |
| Automation | Vitest **159/159**, Playwright **76/76**, TypeScript, `npm ci` and the production build passed. |
| Production | Deployed the standalone account-enabled build to Cloudflare Pages Production. All seven live routes returned **HTTP 200**. |
| Live physical-device acceptance | The project owner passed **6/6** checks covering email OTP, reading a new desktop entry on the phone, reading a new phone entry on desktop, persistence after refresh, records remaining after signing out and back in, and account deletion. |
| Additional manual validation | The project owner confirmed that account data isolation and mobile PWA installation both passed. |

The screenshots show the sound library, sign-in entry and form, Android installation prompt and browser layout. The manual acceptance record documents sync in each direction, re-login, account data isolation, account deletion and successful installation. [Release validation](../RELEASE_VALIDATION.md) · [Account deployment and manual acceptance](../DEMO_CLOUD_PRODUCTION_DEPLOYMENT.md)

## Challenges and solutions

| Challenge | Approach and verification |
| --- | --- |
| Database isolation and environment differences | Used separate development, guest-only and production account configurations. Injected the standalone database into the account build, checked protected IDs at build time and inspected the resulting database URL. |
| Email verification and browser CORS | Used Dexie Cloud to deliver email codes and provided in-app entry, cancellation and recovery prompts. Configured exact origins in the allowlist and verified the localhost and live HTTPS paths separately. |
| Bidirectional sync | Scoped pending changes and records to the account. Wrote synthetic entries on each device and checked the other device, then verified the resulting state after refresh, sign-out and sign-in, and deletion. |
| PWA caching and updates | Separated the app shell from on-demand audio, versioned the shell cache and exposed update controls. Verified offline route navigation and service worker updates. |
| Independent Cloudflare deployment | Used a separate Pages project and Direct Upload, then checked live HTTPS routes, the app entry, the service worker and static assets. |

## Reflection and future improvements

The most effective acceptance checks made state transitions observable. I checked whether sound continued after navigation, whether records survived a refresh and whose data appeared after switching accounts. These checks gave me concrete criteria for deciding when the release was ready.

Future work could observe first-time users finding the mixer, journal and sign-in, improve installation guidance across mobile browsers, and extend coverage for longer offline sessions, concurrent edits and device suspension. The trends summarize self-reported entries. The results above document engineering validation and product delivery.
