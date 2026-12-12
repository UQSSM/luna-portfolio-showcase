import { getRecording } from './recordings'

export const SOUND_CATEGORIES = ['Nature', 'Weather', 'Indoor', 'Noise', 'Atmosphere'] as const

export type SoundCategory = (typeof SOUND_CATEGORIES)[number]

export const SYNTHESIZED_SOUNDS = [
  {
    id: 'ocean-waves',
    title: 'Ocean Waves',
    category: 'Nature',
    description: 'Slow swells breaking against a quiet shore.',
    color: '#334f79',
  },
  {
    id: 'gentle-rain',
    title: 'Gentle Rain',
    category: 'Weather',
    description: 'An even patter with the occasional soft drop.',
    color: '#435878',
  },
  {
    id: 'forest-night',
    title: 'Forest Night',
    category: 'Nature',
    description: 'A still woodland with distant nighttime calls.',
    color: '#2e514d',
  },
  {
    id: 'flowing-river',
    title: 'Flowing River',
    category: 'Nature',
    description: 'Small bubbles and quick ripples over smooth stones.',
    color: '#36576a',
  },
  {
    id: 'fireplace',
    title: 'Fireplace',
    category: 'Indoor',
    description: 'Low embers and the soft crackle of a hearth.',
    color: '#735047',
  },
  {
    id: 'mountain-wind',
    title: 'Mountain Wind',
    category: 'Nature',
    description: 'Slow, low gusts passing a ridge with occasional leaf rustles.',
    color: '#4e567b',
  },
  {
    id: 'snowfall',
    title: 'Snowfall',
    category: 'Weather',
    description: 'A hushed expanse with the faintest passing flurries.',
    color: '#536482',
  },
  {
    id: 'crickets',
    title: 'Crickets',
    category: 'Nature',
    description: 'Small, rhythmic calls across a quiet field.',
    color: '#4c4f74',
  },
  {
    id: 'pink-noise',
    title: 'Pink Noise',
    category: 'Noise',
    description: 'A steady, balanced wash with a softer high end.',
    color: '#655276',
  },
  {
    id: 'brown-noise',
    title: 'Brown Noise',
    category: 'Noise',
    description: 'A deep, even rumble with gentle low tones.',
    color: '#60546c',
  },
  {
    id: 'white-noise',
    title: 'White Noise',
    category: 'Noise',
    description: 'A consistent, full-spectrum veil of sound.',
    color: '#676473',
  },
  {
    id: 'soft-piano',
    title: 'Soft Piano',
    category: 'Atmosphere',
    description: 'Spare, unhurried notes with room between them.',
    color: '#755c69',
  },
  {
    id: 'ambient-strings',
    title: 'Ambient Strings',
    category: 'Atmosphere',
    description: 'Layered tones that gently rise and fall.',
    color: '#66637e',
  },
  {
    id: 'morning-birds',
    title: 'Morning Birds',
    category: 'Nature',
    description: 'Light calls and rustling leaves at first light.',
    color: '#45675d',
  },
  {
    id: 'thunderstorm',
    title: 'Thunderstorm',
    category: 'Weather',
    description: 'Steady rain with deep, irregular thunder rolls and fading echoes.',
    color: '#3e536b',
  },
  {
    id: 'soft-wind-chimes',
    title: 'Soft Wind Chimes',
    category: 'Atmosphere',
    description: 'Occasional bright notes carried by a soft breeze.',
    color: '#5b636f',
  },
  {
    id: 'whisper',
    title: 'Whisper',
    category: 'Indoor',
    description: 'Sparse, breathy tones separated by long spaces of quiet.',
    color: '#6a596e',
  },
  {
    id: 'window-rain',
    title: 'Window Rain',
    category: 'Indoor',
    description: 'Individual drops collect and tap against a glass pane.',
    color: '#425a74',
  },
  {
    id: 'distant-waterfall',
    title: 'Distant Waterfall',
    category: 'Nature',
    description: 'A broad wash of falling water and faraway spray.',
    color: '#385976',
  },
  {
    id: 'cafe-ambience',
    title: 'Café Ambience',
    category: 'Indoor',
    description: 'Muted room murmur, soft steam and the clink of cups.',
    color: '#755347',
  },
  {
    id: 'soft-leaves',
    title: 'Soft Leaves',
    category: 'Nature',
    description: 'Gentle, passing brushes of leaves in the spaces between stillness.',
    color: '#486451',
  },
] as const

export const RECORDING_ONLY_SOUNDS = [
  {
    id: 'indoor-rain',
    title: 'Indoor Rain',
    category: 'Indoor',
    description: 'Rain heard from inside, with the soft texture of a roof and walls.',
    color: '#475c72',
  },
] as const

export type SynthesizedSoundId = (typeof SYNTHESIZED_SOUNDS)[number]['id']
export type Soundscape = (typeof SYNTHESIZED_SOUNDS)[number] | (typeof RECORDING_ONLY_SOUNDS)[number]
export type SoundId = Soundscape['id']

export function isSynthesizedSound(id: SoundId): id is SynthesizedSoundId {
  return SYNTHESIZED_SOUNDS.some((sound) => sound.id === id)
}

export function getSoundSource(id: SoundId): 'recording' | 'synthesized' | 'pending' {
  if (getRecording(id)?.status === 'ready') return 'recording'
  return isSynthesizedSound(id) ? 'synthesized' : 'pending'
}

const playableSounds: readonly Soundscape[] = [
  ...SYNTHESIZED_SOUNDS,
  ...RECORDING_ONLY_SOUNDS.filter(({ id }) => getSoundSource(id) === 'recording'),
]

const hiddenSounds = new Set<SoundId>(['whisper', 'cafe-ambience', 'distant-waterfall', 'forest-night'])

export const SOUNDS = playableSounds.filter(({ id }) => !hiddenSounds.has(id))

export function getSound(id?: string | null): Soundscape | undefined {
  return playableSounds.find((sound) => sound.id === id)
}
