import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import audioManifest from '../../audio-manifest.json'
import { getSound, getSoundSource, RECORDING_ONLY_SOUNDS, SYNTHESIZED_SOUNDS, type SoundId } from './catalog'
import { getRecording } from './recordings'

describe('recording manifest', () => {
  it('maps the 12 retained Freesound IDs to a distinct Luna sound', () => {
    expect(audioManifest.version).toBe(1)
    const selected = new Map<SoundId, number>([
      ['gentle-rain', 851873], ['window-rain', 523405], ['flowing-river', 567730],
      ['morning-birds', 745273], ['thunderstorm', 376810], ['fireplace', 800660],
      ['cafe-ambience', 403066], ['indoor-rain', 810879], ['ocean-waves', 690511],
      ['mountain-wind', 170439], ['crickets', 320145], ['snowfall', 719852],
    ])
    expect(audioManifest.recordings).toHaveLength(selected.size)
    for (const [id, freesoundId] of selected) {
      const recording = getRecording(id)
      expect(recording).toMatchObject({ id, freesoundId })
      if (recording?.status === 'ready') {
        const bytes = readFileSync(`public/${recording.file}`)
        const hash = createHash('sha256').update(bytes).digest('hex')
        const fileHash = recording.file.match(/[.-]([a-f0-9]{12,64})\.mp3$/)?.[1]
        expect(fileHash).toBeTruthy()
        expect(hash.startsWith(fileHash ?? '')).toBe(true)
        expect(getSoundSource(id)).toBe('recording')
        expect(getSound(id)?.id).toBe(id)
      }
    }
  })

  it('keeps older synthesized options without inventing playable versions of new recordings', () => {
    for (const sound of SYNTHESIZED_SOUNDS) {
      expect(getSound(sound.id)).toBe(sound)
      if (getRecording(sound.id)?.status !== 'ready') expect(getSoundSource(sound.id)).toBe('synthesized')
    }
    for (const sound of RECORDING_ONLY_SOUNDS) {
      if (getRecording(sound.id)?.status === 'pending') {
        expect(getSound(sound.id)).toBeUndefined()
        expect(getSoundSource(sound.id)).toBe('pending')
      }
    }
  })
})
