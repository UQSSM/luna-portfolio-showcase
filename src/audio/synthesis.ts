import type { SynthesizedSoundId } from './catalog'
import { renderIndoorScene } from './indoorScenes'
import { renderNatureScene } from './natureScenes'

const SAMPLE_RATE = 24_000
const DEFAULT_LOOP_SECONDS = 24
const OVERLAP_SECONDS = 1
const TAU = Math.PI * 2

const SCENE_PROFILES: Partial<Record<SynthesizedSoundId, { rms: number; seconds?: number; peak?: number }>> = {
  'flowing-river': { rms: 0.093 },
  'mountain-wind': { rms: 0.079 },
  snowfall: { rms: 0.026 },
  thunderstorm: { rms: 0.115, seconds: 48 },
  whisper: { rms: 0.027, peak: 0.48 },
  'window-rain': { rms: 0.079 },
  'distant-waterfall': { rms: 0.088 },
  'cafe-ambience': { rms: 0.051, peak: 0.62 },
  'soft-leaves': { rms: 0.042, peak: 0.68 },
}

type Random = () => number
type NoiseColor = 'white' | 'pink' | 'brown'
type Swell = (seconds: number) => number
type HarmonicPartial = readonly [ratio: number, gain: number, decay: number]

interface NoiseOptions {
  color?: NoiseColor
  lowPass?: number
  highPass?: number
  swell?: Swell
}

function randomFrom(seed: number): Random {
  let state = seed >>> 0 || 1
  return () => {
    state ^= state << 13
    state ^= state >>> 17
    state ^= state << 5
    return (state >>> 0) / 4_294_967_296
  }
}

function seedFor(id: SynthesizedSoundId) {
  let seed = 2_166_136_261
  for (const letter of id) seed = Math.imul(seed ^ letter.charCodeAt(0), 16_777_619)
  return seed >>> 0
}

function filterRate(hertz: number) {
  return 1 - Math.exp((-TAU * hertz) / SAMPLE_RATE)
}

function addNoise(
  samples: Float32Array,
  random: Random,
  gain: number,
  { color = 'pink', lowPass, highPass, swell }: NoiseOptions = {},
) {
  const noiseRows = Array.from({ length: 12 }, () => random() * 2 - 1)
  let rowSum = noiseRows.reduce((sum, row) => sum + row, 0)
  let brown = 0
  let upper = 0
  let lower = 0
  const upperRate = lowPass ? filterRate(lowPass) : 1
  const lowerRate = highPass ? filterRate(highPass) : 0
  let strength = gain

  for (let index = 0; index < samples.length; index++) {
    const white = random() * 2 - 1
    let signal = white

    if (color === 'pink') {
      // Update one independent octave at each sample for roughly equal power per octave.
      const changedRow = 31 - Math.clz32((index + 1) & -(index + 1))
      if (changedRow < noiseRows.length) {
        const nextRow = random() * 2 - 1
        rowSum += nextRow - noiseRows[changedRow]
        noiseRows[changedRow] = nextRow
      }
      signal = (rowSum + white) * 0.21
    } else if (color === 'brown') {
      brown = brown * 0.998 + white * 0.035
      signal = brown
    }

    upper += upperRate * (signal - upper)
    lower += lowerRate * (upper - lower)
    if (swell && index % 32 === 0) strength = gain * swell(index / SAMPLE_RATE)
    samples[index] += (upper - lower) * strength
  }
}

function addRustle(
  samples: Float32Array,
  random: Random,
  start: number,
  duration: number,
  gain: number,
  cutoff: number,
) {
  const first = Math.floor(start * SAMPLE_RATE)
  const length = Math.min(Math.floor(duration * SAMPLE_RATE), samples.length - first)
  const rate = filterRate(cutoff)
  let filtered = 0
  for (let index = 0; index < length; index++) {
    const progress = index / length
    const envelope = Math.min(1, progress * 22) * (1 - progress) ** 2
    filtered += rate * (random() * 2 - 1 - filtered)
    samples[first + index] += envelope * filtered * gain
  }
}

function addCall(
  samples: Float32Array,
  start: number,
  duration: number,
  fromHz: number,
  toHz: number,
  gain: number,
) {
  const first = Math.floor(start * SAMPLE_RATE)
  const length = Math.min(Math.floor(duration * SAMPLE_RATE), samples.length - first)
  let phase = 0
  for (let index = 0; index < length; index++) {
    const progress = index / length
    const hertz = fromHz + (toHz - fromHz) * progress * (2 - progress)
    const envelope = Math.sin(Math.PI * progress) ** 2
    phase += (TAU * hertz) / SAMPLE_RATE
    samples[first + index] += (Math.sin(phase) + 0.14 * Math.sin(phase * 2)) * envelope * gain
  }
}

