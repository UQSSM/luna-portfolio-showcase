export type Random = () => number

export interface SceneRender {
  samples: Float32Array
  sampleRate: number
  seconds: number
  channel: number
  events: Random
  noise: Random
}

export const TAU = Math.PI * 2

export function spatialGain(channel: number, pan: number) {
  return 0.86 + (channel === 0 ? -pan : pan) * 0.14
}

export function swell(time: number, start: number, duration: number) {
  const phase = (time - start) / duration
  return phase > 0 && phase < 1 ? Math.sin(Math.PI * phase) ** 2 : 0
}

interface BandOptions {
  start?: number
  duration?: number
  lowPass: number
  highPass: number
  gain: number
  envelope?: (time: number) => number
}

export function addBand(scene: SceneRender, {
  start = 0, duration, lowPass, highPass, gain, envelope,
}: BandOptions) {
  const { samples, noise, sampleRate } = scene
  const first = Math.round(start * sampleRate)
  const frames = Math.min(samples.length - first, duration === undefined ? samples.length : Math.round(duration * sampleRate))
  const upperRate = 1 - Math.exp(-TAU * lowPass / sampleRate)
  const lowerRate = 1 - Math.exp(-TAU * highPass / sampleRate)
  let low = 0
  let high = 0
  let smoothed = 0
  let level = gain
  let step = 0
  const block = 24

  for (let index = 0; index < frames; index++) {
    const excitation = noise() * 2 - 1
    low += lowerRate * (excitation - low)
    high += upperRate * (excitation - low - high)
    smoothed += upperRate * (high - smoothed)

    if (envelope && index % block === 0) {
      level = envelope(index / sampleRate) * gain
      const next = envelope(Math.min(frames, index + block) / sampleRate) * gain
      step = (next - level) / block
    }
    samples[first + index] += smoothed * level
    level += step
  }
}

interface BubbleOptions {
  start: number
  duration: number
  frequency: number
  lift: number
  gain: number
}

export function addBubble(scene: SceneRender, { start, duration, frequency, lift, gain }: BubbleOptions) {
  const { samples, sampleRate } = scene
  const first = Math.round(start * sampleRate)
  const size = Math.round(duration * sampleRate)
  const frames = Math.min(size, samples.length - first)
  const attackFrames = Math.min(size / 4, sampleRate * 0.003)
  const releaseFrames = Math.min(size / 4, sampleRate * 0.008)
  let phase = 0
  let energy = gain
  const decay = Math.exp(-4 / size)

  for (let index = 0; index < frames; index++) {
    const progress = index / size
    const gate = Math.min(1, index / attackFrames, (size - index) / releaseFrames)
    const pitch = frequency * (1 + lift * progress * (2 - progress))
    phase += TAU * pitch / sampleRate
    samples[first + index] += (Math.sin(phase) + 0.12 * Math.sin(phase * 1.618)) * gate * energy
    energy *= decay
  }
}
