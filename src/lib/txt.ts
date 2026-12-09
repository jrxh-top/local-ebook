import type { Chapter } from '../types'

const CHAPTER_RE =
  /^[ \t]*(第[零一二三四五六七八九十百千万两0-9]{1,10}[章节回卷部篇][^\n]{0,30}|楔子|序章|引子|尾声|后记|番外[^\n]{0,20})[ \t]*$/gm

export interface DecodedText {
  text: string
  encoding: string
}

export function decodeBuffer(buffer: ArrayBuffer): DecodedText {
  try {
    return { text: new TextDecoder('utf-8', { fatal: true }).decode(buffer).replace(/^\uFEFF/, ''), encoding: 'UTF-8' }
  } catch {
    try {
      return { text: new TextDecoder('gb18030').decode(buffer).replace(/^\uFEFF/, ''), encoding: 'GB18030' }
    } catch {
      return { text: new TextDecoder().decode(buffer), encoding: 'UTF-8' }
    }
  }
}

export function splitChapters(text: string): Chapter[] {
  const normalized = text.replace(/\r\n?/g, '\n').replace(/\u3000/g, ' ')
  const matches = [...normalized.matchAll(CHAPTER_RE)]

  if (matches.length < 2) {
    const paras = toParas(normalized)
    return [{ title: '正文', paras: paras.length ? paras : ['（空文件）'] }]
  }

  return matches.map((match, index) => {
    const start = (match.index ?? 0) + match[0].length
    const end = index + 1 < matches.length ? matches[index + 1].index ?? normalized.length : normalized.length
    const paras = toParas(normalized.slice(start, end))
    return {
      title: cleanChapterTitle(match[1]),
      paras: paras.length ? paras : ['（本章无内容）'],
    }
  })
}

function cleanChapterTitle(raw: string): string {
  const trimmed = raw.trim()
  const withoutMarker = trimmed
    .replace(/^第[零一二三四五六七八九十百千万两0-9]{1,10}[章节回卷部篇]\s*/, '')
    .trim()
  return withoutMarker || trimmed
}

function toParas(raw: string): string[] {
  return raw
    .split(/\n{1,}/)
    .map((line) => line.trim())
    .filter(Boolean)
}

export function chapterLength(chapter: Chapter): number {
  return chapter.title.length + chapter.paras.reduce((sum, para) => sum + para.length, 0)
}

export function chapterPercent(chapters: Chapter[], chapterIndex: number): number {
  const lengths = chapters.map(chapterLength)
  const total = lengths.reduce((a, b) => a + b, 0) || 1
  const before = lengths.slice(0, chapterIndex).reduce((a, b) => a + b, 0)
  return before / total
}

export function overallPercent(
  chapters: Chapter[],
  chapterIndex: number,
  withinChapter: number,
): number {
  const lengths = chapters.map(chapterLength)
  const total = lengths.reduce((a, b) => a + b, 0) || 1
  const before = lengths.slice(0, chapterIndex).reduce((a, b) => a + b, 0)
  const current = lengths[chapterIndex] ?? 0
  return Math.min(1, (before + Math.min(1, Math.max(0, withinChapter)) * current) / total)
}
