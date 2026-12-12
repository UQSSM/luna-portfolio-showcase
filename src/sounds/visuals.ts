import type { CSSProperties } from 'react'
import {
  AudioLines, AudioWaveform, Bell, Bird, CloudDrizzle, CloudLightning, CloudRain, Coffee,
  Droplets, Ear, Flame, Leaf, MoonStar, Music2, Piano, Snowflake, Trees, Waves, Wind, type LucideIcon,
} from 'lucide-react'
import type { SoundCategory, SoundId } from '../audio'

const categoryArtwork: Record<SoundCategory, string> = {
  Nature: 'sounds-reset.webp',
  Weather: 'sounds-rain.webp',
  Indoor: 'sounds-fire.webp',
  Noise: 'sounds-sleep.webp',
  Atmosphere: 'sounds-focus.webp',
}

const trackArtwork: Partial<Record<SoundId, string>> = {
  'ocean-waves': 'sounds-relax.webp',
  'forest-night': 'sounds-forest.webp',
  'flowing-river': 'sounds-river.webp',
  'mountain-wind': 'sounds-sleep.webp',
  snowfall: 'sounds-sleep.webp',
  whisper: 'sounds-sleep.webp',
  'window-rain': 'sounds-rain.webp',
  'distant-waterfall': 'sounds-river.webp',
  'soft-leaves': 'sounds-forest.webp',
  'indoor-rain': 'sounds-rain.webp',
}

export const trackIcons: Record<SoundId, LucideIcon> = {
  'ocean-waves': Waves,
  'gentle-rain': CloudRain,
  'forest-night': Trees,
  'flowing-river': Waves,
  fireplace: Flame,
  'mountain-wind': Wind,
  snowfall: Snowflake,
  crickets: MoonStar,
  'pink-noise': AudioLines,
  'brown-noise': AudioWaveform,
  'white-noise': AudioLines,
  'soft-piano': Piano,
  'ambient-strings': Music2,
  'morning-birds': Bird,
  thunderstorm: CloudLightning,
  'soft-wind-chimes': Bell,
  whisper: Ear,
  'window-rain': CloudDrizzle,
  'distant-waterfall': Droplets,
  'cafe-ambience': Coffee,
  'soft-leaves': Leaf,
  'indoor-rain': CloudRain,
}

export function soundArt(category: SoundCategory, color: string, id?: SoundId) {
  const filename = (id && trackArtwork[id]) || categoryArtwork[category]
  const src = import.meta.env.BASE_URL + 'art/' + filename
  return { '--sound-image': `url("${src}")`, '--sound-color': color } as CSSProperties
}
