import { expect, type Page } from '@playwright/test'
import audioManifest from '../audio-manifest.json' with { type: 'json' }
import { openMixer, test } from './fixtures'

const readyRecordings = audioManifest.recordings.flatMap(({ id, status, file, playback }) =>
  status === 'ready' && file ? [{ id, file, playback }] : [])

function soundCard(page: Page, id: string) {
  return page.getByRole('article').filter({ has: page.locator(`.sound-card__art--${id}`) })
}

test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('luna.language', 'en'))
})

test('plays every packaged recording on demand through the native browser audio graph', async ({ page }) => {
  test.setTimeout(120_000)
  await page.addInitScript(() => {
    AudioBufferSourceNode.prototype.start = new Proxy(AudioBufferSourceNode.prototype.start, {
      apply(start, source: AudioBufferSourceNode, args) {
        const buffer = source.buffer
        if (buffer) {
          const channel = buffer.getChannelData(0)
          const step = Math.max(1, Math.floor(channel.length / 10_000))
          let peak = 0
          for (let frame = 0; frame < channel.length; frame += step) peak = Math.max(peak, Math.abs(channel[frame]))
          Reflect.set(window, 'lunaRecordingStart', { duration: buffer.duration, loop: source.loop, peak })
        }
        return Reflect.apply(start, source, args)
      },
    })
  })

  const requests: string[] = []
  page.on('request', (request) => {
    const path = new URL(request.url()).pathname
    if (path.startsWith('/audio/')) requests.push(path)
  })
  await page.goto('/sounds')
  await expect(page.getByRole('article').first()).toBeVisible()
  expect(requests).toEqual([])

  for (const { id, file, playback } of readyRecordings) {
    const card = soundCard(page, id)
    await expect(card.getByText('Field recording', { exact: true })).toBeVisible()
    const fetchClip = page.waitForResponse((response) => new URL(response.url()).pathname === `/${file}`)
    await card.getByRole('button', { name: /^Add .+ to mixer$/ }).click()
    expect((await fetchClip).status()).toBe(200)
    await expect(card).toHaveClass(/sound-card--playing/)
    const start = await page.evaluate(() => Reflect.get(window, 'lunaRecordingStart') as {
      duration: number
      loop: boolean
      peak: number
    })
    expect(start.duration, id).toBeGreaterThan(id === 'thunderstorm' ? 260 : 1)
    expect(start.peak, id).toBeGreaterThan(0.001)
    expect(start.loop, id).toBe(playback === 'loop')
    await card.getByRole('button', { name: /^Remove .+ from mixer$/ }).click()
    await expect(card).not.toHaveClass(/sound-card--playing/)
  }
  expect(requests).toEqual(readyRecordings.map(({ file }) => `/${file}`))
})

test('plays the retained Strong Wind preset and mixes another recording independently', async ({ page }) => {
  await page.goto('/sounds')
  await page.getByRole('button', { name: 'Play Strong Wind Experience', exact: true }).click()
  const wind = soundCard(page, 'mountain-wind')
  const rain = soundCard(page, 'window-rain')
  await expect(page.locator('.sound-card__art--whistling-gusts')).toHaveCount(0)
  await rain.getByRole('button', { name: /^Add .+ to mixer$/ }).click()
  await expect(wind).toHaveClass(/sound-card--playing/)
  await expect(rain).toHaveClass(/sound-card--playing/)

  const windVolume = wind.getByRole('slider')
  const rainVolume = rain.getByRole('slider')
  const previousWind = Number(await windVolume.inputValue())
  const previousGusts = await rainVolume.inputValue()
  await windVolume.press('ArrowLeft')
  expect(Number(await windVolume.inputValue())).toBeLessThan(previousWind)
  await expect(rainVolume).toHaveValue(previousGusts)

  const mixer = await openMixer(page)
  await mixer.getByRole('button', { name: 'Pause Gentle Window Rain', exact: true }).click()
  await expect(wind).toHaveClass(/sound-card--playing/)
  await expect(rain).not.toHaveClass(/sound-card--playing/)
  await mixer.getByRole('button', { name: 'Play Gentle Window Rain', exact: true }).click()
  await expect(rain).toHaveClass(/sound-card--playing/)
})

