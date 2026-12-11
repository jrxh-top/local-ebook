import { useEffect, useMemo, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useLibrary } from '../store/library'
import { formatSize, percentText } from '../lib/format'
import { makeTxtCover } from '../lib/covers'
import type { BookRecord } from '../types'
import { BookCard } from '../components/BookCard'
import { BookCover } from '../components/BookCover'
import { ImportSheet } from '../components/ImportSheet'
import { SearchOverlay } from '../components/SearchOverlay'
import { Sheet } from '../components/Sheet'
import { useToast } from '../components/Toast'
import {
  checkForUpdate,
  getStorageInfo,
  promptInstall,
  requestPersistentStorage,
  usePwaState,
  type StorageInfo,
} from '../hooks/usePwa'

type Filter = 'all' | 'TXT' | 'PDF'

export default function ShelfPage() {
  const navigate = useNavigate()
  const books = useLibrary((state) => state.books)
  const loaded = useLibrary((state) => state.loaded)
  const load = useLibrary((state) => state.load)
  const remove = useLibrary((state) => state.remove)
  const restore = useLibrary((state) => state.restore)
  const patch = useLibrary((state) => state.patch)
  const toast = useToast()

  const [filter, setFilter] = useState<Filter>('all')
  const [sort, setSort] = useState<'recent' | 'title'>('recent')
  const [searchOpen, setSearchOpen] = useState(false)
  const [importOpen, setImportOpen] = useState(false)
  const [manage, setManage] = useState<BookRecord | null>(null)
  const [renaming, setRenaming] = useState<BookRecord | null>(null)
  const [renameValue, setRenameValue] = useState('')
  const [renameBusy, setRenameBusy] = useState(false)
  const renameInputRef = useRef<HTMLInputElement>(null)
  const [pwaOpen, setPwaOpen] = useState(false)
  const [storage, setStorage] = useState<StorageInfo | null>(null)
  const [checkingUpdate, setCheckingUpdate] = useState(false)
  const pwa = usePwaState()

  useEffect(() => {
    if (!pwaOpen) return
    let cancelled = false
    void getStorageInfo().then((info) => {
      if (!cancelled) setStorage(info)
    })
    return () => {
      cancelled = true
    }
  }, [pwaOpen])

  useEffect(() => {
    if (!renaming) return
    const timer = window.setTimeout(() => {
      renameInputRef.current?.focus()
      renameInputRef.current?.select()
    }, 60)
    return () => window.clearTimeout(timer)
  }, [renaming])

  useEffect(() => {
    if (!loaded) void load()
  }, [loaded, load])

  const visible = useMemo(() => {
    const list = books.filter((book) => filter === 'all' || book.format === filter)
    return list.sort((a, b) =>
      sort === 'recent'
        ? b.lastReadAt - a.lastReadAt
        : a.title.localeCompare(b.title, 'zh-Hans-CN'),
    )
  }, [books, filter, sort])

  const resume = useMemo(
    () =>
      books
        .filter((book) => book.progress > 0 && book.progress < 0.995)
        .sort((a, b) => b.lastReadAt - a.lastReadAt)[0],
    [books],
  )

  const openBook = (id: string) => navigate(`/read/${id}`)

  const handleDelete = async (book: BookRecord) => {
    setManage(null)
    const removed = await remove(book.id)
    if (!removed) return
    toast(`已删除《${removed.title}》`, {
      label: '撤销',
      onClick: () => void restore(removed),
    })
  }

  const startRename = (book: BookRecord) => {
    setManage(null)
    setRenameValue(book.title)
    setRenaming(book)
  }

  const handleRename = async () => {
    if (!renaming || renameBusy) return
    const title = renameValue.trim().replace(/\s+/g, ' ')
    if (!title) {
      toast('书名不能为空')
      return
    }
    if (title === renaming.title) {
      setRenaming(null)
      return
    }
    setRenameBusy(true)
    const next: Partial<BookRecord> = { title }
    if (renaming.format === 'TXT') {
      try {
        next.cover = await makeTxtCover(title, renaming.author)
      } catch {
        // 封面生成失败不影响重命名
      }
    }
    patch(renaming.id, next)
    setRenameBusy(false)
    setRenaming(null)
    toast('已重命名')
  }

  const handleInstall = async () => {
    const outcome = await promptInstall()
    if (outcome === 'accepted') toast('正在安装到主屏幕…')
    else if (outcome === 'dismissed') toast('已取消安装')
    else toast('请通过浏览器菜单添加到主屏幕')
  }

  const handleCheckUpdate = async () => {
    if (checkingUpdate) return
    setCheckingUpdate(true)
    const result = await checkForUpdate()
    setCheckingUpdate(false)
    if (result === 'updated') {
      toast('发现新版本，正在刷新…')
      window.setTimeout(() => window.location.reload(), 900)
    } else if (result === 'none') {
      toast('当前已是最新版本')
    } else {
      toast('当前环境不支持检查更新')
    }
  }

  const handlePersist = async () => {
    const granted = await requestPersistentStorage()
    setStorage(await getStorageInfo())
    toast(granted ? '已开启持久化存储' : '浏览器未授予持久化权限')
  }

  return (
    <div className="shelf-page">
      <header className="shelf-head">
        <div>
          <h1 className="wordmark">
            拾页<em>LOCAL</em>
          </h1>
          <p className="tagline">
            本地藏书 · {books.length} 册 · 离线可读
          </p>
        </div>
        <div className="head-actions">
          <button className="icon-btn" onClick={() => setSearchOpen(true)} aria-label="搜索藏书">
            <svg width="20" height="20" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" aria-hidden="true">
              <circle cx="9" cy="9" r="5.4" />
              <path d="m13.2 13.2 3.3 3.3" />
            </svg>
          </button>
          <button className="icon-btn" onClick={() => setPwaOpen(true)} aria-label="应用设置">
            <svg width="20" height="20" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" aria-hidden="true">
              <path d="M4 6h12M4 10h12M4 14h12" />
              <circle cx="8" cy="6" r="1.6" fill="var(--bg)" />
              <circle cx="12.5" cy="10" r="1.6" fill="var(--bg)" />
              <circle cx="7" cy="14" r="1.6" fill="var(--bg)" />
            </svg>
          </button>
          <button className="icon-btn is-solid" onClick={() => setImportOpen(true)} aria-label="导入电子书">
            <svg width="20" height="20" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" aria-hidden="true">
              <path d="M10 4.6v10.8M4.6 10h10.8" />
            </svg>
          </button>
        </div>
      </header>

      <main className="shelf-main">
        {resume && (
          <button className="resume" onClick={() => openBook(resume.id)}>
            <BookCover book={resume} className="resume-cover" />
            <span className="resume-body">
              <span className="overline">CONTINUE READING</span>
              <span className="resume-title">{resume.title}</span>
              <span className="resume-sub">{resume.lastLabel || '继续上次的位置'}</span>
              <span className="resume-progress">
                <span className="bar">
                  <i style={{ width: `${Math.round(resume.progress * 100)}%` }} />
                </span>
                <span>{percentText(resume.progress)}</span>
              </span>
            </span>
            <svg className="chev" width="18" height="18" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="m8 5 5 5-5 5" />
            </svg>
          </button>
        )}

        <div className="section-head">
          <h2>
            全部藏书 <span>{books.length} 册</span>
          </h2>
          <button
            className="text-btn"
            onClick={() => setSort((value) => (value === 'recent' ? 'title' : 'recent'))}
          >
            <span>{sort === 'recent' ? '最近阅读' : '书名排序'}</span>
            <svg width="12" height="12" viewBox="0 0 12 12" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="m3 4.5 3 3 3-3" />
            </svg>
          </button>
        </div>

        <div className="chips" role="tablist" aria-label="按格式筛选">
          {(['all', 'TXT', 'PDF'] as Filter[]).map((value) => (
            <button
              key={value}
              className={`chip ${filter === value ? 'is-on' : ''}`}
              role="tab"
              aria-selected={filter === value}
              onClick={() => setFilter(value)}
            >
              {value === 'all' ? '全部' : value}
            </button>
          ))}
        </div>

        {books.length === 0 ? (
          <div className="empty">
            <div className="empty-ico">
              <svg width="28" height="28" viewBox="0 0 28 28" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <path d="M4 6.5A2.5 2.5 0 0 1 6.5 4H13v20H6.5A2.5 2.5 0 0 1 4 21.5v-15Z" />
                <path d="M24 6.5A2.5 2.5 0 0 0 21.5 4H15v20h6.5A2.5 2.5 0 0 0 24 21.5v-15Z" />
              </svg>
            </div>
            <h3>书架还空着</h3>
            <p>导入 TXT 或 PDF，文件只留在这台设备上，不上传任何服务器。</p>
            <button className="btn-primary" onClick={() => setImportOpen(true)}>
              导入第一本书
            </button>
          </div>
        ) : visible.length === 0 ? (
          <p className="empty-inline">没有 {filter} 格式的书籍</p>
        ) : (
          <div className="grid">
            {visible.map((book, index) => (
              <BookCard
                key={book.id}
                book={book}
                index={index}
                onOpen={() => openBook(book.id)}
                onManage={() => setManage(book)}
              />
            ))}
          </div>
        )}

        {books.length > 0 && <p className="shelf-note">长按封面可管理书籍</p>}
      </main>

      <SearchOverlay
        open={searchOpen}
        onClose={() => setSearchOpen(false)}
        books={books}
        onOpenBook={(id) => {
          setSearchOpen(false)
          openBook(id)
        }}
      />

      <ImportSheet open={importOpen} onClose={() => setImportOpen(false)} />

      <Sheet open={pwaOpen} onClose={() => setPwaOpen(false)} title="应用设置" subtitle="安装 · 离线 · 存储">
        <div className="setting">
          <span className="setting-label">安装到主屏幕</span>
          {pwa.installed ? (
            <span className="setting-value is-ok">已安装</span>
          ) : pwa.canInstall ? (
            <button className="btn-mini" onClick={() => void handleInstall()}>
              安装
            </button>
          ) : (
            <span className="setting-value">
              {pwa.ios ? '分享 → 添加到主屏幕' : '浏览器菜单中安装'}
            </span>
          )}
        </div>
        <div className="setting">
          <span className="setting-label">离线阅读</span>
          <span className={`setting-value ${pwa.controlled ? 'is-ok' : ''}`}>
            {pwa.controlled ? '已就绪' : '未就绪'}
          </span>
        </div>
        <div className="setting">
          <span className="setting-label">网络状态</span>
          <span className={`setting-value ${pwa.online ? 'is-ok' : ''}`}>
            {pwa.online ? '在线' : '离线'}
          </span>
        </div>
        <div className="setting">
          <span className="setting-label">本机存储</span>
          <span className="setting-value">{storage ? formatSize(storage.usage) : '…'}</span>
        </div>
        <div className="setting">
          <span className="setting-label">持久化存储</span>
          {storage?.persisted ? (
            <span className="setting-value is-ok">已开启</span>
          ) : (
            <button className="btn-mini" onClick={() => void handlePersist()}>
              申请
            </button>
          )}
        </div>
        <div className="setting">
          <span className="setting-label">应用更新</span>
          <button className="text-btn" onClick={() => void handleCheckUpdate()} disabled={checkingUpdate}>
            {checkingUpdate ? '检查中…' : '检查更新'}
            <svg width="12" height="12" viewBox="0 0 12 12" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="m4.5 3 3 3-3 3" />
            </svg>
          </button>
        </div>
        <p className="sheet-note">
          离线能力需要 HTTPS（localhost 除外）；首次打开并联网后会自动缓存应用。清除浏览器站点数据会删除书库，建议开启持久化存储。
        </p>
        <p className="sheet-note">
          书籍内容由你自行导入并仅保存在本机，版权归原作者及权利人所有，与本应用无关。
        </p>
      </Sheet>

      <Sheet open={!!manage} onClose={() => setManage(null)} title="书籍">
        {manage && (
          <>
            <div className="book-sheet-head">
              <div className="book-sheet-cover">
                <BookCover book={manage} />
              </div>
              <div>
                <h4>{manage.title}</h4>
                <p>{manage.author}</p>
                <p className="book-sheet-meta">
                  {manage.format} ·{' '}
                  {manage.format === 'PDF'
                    ? `共 ${manage.meta.pageCount ?? 0} 页`
                    : `共 ${manage.meta.chapterCount ?? 0} 章`}{' '}
                  · {formatSize(manage.size)} · {percentText(manage.progress)}
                </p>
              </div>
            </div>
            <button
              className="action-row"
              onClick={() => {
                setManage(null)
                openBook(manage.id)
              }}
            >
              继续阅读
              <svg width="16" height="16" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <path d="m8 5 5 5-5 5" />
              </svg>
            </button>
            <button className="action-row" onClick={() => startRename(manage)}>
              重命名
              <svg width="16" height="16" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <path d="M12.4 4.2 15.8 7.6 7.4 16H4v-3.4l8.4-8.4ZM11 5.6l3.4 3.4" />
              </svg>
            </button>
            <button className="action-row is-danger" onClick={() => void handleDelete(manage)}>
              删除书籍
              <svg width="17" height="17" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" aria-hidden="true">
                <path d="M4.5 6.5h11M8 6.5V4.8h4v1.7M6.2 6.5l.7 9h6.2l.7-9" />
              </svg>
            </button>
          </>
        )}
      </Sheet>

      <Sheet
        open={!!renaming}
        onClose={() => {
          if (!renameBusy) setRenaming(null)
        }}
        title="重命名"
        subtitle={renaming?.format}
      >
        {renaming && (
          <form
            className="rename-form"
            onSubmit={(event) => {
              event.preventDefault()
              void handleRename()
            }}
          >
            <input
              ref={renameInputRef}
              className="rename-field"
              value={renameValue}
              maxLength={60}
              placeholder="输入书名"
              onChange={(event) => setRenameValue(event.target.value)}
              enterKeyHint="done"
            />
            <p className="sheet-note">书名会显示在书架和阅读器顶部，最多 60 个字符。</p>
            <div className="preview-actions">
              <button type="button" className="btn-ghost" onClick={() => setRenaming(null)} disabled={renameBusy}>
                取消
              </button>
              <button type="submit" className="btn-primary" disabled={renameBusy || !renameValue.trim()}>
                {renameBusy ? '保存中…' : '保存'}
              </button>
            </div>
          </form>
        )}
      </Sheet>
    </div>
  )
}
