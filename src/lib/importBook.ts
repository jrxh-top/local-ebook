import type { BookRecord } from '../types'
import { detectFormat, makeId, titleFromFilename } from './format'
import { decodeBuffer, splitChapters } from './txt'
import { makeTxtCover } from './covers'
import { loadPdf, makePdfCover, pdfInfo } from './pdf'

const MAX_BYTES = 200 * 1024 * 1024

export async function importFile(file: File): Promise<BookRecord> {
  const format = detectFormat(file)
  if (!format) throw new Error(`不支持的格式：${file.name}`)
  if (file.size > MAX_BYTES) throw new Error(`《${file.name}》超过 200MB，暂不支持`)

  const id = makeId()
  const fallbackTitle = titleFromFilename(file.name)
  const now = Date.now()

  if (format === 'TXT') {
    const buffer = await file.arrayBuffer()
    const { text, encoding } = decodeBuffer(buffer)
    if (!text.trim()) throw new Error(`《${file.name}》内容为空`)
    const chapters = splitChapters(text)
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
      meta: { chapterCount: chapters.length, charCount: text.length, encoding },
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
