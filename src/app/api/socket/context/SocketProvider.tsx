// context/SocketProvider.tsx
import { createContext, useContext, useEffect, useState, ReactNode } from 'react'
import { Socket } from 'socket.io-client'
import { socketManager } from '@/lib/socketManager'
import { useAuth } from '@/hooks/useAuth' // hook auth của bạn

type SocketContextValue = {
  socket: Socket | null
  isConnected: boolean
  isReconnecting: boolean
}

const SocketContext = createContext<SocketContextValue>({
  socket: null, isConnected: false, isReconnecting: false
})

export function SocketProvider({ children }: { children: ReactNode }) {
  const { token } = useAuth()
  const [socket, setSocket] = useState<Socket | null>(null)
  const [isConnected, setConnected] = useState(false)
  const [isReconnecting, setReconnecting] = useState(false)

  useEffect(() => {
    if (!token) return // Không connect nếu chưa đăng nhập

    const s = socketManager.connect({ auth: { token } })
    setSocket(s)

    s.on('connect', () => { setConnected(true); setReconnecting(false) })
    s.on('disconnect', () => setConnected(false))
    s.on('reconnect_attempt', () => setReconnecting(true))
    s.on('reconnect', () => setReconnecting(false))

    return () => {
      // Disconnect khi user logout (token = null)
      socketManager.disconnect()
      setSocket(null)
    }
  }, [token]) // Re-connect khi token thay đổi

  return (
    <SocketContext.Provider value={{ socket, isConnected, isReconnecting }}>
      {children}
    </SocketContext.Provider>
  )
}

export const useSocketContext = () => useContext(SocketContext)
