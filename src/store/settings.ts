import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import type { FontKind, ReadingMode, ReaderSettings, ThemeName } from '../types'

interface SettingsState extends ReaderSettings {
  setTheme: (theme: ThemeName) => void
  setFont: (font: FontKind) => void
  setSize: (size: number) => void
  setLineHeight: (lineHeight: number) => void
  setMode: (mode: ReadingMode) => void
}

export const useSettings = create<SettingsState>()(
  persist(
    (set) => ({
      theme: 'paper',
      font: 'serif',
      size: 18,
      lineHeight: 1.95,
      mode: 'page',
      setTheme: (theme) => set({ theme }),
      setFont: (font) => set({ font }),
      setSize: (size) => set({ size: Math.min(26, Math.max(14, size)) }),
      setLineHeight: (lineHeight) => set({ lineHeight }),
      setMode: (mode) => set({ mode }),
    }),
    { name: 'shiye.settings' },
  ),
)
