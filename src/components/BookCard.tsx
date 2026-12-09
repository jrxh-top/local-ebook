import { useRef, type CSSProperties } from 'react'
import type { BookRecord } from '../types'
import { percentText } from '../lib/format'
import { BookCover } from './BookCover'

interface Props {
  book: BookRecord
  index: number
  onOpen: () => void
  onManage: () => void
}

export function BookCard({ book, index, onOpen, onManage }: Props) {
  const timerRef = useRef(0)
  const longRef = useRef(false)

  const clear = () => {
    if (timerRef.current) window.clearTimeout(timerRef.current)
  }

  return (
    <button
      className="book"
      style={{ '--i': index } as CSSProperties}
      onPointerDown={() => {
        longRef.current = false
        timerRef.current = window.setTimeout(() => {
          longRef.current = true
          onManage()
        }, 520)
      }}
      onPointerUp={clear}
      onPointerLeave={clear}
      onPointerCancel={clear}
      onContextMenu={(event) => {
        event.preventDefault()
        onManage()
      }}
      onClick={() => {
        if (longRef.current) {
          longRef.current = false
          return
        }
        onOpen()
      }}
      aria-label={`打开《${book.title}》`}
    >
      <span className="book-cover">
        <BookCover book={book} />
      </span>
      <span className="book-title">{book.title}</span>
      <span className="book-meta">
        {book.author}
        <i />
        {percentText(book.progress)}
      </span>
      <span className="book-track">
        <i style={{ width: `${Math.round(book.progress * 100)}%` }} />
      </span>
    </button>
  )
}
