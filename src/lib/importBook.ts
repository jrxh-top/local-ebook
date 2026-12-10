import type { BookRecord, ChapterRule } from '../types'
import { detectFormat, makeId, titleFromFilename } from './format'
import { decodeBuffer, parseChapters } from './txt'
import { makeTxtCover } from './covers'
import { loadPdf, makePdfCover, pdfInfo } from './pdf'

const MAX_BYTES = 200 * 1024 * 1024

export interface TxtImportInput {
  text: string
  encoding: string
  rule?: ChapterRule
  pattern?: string
}

export async function importFile(file: File, txtInput?: TxtImportInput): Promise<BookRecord> {
  const format = detectFormat(file)
  if (!format) throw new Error(`不支持的格式：${file.name}`)
  if (file.size > MAX_BYTES) throw new Error(`《${file.name}》超过 200MB，暂不支持`)

  const id = makeId()
  const fallbackTitle = titleFromFilename(file.name)
  const now = Date.now()

  if (format === 'TXT') {
    const input: TxtImportInput = txtInput ?? decodeBuffer(await file.arrayBuffer())
    if (!input.text.trim()) throw new Error(`《${file.name}》内容为空`)
    const rule = input.rule ?? 'auto'
    const parsed = parseChapters(input.text, { rule, pattern: input.pattern })
    const cover = await makeTxtCover(fallbackTitle, '本地文稿')
    const book: BookRecord = {
      id,
      title: fallbackTitle,
      author: '本地文稿',
      format,
      size: file.size,
      addedAt: now,
      lastReadAt: now,
      progress: 0,
      cover,
      file,
      meta: {
        chapterCount: parsed.chapters.length,
        charCount: input.text.length,
        encoding: input.encoding,
        parseRule: rule,
        parsePattern: rule === 'custom' ? input.pattern : undefined,
      },
    }
    return book
  }

  const buffer = await file.arrayBuffer()
  const loaded = await loadPdf(buffer)
  try {
    const info = await pdfInfo(loaded.pdf)
    const cover = await makePdfCover(loaded.pdf)
    return {
      id,
      title: info.title || fallbackTitle,
      author: info.author || '本地 PDF',
      format,
      size: file.size,
      addedAt: now,
      lastReadAt: now,
      progress: 0,
      cover,
      file,
      meta: { pageCount: info.pageCount },
    }
  } finally {
    void loaded.destroy()
  }
}
