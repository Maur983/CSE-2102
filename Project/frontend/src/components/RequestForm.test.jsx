import { afterEach, describe, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import RequestForm from './RequestForm'

const reply = (data, ok = true, status = 200) => ({ ok, status, json: async () => data })

function mockFetch(handler) {
  const fn = vi.fn(async (url, options) => handler(String(url), options))
  vi.stubGlobal('fetch', fn)
  return fn
}

function fillAndSend({ budget, reason }) {
  fireEvent.change(screen.getByLabelText(/budget/i), { target: { value: budget } })
  fireEvent.change(screen.getByLabelText(/why do you want it/i), { target: { value: reason } })
  fireEvent.click(screen.getByRole('button', { name: /send request/i }))
}

afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
})

describe('RequestForm', () => {
  it('asks for a budget before contacting the server', () => {
    const fetchMock = mockFetch(() => reply({}))
    render(<RequestForm itemId={2} buyerId={1} />)

    fireEvent.click(screen.getByRole('button', { name: /send request/i }))

    expect(screen.getByRole('alert').textContent).toMatch(/budget/i)
    expect(fetchMock).not.toHaveBeenCalled()
  })

  it('asks for a reason before contacting the server', () => {
    const fetchMock = mockFetch(() => reply({}))
    render(<RequestForm itemId={2} buyerId={1} />)

    fillAndSend({ budget: '55', reason: '   ' })

    expect(screen.getByRole('alert').textContent).toMatch(/why you want/i)
    expect(fetchMock).not.toHaveBeenCalled()
  })

  it('sends the request and reports success', async () => {
    const fetchMock = mockFetch(() => reply({ message: 'success', request_id: 7 }, true, 201))
    const onSuccess = vi.fn()
    render(<RequestForm itemId="2" buyerId="1" onSuccess={onSuccess} />)

    fillAndSend({ budget: '55', reason: '  Expecting a baby  ' })

    await waitFor(() => expect(onSuccess).toHaveBeenCalledWith(7))
    const [url, options] = fetchMock.mock.calls[0]
    expect(url).toMatch(/\/request_buyer$/)
    expect(options.method).toBe('POST')
    // ids must be numbers and the text trimmed, because the backend checks both
    expect(JSON.parse(options.body)).toEqual({
      item_id: 2, buyer_id: 1, budget: 55, request: 'Expecting a baby',
    })
  })

  it('shows the message the server sends back', async () => {
    mockFetch(() => reply({ message: 'you already have a pending request for this item' }, false, 400))
    const onSuccess = vi.fn()
    render(<RequestForm itemId={2} buyerId={1} onSuccess={onSuccess} />)

    fillAndSend({ budget: '55', reason: 'Please' })

    expect((await screen.findByRole('alert')).textContent).toMatch(/already have a pending request/)
    expect(onSuccess).not.toHaveBeenCalled()
  })

  it('tells the buyer when the server cannot be reached', async () => {
    mockFetch(() => { throw new Error('network down') })
    render(<RequestForm itemId={2} buyerId={1} />)

    fillAndSend({ budget: '55', reason: 'Please' })

    expect((await screen.findByRole('alert')).textContent).toMatch(/cannot reach the server/i)
  })
})