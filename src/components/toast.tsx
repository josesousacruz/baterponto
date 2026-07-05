'use client'

import { createContext, useCallback, useContext, useRef, useState } from 'react'

type ToastVariant = 'success' | 'error'
interface ToastItem {
  id: number
  message: string
  variant: ToastVariant
}

const ToastContext = createContext<(message: string, variant?: ToastVariant) => void>(() => {})

export function useToast() {
  return useContext(ToastContext)
}

export function ToastProvider({ children }: { children: React.ReactNode }) {
  const [toasts, setToasts] = useState<ToastItem[]>([])
  const nextId = useRef(1)

  const show = useCallback((message: string, variant: ToastVariant = 'success') => {
    const id = nextId.current++
    setToasts((current) => [...current, { id, message, variant }])
    // Duração proporcional ao tamanho (tempo de leitura), entre 4s e 8s.
    const duracao = Math.min(8000, Math.max(4000, 2000 + message.length * 55))
    setTimeout(() => setToasts((current) => current.filter((toast) => toast.id !== id)), duracao)
  }, [])

  return (
    <ToastContext.Provider value={show}>
      {children}
      <div className="pointer-events-none fixed bottom-24 left-1/2 z-40 flex w-full max-w-[430px] -translate-x-1/2 flex-col items-center gap-2 px-4">
        {toasts.map((toast) => (
          <div
            key={toast.id}
            className={`animate-punch-in pointer-events-auto w-full rounded-xl px-4 py-3 text-center text-sm font-semibold shadow-lg ${
              toast.variant === 'error' ? 'bg-negative text-black' : 'bg-positive text-black'
            }`}
          >
            {toast.message}
          </div>
        ))}
      </div>
    </ToastContext.Provider>
  )
}
