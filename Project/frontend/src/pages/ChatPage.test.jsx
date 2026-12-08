import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import ChatPage from './ChatPage'

const reply = (data, ok = true, status = 200) => ({ ok, status, json: async () => data })

// Request 4: user 1 (Dani) is the buyer, user 2 (Marcus) sells the stroller
const CHAT = {
  request_id: 4, item_title: 'Baby stroller', buyer_id: 1, seller_id: 2,
  messages: [
    { message_id: 1, sender_id: 1, receiver_id: 2, text: 'Is it still available?', created_at: '2026-12-02 10:00:00' },
    { message_id: 2, sender_id: 2, receiver_id: 1, text: 'Yes it is!', created_at: '2026-12-02 10:01:00' },
  ],
}

// Answers the two chat addresses; `chat` can be a function so tests can change it between calls
function mockBackend({ chat = CHAT, load = null, send = reply({ message: 'success' }, true, 201) } = {}) {
  const fn = vi.fn(async (url, options) => {
    const address = String(url)
    if (address.includes('/messages?')) return load ? load() : reply(typeof chat === 'function' ? chat() : chat)
    if (address.endsWith('/message') && options?.method === 'POST') return send
    return reply({}, false, 404)
  })
  vi.stubGlobal('fetch', fn)
  return fn
}

function renderChat() {
  return render(
    <MemoryRouter initialEntries={['/chat/4']}>
      <Routes>
        <Route path="/chat/:requestId" element={<ChatPage />} />
        <Route path="/requests" element={<p>Requests page</p>} />
        <Route path="/" element={<p>Browse page</p>} />
      </Routes>
    </MemoryRouter>,
  )
}

function typeAndSend(message) {
  fireEvent.change(screen.getByLabelText('Message'), { target: { value: message } })
  fireEvent.click(screen.getByRole('button', { name: 'Send' }))
}

beforeEach(() => sessionStorage.setItem('user_id', '1')) // the buyer

afterEach(() => {
  cleanup()
  sessionStorage.clear()
  vi.unstubAllGlobals()
})

describe('ChatPage', () => {
  it('shows the item and the conversation', async () => {
    const fetchMock = mockBackend()
    renderChat()

    expect(await screen.findByText('Is it still available?')).toBeTruthy()
    expect(screen.getByText('Yes it is!')).toBeTruthy()
    expect(screen.getByText(/Chat about Baby stroller/)).toBeTruthy()
    expect(screen.getByText(/You are the buyer/)).toBeTruthy()
    // the chat is requested for this request and this user
    expect(fetchMock.mock.calls[0][0]).toMatch(/\/messages\?request_id=4&user_id=1$/)
  })

  it('tells the seller they are the seller, and goes back to the Requests page', async () => {
    sessionStorage.setItem('user_id', '2')
    mockBackend()
    renderChat()

    expect(await screen.findByText(/You are the seller/)).toBeTruthy()
    fireEvent.click(screen.getByRole('link', { name: /back/i }))
    expect(await screen.findByText('Requests page')).toBeTruthy()
  })

  it('says so when there are no messages yet', async () => {
    mockBackend({ chat: { ...CHAT, messages: [] } })
    renderChat()

    expect(await screen.findByText(/No messages yet/)).toBeTruthy()
  })

  it('sends a message to the other person, trimmed, and shows it', async () => {
    let current = CHAT
    const fetchMock = mockBackend({ chat: () => current })
    renderChat()
    await screen.findByText('Yes it is!')

    current = {
      ...CHAT,
      messages: [...CHAT.messages,
        { message_id: 3, sender_id: 1, receiver_id: 2, text: 'Great, can I pick it up Friday?', created_at: '2026-12-02 10:02:00' }],
    }
    typeAndSend('  Great, can I pick it up Friday?  ')

    expect(await screen.findByText('Great, can I pick it up Friday?')).toBeTruthy()
    const post = fetchMock.mock.calls.find(([, options]) => options?.method === 'POST')
    expect(String(post[0])).toMatch(/\/message$/)
    // ids are numbers, the receiver is the seller, the text is trimmed
    expect(JSON.parse(post[1].body)).toEqual({
      sender_id: 1, receiver_id: 2, request_id: 4, text: 'Great, can I pick it up Friday?',
    })
    expect(screen.getByLabelText('Message').value).toBe('') // the box is cleared
  })

  it('the seller sends to the buyer', async () => {
    sessionStorage.setItem('user_id', '2')
    const fetchMock = mockBackend()
    renderChat()
    await screen.findByText('Yes it is!')

    typeAndSend('See you Friday')

    await waitFor(() => {
      const post = fetchMock.mock.calls.find(([, options]) => options?.method === 'POST')
      expect(JSON.parse(post[1].body)).toMatchObject({ sender_id: 2, receiver_id: 1 })
    })
  })

  it('does not send an empty message', async () => {
    const fetchMock = mockBackend()
    renderChat()
    await screen.findByText('Yes it is!')

    typeAndSend('   ')

    expect((await screen.findByRole('alert')).textContent).toMatch(/type a message/i)
    expect(fetchMock.mock.calls.some(([, options]) => options?.method === 'POST')).toBe(false)
  })

  it('shows the server message when sending fails and keeps what was typed', async () => {
    mockBackend({ send: reply({ message: 'only the buyer and seller of this request can message each other' }, false, 403) })
    renderChat()
    await screen.findByText('Yes it is!')

    typeAndSend('hello')

    expect((await screen.findByRole('alert')).textContent).toMatch(/only the buyer and seller/)
    expect(screen.getByLabelText('Message').value).toBe('hello')
  })

  it('shows why a user who is not part of the chat cannot see it', async () => {
    sessionStorage.setItem('user_id', '3')
    mockBackend({ load: () => reply({ message: 'only the buyer and seller of this request can see this chat' }, false, 403) })
    renderChat()

    expect((await screen.findByRole('alert')).textContent).toMatch(/only the buyer and seller/)
    expect(screen.queryByRole('button', { name: 'Send' })).toBeNull()
  })

  it('tells the user when the server cannot be reached', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => { throw new Error('network down') }))
    renderChat()

    expect((await screen.findByRole('alert')).textContent).toMatch(/cannot reach the server/i)
  })

  it('checks for new messages by itself', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true })
    try {
      let current = CHAT
      mockBackend({ chat: () => current })
      renderChat()
      await screen.findByText('Yes it is!')

      current = {
        ...CHAT,
        messages: [...CHAT.messages,
          { message_id: 3, sender_id: 2, receiver_id: 1, text: 'Still here if you want it', created_at: '2026-12-02 10:05:00' }],
      }
      await vi.advanceTimersByTimeAsync(5500)

      expect(await screen.findByText('Still here if you want it')).toBeTruthy()
    } finally {
      vi.useRealTimers()
    }
  })
})