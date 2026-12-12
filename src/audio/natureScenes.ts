import { addBand, addBubble, spatialGain, swell, TAU, type SceneRender } from './sceneDsp'

export type NatureSceneId = 'flowing-river' | 'mountain-wind' | 'snowfall' | 'thunderstorm' | 'distant-waterfall' | 'soft-leaves'

function flowingRiver(scene: SceneRender) {
  const { events, seconds, channel } = scene
  const flow = (time: number) => 0.55 + 0.22 * Math.sin(TAU * time / 2.85)
    + 0.13 * Math.sin(TAU * time / 5.3 + 0.8) + 0.09 * Math.sin(TAU * time / 0.74 + 1.5)
  addBand(scene, { highPass: 120, lowPass: 1_180, gain: 0.41, envelope: flow })
  addBand(scene, {
    highPass: 540, lowPass: 2_100, gain: 0.19,
    envelope: (time) => flow(time + 0.13) * (0.62 + 0.38 * Math.sin(TAU * time / 0.205) ** 2),
  })

  // Small air bubbles and larger eddies have different frequencies and lifetimes.
  for (let start = 0.04; start < seconds; start += 0.034 + events() ** 1.6 * 0.185) {
    const large = events() < 0.21
    const pan = events() * 2 - 1
    const frequency = large ? 300 + events() * 330 : 670 + events() * 930
    const duration = large ? 0.064 + events() * 0.072 : 0.019 + events() * 0.055
    addBubble(scene, {
      start: start + channel * (0.002 + pan * 0.001),
      frequency,
      duration,
      lift: 0.07 + events() * 0.32,
      gain: flow(start) * spatialGain(channel, pan) * (0.045 + events() * 0.13),
    })
  }
}

function leafBrush(scene: SceneRender, start: number, duration: number, gain: number) {
  const { events, channel } = scene
  const pan = events() * 2 - 1
  for (let offset = 0; offset < duration; offset += 0.025 + events() * 0.071) {
    const highPass = 280 + events() * 740
    const length = 0.041 + events() * 0.084
    const strum = 0.32 + 0.68 * swell(offset, -0.05, duration + 0.1)
    addBand(scene, {
      start: start + offset + channel * (0.006 + pan * 0.004),
      duration: length,
      highPass,
      lowPass: highPass + 400 + events() * 680,
      gain: gain * strum * spatialGain(channel, pan) * (0.4 + events() * 0.6),
      envelope: (time) => Math.sin(Math.PI * time / length) ** 2,
    })
  }
}

function mountainWind(scene: SceneRender) {
  const { events, channel, seconds } = scene
  const gusts: { start: number; duration: number; intensity: number; pan: number }[] = []
  for (let start = -1.3; start < seconds; start += 3.0 + events() * 4.8) {
    gusts.push({ start, duration: 3.8 + events() * 4.0, intensity: 0.45 + events() * 0.6, pan: events() * 2 - 1 })
  }
  const ridge = (time: number) => gusts.reduce(
    (level, gust) => level + swell(time, gust.start, gust.duration) * gust.intensity * spatialGain(channel, gust.pan),
    0.12,
  )
  addBand(scene, { highPass: 33, lowPass: 250, gain: 1.45, envelope: ridge })
  addBand(scene, {
    highPass: 112, lowPass: 550, gain: 0.31,
    envelope: (time) => ridge(time + channel * 0.28 + 0.7),
  })
  for (const gust of gusts) {
    if (gust.start < 0) continue
    leafBrush(scene, gust.start + 0.75 + events() * 1.6, 0.24 + events() * 0.41, 0.12)
  }
}

function snowfall(scene: SceneRender) {
  const { events, channel, seconds } = scene
  addBand(scene, {
    highPass: 68, lowPass: 215, gain: 0.11,
    envelope: (time) => 0.48 + 0.26 * Math.sin(TAU * time / 11.3) ** 2,
  })

  // Passing curtains of low, diffuse air have no per-flake ticks or sharp transients.
  for (let start = 0.15; start < seconds; start += 1.6 + events() * 2.7) {
    const duration = 0.65 + events() * 1.65
    const pan = events() * 2 - 1
    addBand(scene, {
      start: start + channel * (0.033 + pan * 0.026),
      duration,
      highPass: 130 + events() * 60,
      lowPass: 370 + events() * 260,
      gain: (0.035 + events() * 0.056) * spatialGain(channel, pan),
      envelope: (time) => Math.sin(Math.PI * time / duration) ** 2,
    })
  }
}

