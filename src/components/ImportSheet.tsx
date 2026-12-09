import { useRef, useState, type DragEvent } from 'react'
import { useLibrary } from '../store/library'
import { useToast } from './Toast'
import { importFile } from '../lib/importBook'
import { Sheet } from './Sheet'

interface Props {
  open: boolean
  onClose: () => void
}

export function ImportSheet({ open, onClose }: Props) {
  const add = useLibrary((state) => state.add)
  const toast = useToast()
  const inputRef = useRef<HTMLInputElement>(null)
  const [busy, setBusy] = useState(false)
  const [over, setOver] = useState(false)

  const handleFiles = async (files: File[]) => {
    if (!files.length || busy) return
    setBusy(true)
    let added = 0
    const errors: string[] = []
    for (const file of files) {
      try {
        const book = await importFile(file)
        add(book)
        added += 1
      } catch (error) {
        errors.push(error instanceof Error ? error.message : '导入失败')
      }
    }
    setBusy(false)
    if (added) toast(`已加入书架 ${added} 本`)
    if (errors.length) toast(errors[0])
    if (added) onClose()
  }

  const handleDrop = (event: DragEvent<HTMLButtonElement>) => {
    event.preventDefault()
    setOver(false)
    void handleFiles([...event.dataTransfer.files])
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
        <strong>{busy ? '正在解析…' : '选择或拖入文件'}</strong>
        <span>支持 .txt 与 .pdf，单本不超过 200MB</span>
      </button>
      <p className="sheet-note">
        书籍与阅读进度保存在浏览器 IndexedDB 中。清除浏览器数据会一并删除，建议保留常用设备。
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
