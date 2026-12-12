import type { SoundId } from './catalog'

// Linear source multipliers applied before the mix limiter and the user's controls.
const sourceGain: Partial<Record<SoundId, number>> = {
  'mountain-wind': 2.15,
  'white-noise': 0.38,
  'pink-noise': 0.43,
  'brown-noise': 0.48,
  'soft-wind-chimes': 0.43,
  'soft-piano': 0.63,
  'ambient-strings': 0.60,
}

export function soundGain(id: SoundId, baseGain = 1) {
  return baseGain * (sourceGain[id] ?? 1)
}

// The field recording has thunder around 32 and 50 seconds.
export const thunderPreview = { offset: 20, duration: 36 }
