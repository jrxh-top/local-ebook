import { useEffect, useRef, useState } from 'react'
import type { BookRecord } from '../types'
import { paletteFor } from '../lib/covers'
import { percentText } from '../lib/format'

interface Props {
  open: boolean
  onClose: () => void
  books: BookRecord[]
  onOpenBook: (id: string) => void
}

export function SearchOverlay({ open, onClose, books, onOpenBook }: Props) {
  const [query, setQuery] = useState('')
  const inputRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    if (!open) return
    setQuery('')
    const timer = window.setTimeout(() => inputRef.current?.focus(), 80)
    return () => window.clearTimeout(timer)
  }, [open])

  useEffect(() => {
    if (!open) return
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [open, onClose])

  const key = query.trim().toLowerCase()
  const results = books.filter(
    (book) =>
      !key ||
      book.title.toLowerCase().includes(key) ||
      book.author.toLowerCase().includes(key),
  )

  return (
    <div className={`search-layer ${open ? 'is-open' : ''}`} aria-hidden={!open}>
      <div className="search-bar">
        <label className="search-field">
          <svg width="17" height="17" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" aria-hidden="true">
            <circle cx="9" cy="9" r="5.4" />
            <path d="m13.2 13.2 3.3 3.3" />
          </svg>
          <input
            ref={inputRef}
            type="search"
            value={query}
            placeholder="搜索书名或作者"
            autoComplete="off"
            onChange={(event) => setQuery(event.target.value)}
          />
        </label>
        <button className="search-cancel" onClick={onClose}>
          取消
        </button>
      </div>
      <div className="search-results">
        {results.length === 0 ? (
          <p className="search-empty">
            没有找到「{query}」
            <br />
            换个书名或作者试试
          </p>
        ) : (
          results.map((book) => {
            const palette = paletteFor(book.title + book.author)
            return (
              <button key={book.id} className="result" onClick={() => onOpenBook(book.id)}>
                <span
                  className="mini-cover"
                  style={{ background: palette.bg, color: palette.ink }}
                  aria-hidden="true"
                >
                  {book.title.slice(0, 1)}
                </span>
                <span className="result-body">
                  <span className="result-title">{book.title}</span>
                  <span className="result-meta">
                    {book.author} · {book.format} · {percentText(book.progress)}
                  </span>
                </span>
                <svg width="16" height="16" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <path d="m8 5 5 5-5 5" />
                </svg>
              </button>
            )
          })
        )}
      </div>
    </div>
  )
}
