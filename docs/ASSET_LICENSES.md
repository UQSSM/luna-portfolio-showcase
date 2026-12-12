# Asset sources and licences

The repository's [MIT License](../LICENSE) covers the original code and documentation created for Luna. This register records how the separately supplied assets and runtime packages may be distributed.

## Environmental recordings

Luna 2.9.2 distributes the 11 processed CC0 recordings marked ready in the [audio manifest](../audio-manifest.json). The source pages identify the authors and the CC0 dedication. [Recording credits](AUDIO_SOURCES.md)

## Procedural soundscapes

The Luna 2.6 catalogue has 21 original soundscapes synthesized on the device from Luna's sound generation code. The runtime renders looping stereo buffers using Web Audio. The sound generator is covered by the repository's MIT licence. The procedural Whisper and Café Ambience use synthesized, wordless sounds. [Sound generation code](../src/audio/synthesis.ts)

| Category | Synthesized tracks |
| --- | --- |
| Nature | Ocean Waves, Forest Night, Flowing River, Mountain Wind, Crickets, Morning Birds, Distant Waterfall, Soft Leaves |
| Weather | Gentle Rain, Snowfall, Thunderstorm |
| Indoor | Fireplace, Whisper, Window Rain, Café Ambience |
| Noise | White Noise, Pink Noise, Brown Noise |
| Atmosphere | Soft Piano, Ambient Strings, Soft Wind Chimes |

Luna 2.6 retains the original sixteen track IDs for saved mixes and adds five new procedural scenes. The new scenes reuse the existing card illustrations. Their track IDs and sources are listed below.

| New track ID | Original synthesis |
| --- | --- |
| `whisper` | Sparse breath-like events with quiet gaps. |
| `window-rain` | Clusters of drops that tap and resonate like rain on glass. |
| `distant-waterfall` | A layered, low water wash with a sense of distance. |
| `cafe-ambience` | Quiet synthesized room murmur, cup sounds and soft steam. |
| `soft-leaves` | Intermittent clusters of leaves brushing lightly in the wind. |

## Visuals, typography and icons

| Asset | Source and terms |
| --- | --- |
| `public/art/hero.webp` | Luna's atmospheric landscape for Home, generated with OpenAI image generation for this repository. Its provenance is the project prompt and applicable output terms. [OpenAI Terms of Use](https://openai.com/policies/terms-of-use/) |
| `public/art/sounds-relax.webp`, `sounds-sleep.webp`, `sounds-focus.webp` and `sounds-reset.webp` | Luna's category landscapes, generated for this repository with OpenAI image generation under the applicable output terms. [OpenAI Terms of Use](https://openai.com/policies/terms-of-use/) |
| `public/art/sounds-rain.webp`, `sounds-forest.webp`, `sounds-river.webp` and `sounds-fire.webp` | Original illustrations for Gentle Rain, Forest Night, Flowing River and Fireplace. Generated for Luna with OpenAI image generation, then cropped and encoded as WebP for the card layout. [OpenAI Terms of Use](https://openai.com/policies/terms-of-use/) |
| `public/moon.svg` | Original Luna favicon made for this project and included under the repository MIT licence. |
| `public/icons/luna-*.png` | Luna's original moon branding adapted into standard, Apple touch and maskable PWA icons. Included under the repository MIT licence. |
| `public/cities/*.webp` | Ten curated city backgrounds with the source and photographer recorded for each file. Dynamic Wikimedia photos carry separate attribution in the app. [City photography credits](CITY_BACKGROUND_SOURCES.md) |
| `docs/portfolio/assets/*.png` | Captures of the Luna interface. Journal and Insights show synthetic Demo records. The Home screenshots depict the curated Shanghai photograph and retain its source terms. [Shanghai credit](CITY_BACKGROUND_SOURCES.md) |
| DM Sans Variable | Self-hosted font installed through `@fontsource-variable/dm-sans`. Copyright The DM Sans Project Authors. SIL Open Font License 1.1. [Font project](https://github.com/googlefonts/dm-fonts) · [Distributed notice](../public/licenses/dm-sans.txt) |
| Instrument Serif | Self-hosted font installed through `@fontsource/instrument-serif`. Copyright The Instrument Serif Project Authors. SIL Open Font License 1.1. [Font project](https://github.com/Instrument/instrument-serif) · [Distributed notice](../public/licenses/instrument-serif.txt) |
| Inter Variable | Self-hosted Latin subset installed through `@fontsource-variable/inter`. SIL Open Font License 1.1. [Font project](https://github.com/rsms/inter) · [Distributed notice](../public/licenses/inter.txt) |
| Manrope Variable | Self-hosted Latin subset installed through `@fontsource-variable/manrope`. SIL Open Font License 1.1. [Font project](https://github.com/googlefonts/manrope) · [Distributed notice](../public/licenses/manrope.txt) |
| Interface icons | Icons from `lucide-react` ship under Lucide's ISC notice and the MIT notice for Feather-derived icons. [Distributed notice](../public/licenses/lucide.txt) |

The build includes the original [Luna MIT notice](../public/licenses/luna-2.0.txt) and the font and icon notices under `licenses/`. Generated images in the table are treated separately from the code-and-documentation licence.

## Software dependencies

The package lock pins the dependency versions. React, React DOM, React Router, Recharts and Zod use MIT licences. Dexie and the Dexie Cloud client add-on use Apache-2.0. The build distributes copies of dependency licences and notices from the locked packages under `licenses/`. The Dexie Cloud add-on declares its licence in its package metadata, and the notice register includes the corresponding Apache-2.0 terms. Refresh the notices when updating the dependency lock. [Runtime dependency notices](../public/licenses/runtime-dependencies.txt)

The daytime, cloudy, rain and snow Home panoramas (`public/art/hero-{day,cloud,rain,snow}.webp`) were generated for this project and cropped and encoded locally. They are illustrative scenes. Open-Meteo supplies separate weather and geocoding data. [Open-Meteo](https://open-meteo.com/)
