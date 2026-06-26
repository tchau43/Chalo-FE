// components/ChatRoom.tsx — ví dụ chat room
import { useState } from 'react'
import { useSocket } from '@/hooks/useSocket'
import { useSocketEvent } from '@/hooks/useSocketEvent'

type Message = { id: string; text: string; from: string; at: string }

export function ChatRoom({ roomId }: { roomId: string }) {
  const { status, emit, emitWithAck } = useSocket()
  const [messages, setMessages] = useState<Message[]>([])
  const [text, setText] = useState('')
  const [typing, setTyping] = useState('')

  // Lắng nghe message mới từ server
  useSocketEvent<Message>('message:new', (msg) => {
    setMessages(prev => [...prev, msg])
  })

  // Lắng nghe typing indicator
  useSocketEvent<{ user: string }>('user:typing', ({ user }) => {
    setTyping(`${user} đang gõ...`)
    setTimeout(() => setTyping(''), 2000)
  })

  const handleSend = async () => {
    if (!text.trim()) return

    // emitWithAck: server confirm message đã lưu DB
    try {
      const saved = await emitWithAck<{text:string;room:string}, Message>(
        'message:send', { text, room: roomId }
      )
      setText('')
      console.log('Saved with id:', saved.id)
    } catch {
      console.error('Gửi thất bại')
    }
  }

  const handleTyping = () => {
    // Fire and forget — không cần ack
    emit('user:typing', { room: roomId })
  }

  return (
    <div>
      <p>Status: {status}</p>
      {messages.map(m => <div key={m.id}>{m.from}: {m.text}</div>)}
      {typing && <small>{typing}</small>}
      <input value={text} onChange={e => { setText(e.target.value); handleTyping() }} />
      <button onClick={handleSend} disabled={status !== 'connected'}>Gửi</button>
    </div>
  )
}
