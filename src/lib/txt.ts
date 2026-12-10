import type { Chapter, ChapterRule } from '../types'

export interface SplitOptions {
  rule?: ChapterRule
  pattern?: string
}

export interface SplitResult {
  chapters: Chapter[]
  rule: ChapterRule
  pattern?: string
  matched: number
}

export const RULE_LABELS: Record<ChapterRule, string> = {
  auto: '自动识别',
  chapter: '第 X 章',
  number: '数字序号',
  custom: '自定义正则',
}

const DECOR = '#*=\\-~—☆★·'
const CN_SOURCE = `^[ \\t${DECOR}【]*(?:第([零一二三四五六七八九十百千万两0-9]{1,10})([章节回卷部篇])([^\\n]{0,40}?)|(楔子|序章|引子|尾声|后记|番外[^\\n]{0,30}?))[ \\t${DECOR}】]*$`
const NUM_SOURCE = `^[ \\t${DECOR}【]*([0-9]{1,4})[、.．][ \\t]*([^\\n]{0,40}?)[ \\t${DECOR}】]*$`
const DECOR_EDGES = new RegExp(`^[\\s${DECOR}【】]+|[\\s${DECOR}【】]+$`, 'g')

function cleanTitle(raw: string): string {
  return raw.replace(DECOR_EDGES, '').trim()
}

interface RawChapter {
  index: number
  length: number
  title: string
}

export interface DecodedText {
  text: string
  encoding: string
}

function sanitize(text: string): string {
  return text
    .replace(/^\uFEFF/, '')
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, '')
}

export function decodeBuffer(buffer: ArrayBuffer): DecodedText {
  try {
    return { text: sanitize(new TextDecoder('utf-8', { fatal: true }).decode(buffer)), encoding: 'UTF-8' }
  } catch {
    try {
      return { text: sanitize(new TextDecoder('gb18030').decode(buffer)), encoding: 'GB18030' }
    } catch {
      return { text: sanitize(new TextDecoder().decode(buffer)), encoding: 'UTF-8' }
    }
  }
}

/** 粗略判断文本是否已损坏（几乎全是问号、没有中文） */
export function looksCorrupted(text: string): boolean {
  const sample = text.slice(0, 20000)
  if (!sample) return false
  const question = (sample.match(/\?/g) || []).length
  const cjk = (sample.match(/[\u4e00-\u9fa5]/g) || []).length
  return cjk === 0 && question > sample.length * 0.2
}

export function customPatternError(pattern: string): string | null {
  if (!pattern.trim()) return '请输入用于匹配标题行的正则'
  try {
    new RegExp(pattern, 'gm')
    return null
  } catch {
    return '正则语法有误，请检查括号与转义'
  }
}

function collectMatches(text: string, rule: Exclude<ChapterRule, 'auto'>, pattern?: string): RawChapter[] {
  let re: RegExp
  if (rule === 'custom') {
    try {
      re = new RegExp(pattern || '', 'gm')
    } catch {
      return []
    }
  } else {
    re = new RegExp(rule === 'chapter' ? CN_SOURCE : NUM_SOURCE, 'gm')
  }

  const list: RawChapter[] = []
  let lastNumber = 0

  for (const match of text.matchAll(re)) {
    if (!match[0] || match.index == null) continue
    const isSpecial = rule === 'chapter' && match[1] === undefined
    const rawRest = match[rule === 'chapter' ? (isSpecial ? 4 : 3) : 2] ?? ''
    const rest = rawRest.trim()

    if (rule === 'chapter') {
      // 标题不会以标点开头；「第二部，我还没想好…」这类是正文
      if (/^[，。；：、！？~～]/.test(rest)) continue
      // 卷/部/篇的结束语常以句号收尾；章节标题允许「第1886章 熄。」这种写法
      if (/。$/.test(rest) && (isSpecial || match[2] === '卷' || match[2] === '部' || match[2] === '篇')) {
        continue
      }
      // 排除「第一节课，英语。」这类正文句子
      if (match[2] === '节' && /^课/.test(rest)) continue
      // 「第一卷接近尾声，今天只有两更」这类卷末感言
      if (
        (match[2] === '卷' || match[2] === '部') &&
        !/^[\s:：、.．\-—]/.test(rawRest) &&
        /[，。！？~～]/.test(rest)
      ) {
        continue
      }
    }

    if (rule === 'number') {
      // 序号需要递增，避免把文末的列表项当成章节
      const num = Number(match[1])
      if (!Number.isFinite(num) || num <= lastNumber) continue
      lastNumber = num
    }

    const title =
      rule === 'custom'
        ? ((match[1] ?? match[0]).trim() || match[0].trim())
        : cleanTitle(rest || match[0])

    list.push({ index: match.index, length: match[0].length, title })
  }

  return list
}

export function parseChapters(text: string, options: SplitOptions = {}): SplitResult {
  const normalized = text.replace(/\r\n?/g, '\n').replace(/\u3000/g, ' ')
  const requested = options.rule ?? 'auto'
  const pattern = options.pattern?.trim() || undefined

  let rule: ChapterRule = requested
  let matches: RawChapter[] = []

  if (requested === 'custom') {
    matches = pattern ? collectMatches(normalized, 'custom', pattern) : []
  } else if (requested === 'auto') {
    const cn = collectMatches(normalized, 'chapter')
    const num = collectMatches(normalized, 'number')
    if (num.length > cn.length) {
      rule = 'number'
      matches = num
    } else {
      rule = 'chapter'
      matches = cn
    }
  } else {
    matches = collectMatches(normalized, requested)
  }

  if (matches.length < 2) {
    const paras = toParas(normalized)
    return {
      chapters: [{ title: '正文', paras: paras.length ? paras : ['（空文件）'] }],
      rule: requested === 'auto' ? 'auto' : rule,
      pattern,
      matched: matches.length,
    }
  }

  const chapters: Chapter[] = []
  const first = matches[0]
  // 第一个标题之前的内容保留为「前言」，避免解析规则漏识别时丢失正文
  if (first.index > 0) {
    const preface = toParas(normalized.slice(0, first.index))
    if (preface.join('').length >= 30) {
      chapters.push({ title: '前言', paras: preface })
    }
  }

  matches.forEach((match, index) => {
    const start = match.index + match.length
    const end = index + 1 < matches.length ? matches[index + 1].index : normalized.length
    const paras = toParas(normalized.slice(start, end))
    chapters.push({
      title: match.title || `第 ${chapters.length + 1} 节`,
      paras: paras.length ? paras : ['（本章无内容）'],
    })
  })

  return { chapters, rule, pattern, matched: matches.length }
}

export function splitChapters(text: string, options?: SplitOptions): Chapter[] {
  return parseChapters(text, options).chapters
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
