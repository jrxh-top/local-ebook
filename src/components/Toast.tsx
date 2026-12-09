import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from 'react'

interface ToastAction {
  label: string
  onClick: () => void
}

interface ToastState {
  message: string
  action?: ToastAction
}

type ShowToast = (message: string, action?: ToastAction) => void

const ToastContext = createContext<ShowToast>(() => {})

export function useToast() {
  return useContext(ToastContext)
}

export function ToastProvider({ children }: { children: ReactNode }) {
  const [toast, setToast] = useState<ToastState | null>(null)
  const timerRef = useRef<number>(0)

  const show = useCallback<ShowToast>((message, action) => {
    window.clearTimeout(timerRef.current)
    setToast({ message, action })
    timerRef.current = window.setTimeout(() => setToast(null), action ? 5200 : 2200)
  }, [])

  useEffect(() => () => window.clearTimeout(timerRef.current), [])

  return (
    <ToastContext.Provider value={show}>
      {children}
      <div className={`toast ${toast ? 'is-on' : ''}`} role="status" aria-live="polite">
        <span>{toast?.message}</span>
        {toast?.action && (
          <button
            onClick={() => {
              toast.action?.onClick()
              setToast(null)
            }}
          >
            {toast.action.label}
          </button>
        )}
      </div>
    </ToastContext.Provider>
  )
}
