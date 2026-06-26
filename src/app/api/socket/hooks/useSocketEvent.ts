// hooks/useSocketEvent.ts
// Hook chuyên lắng nghe event: tự cleanup, tránh memory leak

import { useEffect, useRef } from 'react'
import { socketManager } from '@/lib/socketManager'

export function useSocketEvent<T = unknown>(
  event: string,
  handler: (data: T) => void,
  deps: React.DependencyList = []
) {
  // Dùng ref để handler luôn fresh, không cần re-subscribe
  const handlerRef = useRef(handler)
  useEffect(() => { handlerRef.current = handler })

  useEffect(() => {
    const socket = socketManager.getSocket()
    if (!socket) return

    const stableHandler = (data: T) => handlerRef.current(data)

    socket.on(event, stableHandler)

    // Cleanup quan trọng: remove đúng reference
    return () => { socket.off(event, stableHandler) }
  }, [event, ...deps]) // eslint-disable-line react-hooks/exhaustive-deps
}

// Variant: lắng nghe 1 lần rồi tự hủy
export function useSocketEventOnce<T = unknown>(
  event: string,
  handler: (data: T) => void
) {
  useEffect(() => {
    const socket = socketManager.getSocket()
    if (!socket) return
    socket.once(event, handler)
    return () => { socket.off(event, handler) }
  }, []) // eslint-disable-line react-hooks/exhaustive-deps
}
