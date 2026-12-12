import { addBand, TAU, type SceneRender } from './sceneDsp'

export type IndoorSceneId = 'window-rain' | 'cafe-ambience' | 'whisper'

type RingMode = readonly [hertz: number, gain: number, decaySeconds: number]
type Vowel = readonly [firstFormant: number, secondFormant: number]

const VOWELS: readonly Vowel[] = [
  [340, 960], [430, 1_130], [365, 1_510], [570, 1_380], [620, 1_660], [460, 1_790],
]

function stereoGain(channel: number, position: number) {
  return channel === 0 ? 1 - position * 0.33 : 1 + position * 0.33
}

function addRoomAir(
  scene: SceneRender,
  start: number,
  duration: number,
  gain: number,
  lowPass: number,
  highPass: number,
  edgeFade = 0,
) {
  const envelope = edgeFade
    ? (time: number) => Math.max(0, Math.min(1, time / edgeFade, (duration - time) / edgeFade))
    : undefined
  addBand(scene, { start, duration, gain, lowPass, highPass, envelope })
}

function addStrike(
  { samples, sampleRate }: SceneRender,
  start: number,
  duration: number,
  gain: number,
  modes: readonly RingMode[],
) {
  const first = Math.floor(start * sampleRate)
  const frames = Math.min(Math.floor(duration * sampleRate), samples.length - first)
  const attackFrames = 0.0024 * sampleRate
  const releaseFrames = 0.016 * sampleRate

  for (const [hertz, amount, decay] of modes) {
    // Each plate or cup mode rings down after contact instead of looping a pitched sample.
    const angle = TAU * hertz / sampleRate
    const radius = Math.exp(-1 / (sampleRate * decay))
    const coefficient = 2 * Math.cos(angle) * radius
    const radiusSquared = radius * radius
    let previous = -Math.sin(angle) / radius
    let current = 0

    for (let frame = 0; frame < frames; frame++) {
      const next = coefficient * current - radiusSquared * previous
      previous = current
      current = next
      const shape = Math.min(1, frame / attackFrames, (frames - frame) / releaseFrames)
      samples[first + frame] += next * amount * gain * shape
    }
  }
}

function renderWindowRain(scene: SceneRender) {
  const { events, seconds, samples, sampleRate, channel } = scene
  addRoomAir(scene, 0, samples.length / sampleRate, 0.13, 520, 110)

  for (let start = 0.035; start < seconds + 0.6;) {
    const shower = 0.77 + 0.18 * Math.sin(start * TAU / 9.4) + 0.12 * Math.sin(start * TAU / 5.6 + 0.7)
    const position = events() * 2 - 1
    const size = events()
    const localHertz = 580 + 560 * (1 - size) + 115 * position
    const level = stereoGain(channel, position) * (0.018 + size * size * 0.075) * shower
    addStrike(scene, start, 0.17, level, [
      [330 + 42 * position, 0.24, 0.032],
      [localHertz, 0.67, 0.015 + size * 0.021],
      [localHertz * 1.87 + 105, 0.16, 0.010],
    ])
    addRoomAir(scene, start, 0.019, level * 0.42, 2_480, 490, 0.006)
    start += (0.010 + events() ** 1.25 * 0.12) / shower
  }

  // Larger beads gather on the sill and fall through in tiny, uneven clusters.
  for (let start = 1.6 + events() * 1.6; start < seconds - 0.4; start += 2.8 + events() * 3.7) {
    const position = events() * 2 - 1
    const pitch = 410 + 100 * events()
    const level = stereoGain(channel, position) * (0.058 + 0.032 * events())
    addStrike(scene, start, 0.22, level, [[225, 0.49, 0.047], [pitch, 0.87, 0.029], [pitch * 2.23, 0.23, 0.015]])
    addStrike(scene, start + 0.11 + events() * 0.05, 0.17, level * 0.52, [[pitch * 1.22, 0.79, 0.020], [1_640, 0.30, 0.010]])
  }
}

interface BreathOptions {
  start: number
  duration: number
  gain: number
  from: Vowel
  to: Vowel
  pitch?: number
}

