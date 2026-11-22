/**
 * Saving files to the user's device.
 * - Inside Claude, pages cannot start downloads themselves, so we use the platform's
 *   `downloads` capability (the viewer confirms each save).
 * - Everywhere else (standalone file, desktop wrapper) we use a normal browser download.
 */
declare global { interface Window { claude?: { use: (n: string) => Promise<any> } } }

export const inFrame = (() => { try { return window.self !== window.top } catch { return true } })()

let dlp: Promise<any> | null = null
function platformDownloads() {
  if (!window.claude?.use) return Promise.resolve(null)
  if (!dlp) dlp = Promise.race([window.claude.use('downloads'), new Promise((r) => setTimeout(() => r(null), 4000))]).catch(() => null)
  return dlp
}

export const nativeExt = () => (window.claude?.use ? '.lwrite.json' : '.lwrite')

export async function saveFile(filename: string, data: Blob | string): Promise<'saved' | 'declined'> {
  const d = await platformDownloads()
  if (d) {
    try {
      await d.save({ filename, data })
      return 'saved'
    } catch (e: any) {
      if (e?.code === 'declined') return 'declined'
      if (e?.code && !['unavailable', 'not_granted', 'capability_disabled', 'capability_removed'].includes(e.code)) throw new Error(e.message || e.code)
    }
  }
  const blob = typeof data === 'string' ? new Blob([data], { type: 'text/plain;charset=utf-8' }) : data
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = filename
  document.body.appendChild(a)
  a.click()
  a.remove()
  setTimeout(() => URL.revokeObjectURL(url), 4000)
  return 'saved'
}

export function safeName(title: string) {
  return (title || 'Document').replace(/[\\/:*?"<>|]+/g, '_').trim().slice(0, 120) || 'Document'
}
