import {
  forwardRef,
  useCallback,
  useEffect,
  useImperativeHandle,
  useLayoutEffect,
  useRef,
  type RefObject,
} from 'react'
import type { Chapter, FontKind, ReadingMode } from '../../types'

interface Props {
  chapters: Chapter[]
  chapter: number
  page: number
  mode: ReadingMode
  fontSize: number
  lineHeight: number
  fontFamily: FontKind
  scrollSeek?: { key: number; ratio: number } | null
  onPages: (pages: number) => void
  onScrollRatio: (ratio: number) => void
}

export interface TxtViewHandle {
  scrollBy: (direction: 1 | -1) => void
}

export const TxtView = forwardRef<TxtViewHandle, Props>(function TxtView(
  {
    chapters,
    chapter,
    page,
    mode,
    fontSize,
    lineHeight,
    fontFamily,
    scrollSeek,
    onPages,
    onScrollRatio,
  },
  ref,
) {
  const stageRef: RefObject<HTMLDivElement | null> = useRef(null)
  const flowRef: RefObject<HTMLDivElement | null> = useRef(null)
  const prevChapterRef = useRef(chapter)
  const rafRef = useRef(0)
  const current = chapters[chapter]

  const measure = useCallback(() => {
    const stage = stageRef.current
    const flow = flowRef.current
    if (!stage || !flow) return
    if (mode === 'scroll') {
      onPages(1)
      return
    }
    const styles = getComputedStyle(stage)
    const width = stage.clientWidth - parseFloat(styles.paddingLeft) - parseFloat(styles.paddingRight)
    if (width <= 0) return
    const gap = 48
    flow.style.width = `${width}px`
    flow.style.columnWidth = `${width}px`
    flow.style.columnGap = `${gap}px`
    const total = flow.scrollWidth
    const pages = Math.max(1, Math.round((total + gap) / (width + gap)))
    onPages(pages)
  }, [mode, onPages])

  useLayoutEffect(() => {
    measure()
  }, [measure, chapter, chapters, fontSize, lineHeight, fontFamily])

  useLayoutEffect(() => {
    const flow = flowRef.current
    if (!flow) return
    if (prevChapterRef.current !== chapter) {
      prevChapterRef.current = chapter
      flow.classList.add('no-anim')
      const timer = window.setTimeout(() => flow.classList.remove('no-anim'), 80)
      return () => window.clearTimeout(timer)
    }
  }, [chapter])

  useLayoutEffect(() => {
    const stage = stageRef.current
    const flow = flowRef.current
    if (!stage || !flow || mode !== 'page') return
    const styles = getComputedStyle(stage)
    const width = stage.clientWidth - parseFloat(styles.paddingLeft) - parseFloat(styles.paddingRight)
    const step = width + 48
    flow.style.transform = `translateX(${-page * step}px)`
  }, [page, chapter, mode, chapters, fontSize, lineHeight, fontFamily])

  useEffect(() => {
    const stage = stageRef.current
    if (!stage) return
    const observer = new ResizeObserver(() => measure())
    observer.observe(stage)
    return () => observer.disconnect()
  }, [measure])

  useEffect(() => {
    let cancelled = false
    document.fonts?.ready.then(() => {
      if (!cancelled) measure()
    })
    return () => {
      cancelled = true
    }
  }, [measure])

  // 滚动模式下切换章节，回到顶部
  useEffect(() => {
    if (mode !== 'scroll') return
    const stage = stageRef.current
    if (stage) stage.scrollTop = 0
  }, [chapter, mode])

  // 进度条跳转 / 首次恢复位置
  useEffect(() => {
    if (mode !== 'scroll' || !scrollSeek) return
    const stage = stageRef.current
    if (!stage) return
    let inner = 0
    const apply = () => {
      const max = stage.scrollHeight - stage.clientHeight
      stage.scrollTop = Math.max(0, max * scrollSeek.ratio)
    }
    const outer = requestAnimationFrame(() => {
      apply()
      inner = requestAnimationFrame(apply)
    })
    return () => {
      cancelAnimationFrame(outer)
      cancelAnimationFrame(inner)
    }
  }, [scrollSeek, mode, chapter])

  const handleScroll = useCallback(() => {
    if (mode !== 'scroll') return
    if (rafRef.current) return
    rafRef.current = requestAnimationFrame(() => {
      rafRef.current = 0
      const stage = stageRef.current
      if (!stage) return
      const max = stage.scrollHeight - stage.clientHeight
      onScrollRatio(max > 0 ? stage.scrollTop / max : 0)
    })
  }, [mode, onScrollRatio])

  useImperativeHandle(
    ref,
    () => ({
      scrollBy: (direction) => {
        const stage = stageRef.current
        if (!stage) return
        stage.scrollBy({ top: direction * stage.clientHeight * 0.86, behavior: 'smooth' })
      },
    }),
    [],
  )

  if (!current) return null

  return (
    <div
      className={`page-stage ${mode === 'scroll' ? 'is-scroll' : ''}`}
      ref={stageRef}
      onScroll={handleScroll}
    >
      <div
        className="page-flow"
        ref={flowRef}
        style={{
          fontSize: `${fontSize}px`,
          lineHeight,
          fontFamily: fontFamily === 'serif' ? 'var(--serif)' : 'var(--sans)',
        }}
      >
        <div className="page-chapter">
          <span className="page-kicker">
            {current.title === '前言'
              ? 'PREFACE'
              : `CHAPTER ${String(chapter + 1 - (chapters[0]?.title === '前言' ? 1 : 0)).padStart(2, '0')}`}
          </span>
          <h2>{current.title}</h2>
        </div>
        {current.paras.map((para, index) => (
          <p key={index}>{para}</p>
        ))}
      </div>
    </div>
  )
})
