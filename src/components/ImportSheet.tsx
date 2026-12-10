import { useEffect, useMemo, useRef, useState, type DragEvent } from 'react'
import type { ChapterRule } from '../types'
import { useLibrary } from '../store/library'
import { useToast } from './Toast'
import { importFile } from '../lib/importBook'
import { decodeBuffer, looksCorrupted, parseChapters } from '../lib/txt'
import { detectFormat } from '../lib/format'
import { ChapterRulePicker } from './ChapterRulePicker'
import { Sheet } from './Sheet'

interface Props {
  open: boolean
  onClose: () => void
}

interface PendingTxt {
  files: File[]
  text: string
  encoding: string
  name: string
}

const MAX_BYTES = 200 * 1024 * 1024

export function ImportSheet({ open, onClose }: Props) {
  const add = useLibrary((state) => state.add)
  const toast = useToast()
  const inputRef = useRef<HTMLInputElement>(null)
  const [busy, setBusy] = useState(false)
  const [over, setOver] = useState(false)
  const [pending, setPending] = useState<PendingTxt | null>(null)
  const [imported, setImported] = useState(0)
  const [rule, setRule] = useState<ChapterRule>('auto')
  const [pattern, setPattern] = useState('')

  useEffect(() => {
    if (!open) {
      setPending(null)
      setBusy(false)
    }
  }, [open])

  const parsed = useMemo(
    () => (pending ? parseChapters(pending.text, { rule, pattern }) : null),
    [pending, rule, pattern],
  )

  const corrupt = useMemo(() => (pending ? looksCorrupted(pending.text) : false), [pending])

  const handleFiles = async (files: File[]) => {
    if (!files.length || busy) return
    setBusy(true)
    const errors: string[] = []
    const txts: File[] = []
    let added = 0

    for (const file of files) {
      const format = detectFormat(file)
      if (!format) {
        errors.push(`不支持的格式：${file.name}`)
        continue
      }
      if (file.size > MAX_BYTES) {
        errors.push(`《${file.name}》超过 200MB，暂不支持`)
        continue
      }
      if (format === 'PDF') {
        try {
          add(await importFile(file))
          added += 1
        } catch (error) {
          errors.push(error instanceof Error ? error.message : '导入失败')
        }
      } else {
        txts.push(file)
      }
    }

    if (txts.length) {
      const first = txts[0]
      try {
        const decoded = decodeBuffer(await first.arrayBuffer())
        if (!decoded.text.trim()) throw new Error(`《${first.name}》内容为空`)
        setImported(added)
        setRule('auto')
        setPattern('')
        setPending({ files: txts, text: decoded.text, encoding: decoded.encoding, name: first.name })
        setBusy(false)
        if (errors.length) toast(errors[0])
        return
      } catch (error) {
        errors.push(error instanceof Error ? error.message : '读取失败')
      }
    }

    setBusy(false)
    if (added) toast(`已加入书架 ${added} 本`)
    if (errors.length) toast(errors[0])
    if (added && !errors.length) onClose()
  }

  const confirmImport = async () => {
    if (!pending || busy) return
    setBusy(true)
    let added = imported
    const errors: string[] = []
    for (let index = 0; index < pending.files.length; index += 1) {
      const file = pending.files[index]
      try {
        const input =
          index === 0
            ? { text: pending.text, encoding: pending.encoding, rule, pattern }
            : { ...decodeBuffer(await file.arrayBuffer()), rule, pattern }
        add(await importFile(file, input))
        added += 1
      } catch (error) {
        errors.push(error instanceof Error ? error.message : '导入失败')
      }
    }
    setBusy(false)
    setPending(null)
    if (added) toast(`已加入书架 ${added} 本`)
    if (errors.length) toast(errors[0])
    if (added) onClose()
  }

  const handleDrop = (event: DragEvent<HTMLButtonElement>) => {
    event.preventDefault()
    setOver(false)
    void handleFiles([...event.dataTransfer.files])
  }

  if (pending) {
    return (
      <Sheet
        open={open}
        onClose={() => setPending(null)}
        title="导入预览"
        subtitle={`${pending.name} · ${pending.encoding}`}
      >
        <p className="sheet-desc">
          共 {pending.text.length.toLocaleString('zh-CN')} 字
          {pending.files.length > 1 ? `，本次将按同一规则导入 ${pending.files.length} 本 TXT` : ''}
          。确认章节切分无误后再加入书架。
        </p>
        {corrupt && (
          <p className="parse-status is-warn">
            文件内容疑似已损坏（大量问号、缺少中文），建议重新获取源文件后再导入。
          </p>
        )}
        <ChapterRulePicker
          value={{ rule, pattern }}
          onChange={({ rule: nextRule, pattern: nextPattern }) => {
            setRule(nextRule)
            setPattern(nextPattern)
          }}
          result={parsed}
        />
        <div className="preview-actions">
          <button className="btn-ghost" onClick={() => setPending(null)} disabled={busy}>
            取消
          </button>
          <button className="btn-primary" onClick={() => void confirmImport()} disabled={busy || !parsed}>
            {busy ? '正在导入…' : '加入书架'}
          </button>
        </div>
      </Sheet>
    )
  }

  return (
    <Sheet open={open} onClose={onClose} title="导入电子书" subtitle="TXT · PDF">
      <p className="sheet-desc">从手机本地选择文件，支持多选。文件只保存在本机浏览器，不会上传。</p>
      <button
        className={`dropzone ${over ? 'is-over' : ''} ${busy ? 'is-busy' : ''}`}
        onClick={() => inputRef.current?.click()}
        onDragOver={(event) => {
          event.preventDefault()
          setOver(true)
        }}
        onDragLeave={() => setOver(false)}
        onDrop={handleDrop}
        disabled={busy}
      >
        <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M12 16V4m0 0L7.5 8.5M12 4l4.5 4.5" />
          <path d="M4 15v3a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-3" />
        </svg>
        <strong>{busy ? '正在读取…' : '选择或拖入文件'}</strong>
        <span>支持 .txt 与 .pdf，单本不超过 200MB</span>
      </button>
      <p className="sheet-note">
        导入 TXT 时会先显示章节切分预览，可切换解析规则后再确认。书籍与阅读进度保存在浏览器
        IndexedDB 中，清除浏览器数据会一并删除。
      </p>
      <input
        ref={inputRef}
        type="file"
        accept=".txt,.pdf,text/plain,application/pdf"
        multiple
        hidden
        onChange={(event) => {
          const files = event.target.files
          if (files?.length) void handleFiles([...files])
          event.target.value = ''
        }}
      />
    </Sheet>
  )
}
