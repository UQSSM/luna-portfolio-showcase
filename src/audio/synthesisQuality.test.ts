import { beforeAll, describe, expect, it } from 'vitest'
import { type SoundId } from './catalog'
import { renderSoundscape } from './synthesis'

const designedScenes = [
  'flowing-river', 'mountain-wind', 'snowfall', 'thunderstorm',
  'whisper', 'window-rain', 'distant-waterfall', 'cafe-ambience', 'soft-leaves',
] as const satisfies readonly SoundId[]

function measure(samples: Float32Array, sampleRate: number) {
  // One-pole energy proxies distinguish deep pressure from upper-band hiss.
  const lowRate = 1 - Math.exp(-2 * Math.PI * 140 / sampleRate)
  const highRate = 1 - Math.exp(-2 * Math.PI * 1_600 / sampleRate)
  const windowFrames = sampleRate / 2
  const windows: { rms: number; bass: number }[] = []
  let power = 0
  let bassPower = 0
  let highPower = 0
  let steps = 0
  let peak = 0
  let lowPass = 0
  let midPass = 0
  let windowPower = 0
  let windowBass = 0
  let previous = samples[0]

  for (let index = 0; index < samples.length; index++) {
    const sample = samples[index]
    lowPass += lowRate * (sample - lowPass)
    midPass += highRate * (sample - midPass)
    peak = Math.max(peak, Math.abs(sample))
    power += sample * sample
    bassPower += lowPass * lowPass
    highPower += (sample - midPass) ** 2
    steps += (sample - previous) ** 2
    previous = sample
    windowPower += sample * sample
    windowBass += lowPass * lowPass
    if ((index + 1) % windowFrames === 0) {
      windows.push({ rms: Math.sqrt(windowPower / windowFrames), bass: Math.sqrt(windowBass / windowFrames) })
      windowPower = 0
      windowBass = 0
    }
  }

  const orderedRms = windows.map(({ rms }) => rms).sort((first, second) => first - second)
  return {
    rms: Math.sqrt(power / samples.length),
    peak,
    bassRatio: bassPower / power,
    upperRatio: highPower / power,
    quietRms: orderedRms[Math.floor(windows.length * 0.1)],
    loudRms: orderedRms[Math.floor(windows.length * 0.9)],
    seam: Math.abs(samples[0] - previous) / Math.sqrt(steps / samples.length),
    windows,
  }
}

const measurements = new Map<SoundId, ReturnType<typeof measure>>()
const stereoMetrics: ReturnType<typeof measure>[] = []

function metrics(id: SoundId) {
  const measurement = measurements.get(id)
  if (!measurement) throw new Error('Missing synthesis measurements for ' + id)
  return measurement
}

describe('environmental sound design', () => {
  beforeAll(() => {
    for (const id of designedScenes) {
      const left = renderSoundscape(id)
      const right = renderSoundscape(id, 1)
      const leftMetrics = measure(left.samples, left.sampleRate)
      measurements.set(id, leftMetrics)
      stereoMetrics.push(leftMetrics, measure(right.samples, right.sampleRate))
    }
  }, 20_000)

  it('produces audible, bounded stereo loops, with joins comparable to adjacent samples', () => {
    for (const { peak, rms, seam } of stereoMetrics) {
      expect(Number.isFinite(rms)).toBe(true)
      expect(rms).toBeGreaterThan(0.015)
      expect(peak).toBeLessThanOrEqual(0.721)
      expect(seam).toBeLessThan(4)
    }
  })

  it('keeps the river in motion, the ridge wind bass-led and the falling snow quiet', () => {
    const river = metrics('flowing-river')
    const wind = metrics('mountain-wind')
    const snow = metrics('snowfall')
    const waterfall = metrics('distant-waterfall')
    expect(river.loudRms / river.quietRms).toBeGreaterThan(2)
    expect(river.upperRatio).toBeGreaterThan(wind.upperRatio * 4)
    expect(wind.bassRatio).toBeGreaterThan(0.4)
    expect(wind.loudRms / wind.quietRms).toBeGreaterThan(4)
    expect(snow.rms).toBeLessThan(river.rms / 3)
    expect(snow.upperRatio).toBeLessThan(0.035)
    expect(waterfall.bassRatio).toBeGreaterThan(river.bassRatio * 2)
    expect(waterfall.loudRms / waterfall.quietRms).toBeLessThan(1.6)
  })

  it('places distinct low thunder rolls at irregular intervals over sustained rain', () => {
    const thunder = metrics('thunderstorm')
    const rollStarts = thunder.windows.flatMap(({ bass }, index) =>
      bass > 0.07 && (thunder.windows[index - 1]?.bass ?? 0) <= 0.07 ? [index / 2] : [])
    const intervals = rollStarts.slice(1).map((seconds, index) => seconds - rollStarts[index])
    expect(rollStarts.length).toBeGreaterThanOrEqual(3)
    expect(Math.max(...intervals) - Math.min(...intervals)).toBeGreaterThan(1)
    expect(thunder.quietRms).toBeGreaterThan(0.035)
    expect(thunder.bassRatio).toBeGreaterThan(0.3)
    expect(thunder.loudRms / thunder.quietRms).toBeGreaterThan(2)
  })

  it('preserves quiet gaps between whispers and gives the other indoor and foliage scenes distinct envelopes', () => {
    const whisper = metrics('whisper')
    const glass = metrics('window-rain')
    const cafe = metrics('cafe-ambience')
    const leaves = metrics('soft-leaves')
    const quietWhisper = whisper.windows.filter(({ rms }) => rms < 0.003).length / whisper.windows.length

    expect(quietWhisper).toBeGreaterThan(0.6)
    expect(whisper.loudRms).toBeGreaterThan(0.035)
    expect(whisper.upperRatio).toBeLessThan(0.15)
    expect(glass.quietRms).toBeGreaterThan(0.045)
    expect(glass.upperRatio).toBeLessThan(0.12)
    expect(cafe.bassRatio).toBeGreaterThan(glass.bassRatio)
    expect(leaves.loudRms / leaves.quietRms).toBeGreaterThan(4)
  })
})
