export const MAX_TRACKS = 4
export const FADE_SECONDS = [15, 30, 60] as const
export type FadeSeconds = (typeof FADE_SECONDS)[number]
export const DEFAULT_FADE_SECONDS: FadeSeconds = 30
export const DEFAULT_MASTER_VOLUME = 0.55
