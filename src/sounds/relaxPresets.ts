import type { MixTrackInput, SoundId } from '../audio'
import type { Message } from '../i18n'
import { relaxPresetTitles as titles } from '../i18n/messages/relax'

type PresetTrack = MixTrackInput & { id: SoundId }

export interface RelaxPreset {
  id: keyof typeof titles
  title: Message
  tracks: readonly PresetTrack[]
}

export const RELAX_PRESETS: readonly RelaxPreset[] = [
  {
    id: 'relax-deep-sleep', title: titles['relax-deep-sleep'],
    tracks: [{ id: 'brown-noise', volume: 0.57 }, { id: 'gentle-rain', volume: 0.42 }],
  },
  {
    id: 'relax-forest', title: titles['relax-forest'],
    tracks: [{ id: 'mountain-wind', volume: 0.46 }, { id: 'morning-birds', volume: 0.24 }, { id: 'flowing-river', volume: 0.48 }],
  },
  {
    id: 'relax-rain-meditation', title: titles['relax-rain-meditation'],
    tracks: [{ id: 'gentle-rain', volume: 0.7 }, { id: 'thunderstorm', volume: 0.28 }],
  },
  {
    id: 'relax-snow', title: titles['relax-snow'],
    tracks: [{ id: 'mountain-wind', volume: 0.32 }, { id: 'ambient-strings', volume: 0.24 }],
  },
]

export function getRelaxPreset(id?: string | null): RelaxPreset | undefined {
  return RELAX_PRESETS.find((preset) => preset.id === id)
}
