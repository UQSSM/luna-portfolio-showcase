import { z } from 'zod'
import audioManifest from '../../audio-manifest.json'
import type { SoundId } from './catalog'

const maxEncodedBytes = 16 * 1024 * 1024

const recordingDetails = z.object({
  id: z.string().regex(/^[a-z][a-z0-9-]*$/),
  freesoundId: z.number().int().positive(),
  playback: z.enum(['once', 'loop']),
  gain: z.number().positive().max(1),
})

const recordingSchema = z.discriminatedUnion('status', [
  recordingDetails.extend({ status: z.literal('pending') }).strict(),
  recordingDetails.extend({
    status: z.literal('ready'),
    // A content-specific local filename allows on-demand audio caches to survive updates.
    file: z.string().regex(/^audio\/[a-z0-9-]+[.-][a-f0-9]{12,64}\.mp3$/),
  }).strict(),
])

type Recording = z.infer<typeof recordingSchema>
type ReadyRecording = Extract<Recording, { status: 'ready' }>

const recordings = new Map<string, Recording>()
for (const entry of audioManifest.recordings) {
  const parsed = recordingSchema.safeParse(entry)
  if (parsed.success) recordings.set(parsed.data.id, parsed.data)
}

export function getRecording(id: SoundId): Recording | undefined {
  return recordings.get(id)
}

export async function decodeRecording(context: AudioContext, recording: ReadyRecording, signal: AbortSignal) {
  const response = await fetch(`${import.meta.env.BASE_URL}${recording.file}`, { signal })
  const type = response.headers.get('Content-Type')?.split(';', 1)[0].trim().toLowerCase()
  if (response.status !== 200 || (type && !type.startsWith('audio/') && type !== 'application/octet-stream')
    || Number(response.headers.get('Content-Length')) > maxEncodedBytes) {
    throw new Error('Recording response is unavailable or invalid.')
  }
  const data = await response.arrayBuffer()
  if (data.byteLength === 0 || data.byteLength > maxEncodedBytes) throw new Error('Unexpected recording size.')
  if (signal.aborted) throw new DOMException('Recording request was cancelled.', 'AbortError')
  return context.decodeAudioData(data)
}
