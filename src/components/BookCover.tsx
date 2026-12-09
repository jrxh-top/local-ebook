import { useObjectUrl } from '../hooks/useObjectUrl'
import { paletteFor } from '../lib/covers'
import type { BookRecord } from '../types'

interface Props {
  book: BookRecord
  className?: string
}

export function BookCover({ book, className = '' }: Props) {
  const url = useObjectUrl(book.cover)

  if (url) {
    return (
      <img
        className={`book-cover-img ${className}`}
        src={url}
        alt={`《${book.title}》封面`}
        draggable={false}
        loading="lazy"
      />
    )
  }

  const palette = paletteFor(book.title + book.author)
  return (
    <span
      className={`book-cover-fallback ${className}`}
      style={{ background: palette.bg, color: palette.ink }}
    >
      <span>{book.title}</span>
    </span>
  )
}
