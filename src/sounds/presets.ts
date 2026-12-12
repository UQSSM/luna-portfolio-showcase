import { getSoundSource, type SoundId } from '../audio'
import { presetTitles } from '../i18n/messages/sounds'

type PresetTrack = { id: SoundId; volume: number; muted: boolean }
type PresetId = keyof typeof presetTitles
type Preset = {
  id: PresetId
  title: typeof presetTitles[PresetId]
  category: 'Sleep' | 'Relax' | 'Focus' | 'Nature'
  artwork: string
  tracks: readonly PresetTrack[]
}

const strongWind: Preset = {
  id: 'strong-wind', title: presetTitles['strong-wind'], category: 'Nature', artwork: 'sounds-reset.webp',
  tracks: [
    { id: 'mountain-wind', volume: 0.80, muted: false },
  ],
}

export const OFFICIAL_MIXES: readonly Preset[] = [
  {
    id: 'rainy-night',
    title: presetTitles['rainy-night'],
    category: 'Relax',
    artwork: 'sounds-rain.webp',
    tracks: [
      { id: 'gentle-rain', volume: 0.75, muted: false },
      { id: 'thunderstorm', volume: 0.3, muted: false },
    ],
  },
  {
    id: 'deep-sleep',
    title: presetTitles['deep-sleep'],
    category: 'Sleep',
    artwork: 'sounds-relax.webp',
    tracks: [
      { id: 'brown-noise', volume: 0.65, muted: false },
      { id: 'ocean-waves', volume: 0.4, muted: false },
    ],
  },
  {
    id: 'forest-escape',
    title: presetTitles['forest-escape'],
    category: 'Nature',
    artwork: 'sounds-forest.webp',
    tracks: [
      { id: 'crickets', volume: 0.45, muted: false },
      { id: 'flowing-river', volume: 0.45, muted: false },
      { id: 'morning-birds', volume: 0.2, muted: false },
    ],
  },
  {
    id: 'quiet-focus',
    title: presetTitles['quiet-focus'],
    category: 'Focus',
    artwork: 'sounds-focus.webp',
    tracks: [
      { id: 'soft-piano', volume: 0.5, muted: false },
      { id: 'pink-noise', volume: 0.3, muted: false },
      { id: 'ambient-strings', volume: 0.2, muted: false },
    ],
  },
  ...(strongWind.tracks.every(({ id }) => getSoundSource(id) === 'recording') ? [strongWind] : []),
]

export function getOfficialMix(id: string | null | undefined) {
  return OFFICIAL_MIXES.find((mix) => mix.id === id)
}

export function findOfficialMix(tracks: readonly { id: string; volume: number; muted?: boolean }[]) {
  return OFFICIAL_MIXES.find((mix) => mix.tracks.length === tracks.length &&
    mix.tracks.every((preset) => tracks.some((track) =>
      track.id === preset.id &&
      Math.abs(track.volume - preset.volume) < 0.001 &&
      Boolean(track.muted) === preset.muted
    ))
  )
}
