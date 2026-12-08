import { useCallback, useEffect, useRef, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { API_URL } from '../api'

const POLL_MS = 5000 // look for new messages every 5 seconds
const MAX_TEXT = 500

// Chat between a request's buyer and the item's seller, at /chat/:requestId.
export default function ChatPage() {
  const { requestId } = useParams()
  // key makes React start a fresh chat whenever the address changes
  return <Chat key={requestId} requestId={requestId} />
}

function Chat({ requestId }) {
  const userId = Number(sessionStorage.getItem('user_id'))

  const [chat, setChat] = useState(null) // { item_title, buyer_id, seller_id, messages }
  const [error, setError] = useState('')
  const [text, setText] = useState('')
  const [sending, setSending] = useState(false)
  const [sendError, setSendError] = useState('')
  const bottomRef = useRef(null)

  // State is only set inside the .then callbacks, never directly in an effect.
  const load = useCallback(() => (
    Promise.resolve()
      .then(() => fetch(`${API_URL}/messages?request_id=${encodeURIComponent(requestId)}&user_id=${userId}`))
      .then(async (res) => {
        const data = await res.json().catch(() => ({}))
        if (!res.ok) {
          const failure = new Error('server refused')
          failure.serverMessage = data.message || 'Could not load this conversation.'
          throw failure
        }
        return data
      })
      .then((data) => {
        setChat(data)
        setError('')
      })
      .catch((err) => setError(err.serverMessage || 'Cannot reach the server. Is the backend running?'))
  ), [requestId, userId])

  useEffect(() => {
    load()
    const timer = setInterval(load, POLL_MS)
    return () => clearInterval(timer)
  }, [load])

  // Keep the newest message in view
  const messageCount = chat ? chat.messages.length : 0
  useEffect(() => {
    if (bottomRef.current && bottomRef.current.scrollIntoView) {
      bottomRef.current.scrollIntoView({ block: 'end' })
    }
  }, [messageCount])

  async function handleSend(e) {
    e.preventDefault() // no page reload
    setSendError('')
    const message = text.trim()
    if (message === '') {
      setSendError('Type a message first.')
      return
    }

    const otherId = userId === chat.buyer_id ? chat.seller_id : chat.buyer_id
    setSending(true)
    try {
      const res = await fetch(`${API_URL}/message`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          sender_id: userId,
          receiver_id: otherId,
          request_id: Number(requestId),
          text: message,
        }),
      })
      const data = await res.json().catch(() => ({}))
      if (res.ok) {
        setText('')
        await load() // show it straight away
      } else {
        setSendError(data.message || 'Could not send your message.')
      }
    } catch {
      setSendError('Cannot reach the server. Is the backend running?')
    } finally {
      setSending(false)
    }
  }

  // Nothing to show until the first load works (or fails)
  if (chat === null) {
    return error
      ? <div className="alert alert-danger" role="alert">{error}</div>
      : <p className="text-muted">Loading...</p>
  }

  const isSeller = userId === chat.seller_id

  return (
    <>
      <Link to={isSeller ? '/requests' : '/'} className="small">&larr; Back</Link>

      <div className="card shadow-sm mt-2">
        <div className="card-body">
          <h1 className="h4 mb-0">Chat about {chat.item_title}</h1>
          <p className="small text-muted mb-3">
            {isSeller ? 'You are the seller. Talking with the buyer.' : 'You are the buyer. Talking with the seller.'}
          </p>

          {error && <div className="alert alert-danger py-2" role="alert">{error}</div>}

          <div className="border rounded p-3 mb-3 bg-body-tertiary"
            style={{ height: 360, overflowY: 'auto' }} aria-label="Messages">
            {chat.messages.length === 0 && (
              <p className="text-muted mb-0">No messages yet. Say hello!</p>
            )}
            {chat.messages.map((m) => {
              const mine = m.sender_id === userId
              return (
                <div key={m.message_id}
                  className={`d-flex mb-2 ${mine ? 'justify-content-end' : 'justify-content-start'}`}>
                  <div className={`rounded-3 px-3 py-2 ${mine ? 'bg-primary text-white' : 'bg-white border'}`}
                    style={{ maxWidth: '75%' }}>
                    <div style={{ whiteSpace: 'pre-wrap', overflowWrap: 'anywhere' }}>{m.text}</div>
                    {m.created_at && (
                      <div className={`small ${mine ? 'text-white-50' : 'text-muted'}`}>{m.created_at}</div>
                    )}
                  </div>
                </div>
              )
            })}
            <div ref={bottomRef} />
          </div>

          {sendError && <div className="alert alert-danger py-2" role="alert">{sendError}</div>}

          <form onSubmit={handleSend} className="d-flex gap-2">
            <label className="visually-hidden" htmlFor="chat-text">Message</label>
            <textarea id="chat-text" rows={2} maxLength={MAX_TEXT} className="form-control"
              placeholder="Write a message..."
              value={text} onChange={(e) => setText(e.target.value)} />
            <button type="submit" className="btn btn-primary align-self-end" disabled={sending}>
              {sending ? 'Sending...' : 'Send'}
            </button>
          </form>
          <div className="form-text text-end">{text.length}/{MAX_TEXT}</div>
        </div>
      </div>
    </>
  )
}