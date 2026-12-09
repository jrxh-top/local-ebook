import { getDocument, GlobalWorkerOptions, type PDFDocumentProxy, type PDFPageProxy } from 'pdfjs-dist'
import workerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url'
import type { TocItem } from '../types'

GlobalWorkerOptions.workerSrc = workerUrl

const BASE = import.meta.env.BASE_URL
const CMAP_URL = `${BASE}cmaps/`
const STANDARD_FONTS_URL = `${BASE}standard_fonts/`

export interface LoadedPdf {
  pdf: PDFDocumentProxy
  destroy: () => Promise<void>
}

export async function loadPdf(data: ArrayBuffer): Promise<LoadedPdf> {
  const task = getDocument({
    data,
    cMapUrl: CMAP_URL,
    cMapPacked: true,
    standardFontDataUrl: STANDARD_FONTS_URL,
  })
  const pdf = await task.promise
  return { pdf, destroy: () => task.destroy() }
}

export async function pdfInfo(pdf: PDFDocumentProxy) {
  let title: string | undefined
  let author: string | undefined
  try {
    const meta = await pdf.getMetadata()
    const info = meta.info as { Title?: string; Author?: string }
    title = info.Title?.trim() || undefined
    author = info.Author?.trim() || undefined
  } catch {
    // 元数据缺失不影响阅读
  }
  return { title, author, pageCount: pdf.numPages }
}

export async function makePdfCover(pdf: PDFDocumentProxy): Promise<Blob> {
  const page = await pdf.getPage(1)
  const viewport = page.getViewport({ scale: 1 })
  const scale = Math.min(560 / viewport.width, 830 / viewport.height)
  const scaled = page.getViewport({ scale })
  const canvas = document.createElement('canvas')
  canvas.width = 600
  canvas.height = 900
  const ctx = canvas.getContext('2d')
  if (!ctx) throw new Error('当前浏览器不支持 Canvas')
  ctx.fillStyle = '#f1ece1'
  ctx.fillRect(0, 0, 600, 900)
  ctx.fillStyle = '#fdfcf9'
  ctx.fillRect(20, 20, 560, 860)
  await page.render({
    canvas,
    canvasContext: ctx,
    viewport: scaled,
    transform: [1, 0, 0, 1, (600 - scaled.width) / 2, (900 - scaled.height) / 2],
  }).promise
  return new Promise((resolve, reject) => {
    canvas.toBlob((blob) => {
      if (blob) resolve(blob)
      else reject(new Error('封面生成失败'))
    }, 'image/png')
  })
}

export async function readOutline(pdf: PDFDocumentProxy): Promise<TocItem[]> {
  let outline: Awaited<ReturnType<PDFDocumentProxy['getOutline']>>
  try {
    outline = await pdf.getOutline()
  } catch {
    return []
  }
  if (!outline?.length) return []

  const items: TocItem[] = []

  const resolveDestination = async (dest: unknown): Promise<number | null> => {
    let target: unknown = dest
    if (typeof target === 'string') {
      try {
        target = await pdf.getDestination(target)
      } catch {
        return null
      }
    }
    if (!Array.isArray(target) || !target[0]) return null
    const ref = target[0]
    if (typeof ref === 'number') return ref + 1
    try {
      return (await pdf.getPageIndex(ref as Parameters<PDFDocumentProxy['getPageIndex']>[0])) + 1
    } catch {
      return null
    }
  }

  const walk = async (
    nodes: NonNullable<Awaited<ReturnType<PDFDocumentProxy['getOutline']>>>,
    level: number,
  ): Promise<void> => {
    for (const node of nodes) {
      const page = await resolveDestination(node.dest)
      if (page) items.push({ title: node.title?.trim() || `第 ${page} 页`, page, level })
      if (node.items?.length) await walk(node.items, level + 1)
    }
  }

  await walk(outline, 0)
  return items
}

export async function renderPage(
  page: PDFPageProxy,
  canvas: HTMLCanvasElement,
  cssWidth: number,
): Promise<void> {
  const base = page.getViewport({ scale: 1 })
  const dpr = Math.min(window.devicePixelRatio || 1, 2)
  const scale = (cssWidth / base.width) * dpr
  const viewport = page.getViewport({ scale })
  canvas.width = Math.max(1, Math.floor(viewport.width))
  canvas.height = Math.max(1, Math.floor(viewport.height))
  const ctx = canvas.getContext('2d')
  if (!ctx) return
  ctx.fillStyle = '#fdfcf9'
  ctx.fillRect(0, 0, canvas.width, canvas.height)
  await page.render({ canvas, canvasContext: ctx, viewport }).promise
}
