import type { Plant } from '../../domain/platform'
import { request, roster, type Roster } from './apiRepository'

export type ReceiveStudents = (data: Roster, plants?: Plant[]) => boolean

// Each connection (including reconnects) starts with an invalidation, never personal data.
export function watchStudents(update: ReceiveStudents, plants: Plant[]) {
  const events = new EventSource('/api/teacher/changes', { withCredentials: true })
  const known = new Set(plants.map((p) => p.speciesId))
  let closed = false,
    pending = false,
    loading = false
  let retry: number | undefined
  async function refresh() {
    if (closed) return
    window.clearTimeout(retry)
    if (loading) {
      pending = true
      return
    }
    loading = true
    try {
      const data = await roster()
      // A student may have planted a species created since the teacher signed in.
      const catalog = data.observations.some((b) => !known.has(b.speciesId))
        ? (await request<{ plants: Plant[] }>('catalog')).plants
        : undefined
      if (closed) return
      if (!update(data, catalog)) retry = window.setTimeout(refresh, 250)
      else catalog?.forEach((p) => known.add(p.speciesId))
    } catch {
      if (!closed) retry = window.setTimeout(refresh, 5000)
    } finally {
      loading = false
      if (pending) {
        pending = false
        void refresh()
      }
    }
  }
  events.onmessage = refresh
  window.addEventListener('focus', refresh)
  return () => {
    closed = true
    window.clearTimeout(retry)
    events.close()
    window.removeEventListener('focus', refresh)
  }
}

export async function upload(file: File) {
  const form = new FormData()
  // Chromium may leave the type empty for Markdown files on Windows.
  const markdown = /\.(md|markdown)$/i.test(file.name)
  form.set('file', markdown ? file.slice(0, file.size, 'text/markdown') : file, file.name)
  return request<{ url: string; mimeType: string }>('files', 'POST', form)
}
