// lib/socketManager.ts
// Singleton: đảm bảo chỉ có 1 kết nối duy nhất trong toàn app

import { io, Socket } from 'socket.io-client'

type SocketOptions = {
  url?: string
  path?: string
  auth?: Record<string, string>
}

class SocketManager {
  private socket: Socket | null = null
  private reconnectAttempts = 0
  private readonly MAX_ATTEMPTS = 5

  connect(options: SocketOptions = {}): Socket {
    if (this.socket?.connected) return this.socket

    const {
      url = process.env.NEXT_PUBLIC_WS_URL ?? '',
      path = '/socket.io',
      auth = {}
    } = options

    this.socket = io(url, {
      path,
      auth,
      // Tự reconnect với backoff
      reconnection: true,
      reconnectionAttempts: this.MAX_ATTEMPTS,
      reconnectionDelay: 1000,
      reconnectionDelayMax: 10000,
      randomizationFactor: 0.5,
      // Timeout handshake
      timeout: 10000,
      // Ưu tiên WebSocket, fallback về polling
      transports: ['websocket', 'polling'],
      // Gửi credentials nếu cần (cookie auth)
      withCredentials: true,
    })

    this.registerCoreEvents()
    return this.socket
  }

  private registerCoreEvents() {
    if (!this.socket) return

    this.socket.on('connect', () => {
      this.reconnectAttempts = 0
      console.log(`[WS] connected: ${this.socket?.id}`)
    })

    this.socket.on('disconnect', (reason) => {
      console.warn(`[WS] disconnected: ${reason}`)
      // Nếu server chủ động kick, không reconnect
      if (reason === 'io server disconnect') {
        this.socket?.connect()
      }
    })

    this.socket.on('connect_error', (err) => {
      this.reconnectAttempts++
      console.error(`[WS] error (${this.reconnectAttempts}/${this.MAX_ATTEMPTS}): ${err.message}`)
    })
  }

  getSocket(): Socket | null {
    return this.socket
  }

  disconnect() {
    this.socket?.disconnect()
    this.socket = null
  }
}

// Export singleton instance
export const socketManager = new SocketManager()
