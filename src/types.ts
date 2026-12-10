export type BookFormat = 'TXT' | 'PDF'

export type ThemeName = 'paper' | 'sepia' | 'night'

export type ReadingMode = 'page' | 'scroll'

export type FontKind = 'serif' | 'sans'

export interface Chapter {
  title: string
  paras: string[]
}

export type ChapterRule = 'auto' | 'chapter' | 'number' | 'custom'

export interface BookMeta {
  chapterCount?: number
  pageCount?: number
  charCount?: number
  encoding?: string
  parseRule?: ChapterRule
  parsePattern?: string
}

export interface BookRecord {
  id: string
  title: string
  author: string
  format: BookFormat
  size: number
  addedAt: number
  lastReadAt: number
  progress: number
  lastLabel?: string
  cover?: Blob
  file: Blob
  meta: BookMeta
}

export interface ProgressRecord {
  bookId: string
  chapter: number
  page: number
  pdfPage: number
  percent: number
  updatedAt: number
}

export interface Bookmark {
  id: string
  bookId: string
  chapter: number
  page: number
  pdfPage: number
  label: string
  percent: number
  createdAt: number
}

export interface TocItem {
  title: string
  page: number
  level: number
}

export interface ReaderSettings {
  theme: ThemeName
  font: FontKind
  size: number
  lineHeight: number
  mode: ReadingMode
}
