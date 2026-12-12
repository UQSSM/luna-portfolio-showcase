import { getSoundSource, type SoundId } from '../audio'
import { useI18n, type Message } from '../i18n'
import { recordingDescriptions, recordingTitles } from '../i18n/messages/recordingSounds'
import { soundCategories, soundDescriptions, soundTitles } from '../i18n/messages/sounds'

const authorizedTitles: Partial<Record<SoundId, Message>> = recordingTitles
const authorizedDescriptions: Partial<Record<SoundId, Message>> = recordingDescriptions

export function useSoundLabels() {
  const { t } = useI18n()
  return {
    title: (id: SoundId) => t((getSoundSource(id) === 'recording' && authorizedTitles[id]) || soundTitles[id]),
    description: (id: SoundId) => t((getSoundSource(id) === 'recording' && authorizedDescriptions[id]) || soundDescriptions[id]),
    category: (category: keyof typeof soundCategories) => t(soundCategories[category]),
  }
}
