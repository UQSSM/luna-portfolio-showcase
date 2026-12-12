import type { WeatherBackground, WeatherCondition } from '../weather'

const sceneArt = {
  day: {
    clear: 'hero-day.webp', clouds: 'hero-cloud.webp', rain: 'hero-rain.webp',
    snow: 'hero-snow.webp', fog: 'sounds-focus.webp',
  },
  evening: {
    clear: 'hero-day.webp', clouds: 'hero-cloud.webp', rain: 'hero-rain.webp',
    snow: 'hero-snow.webp', fog: 'sounds-focus.webp',
  },
  night: {
    clear: 'hero.webp', clouds: 'sounds-focus.webp', rain: 'sounds-rain.webp',
    snow: 'sounds-sleep.webp', fog: 'sounds-focus.webp',
  },
} as const

const skyFor: Record<WeatherCondition, keyof typeof sceneArt.day> = {
  clear: 'clear', 'partly-cloudy': 'clouds', overcast: 'clouds', rain: 'rain', snow: 'snow', fog: 'fog',
}

export function homeScene({ condition, phase }: WeatherBackground) {
  const light = phase === 'morning' ? 'day' : phase
  const sky = condition ? skyFor[condition] : 'clear'
  return { name: `${light}-${sky}`, art: sceneArt[light][sky] }
}