function addSyllable(
  { samples, sampleRate, channel, noise }: SceneRender,
  { start, duration, gain, from, to, pitch }: BreathOptions,
) {
  const first = Math.floor(start * sampleRate)
  const frames = Math.min(Math.floor(duration * sampleRate), samples.length - first)
  const airRate = 1 - Math.exp((-TAU * (pitch ? 950 : 1_800)) / sampleRate)
  const roomRate = 1 - Math.exp((-TAU * 950) / sampleRate)
  const breathHighPass = 1 - Math.exp((-TAU * 48) / sampleRate)
  const roomDelay = Math.floor(sampleRate * (channel === 0 ? 0.033 : 0.047))
  const frequencies = [from[0], from[1], pitch ? 1_910 : 2_160]
  const changes = [to[0] - from[0], to[1] - from[1], -90]
  const radii = [105, 155, 260].map((width) => Math.exp((-Math.PI * width) / sampleRate))
  const squaredRadii = radii.map((radius) => radius * radius)
  const weights = pitch ? [0.77, 0.31, 0.035] : [0.59, 0.43, 0.073]
  const coefficients = [0, 0, 0]
  const inputs = [0, 0, 0]
  const previous = [0, 0, 0]
  const current = [0, 0, 0]
  let air = 0
  let breathFloor = 0
  let room = 0
  let phase = 0
  let pitchStep = (pitch ?? 0) / sampleRate

  for (let frame = 0; frame < frames; frame++) {
    const progress = frame / frames
    if (frame % 32 === 0) {
      const glide = progress * progress * (3 - 2 * progress)
      for (let formant = 0; formant < frequencies.length; formant++) {
        const angle = (frequencies[formant] + changes[formant] * glide) * TAU / sampleRate
        coefficients[formant] = 2 * Math.cos(angle) * radii[formant]
        inputs[formant] = 2 * (1 - radii[formant]) * Math.sin(angle)
      }
      if (pitch) pitchStep = pitch * (0.94 + 0.15 * Math.sin(Math.PI * glide)) / sampleRate
    }

    air += airRate * (noise() * 2 - 1 - air)
    let breath = air
    if (pitch) {
      phase += pitchStep
      if (phase >= 1) phase -= 1
      const closure = Math.max(0, 1 - Math.abs(phase - 0.34) / 0.3)
      breath = closure * closure * 0.82 + air * 0.20
    }

    breathFloor += breathHighPass * (breath - breathFloor)
    breath -= breathFloor

    let vowel = 0
    for (let formant = 0; formant < frequencies.length; formant++) {
      const next = inputs[formant] * breath + coefficients[formant] * current[formant] - squaredRadii[formant] * previous[formant]
      previous[formant] = current[formant]
      current[formant] = next
      vowel += next * weights[formant]
    }

    const shape = Math.min(progress * 7.3, (1 - progress) * 4.9, 1)
    const spoken = vowel * gain * shape * shape
    const index = first + frame
    samples[index] += spoken
    room += roomRate * (spoken - room)
    if (index + roomDelay < samples.length) samples[index + roomDelay] += room * 0.23
  }
}

function renderWhisper(scene: SceneRender) {
  const { events, seconds, channel } = scene
  for (let start = 0.83 + events() * 0.3; start < seconds - 1.9;) {
    const position = (events() - 0.5) * 1.7
    const proximity = stereoGain(channel, position) * (0.69 + 0.25 * events())
    const syllables = events() > 0.54 ? 3 : 2
    let time = start
    for (let index = 0; index < syllables; index++) {
      const duration = 0.21 + events() * 0.21
      const from = VOWELS[Math.floor(events() * VOWELS.length)]
      const to = VOWELS[Math.floor(events() * VOWELS.length)]
      addSyllable(scene, { start: time, duration, gain: proximity * (0.47 + events() * 0.29), from, to })
      time += duration + 0.07 + events() * 0.06
    }
    addRoomAir(scene, time - 0.03, 0.31 + events() * 0.24, proximity * 0.10, 820, 180, 0.15)
    start = time + 4.1 + events() * 3.2
  }
}

function renderCafeAmbience(scene: SceneRender) {
  const { events, seconds, channel, samples, sampleRate } = scene
  addRoomAir(scene, 0, samples.length / sampleRate, 0.11, 170, 42)

  // Separate, muffled tables exchange short vowel gestures without intelligible words.
  for (const [position, basePitch, distance] of [[-0.83, 114, 0.54], [0.63, 168, 0.44], [0.1, 132, 0.29]]) {
    for (let start = 0.28 + events() * 1.7; start < seconds + 0.4;) {
      const turn = 2 + Math.floor(events() * 4)
      const pitch = basePitch * (0.87 + 0.24 * events())
      const level = stereoGain(channel, position) * distance * (0.46 + events() * 0.43)
      for (let part = 0; part < turn; part++) {
        const duration = 0.13 + events() * 0.20
        const from = VOWELS[Math.floor(events() * VOWELS.length)]
        const to = VOWELS[Math.floor(events() * VOWELS.length)]
        addSyllable(scene, {
          start, duration, from, to,
          gain: level * (0.58 + events() * 0.42),
          pitch: pitch * (0.91 + events() * 0.18),
        })
        start += duration + 0.022 + events() * 0.12
      }
      start += 0.56 + events() * 2.13
    }
  }

  // Cups and teaspoons combine a soft contact sound with short ceramic resonances.
  for (let start = 1.1 + events() * 0.8; start < seconds - 0.4; start += 1.1 + events() * 2.95) {
    const position = events() * 2 - 1
    const pitch = 1_030 + 430 * events()
    const impact = (0.035 + events() * 0.051) * stereoGain(channel, position)
    addStrike(scene, start, 0.22, impact, [
      [468, 0.30, 0.026], [pitch, 0.58, 0.048], [pitch * 1.63, 0.13, 0.055], [pitch * 2.54, 0.075, 0.028],
    ])
    if (events() > 0.32) {
      addStrike(scene, start + 0.085 + events() * 0.11, 0.13, impact * 0.47, [
        [660, 0.42, 0.021], [pitch * 1.31, 0.56, 0.027], [pitch * 2.81, 0.08, 0.018],
      ])
    }
  }

  for (let start = 3.75 + events() * 1.4; start < seconds - 1.7; start += 5.7 + events() * 3.9) {
    const level = stereoGain(channel, 0.42) * (0.052 + events() * 0.033)
    addRoomAir(scene, start, 0.62 + events() * 0.78, level, 1_450, 280, 0.24)
  }
}

export function renderIndoorScene(id: IndoorSceneId, scene: SceneRender): void {
  switch (id) {
    case 'window-rain': renderWindowRain(scene); break
    case 'cafe-ambience': renderCafeAmbience(scene); break
    case 'whisper': renderWhisper(scene); break
  }
}