function addNote(
  samples: Float32Array,
  start: number,
  duration: number,
  midi: number,
  gain: number,
  partials: readonly HarmonicPartial[],
  attackSeconds: number,
) {
  const fundamental = 440 * 2 ** ((midi - 69) / 12)
  const first = Math.floor(start * SAMPLE_RATE)
  const length = Math.min(Math.floor(duration * SAMPLE_RATE), samples.length - first)
  for (const [ratio, level, decay] of partials) {
    const step = (TAU * fundamental * ratio) / SAMPLE_RATE
    if (step >= Math.PI) continue
    const decayStep = Math.exp(-decay / SAMPLE_RATE)
    let tail = level * gain
    for (let index = 0; index < length; index++) {
      const seconds = index / SAMPLE_RATE
      const attack = Math.min(1, seconds / attackSeconds)
      const release = Math.min(1, (length - index) / (SAMPLE_RATE * 0.35))
      samples[first + index] += Math.sin(index * step) * attack * release * tail
      tail *= decayStep
    }
  }
}

function layerCrickets(samples: Float32Array, gain: number) {
  for (let group = 0; group < 14; group++) {
    const start = 0.5 + group * 1.68 + Math.sin(group * 1.9) * 0.22
    const pitch = 4_300 + 350 * Math.sin(group * 0.9)
    for (let call = 0; call < 4; call++) {
      addCall(samples, start + call * 0.125, 0.072, pitch, pitch + 140, gain * (1 - call * 0.12))
    }
  }
}

