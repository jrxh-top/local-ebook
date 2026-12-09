import { create } from 'zustand'
import type { BookRecord } from '../types'
import { getBook, listBooks, patchBook, putBook, removeBook } from '../lib/db'

interface LibraryState {
  books: BookRecord[]
  loaded: boolean
  loading: boolean
  load: () => Promise<void>
  add: (book: BookRecord) => void
  remove: (id: string) => Promise<BookRecord | undefined>
  restore: (book: BookRecord) => Promise<void>
  patch: (id: string, patch: Partial<BookRecord>) => void
}

export const useLibrary = create<LibraryState>()((set, get) => ({
  books: [],
  loaded: false,
  loading: false,

  load: async () => {
    if (get().loading) return
    set({ loading: true })
    try {
      const books = await listBooks()
      set({ books, loaded: true })
    } finally {
      set({ loading: false })
    }
  },

  add: (book) => {
    set({ books: [book, ...get().books] })
    void putBook(book)
  },

  remove: async (id) => {
    const book = get().books.find((item) => item.id === id)
    set({ books: get().books.filter((item) => item.id !== id) })
    await removeBook(id)
    return book
  },

  restore: async (book) => {
    await putBook(book)
    set({ books: [book, ...get().books].sort((a, b) => b.lastReadAt - a.lastReadAt) })
  },

  patch: (id, patch) => {
    set({ books: get().books.map((item) => (item.id === id ? { ...item, ...patch } : item)) })
    void patchBook(id, patch)
  },
}))

export async function ensureBook(id: string): Promise<BookRecord | undefined> {
  const store = useLibrary.getState()
  const existing = store.books.find((book) => book.id === id)
  if (existing) return existing
  const book = await getBook(id)
  if (book) {
    useLibrary.setState({ books: [book, ...store.books] })
  }
  return book
}
