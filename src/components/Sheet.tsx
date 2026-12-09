import { useEffect, useRef, type ReactNode } from 'react'
import type { ThemeName } from '../types'

interface Props {
  open: boolean
  onClose: () => void
  title: string
  subtitle?: string
  children: ReactNode
  theme?: ThemeName
}

export function Sheet({ open, onClose, title, subtitle, children, theme }: Props) {
  const panelRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const panel = panelRef.current
    if (!panel) return
    if (open) {
      panel.removeAttribute('aria-hidden')
      panel.inert = false
    } else {
      if (panel.contains(document.activeElement)) {
        (document.activeElement as HTMLElement).blur()
      }
      panel.setAttribute('aria-hidden', 'true')
      panel.inert = true
    }
  }, [open])

  return (
    <>
      <div className={`backdrop ${open ? 'is-open' : ''}`} onClick={onClose} aria-hidden="true" />
      <div
        className={`sheet ${open ? 'is-open' : ''}`}
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-label={title}
        aria-hidden="true"
        data-theme={theme}
      >
        <div className="sheet-grip" />
        <div className="sheet-head">
          <h3>{title}</h3>
          <span className="sheet-sub">{subtitle}</span>
          <button className="sheet-close" onClick={onClose} aria-label="关闭">
            ✕
          </button>
        </div>
        <div className="sheet-body">{children}</div>
      </div>
    </>
  )
}