test('starts the thunder excerpt only after the active mix has faded', async ({ page }) => {
  await page.addInitScript(() => {
    const getEvents = () => (Reflect.get(window, 'lunaAudioEvents') as number[][])
    Reflect.set(window, 'lunaAudioEvents', [])
    const start = AudioBufferSourceNode.prototype.start
    const stop = AudioBufferSourceNode.prototype.stop
    AudioBufferSourceNode.prototype.start = function (when = 0, offset = 0) {
      getEvents().push([1, when, offset, this.buffer?.duration ?? 0])
      return start.call(this, when, offset)
    }
    AudioBufferSourceNode.prototype.stop = function (when = 0) {
      getEvents().push([0, when, 0, this.buffer?.duration ?? 0])
      return stop.call(this, when)
    }
  })
  await page.goto('/sounds')
  await page.getByRole('button', { name: 'Play Strong Wind Experience', exact: true }).click()
  const wind = soundCard(page, 'mountain-wind')
  await expect(wind).toHaveClass(/sound-card--playing/)
  const thunder = soundCard(page, 'thunderstorm')
  await thunder.getByRole('button', { name: /^Preview / }).click()
  await expect(thunder.getByRole('button', { name: /^Stop preview/ })).toBeVisible()
  await expect.poll(() => page.evaluate(() => (Reflect.get(window, 'lunaAudioEvents') as number[][])
    .filter((event) => event[3] > 260).length)).toBe(2)
  const events = await page.evaluate(() => Reflect.get(window, 'lunaAudioEvents') as number[][])
  const windStop = events.find(([action, , , length]) => action === 0 && length > 79 && length < 81)!
  const [thunderStart, thunderStop] = events.filter((event) => event[3] > 260)
  expect(thunderStart[2]).toBe(20)
  expect(thunderStart[1]).toBeGreaterThanOrEqual(windStop[1])
  expect(thunderStop[1] - thunderStart[1]).toBeCloseTo(36)
  await thunder.getByRole('button', { name: /^Stop preview/ }).click()
  await expect(wind).not.toHaveClass(/sound-card--playing/)
})

test('keeps a four-track mix below clipping at full master volume', async ({ page }) => {
  await page.addInitScript(() => {
    const connect = AudioNode.prototype.connect
    AudioNode.prototype.connect = new Proxy(connect, {
      apply(original, from: AudioNode, args) {
        if (args[0] instanceof AudioDestinationNode) {
          const meter = from.context.createAnalyser()
          meter.fftSize = 2048
          Reflect.apply(original, from, [meter])
          Reflect.set(window, 'lunaOutputMeter', meter)
        }
        return Reflect.apply(original, from, args)
      },
    })
  })
  await page.goto('/sounds')
  for (const id of ['mountain-wind', 'thunderstorm', 'white-noise', 'soft-piano']) {
    const card = soundCard(page, id)
    await card.getByRole('button', { name: /^Add .+ to mixer$/ }).click()
    await expect(card).toHaveClass(/sound-card--playing/)
    await card.getByRole('slider').press('End')
  }
  const mixer = await openMixer(page)
  const master = mixer.getByRole('slider', { name: 'Master volume', exact: true })
  await master.press('End')
  await expect(master).toHaveValue('100')
  const peak = await page.evaluate(async () => {
    const meter = Reflect.get(window, 'lunaOutputMeter') as AnalyserNode
    const samples = new Float32Array(meter.fftSize)
    let maximum = 0
    for (let frame = 0; frame < 60; ++frame) {
      await new Promise<void>(resolve => requestAnimationFrame(() => resolve()))
      meter.getFloatTimeDomainData(samples)
      for (const value of samples) maximum = Math.max(maximum, Math.abs(value))
    }
    return maximum
  })
  expect(peak).toBeGreaterThan(0.015)
  expect(peak).toBeLessThan(0.99)
  await master.press('Home')
  await expect.poll(() => page.evaluate(() => {
    const meter = Reflect.get(window, 'lunaOutputMeter') as AnalyserNode
    const samples = new Float32Array(meter.fftSize)
    meter.getFloatTimeDomainData(samples)
    return Math.max(...samples.map(Math.abs))
  })).toBeLessThan(0.005)
})
