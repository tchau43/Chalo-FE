// hooks/useSocket.ts
import { useEffect, useState, useCallback, useRef } from 'react'
import { Socket } from 'socket.io-client'
import { socketManager } from '@/lib/socketManager'

type ConnectionStatus = 'idle' | 'connecting' | 'connected' | 'disconnected' | 'error'

export function useSocket(token?: string) {
  const [status, setStatus] = useState<ConnectionStatus>('idle')
  const [socketId, setSocketId] = useState<string | undefined>()
  const socketRef = useRef<Socket | null>(null)

  useEffect(() => {
    setStatus('connecting')

    const socket = socketManager.connect({
      auth: token ? { token } : {}
    })
    socketRef.current = socket

    const onConnect = () => {
      setStatus('connected')
      setSocketId(socket.id)
    }
    const onDisconnect = () => setStatus('disconnected')
    const onError = () => setStatus('error')

    socket.on('connect', onConnect)
    socket.on('disconnect', onDisconnect)
    socket.on('connect_error', onError)

    // Nếu đã connect sẵn (singleton), sync state ngay
    if (socket.connected) onConnect()

    return () => {
      socket.off('connect', onConnect)
      socket.off('disconnect', onDisconnect)
      socket.off('connect_error', onError)
      // KHÔNG disconnect ở đây — singleton vẫn sống
    }
  }, [token])

  // Emit có type-safe wrapper
  const emit = useCallback(<T>(event: string, data: T) => {
    if (!socketRef.current?.connected) {
      console.warn(`[WS] emit "${event}" khi chưa connected`)
      return false
    }
    socketRef.current.emit(event, data)
    return true
  }, [])

  // Emit + chờ ack từ server (có timeout)
  const emitWithAck = useCallback(<TData, TRes>(
    event: string,
    data: TData,
    timeoutMs = 5000
  ): Promise<TRes> => {
    return new Promise((resolve, reject) => {
      const timer = setTimeout(
        () => reject(new Error('WS ack timeout')), timeoutMs
      )
      socketRef.current?.emit(event, data, (res: TRes) => {
        clearTimeout(timer)
        resolve(res)
      })
    })
  }, [])

  return { status, socketId, emit, emitWithAck, socket: socketRef.current }
}
