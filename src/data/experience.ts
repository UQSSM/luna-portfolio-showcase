export const EXPERIENCE_STORAGE_KEY = 'luna.experience.v1'

export type ExperienceMode = 'personal' | 'demo'
type Experience = { choice: ExperienceMode; mode: ExperienceMode }

function isExperienceMode(value: unknown): value is ExperienceMode {
  return value === 'personal' || value === 'demo'
}

export function readExperience(): Experience | null {
  try {
    const stored = window.localStorage.getItem(EXPERIENCE_STORAGE_KEY)
    if (!stored) return null

    const value: unknown = JSON.parse(stored)
    if (value && typeof value === 'object' && 'choice' in value && 'mode' in value
      && isExperienceMode(value.choice) && isExperienceMode(value.mode)) {
      return { choice: value.choice, mode: value.mode }
    }
  } catch {
    // A blocked store or damaged value still permits a choice for this visit.
  }
  return null
}

export function saveExperience(experience: Experience) {
  try {
    window.localStorage.setItem(EXPERIENCE_STORAGE_KEY, JSON.stringify(experience))
  } catch {
    // Keep the experience active in memory when the browser restricts storage.
  }
}
