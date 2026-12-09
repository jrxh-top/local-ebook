import {
  forwardRef,
  useCallback,
  useEffect,
  useImperativeHandle,
  useRef,
  useState,
  type CSSProperties,
  type RefObject,
} from 'react'
import type { PDFDocumentProxy } from 'pdfjs-dist'
import { loadPdf, readOutline, renderPage } from '../../lib/pdf'
import type { TocItem } from '../../types'

interface Props {
  file: Blob
  initialPage: number
  zoom: number
  onProgress: (page: number, total: number) => void
  onOutline: (items: TocItem[]) => void
  onReady?: (total: number) => void
}

export interface PdfViewHandle {
  next: () => void
  prev: () => void
  jumpToPage: (page: number) => void
  getPage: () => number
}

export const PdfView = forwardRef<PdfViewHandle, Props>(function PdfView(
  { file, initialPage, zoom, onProgress, onOutline, onReady },
  ref,
) {
  const containerRef: RefObject<HTMLDivElement | null> = useRef(null)
  const wrapsRef = useRef(new Map<number, HTMLDivElement>())
  const renderedRef = useRef(new Map<number, HTMLCanvasElement>())
  const renderingRef = useRef(new Set<number>())
  const currentRef = useRef(initialPage)
  const rafRef = useRef(0)
  const callbacksRef = useRef({ onProgress, onOutline, onReady })
  callbacksRef.current = { onProgress, onOutline, onReady }

  const pdfRef = useRef<PDFDocumentProxy | null>(null)
  const totalRef = useRef(0)
  const [total, setTotal] = useState(0)
  const [aspect, setAspect] = useState(1 / 1.4)
  const [error, setError] = useState<string | null>(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    let cancelled = false
    let destroyDoc: (() => Promise<void>) | null = null
    setLoading(true)
    setError(null)
    setTotal(0)
    pdfRef.current = null
    renderedRef.current.clear()

    const load = async () => {
      try {
        const data = await file.arrayBuffer()
        const loaded = await loadPdf(data)
        if (cancelled) {
          void loaded.destroy()
          return
        }
        destroyDoc = loaded.destroy
        pdfRef.current = loaded.pdf
        totalRef.current = loaded.pdf.numPages
        const first = await loaded.pdf.getPage(1)
        const viewport = first.getViewport({ scale: 1 })
        if (!cancelled) {
          setAspect(viewport.width / viewport.height)
          setTotal(loaded.pdf.numPages)
          setLoading(false)
        }
        callbacksRef.current.onReady?.(loaded.pdf.numPages)
        const outline = await readOutline(loaded.pdf)
        if (!cancelled) callbacksRef.current.onOutline(outline)
      } catch (err) {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : 'PDF 加载失败')
          setLoading(false)
        }
      }
    }

    void load()

    return () => {
      cancelled = true
      wrapsRef.current.clear()
      renderedRef.current.clear()
      renderingRef.current.clear()
      if (destroyDoc) void destroyDoc()
      pdfRef.current = null
    }
  }, [file])

  const jump = useCallback((page: number, smooth = true) => {
    const root = containerRef.current
    const wrap = wrapsRef.current.get(page)
    if (!root || !wrap) return
    root.scrollTo({ top: Math.max(0, wrap.offsetTop - 70), behavior: smooth ? 'smooth' : 'auto' })
    currentRef.current = page
    callbacksRef.current.onProgress(page, totalRef.current)
  }, [])

  // 首次进入时定位到上次阅读页
  useEffect(() => {
    if (!total) return
    const timer = requestAnimationFrame(() => jump(initialPage, false))
    return () => cancelAnimationFrame(timer)
  }, [total, initialPage, jump])

  const prune = useCallback((activePage: number) => {
    const rendered = renderedRef.current
    if (rendered.size <= 14) return
    const keys = [...rendered.keys()].sort(
      (a, b) => Math.abs(b - activePage) - Math.abs(a - activePage),
    )
    keys.slice(0, keys.length - 10).forEach((page) => {
      rendered.get(page)?.remove()
      rendered.delete(page)
    })
  }, [])

  const renderPageInto = useCallback(
    async (pageNumber: number) => {
      const pdf = pdfRef.current
      if (!pdf || pageNumber < 1 || pageNumber > totalRef.current) return
      if (renderedRef.current.has(pageNumber) || renderingRef.current.has(pageNumber)) return
      const wrap = wrapsRef.current.get(pageNumber)
      if (!wrap || wrap.clientWidth <= 0) return
      renderingRef.current.add(pageNumber)
      try {
        const page = await pdf.getPage(pageNumber)
        const canvas = document.createElement('canvas')
        canvas.className = 'pdf-canvas'
        await renderPage(page, canvas, wrap.clientWidth)
        if (!renderedRef.current.has(pageNumber)) {
          wrap.replaceChildren(canvas)
          renderedRef.current.set(pageNumber, canvas)
          prune(pageNumber)
        }
      } catch {
        // 单页渲染失败时保持占位，用户仍可滚动到其他页
      } finally {
        renderingRef.current.delete(pageNumber)
      }
    },
    [prune],
  )

  const renderVisible = useCallback(() => {
    const root = containerRef.current
    if (!root) return
    const rootRect = root.getBoundingClientRect()
    wrapsRef.current.forEach((wrap, pageNumber) => {
      const rect = wrap.getBoundingClientRect()
      if (rect.bottom > rootRect.top - 400 && rect.top < rootRect.bottom + 400) {
        void renderPageInto(pageNumber)
      }
    })
  }, [renderPageInto])

  useEffect(() => {
    if (!total || !aspect) return
    const root = containerRef.current
    if (!root) return
    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (!entry.isIntersecting) return
          const pageNumber = Number((entry.target as HTMLElement).dataset.page)
          if (pageNumber) void renderPageInto(pageNumber)
        })
      },
      { root, rootMargin: '640px 0px', threshold: 0 },
    )
    wrapsRef.current.forEach((wrap) => observer.observe(wrap))
    return () => observer.disconnect()
  }, [total, aspect, renderPageInto])

  // 缩放后按新尺寸重绘当前可见页，并保持当前页贴顶
  useEffect(() => {
    if (!total) return
    renderedRef.current.forEach((canvas) => canvas.remove())
    renderedRef.current.clear()
    const timer = requestAnimationFrame(() => {
      jump(currentRef.current, false)
      renderVisible()
    })
    return () => cancelAnimationFrame(timer)
  }, [zoom, total, renderVisible, jump])

  const handleScroll = useCallback(() => {
    if (rafRef.current) return
    rafRef.current = requestAnimationFrame(() => {
      rafRef.current = 0
      const root = containerRef.current
      if (!root) return
      const mid = root.scrollTop + root.clientHeight * 0.35
      let found = currentRef.current
      for (const [pageNumber, wrap] of wrapsRef.current) {
        if (wrap.offsetTop + wrap.offsetHeight > mid) {
          found = pageNumber
          break
        }
      }
      if (found !== currentRef.current) {
        currentRef.current = found
        callbacksRef.current.onProgress(found, totalRef.current)
      }
    })
  }, [])

  useImperativeHandle(
    ref,
    () => ({
      next: () => jump(Math.min(totalRef.current, currentRef.current + 1), false),
      prev: () => jump(Math.max(1, currentRef.current - 1), false),
      jumpToPage: (page) => jump(Math.min(totalRef.current, Math.max(1, page)), false),
      getPage: () => currentRef.current,
    }),
    [jump],
  )

  const pages = Array.from({ length: total }, (_, index) => index + 1)

  return (
    <div
      className="pdf-scroll"
      ref={containerRef}
      onScroll={handleScroll}
      style={{ '--pdf-zoom': zoom } as CSSProperties}
    >
      {loading && <div className="reader-hint">正在打开 PDF…</div>}
      {error && <div className="reader-hint">{error}</div>}
      {pages.map((pageNumber) => (
        <div
          key={pageNumber}
          className="pdf-page-wrap"
          data-page={pageNumber}
          style={{ aspectRatio: String(aspect) }}
          ref={(element) => {
            if (element) wrapsRef.current.set(pageNumber, element)
            else wrapsRef.current.delete(pageNumber)
          }}
        />
      ))}
    </div>
  )
})
