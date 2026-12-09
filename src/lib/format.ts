import type { BookFormat } from '../types'

const EXT_MAP: Record<string, BookFormat> = {
  txt: 'TXT',
  pdf: 'PDF',
}

export function detectFormat(file: File): BookFormat | null {
  const ext = file.name.split('.').pop()?.toLowerCase() ?? ''
  if (EXT_MAP[ext]) return EXT_MAP[ext]
  if (file.type === 'application/pdf') return 'PDF'
  if (file.type.startsWith('text/')) return 'TXT'
  return null
}

export function titleFromFilename(name: string): string {
  return name.replace(/\.(txt|pdf)$/i, '').trim() || '未命名'
}

export function formatSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} KB`
  return `${(bytes / 1024 / 1024).toFixed(1)} MB`
}

export function formatDate(ts: number): string {
  return new Date(ts).toLocaleDateString('zh-CN', { month: '2-digit', day: '2-digit' })
}

export function percentText(progress: number): string {
  if (progress <= 0) return '未读'
  if (progress >= 0.995) return '已读完'
  return `${Math.round(progress * 100)}%`
}

export function makeId(): string {
  if (typeof crypto !== 'undefined' && 'randomUUID' in crypto) return crypto.randomUUID()
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`
}
