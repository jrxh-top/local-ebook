import { useCallback, useEffect, useMemo, useRef, useState, type CSSProperties, type MouseEvent, type TouchEvent } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import type { Bookmark, Chapter, ChapterRule, TocItem } from '../types'
import { ensureBook, useLibrary } from '../store/library'
import { useSettings } from '../store/settings'
import { getProgress, listBookmarks, putBookmark, removeBookmark, saveProgress } from '../lib/db'
import {
  chapterLength,
  decodeBuffer,
  overallPercent,
  parseChapters,
  RULE_LABELS,
  type SplitResult,
} from '../lib/txt'
import { makeId } from '../lib/format'
import { TxtView, type TxtViewHandle } from '../components/reader/TxtView'
import { PdfView, type PdfViewHandle } from '../components/reader/PdfView'
import { ChapterRulePicker } from '../components/ChapterRulePicker'
import { Sheet } from '../components/Sheet'
import { useToast } from '../components/Toast'

type SheetName = 'toc' | 'settings' | 'bookmarks' | 'jump' | 'parse' | null

export default function ReaderPage() {
  const { id = '' } = useParams()
  const navigate = useNavigate()
  const toast = useToast()
  const book = useLibrary((state) => state.books.find((item) => item.id === id))
  const patch = useLibrary((state) => state.patch)
  const settings = useSettings()

  const [chapters, setChapters] = useState<Chapter[] | null>(null)
  const [chapter, setChapter] = useState(0)
  // 「前言」不参与正文章节编号
  const prefaceOffset = chapters?.[0]?.title === '前言' ? 1 : 0
  const [page, setPage] = useState(0)
  const [pages, setPages] = useState(1)
  const [scrollRatio, setScrollRatio] = useState(0)
  const [scrollSeek, setScrollSeek] = useState<{ key: number; ratio: number } | null>(null)
  const [pdfPage, setPdfPage] = useState(1)
  const [initialPdfPage, setInitialPdfPage] = useState(1)
  const [pdfTotal, setPdfTotal] = useState(0)
  const [progressLoaded, setProgressLoaded] = useState(false)
  const [bookmarks, setBookmarks] = useState<Bookmark[]>([])
  const [outline, setOutline] = useState<TocItem[]>([])
  const [chrome, setChrome] = useState(true)
  const [sheet, setSheet] = useState<SheetName>(null)
  const [zoom, setZoom] = useState(1)
  const [jumpValue, setJumpValue] = useState('1')
  const [notFound, setNotFound] = useState(false)
  const [parseRule, setParseRule] = useState<ChapterRule>('auto')
  const [parsePattern, setParsePattern] = useState('')
  const [parseResult, setParseResult] = useState<SplitResult | null>(null)

  const txtRef = useRef<TxtViewHandle>(null)
  const textRef = useRef('')
  const pdfRef = useRef<PdfViewHandle>(null)
  const pendingLast = useRef(false)
  const pendingRatio = useRef<number | null>(null)
  const initialSeekDone = useRef(false)
  const restorePercent = useRef<number | null>(null)
  const suppressClick = useRef(false)
  const touchStart = useRef({ x: 0, y: 0 })
  const bookRef = useRef(book)
  bookRef.current = book
  const readyRef = useRef(false)

  const ready = Boolean(
    book && (book.format === 'PDF' ? pdfTotal > 0 : Boolean(chapters) && progressLoaded),
  )
  readyRef.current = ready

  // 直接访问 /read/:id 时按需取书
  useEffect(() => {
    if (book || !id) return
    let cancelled = false
    void ensureBook(id).then((found) => {
      if (!cancelled && !found) setNotFound(true)
    })
    return () => {
      cancelled = true
    }
  }, [book, id])

  useEffect(() => {
    if (notFound) navigate('/', { replace: true })
  }, [notFound, navigate])

  useEffect(() => {
    if (!book) return
    patch(book.id, { lastReadAt: Date.now() })
    // 只在打开书目时刷新一次时间
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [book?.id])

  // 读取进度与书签
  useEffect(() => {
    if (!book) return
    let cancelled = false
    setProgressLoaded(false)
    initialSeekDone.current = false
    setChapters(null)
    setOutline([])
    setBookmarks([])
    void Promise.all([getProgress(book.id), listBookmarks(book.id)])
      .then(([progress, marks]) => {
        if (cancelled) return
        setBookmarks(marks)
        if (progress) {
          setChapter(progress.chapter || 0)
          setPage(progress.page || 0)
          setPdfPage(progress.pdfPage || 1)
          setInitialPdfPage(progress.pdfPage || 1)
          restorePercent.current = progress.percent || 0
        } else {
          setChapter(0)
          setPage(0)
          setPdfPage(1)
          setInitialPdfPage(1)
          restorePercent.current = null
        }
        setProgressLoaded(true)
      })
      .catch(() => {
        if (!cancelled) setProgressLoaded(true)
      })
    return () => {
      cancelled = true
    }
  }, [book?.id])

  // TXT 内容解析
  useEffect(() => {
    if (!book || book.format !== 'TXT') return
    let cancelled = false
    setChapters(null)
    void book.file
      .arrayBuffer()
      .then((buffer) => {
        const { text } = decodeBuffer(buffer)
        textRef.current = text
        const list = parseChapters(text, {
          rule: book.meta.parseRule,
          pattern: book.meta.parsePattern,
        }).chapters
        if (!cancelled) setChapters(list)
      })
      .catch(() => {
        if (!cancelled) toast('这本 TXT 解析失败')
      })
    return () => {
      cancelled = true
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [book?.id, book?.format])

  // 滚动模式首次恢复阅读位置
  useEffect(() => {
    if (!chapters || !progressLoaded || settings.mode !== 'scroll' || initialSeekDone.current) return
    initialSeekDone.current = true
    const percent = restorePercent.current
    if (percent == null) return
    const lengths = chapters.map(chapterLength)
    const total = lengths.reduce((a, b) => a + b, 0) || 1
    const before = lengths.slice(0, chapter).reduce((a, b) => a + b, 0)
    const within = Math.min(1, Math.max(0, (percent * total - before) / (lengths[chapter] || 1)))
    setScrollSeek({ key: Date.now(), ratio: within })
  }, [chapters, progressLoaded, settings.mode, chapter])

  const withinChapter = settings.mode === 'scroll' ? scrollRatio : pages > 1 ? page / (pages - 1) : 0

  const percent = useMemo(() => {
    if (!book) return 0
    if (book.format === 'PDF') return pdfTotal > 0 ? pdfPage / pdfTotal : book.progress
    if (!chapters || !chapters.length) return 0
    return overallPercent(chapters, chapter, withinChapter)
  }, [book, chapters, chapter, withinChapter, pdfPage, pdfTotal])

  const handlePages = useCallback((count: number) => {
    setPages(count)
    if (pendingLast.current) {
      pendingLast.current = false
      setPage(Math.max(0, count - 1))
      return
    }
    if (pendingRatio.current != null) {
      const ratio = pendingRatio.current
      pendingRatio.current = null
      setPage(Math.round(ratio * Math.max(0, count - 1)))
      return
    }
    setPage((current) => (current > count - 1 ? Math.max(0, count - 1) : current))
  }, [])

  const goNext = useCallback(() => {
    if (!book) return
    if (book.format === 'PDF') {
      pdfRef.current?.next()
      return
    }
    if (!chapters) return
    if (settings.mode === 'scroll') {
      txtRef.current?.scrollBy(1)
      return
    }
    if (page < pages - 1) {
      setPage(page + 1)
    } else if (chapter < chapters.length - 1) {
      setChapter(chapter + 1)
      setPage(0)
    } else {
      toast('已经是最后一页')
    }
  }, [book, chapters, settings.mode, page, pages, chapter, toast])

  const goPrev = useCallback(() => {
    if (!book) return
    if (book.format === 'PDF') {
      pdfRef.current?.prev()
      return
    }
    if (!chapters) return
    if (settings.mode === 'scroll') {
      txtRef.current?.scrollBy(-1)
      return
    }
    if (page > 0) {
      setPage(page - 1)
    } else if (chapter > 0) {
      pendingLast.current = true
      setChapter(chapter - 1)
      setPage(0)
    } else {
      toast('已经是第一页')
    }
  }, [book, chapters, settings.mode, page, chapter, toast])

  const seek = (target: number) => {
    if (!book) return
    if (book.format === 'PDF') {
      pdfRef.current?.jumpToPage(Math.round(target * pdfTotal))
      return
    }
    if (!chapters) return
    const lengths = chapters.map(chapterLength)
    const total = lengths.reduce((a, b) => a + b, 0) || 1
    const position = target * total
    let before = 0
    let index = 0
    for (let i = 0; i < lengths.length; i++) {
      if (before + lengths[i] >= position) {
        index = i
        break
      }
      before += lengths[i]
      index = i
    }
    const within = Math.min(1, Math.max(0, (position - before) / (lengths[index] || 1)))
    if (settings.mode === 'scroll') {
      setChapter(index)
      setScrollSeek({ key: Date.now(), ratio: within })
      return
    }
    if (index === chapter) {
      setPage(Math.round(within * Math.max(0, pages - 1)))
    } else {
      pendingRatio.current = within
      setChapter(index)
      setPage(0)
    }
  }

  const goChapter = (index: number) => {
    setSheet(null)
    setChapter(index)
    setPage(0)
    if (settings.mode === 'scroll') {
      setScrollSeek({ key: Date.now(), ratio: 0 })
    }
  }

  const openParseSheet = () => {
    if (!book) return
    const rule = book.meta.parseRule ?? 'auto'
    const pattern = book.meta.parsePattern ?? ''
    setParseRule(rule)
    setParsePattern(pattern)
    setParseResult(textRef.current ? parseChapters(textRef.current, { rule, pattern }) : null)
    setSheet('parse')
  }

  const changeParse = (next: { rule: ChapterRule; pattern: string }) => {
    setParseRule(next.rule)
    setParsePattern(next.pattern)
    setParseResult(textRef.current ? parseChapters(textRef.current, next) : null)
  }

  const applyParse = () => {
    if (!book || !parseResult) return
    setChapters(parseResult.chapters)
    setChapter(0)
    setPage(0)
    setPages(1)
    setScrollRatio(0)
    if (settings.mode === 'scroll') {
      setScrollSeek({ key: Date.now(), ratio: 0 })
    }
    patch(book.id, {
      meta: {
        ...book.meta,
        chapterCount: parseResult.chapters.length,
        parseRule,
        parsePattern: parseRule === 'custom' ? parsePattern : undefined,
      },
    })
    setSheet(null)
    toast(`已重新分为 ${parseResult.chapters.length} 章`)
  }

  // 保存进度（防抖 + 离开时兜底）
  const snapshot = useRef({ chapter, page, pdfPage, percent, chapters, pdfTotal })
  snapshot.current = { chapter, page, pdfPage, percent, chapters, pdfTotal }

  const flush = useCallback(async () => {
    const currentBook = bookRef.current
    const state = snapshot.current
    if (!currentBook || !readyRef.current) return
    const now = Date.now()
    try {
      await saveProgress({
        bookId: currentBook.id,
        chapter: state.chapter,
        page: state.page,
        pdfPage: state.pdfPage,
        percent: state.percent,
        updatedAt: now,
      })
      const label =
        currentBook.format === 'PDF'
          ? `第 ${state.pdfPage} 页${state.pdfTotal ? ` · 共 ${state.pdfTotal} 页` : ''}`
          : state.chapters?.[state.chapter]
            ? state.chapters[state.chapter].title === '前言'
              ? '前言'
              : `第 ${state.chapter + 1 - (state.chapters[0]?.title === '前言' ? 1 : 0)} 章 · ${state.chapters[state.chapter].title}`
            : undefined
      patch(currentBook.id, {
        progress: state.percent,
        lastReadAt: now,
        lastLabel: label,
      })
    } catch {
      // 存储失败不应打断阅读
    }
  }, [patch])

  useEffect(() => {
    if (!ready) return
    const timer = window.setTimeout(() => void flush(), 800)
    return () => window.clearTimeout(timer)
  }, [chapter, page, pdfPage, percent, ready, flush])

  useEffect(() => () => void flush(), [flush])

  const goBack = useCallback(async () => {
    await flush()
    navigate('/')
  }, [flush, navigate])

  const currentBookmark = useMemo(() => {
    if (!book) return undefined
    return book.format === 'PDF'
      ? bookmarks.find((mark) => mark.pdfPage === pdfPage)
      : bookmarks.find((mark) => mark.chapter === chapter)
  }, [book, bookmarks, pdfPage, chapter])

  const bookmarkLabel = useMemo(() => {
    if (!book) return ''
    if (book.format === 'PDF') return `第 ${pdfPage} 页`
    const title = chapters?.[chapter]?.title
    if (title === '前言') return '前言'
    return `第 ${chapter + 1 - prefaceOffset} 章${title ? ` · ${title}` : ''}`
  }, [book, chapters, chapter, pdfPage, prefaceOffset])

  const toggleBookmark = async () => {
    if (!book) return
    if (currentBookmark) {
      await removeBookmark(currentBookmark.id)
      setBookmarks((list) => list.filter((mark) => mark.id !== currentBookmark.id))
      toast('已移除书签')
      return
    }
    const mark: Bookmark = {
      id: makeId(),
      bookId: book.id,
      chapter,
      page,
      pdfPage,
      label: bookmarkLabel,
      percent,
      createdAt: Date.now(),
    }
    await putBookmark(mark)
    setBookmarks((list) => [mark, ...list])
    toast('已添加书签')
  }

  const jumpToBookmark = (mark: Bookmark) => {
    setSheet(null)
    if (!book) return
    if (book.format === 'PDF') {
      pdfRef.current?.jumpToPage(mark.pdfPage)
      return
    }
    setChapter(mark.chapter)
    if (settings.mode === 'scroll') {
      setScrollSeek({ key: Date.now(), ratio: 0 })
    } else {
      setPage(mark.page)
    }
  }

  const deleteBookmark = async (mark: Bookmark) => {
    await removeBookmark(mark.id)
    setBookmarks((list) => list.filter((item) => item.id !== mark.id))
    toast('已删除书签')
  }

  const handleSurfaceClick = (event: MouseEvent<HTMLDivElement>) => {
    const target = event.target as HTMLElement
    if (target.closest('button, input, .sheet, .backdrop, .reader-top, .reader-bottom, .pdf-hud')) return
    if (suppressClick.current) {
      suppressClick.current = false
      return
    }
    if (!book) return
    if (book.format === 'PDF') {
      setChrome((value) => !value)
      return
    }
    const rect = event.currentTarget.getBoundingClientRect()
    const x = event.clientX - rect.left
    if (x < rect.width * 0.3) goPrev()
    else if (x > rect.width * 0.7) goNext()
    else setChrome((value) => !value)
  }

  const handleTouchStart = (event: TouchEvent<HTMLDivElement>) => {
    if (event.touches.length !== 1) return
    touchStart.current = { x: event.touches[0].clientX, y: event.touches[0].clientY }
  }

  const handleTouchEnd = (event: TouchEvent<HTMLDivElement>) => {
    if (!book || book.format === 'PDF' || settings.mode === 'scroll' || sheet) return
    const dx = event.changedTouches[0].clientX - touchStart.current.x
    const dy = event.changedTouches[0].clientY - touchStart.current.y
    if (Math.abs(dx) > 46 && Math.abs(dx) > Math.abs(dy) * 1.4) {
      suppressClick.current = true
      window.setTimeout(() => {
        suppressClick.current = false
      }, 320)
      if (dx < 0) goNext()
      else goPrev()
    }
  }

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        if (sheet) setSheet(null)
        else void goBack()
        return
      }
      if (sheet) return
      if (event.key === 'ArrowRight' || event.key === ' ') {
        event.preventDefault()
        goNext()
      }
      if (event.key === 'ArrowLeft') goPrev()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [sheet, goBack, goNext, goPrev])

  if (!book) {
    return (
      <div className="reader loading-page">
        <div className="reader-hint">正在打开书籍…</div>
      </div>
    )
  }

  const isPdf = book.format === 'PDF'
  const subtitle = isPdf
    ? pdfTotal > 0
      ? `PDF · 第 ${pdfPage} 页 · 共 ${pdfTotal} 页`
      : 'PDF · 正在加载…'
    : chapters?.[chapter]
      ? chapters[chapter].title === '前言'
        ? '前言'
        : `第 ${chapter + 1 - prefaceOffset} 章 · ${chapters[chapter].title}`
      : '正在解析…'
  const folio = isPdf ? '' : settings.mode === 'scroll' ? `${Math.round(percent * 100)}%` : `${page + 1} / ${pages}`
  const countText = isPdf ? `${pdfPage} / ${pdfTotal || book.meta.pageCount || 0}` : `${Math.round(percent * 100)}%`

  return (
    <div
      className={`reader ${chrome ? 'chrome-on' : ''} ${isPdf ? 'is-pdf' : ''}`}
      data-theme={settings.theme}
      style={
        {
          '--reader-size': `${settings.size}px`,
          '--reader-lh': settings.lineHeight,
          '--reader-font': settings.font === 'serif' ? 'var(--serif)' : 'var(--sans)',
        } as CSSProperties
      }
      onClick={handleSurfaceClick}
      onTouchStart={handleTouchStart}
      onTouchEnd={handleTouchEnd}
    >
      <div className="reader-top">
        <button className="rbtn" onClick={() => void goBack()} aria-label="返回书架">
          <svg width="21" height="21" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="M12.5 4.5 6.5 10l6 5.5" />
          </svg>
        </button>
        <div className="reader-top-title">
          <b>{book.title}</b>
          <span>{subtitle}</span>
        </div>
        <button
          className={`rbtn ${currentBookmark ? 'is-marked' : ''}`}
          onClick={() => void toggleBookmark()}
          aria-label={currentBookmark ? '移除书签' : '添加书签'}
        >
          <svg width="20" height="20" viewBox="0 0 20 20" fill={currentBookmark ? 'currentColor' : 'none'} stroke="currentColor" strokeWidth="1.6" strokeLinejoin="round" aria-hidden="true">
            <path d="M6 3.6h8a1 1 0 0 1 1 1v11.8l-5-3.5-5 3.5V4.6a1 1 0 0 1 1-1Z" />
          </svg>
        </button>
      </div>

      {isPdf ? (
        <PdfView
          ref={pdfRef}
          file={book.file}
          initialPage={initialPdfPage}
          zoom={zoom}
          onProgress={(value) => setPdfPage(value)}
          onOutline={setOutline}
          onReady={(total) => setPdfTotal(total)}
        />
      ) : chapters ? (
        <TxtView
          ref={txtRef}
          chapters={chapters}
          chapter={chapter}
          page={page}
          mode={settings.mode}
          fontSize={settings.size}
          lineHeight={settings.lineHeight}
          fontFamily={settings.font}
          scrollSeek={scrollSeek}
          onPages={handlePages}
          onScrollRatio={setScrollRatio}
        />
      ) : (
        <div className="reader-hint">正在解析文本…</div>
      )}

      <div className="folio">{folio}</div>

      {isPdf && (
        <div className="pdf-hud">
          <button onClick={() => setZoom((value) => Math.max(0.8, Number((value - 0.15).toFixed(2))))} aria-label="缩小">
            −
          </button>
          <span>{Math.round(zoom * 100)}%</span>
          <button onClick={() => setZoom((value) => Math.min(1.5, Number((value + 0.15).toFixed(2))))} aria-label="放大">
            +
          </button>
        </div>
      )}

      <div className="reader-bottom">
        <div className="dock-progress">
          <input
            type="range"
            min="0"
            max="1000"
            value={Math.round(percent * 1000)}
            aria-label="阅读进度"
            onChange={(event) => seek(Number(event.target.value) / 1000)}
          />
          {isPdf ? (
            <button
              className="dock-count"
              onClick={() => {
                setJumpValue(String(pdfPage))
                setSheet('jump')
              }}
            >
              {countText}
            </button>
          ) : (
            <span className="dock-count">{countText}</span>
          )}
        </div>
        <div className="dock-actions">
          <button onClick={() => setSheet('toc')}>
            <svg width="19" height="19" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" aria-hidden="true">
              <path d="M4 5.5h12M4 10h12M4 14.5h8" />
            </svg>
            目录
          </button>
          <button onClick={() => setSheet('settings')}>
            <svg width="19" height="19" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" aria-hidden="true">
              <path d="M3.5 6.5h13M3.5 13.5h13" />
              <circle cx="8" cy="6.5" r="1.8" fill="var(--r-bg)" />
              <circle cx="12.5" cy="13.5" r="1.8" fill="var(--r-bg)" />
            </svg>
            设置
          </button>
          <button onClick={() => setSheet('bookmarks')}>
            <svg width="19" height="19" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinejoin="round" aria-hidden="true">
              <path d="M6 3.6h8a1 1 0 0 1 1 1v11.8l-5-3.5-5 3.5V4.6a1 1 0 0 1 1-1Z" />
            </svg>
            书签
          </button>
        </div>
      </div>

      <Sheet
        open={sheet === 'toc'}
        onClose={() => setSheet(null)}
        title="目录"
        subtitle={isPdf ? 'PDF 大纲' : chapters ? `${chapters.length} 章` : ''}
        theme={settings.theme}
      >
        {isPdf ? (
          outline.length ? (
            outline.map((item, index) => (
              <button
                key={`${item.page}-${index}`}
                className="toc-row"
                style={{ paddingLeft: `${item.level * 16}px` }}
                onClick={() => {
                  pdfRef.current?.jumpToPage(item.page)
                  setSheet(null)
                }}
              >
                <span className="toc-idx">{item.level ? '' : '·'}</span>
                <span className="toc-name">{item.title}</span>
                <span className="toc-idx toc-page">{item.page}</span>
              </button>
            ))
          ) : (
            <div className="empty-inline">
              这本 PDF 没有内置目录
              <br />
              <button
                className="btn-primary btn-small"
                onClick={() => {
                  setJumpValue(String(pdfPage))
                  setSheet('jump')
                }}
              >
                按页码跳转
              </button>
            </div>
          )
        ) : chapters ? (
          chapters.map((item, index) => (
            <button
              key={index}
              className={`toc-row ${index === chapter ? 'is-current' : ''}`}
              onClick={() => goChapter(index)}
            >
              <span className="toc-idx">
                {item.title === '前言' ? '序' : String(index + 1 - prefaceOffset).padStart(2, '0')}
              </span>
              <span className="toc-name">{item.title}</span>
            </button>
          ))
        ) : (
          <div className="empty-inline">正在解析…</div>
        )}
      </Sheet>

      <Sheet
        open={sheet === 'settings'}
        onClose={() => setSheet(null)}
        title="阅读设置"
        subtitle="实时预览"
        theme={settings.theme}
      >
        <div className="setting">
          <span className="setting-label">主题</span>
          <div className="theme-row">
            {(
              [
                ['paper', '纸白'],
                ['sepia', '护眼'],
                ['night', '夜间'],
              ] as const
            ).map(([value, label]) => (
              <button
                key={value}
                className={`theme-opt ${settings.theme === value ? 'is-on' : ''}`}
                data-theme={value}
                onClick={() => settings.setTheme(value)}
              >
                <i />
                {label}
              </button>
            ))}
          </div>
        </div>
        <div className="setting">
          <span className="setting-label">字体</span>
          <div className="segmented">
            <button
              className={settings.font === 'serif' ? 'is-on' : ''}
              onClick={() => settings.setFont('serif')}
            >
              宋体
            </button>
            <button
              className={settings.font === 'sans' ? 'is-on' : ''}
              onClick={() => settings.setFont('sans')}
            >
              黑体
            </button>
          </div>
        </div>
        <div className="setting">
          <span className="setting-label">字号</span>
          <div className="stepper">
            <button onClick={() => settings.setSize(settings.size - 1)} aria-label="减小字号">
              −
            </button>
            <var>{settings.size}</var>
            <button onClick={() => settings.setSize(settings.size + 1)} aria-label="增大字号">
              +
            </button>
          </div>
        </div>
        <div className="setting">
          <span className="setting-label">行距</span>
          <div className="segmented">
            {(
              [
                [1.7, '紧凑'],
                [1.95, '标准'],
                [2.25, '宽松'],
              ] as const
            ).map(([value, label]) => (
              <button
                key={value}
                className={settings.lineHeight === value ? 'is-on' : ''}
                onClick={() => settings.setLineHeight(value)}
              >
                {label}
              </button>
            ))}
          </div>
        </div>
        {!isPdf && (
          <div className="setting">
            <span className="setting-label">翻页方式</span>
            <div className="segmented">
              <button
                className={settings.mode === 'page' ? 'is-on' : ''}
                onClick={() => {
                  settings.setMode('page')
                  setPage(0)
                }}
              >
                左右翻页
              </button>
              <button
                className={settings.mode === 'scroll' ? 'is-on' : ''}
                onClick={() => {
                  settings.setMode('scroll')
                  setScrollRatio(0)
                }}
              >
                上下滚动
              </button>
            </div>
          </div>
        )}
        {!isPdf && (
          <div className="setting">
            <span className="setting-label">章节识别</span>
            <button className="text-btn" onClick={openParseSheet}>
              {RULE_LABELS[book.meta.parseRule ?? 'auto']}
              <svg width="12" height="12" viewBox="0 0 12 12" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <path d="m4.5 3 3 3-3 3" />
              </svg>
            </button>
          </div>
        )}
        {isPdf && (
          <div className="setting">
            <span className="setting-label">缩放</span>
            <div className="stepper">
              <button onClick={() => setZoom((value) => Math.max(0.8, Number((value - 0.15).toFixed(2))))} aria-label="缩小">
                −
              </button>
              <var>{Math.round(zoom * 100)}%</var>
              <button onClick={() => setZoom((value) => Math.min(1.5, Number((value + 0.15).toFixed(2))))} aria-label="放大">
                +
              </button>
            </div>
          </div>
        )}
      </Sheet>

      <Sheet
        open={sheet === 'parse'}
        onClose={() => setSheet(null)}
        title="章节识别"
        subtitle="调整后立即生效"
        theme={settings.theme}
      >
        <p className="sheet-desc">
          选择与本书标题格式一致的解析规则，确认下方预览无误后应用。重新分章会回到本书开头。
        </p>
        <ChapterRulePicker
          value={{ rule: parseRule, pattern: parsePattern }}
          onChange={changeParse}
          result={parseResult}
        />
        <div className="preview-actions">
          <button className="btn-ghost" onClick={() => setSheet(null)}>
            取消
          </button>
          <button className="btn-primary" onClick={applyParse} disabled={!parseResult}>
            应用
          </button>
        </div>
      </Sheet>

      <Sheet
        open={sheet === 'bookmarks'}
        onClose={() => setSheet(null)}
        title="书签"
        subtitle={bookmarks.length ? `${bookmarks.length} 条` : ''}
        theme={settings.theme}
      >
        {bookmarks.length ? (
          bookmarks.map((mark) => (
            <div className="bm-row" key={mark.id}>
              <span className="bm-mark" />
              <button className="bm-body" onClick={() => jumpToBookmark(mark)}>
                <span className="bm-title">{mark.label}</span>
                <span className="bm-sub">
                  {new Date(mark.createdAt).toLocaleDateString('zh-CN', {
                    month: '2-digit',
                    day: '2-digit',
                  })}{' '}
                  · 阅读位置
                </span>
              </button>
              <button
                className="bm-del"
                onClick={() => void deleteBookmark(mark)}
                aria-label="删除书签"
              >
                <svg width="16" height="16" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" aria-hidden="true">
                  <path d="M4.5 6.5h11M8 6.5V4.8h4v1.7M6.2 6.5l.7 9h6.2l.7-9" />
                </svg>
              </button>
            </div>
          ))
        ) : (
          <div className="empty-inline">
            还没有书签
            <br />
            阅读时点击右上角书签图标即可添加
          </div>
        )}
      </Sheet>

      <Sheet
        open={sheet === 'jump'}
        onClose={() => setSheet(null)}
        title="跳转页码"
        subtitle={pdfTotal ? `共 ${pdfTotal} 页` : ''}
        theme={settings.theme}
      >
        <form
          className="jump-row"
          onSubmit={(event) => {
            event.preventDefault()
            const value = Number(jumpValue)
            if (!value || value < 1) {
              toast('请输入有效页码')
              return
            }
            pdfRef.current?.jumpToPage(value)
            setSheet(null)
          }}
        >
          <input
            type="number"
            inputMode="numeric"
            min="1"
            max={pdfTotal || 9999}
            value={jumpValue}
            onChange={(event) => setJumpValue(event.target.value)}
            placeholder="输入页码"
          />
          <button type="submit">前往</button>
        </form>
      </Sheet>
    </div>
  )
}