function thunderstorm(scene: SceneRender) {
  const { events, seconds, channel } = scene
  addBand(scene, { highPass: 260, lowPass: 2_710, gain: 0.17 })
  addBand(scene, {
    highPass: 680, lowPass: 3_300, gain: 0.061,
    envelope: (time) => 0.73 + 0.17 * Math.sin(TAU * time / 8.1) + 0.1 * Math.sin(TAU * time / 0.74),
  })

  // Distance changes between the four or five rolls. High-frequency onset is weaker on the most distant roll.
  for (let time = 1.6 + events() * 1.2; time < seconds - 3.7; time += 6.4 + events() * 8.1) {
    const distance = 0.2 + events() * 0.8
    const strength = 3.9 + events() * 2.6
    const pan = events() * 2 - 1
    const duration = 3.2 + distance * 2.5 + events()
    const attackTime = 0.19 + distance * 0.31
    const rumble = (elapsed: number) => {
      const on = Math.min(1, elapsed / attackTime)
      const end = Math.min(1, (duration - elapsed) / 0.45)
      const mod = 0.68 + 0.16 * Math.sin(TAU * elapsed / 0.74) + 0.14 * Math.cos(TAU * elapsed / 1.26)
      return Math.max(0, on * end) * Math.exp(-2.7 * elapsed / duration) * mod
    }
    addBand(scene, {
      start: time + channel * (0.025 + pan * 0.014),
      duration,
      highPass: 24,
      lowPass: 110 + (1 - distance) * 110,
      gain: strength * spatialGain(channel, pan),
      envelope: rumble,
    })
    addBand(scene, {
      start: time + channel * 0.018 + 0.13,
      duration: 0.88,
      highPass: 85,
      lowPass: 260 + (1 - distance) * 150,
      gain: (1 - distance * 0.7) * 0.83,
      envelope: (elapsed) => swell(elapsed, 0, 0.88),
    })
    const reflected = duration * 0.81
    addBand(scene, {
      start: time + 0.57 + distance * 0.63 + channel * (0.06 - pan * 0.037),
      duration: reflected,
      highPass: 26,
      lowPass: 95,
      gain: strength * 0.5 * spatialGain(channel, -pan),
      envelope: (elapsed) => swell(elapsed, -0.25, reflected + 0.25) * Math.exp(-elapsed / 1.8),
    })
  }
}

function distantWaterfall(scene: SceneRender) {
  const { events, seconds, channel } = scene
  const plume = (time: number) => 0.82 + 0.08 * Math.sin(TAU * time / 7.7)
    + 0.064 * Math.cos(TAU * time / 2.87 + channel * 0.4) + 0.03 * Math.sin(TAU * time / 0.35)
  addBand(scene, { highPass: 57, lowPass: 440, gain: 1.11, envelope: plume })
  addBand(scene, { highPass: 210, lowPass: 1_100, gain: 0.51, envelope: plume })
  addBand(scene, {
    highPass: 500, lowPass: 1_820, gain: 0.15,
    envelope: (time) => plume(time + 0.35),
  })
  for (let start = 0.13; start < seconds; start += 0.12 + events() * 0.28) {
    const pan = events() * 2 - 1
    addBubble(scene, {
      start: start + 0.009 * channel,
      duration: 0.06 + events() * 0.08,
      frequency: 200 + events() * 240,
      lift: 0.04 + events() * 0.19,
      gain: 0.04 * (0.55 + events() * 0.45) * spatialGain(channel, pan),
    })
  }
}

function softLeaves(scene: SceneRender) {
  const { events, seconds } = scene
  addBand(scene, { highPass: 90, lowPass: 510, gain: 0.035 })
  for (let start = 0.43; start < seconds; start += 1.35 + events() * 2.15) {
    leafBrush(scene, start, 0.25 + events() * 0.8, 0.44 + events() * 0.35)
  }
}

const NATURE_SCENES = {
  'flowing-river': flowingRiver,
  'mountain-wind': mountainWind,
  snowfall,
  thunderstorm,
  'distant-waterfall': distantWaterfall,
  'soft-leaves': softLeaves,
}

export function renderNatureScene(id: NatureSceneId, scene: SceneRender) {
  NATURE_SCENES[id](scene)
}
