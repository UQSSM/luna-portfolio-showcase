import { localDate } from './dates'
import type { Backup } from './models'

export function downloadBackup(backup: Backup) {
  const json = new Blob([JSON.stringify(backup, null, 2)], { type: 'application/json' })
  const url = URL.createObjectURL(json)
  const link = document.createElement('a')
  link.href = url
  link.download = `luna-backup-${localDate()}.json`
  document.body.append(link)
  link.click()
  link.remove()
  window.setTimeout(() => URL.revokeObjectURL(url), 1000)
}
