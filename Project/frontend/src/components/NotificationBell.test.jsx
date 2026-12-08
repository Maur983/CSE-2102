import { afterEach, describe, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import NotificationBell from './NotificationBell'

const reply = (data, ok = true, status = 200) => ({ ok, status, json: async () => data })

const TWO_UNREAD = {
  unread_count: 2,
  notifications: [
    { notification_id: 2, listing_id: 2, message: 'New request for "Baby stroller" with a $55.00 budget',
      is_read: 0, created_at: '2026-11-30 01:00:00' },
    { notification_id: 1, listing_id: 2, message: 'New request for "Baby stroller" with a $50.00 budget',
      is_read: 0, created_at: '2026-11-30 00:00:00' },
  ],
}

function mockFetch(handler) {
  const fn = vi.fn(async (url, options) => handler(String(url), options))
  vi.stubGlobal('fetch', fn)
  return fn
}

function renderBell() {
  return render(<MemoryRouter><NotificationBell userId={2} /></MemoryRouter>)
}

afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
})

describe('NotificationBell', () => {
  it('shows how many notifications are unread', async () => {
    const fetchMock = mockFetch(() => reply(TWO_UNREAD))
    renderBell()

    expect(await screen.findByText('2')).toBeTruthy()
    expect(fetchMock.mock.calls[0][0]).toMatch(/\/notifications\?user_id=2$/)
  })

  it('lists the notifications when opened and marks them read', async () => {
    const fetchMock = mockFetch((url) =>
      url.includes('/notifications_read') ? reply({ message: 'success', updated: 2 }) : reply(TWO_UNREAD))
    renderBell()
    await screen.findByText('2')

    fireEvent.click(screen.getByRole('button', { name: 'Notifications' }))

    expect(screen.getByText(/\$55\.00 budget/)).toBeTruthy()
    expect(screen.getByText(/\$50\.00 budget/)).toBeTruthy()
    await waitFor(() => expect(screen.queryByText('2')).toBeNull()) // badge cleared
    const put = fetchMock.mock.calls.find(([, options]) => options?.method === 'PUT')
    expect(String(put[0])).toMatch(/\/notifications_read$/)
    expect(JSON.parse(put[1].body)).toEqual({ user_id: 2 })
  })

  it('links each notification to its listing', async () => {
    mockFetch(() => reply(TWO_UNREAD))
    renderBell()
    await screen.findByText('2')

    fireEvent.click(screen.getByRole('button', { name: 'Notifications' }))

    const link = screen.getByText(/\$55\.00 budget/).closest('a')
    expect(link.getAttribute('href')).toBe('/listing/2')
  })

  it('links a new-message notification to its chat', async () => {
    mockFetch(() => reply({
      unread_count: 1,
      notifications: [
        { notification_id: 5, type: 'new_message', request_id: 4, listing_id: 2,
          message: 'New message from dani_ortiz about "Baby stroller"', is_read: 0, created_at: '2026-12-02 10:00:00' },
      ],
    }))
    renderBell()
    await screen.findByText('1')

    fireEvent.click(screen.getByRole('button', { name: 'Notifications' }))

    const link = screen.getByText(/New message from dani_ortiz/).closest('a')
    expect(link.getAttribute('href')).toBe('/chat/4')
  })

  it('says when there is nothing new', async () => {
    mockFetch(() => reply({ unread_count: 0, notifications: [] }))
    renderBell()

    fireEvent.click(screen.getByRole('button', { name: 'Notifications' }))

    expect(screen.getByText('No notifications yet.')).toBeTruthy()
  })

  it('keeps working when the server cannot be reached', async () => {
    const fetchMock = mockFetch(() => { throw new Error('network down') })
    renderBell()

    await waitFor(() => expect(fetchMock).toHaveBeenCalled())
    expect(screen.getByRole('button', { name: 'Notifications' })).toBeTruthy()
    expect(screen.queryByText('2')).toBeNull()
  })
})