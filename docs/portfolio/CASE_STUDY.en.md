# Luna 2.9.2 Product Case Study

[简体中文](CASE_STUDY.zh-CN.md) · [Project overview and demo](../../README.md)

Luna is a personal web product for students and anyone building a wind-down routine. It can also be installed as a PWA. This case study covers the product decisions and implementation through release 2.9.2.

## From winding down to reflecting

At bedtime, starting a routine should take little effort. Luna brings together a rain mix, a breathing exercise and a short reflection. Each can stand alone. Over time, the user can review what they chose to record. That product concept guided the work: make the first action easy, keep journaling optional and lightweight, and give users control over their data.

| Area | Design decision |
| --- | --- |
| Home | Use local time and optional weather or city imagery to set the scene. Offer a short list of suggested and recent mixes. |
| Relax and Sounds | Let users do a breathing exercise on its own or pair it with sound. Mix up to four tracks and keep playback available across routes with a sleep timer. |
| Journal and Insights | Support past check-ins and edits. Keep sleep quality and focus separate, with gaps visible in the trends where entries are missing. |
| Settings and privacy | Offer device settings, guest access and optional sync. Provide explicit controls for backup, sign-out and account removal. |

## How the product evolved

| Stage | Product outcome |
| --- | --- |
| 2.0 → 2.6 | Connected audio, journaling, trends and settings into a repeatable routine. Expanded multitrack playback and local records. |
| 2.7 → 2.8.1 | Verified recording provenance and addressed loops and previews. Added offline caching and email-verified sync, and migrated saved mixes when the audio catalogue changed. |
| 2.9.0 → 2.9.1 | Refined guest and account workspaces, offline sync and sign-out. Added city imagery and Cloudflare Pages guidance, and corrected offline navigation caching. |
| 2.9.2 | Refined mobile mix cards, localized city names and attributed photo fallbacks, separated quality and focus trends, and completed self-service account deletion. |

The [changelog](../../CHANGELOG.md) details the changes shipped in 2.9.2.

## Architecture

```mermaid
flowchart LR
    UI["React / TypeScript routes"] --> L10N["Eight interface languages"]
    UI --> STORE["Dexie / IndexedDB"]
    STORE --> CLOUD["Optional Dexie Cloud sync"]
    UI --> AUDIO["Web Audio engine"]
    UI --> WEATHER["Weather and city images"]
    STORE --> CHARTS["Recharts trends"]
    SW["Service worker"] --> CACHE["App shell and recording caches"]
    CACHE --> AUDIO
```

Vite builds the frontend and service worker. Vitest covers calculations, persistence and component interactions. Playwright verifies browser flows. See the [architecture overview](../TECHNICAL_ARCHITECTURE.md) and [test plan](../TEST_PLAN.md).

| Challenge | Approach and outcome |
| --- | --- |
| Mix continuity across screens | Tracks, volume and previews have different lifecycles. A shared Web Audio graph retains mix state while auditioning sounds, so users can return to their mix and use the sleep timer across screens. |
| Data ownership while offline | Sign-in and offline writes complicate the boundaries between guest and account data. Luna separates workspaces, keeps pending operations, and waits for server confirmation before clearing the deleted account's local data. |
| Offline and mobile behavior | First-load assets and on-demand recordings have different cache requirements. Luna precaches the app shell, caches recordings as they are accessed, and applies separate policies to localized city names and photos. Mobile checks cover long city names and narrow layouts. |

## Accounts, sync and offline access

Guest records stay in IndexedDB. With a Dexie Cloud database configured, sign-in uses a code sent by email and opens a separate account workspace. The sync controller reconciles account records and selected preferences with the cloud replica. Local changes can remain pending while the device is offline and resume on reconnection. Location permission, the active timer and media caches stay on the device.

The production service worker caches the app shell on the first online load and stores recordings on demand in a bounded cache. Installation and background audio depend on the platform. The sleep timer checks its saved deadline when the app resumes.

## Validation and outcomes

The project includes a web app, an installable PWA, built-in demo records, versioned documentation, automated tests, real interface captures and a [demo script](DEMO_VIDEO_SCRIPT.md). The [test plan](../TEST_PLAN.md) documents the coverage for narrow layouts, demo isolation, playback continuity and offline use. The screenshots show the shipped interface, with synthetic entries in the journal and trend views. [Product screenshots](../../README.md#产品截图--screenshots)

The portfolio build shows the core experience with guest access and synthetic records. Earlier device acceptance covered mobile installation and cross-device account sync. [Release validation](../RELEASE_VALIDATION.md)

## My contribution and what I learned

I shaped the product concept, requirements, priorities and feature plan. I reviewed interactions, investigated issues, ran acceptance checks, managed iterations and prepared the product and release documentation. Codex assisted with code implementation, testing and technical troubleshooting. I managed the product independently from requirements through release acceptance.

Writing acceptance criteria around transitions between screens and states paid off. For example, a useful check asks whether audio continues after navigation, whether records survive an offline restart, or which workspace appears after an account switch. Those questions made the release decision easier to ground in observed behavior.