function renderScene(id: SynthesizedSoundId, samples: Float32Array, seed: number, channel: number, seconds: number) {
  const noise = randomFrom(seed ^ Math.imul(channel + 1, 0x9e3779b1))
  const events = randomFrom(seed)
  const oceanSwell = (time: number) => 0.22 + 0.78 * (0.5 + 0.5 * Math.sin(time * TAU / 6)) ** 2
  const windSwell = (time: number) => 0.58 + 0.25 * Math.sin(time * TAU / 12) + 0.14 * Math.sin(time * TAU / 4.8)

  switch (id) {
    case 'ocean-waves':
      addNoise(samples, noise, 0.85, { lowPass: 660, swell: oceanSwell })
      addNoise(samples, noise, 0.42, { color: 'white', lowPass: 3_100, highPass: 310, swell: (time) => oceanSwell(time - 0.6) })
      break
    case 'gentle-rain':
      addNoise(samples, noise, 0.6, { lowPass: 2_100, highPass: 150 })
      addNoise(samples, noise, 0.24, { color: 'white', lowPass: 7_000, highPass: 1_050 })
      for (let drop = 0; drop < 94; drop++) {
        addRustle(samples, noise, events() * seconds, 0.016 + events() * 0.04, 0.12 + events() * 0.27, 3_300)
      }
      break
    case 'forest-night':
      addNoise(samples, noise, 0.36, { lowPass: 700, highPass: 80, swell: windSwell })
      addNoise(samples, noise, 0.13, { lowPass: 2_400, highPass: 440 })
      layerCrickets(samples, 0.035)
      for (const start of [4.2, 13.4, 19.1]) {
        addCall(samples, start, 0.33, 420, 370, 0.04)
        addCall(samples, start + 0.42, 0.45, 386, 310, 0.045)
      }
      break
    case 'flowing-river':
    case 'mountain-wind':
    case 'snowfall':
    case 'thunderstorm':
    case 'distant-waterfall':
    case 'soft-leaves':
      renderNatureScene(id, { samples, sampleRate: SAMPLE_RATE, seconds, channel, events, noise })
      break
    case 'whisper':
    case 'window-rain':
    case 'cafe-ambience':
      renderIndoorScene(id, { samples, sampleRate: SAMPLE_RATE, seconds, channel, events, noise })
      break
    case 'fireplace':
      addNoise(samples, noise, 0.38, { color: 'brown', lowPass: 180, swell: windSwell })
      addNoise(samples, noise, 0.14, { lowPass: 650 })
      for (let spark = 0; spark < 113; spark++) {
        addRustle(samples, noise, events() * seconds, 0.013 + events() * 0.13, 0.2 + events() ** 2 * 0.9, 850 + events() * 5_200)
      }
      break
    case 'crickets':
      addNoise(samples, noise, 0.12, { lowPass: 1_100, highPass: 150, swell: windSwell })
      layerCrickets(samples, 0.09)
      break
    case 'pink-noise':
      addNoise(samples, noise, 1, { color: 'pink', highPass: 21 })
      break
    case 'brown-noise':
      addNoise(samples, noise, 1, { color: 'brown', highPass: 24 })
      break
    case 'white-noise':
      addNoise(samples, noise, 1, { color: 'white' })
      break
    case 'soft-piano': {
      const piano = [[1, 1, 1.25], [2.002, 0.26, 1.8], [3.014, 0.1, 3], [4.043, 0.045, 4.2]] as const
      const notes = [
        [0.2, 48, 0.12], [0.3, 64, 0.14], [1.6, 67, 0.11], [3.4, 72, 0.12], [5.2, 69, 0.1],
        [6.3, 45, 0.13], [6.4, 64, 0.12], [8.1, 67, 0.1], [9.9, 71, 0.12], [11.1, 67, 0.09],
        [12.2, 41, 0.12], [12.35, 60, 0.14], [13.6, 69, 0.1], [15.2, 72, 0.11], [16.6, 64, 0.1],
        [18.35, 43, 0.13], [18.5, 62, 0.13], [19.9, 67, 0.12], [21.5, 65, 0.09], [22.7, 64, 0.08],
      ]
      for (const [start, note, gain] of notes) {
        addNote(samples, start, 3.6, note, gain, piano, 0.018)
        addNote(samples, start + 0.108 + channel * 0.017, 3.1, note, gain * 0.13, piano, 0.05)
      }
      break
    }
    case 'ambient-strings': {
      const strings = [[0.998, 0.45, 0.12], [1.002, 0.45, 0.12], [2, 0.19, 0.14], [3, 0.075, 0.19], [4, 0.04, 0.2]] as const
      const chords = [[45, 52, 57, 59, 64], [41, 53, 57, 60, 64], [48, 55, 59, 62, 67]]
      chords.forEach((chord, group) => {
        chord.forEach((note, voice) => {
          addNote(samples, group * 8 + voice * 0.18, 8.3, note, 0.038, strings, 2.4 + voice * 0.3)
        })
      })
      break
    }
    case 'morning-birds':
      addNoise(samples, noise, 0.22, { lowPass: 790, highPass: 125, swell: windSwell })
      for (let song = 0; song < 15; song++) {
        const start = song * 1.52 + events() * 0.65
        const pitch = 1_420 + events() * 1_340
        addCall(samples, start, 0.11, pitch, pitch * 1.46, 0.09)
        addCall(samples, start + 0.15, 0.15, pitch * 1.28, pitch * 0.82, 0.07)
        if (song % 3 === 0) addCall(samples, start + 0.355, 0.18, pitch * 0.9, pitch * 1.12, 0.05)
      }
      break
    case 'soft-wind-chimes': {
      const chimes = [[1, 1, 1.22], [2.42, 0.29, 1.6], [3.89, 0.12, 2.2], [5.53, 0.04, 3.2]] as const
      addNoise(samples, noise, 0.13, { lowPass: 570, highPass: 165, swell: windSwell })
      const strikes = [[1.1, 79], [1.8, 83], [4.6, 76], [7.8, 81], [8.3, 86], [12.7, 83], [14, 79], [16.3, 76], [17, 81], [21, 83], [21.9, 79]]
      for (const [start, note] of strikes) {
        addNote(samples, start, 3.6, note, 0.045 + events() * 0.055, chimes, 0.013)
      }
      break
    }
  }
}

export function renderSoundscape(id: SynthesizedSoundId, channel = 0) {
  const profile = SCENE_PROFILES[id]
  const seconds = profile?.seconds ?? DEFAULT_LOOP_SECONDS
  const loopSize = seconds * SAMPLE_RATE
  const overlap = OVERLAP_SECONDS * SAMPLE_RATE
  const rendered = new Float32Array(loopSize + overlap)
  renderScene(id, rendered, seedFor(id), channel, seconds)

  const samples = rendered.subarray(0, loopSize)
  let peak = 0
  let energy = 0
  for (let index = 0; index < samples.length; index++) {
    if (index < overlap) {
      const blend = (1 - Math.cos(Math.PI * index / overlap)) / 2
      samples[index] = rendered[loopSize + index] * (1 - blend) + samples[index] * blend
    }
    peak = Math.max(peak, Math.abs(samples[index]))
    energy += samples[index] ** 2
  }

  const rms = Math.sqrt(energy / samples.length)
  const scale = rms > 0 && peak > 0
    ? Math.min((profile?.peak ?? 0.72) / peak, (profile?.rms ?? 0.135) / rms)
    : 0
  for (let index = 0; index < samples.length; index++) samples[index] *= scale

  return { samples, sampleRate: SAMPLE_RATE }
}
