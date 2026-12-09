import { openDB, type DBSchema, type IDBPDatabase } from 'idb'
import type { BookRecord, Bookmark, ProgressRecord } from '../types'

interface EbookDB extends DBSchema {
  books: {
    key: string
    value: BookRecord
    indexes: { 'by-last-read': number; 'by-added': number }
  }
  progress: {
    key: string
    value: ProgressRecord
  }
  bookmarks: {
    key: string
    value: Bookmark
    indexes: { 'by-book': string }
  }
}

const DB_NAME = 'shiye'
const DB_VERSION = 1

let dbPromise: Promise<IDBPDatabase<EbookDB>> | null = null

function getDb() {
  if (!dbPromise) {
    dbPromise = openDB<EbookDB>(DB_NAME, DB_VERSION, {
      upgrade(db) {
        const books = db.createObjectStore('books', { keyPath: 'id' })
        books.createIndex('by-last-read', 'lastReadAt')
        books.createIndex('by-added', 'addedAt')
        db.createObjectStore('progress', { keyPath: 'bookId' })
        const bookmarks = db.createObjectStore('bookmarks', { keyPath: 'id' })
        bookmarks.createIndex('by-book', 'bookId')
      },
    })
  }
  return dbPromise
}

export async function listBooks(): Promise<BookRecord[]> {
  const db = await getDb()
  const books = await db.getAll('books')
  return books.sort((a, b) => b.lastReadAt - a.lastReadAt)
}

export async function getBook(id: string): Promise<BookRecord | undefined> {
  const db = await getDb()
  return db.get('books', id)
}

export async function putBook(book: BookRecord): Promise<void> {
  const db = await getDb()
  await db.put('books', book)
}

export async function patchBook(id: string, patch: Partial<BookRecord>): Promise<BookRecord | undefined> {
  const db = await getDb()
  const current = await db.get('books', id)
  if (!current) return undefined
  const next = { ...current, ...patch }
  await db.put('books', next)
  return next
}

export async function removeBook(bookId: string): Promise<void> {
  const db = await getDb()
  const tx = db.transaction(['books', 'progress', 'bookmarks'], 'readwrite')
  await tx.objectStore('books').delete(bookId)
  await tx.objectStore('progress').delete(bookId)
  const index = tx.objectStore('bookmarks').index('by-book')
  const marks = await index.getAllKeys(bookId)
  await Promise.all(marks.map((key) => tx.objectStore('bookmarks').delete(key)))
  await tx.done
}

export async function getProgress(bookId: string): Promise<ProgressRecord | undefined> {
  const db = await getDb()
  return db.get('progress', bookId)
}

export async function saveProgress(record: ProgressRecord): Promise<void> {
  const db = await getDb()
  await db.put('progress', record)
}

export async function listBookmarks(bookId: string): Promise<Bookmark[]> {
  const db = await getDb()
  const marks = await db.getAllFromIndex('bookmarks', 'by-book', bookId)
  return marks.sort((a, b) => b.createdAt - a.createdAt)
}

export async function putBookmark(mark: Bookmark): Promise<void> {
  const db = await getDb()
  await db.put('bookmarks', mark)
}

export async function removeBookmark(id: string): Promise<void> {
  const db = await getDb()
  await db.delete('bookmarks', id)
}
