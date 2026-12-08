import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import ListingPage from './ListingPage'

const STROLLER = {
  listing_id: 2, seller_id: 2, title: 'Baby stroller', description: 'Folds flat',
  asking_price: 60, condition: 'Like New', pickup_location: 'Raleigh, NC', status: 'active',
}

const PENDING = { request_id: 3, buyer_id: 1, budget: 55, reason: 'Expecting a baby', status: 'pending' }

const reply = (data, ok = true, status = 200) => ({ ok, status, json: async () => data })

// Answers each backend address with the data the test supplies
function mockBackend({ item = STROLLER, requests = [] } = {}) {
  const fn = vi.fn(async (url) => {
    const address = String(url)
    if (address.includes('/listing_buyer')) {
      return item ? reply(item) : reply({ message: 'item not found' }, false, 404)
    }
    if (address.includes('/request_seller')) return reply(requests)
    if (address.includes('/request_buyer')) return reply({ message: 'success', request_id: 9 }, true, 201)
    return reply({}, false, 404)
  })
  vi.stubGlobal('fetch', fn)
  return fn
}

function renderPage() {
  return render(
    <MemoryRouter initialEntries={['/listing/2']}>
      <Routes>
        <Route path="/listing/:id" element={<ListingPage />} />
        <Route path="/requests" element={<p>Requests page</p>} />
        <Route path="/" element={<p>Browse page</p>} />
      </Routes>
    </MemoryRouter>,
  )
}

beforeEach(() => sessionStorage.setItem('user_id', '1')) // user 1 is a buyer; user 2 sells the stroller

afterEach(() => {
  cleanup()
  sessionStorage.clear()
  localStorage.clear()
  vi.unstubAllGlobals()
})

describe('ListingPage', () => {
  it('shows the item and a Buy button to another user', async () => {
    mockBackend()
    renderPage()

    expect(await screen.findByText('Baby stroller')).toBeTruthy()
    expect(screen.getByText('$60')).toBeTruthy()
    expect(screen.getByRole('button', { name: 'Buy' })).toBeTruthy()
  })

  it('opens the request form from the Buy button and confirms after sending', async () => {
    const fetchMock = mockBackend()
    renderPage()

    fireEvent.click(await screen.findByRole('button', { name: 'Buy' }))
    fireEvent.change(screen.getByLabelText(/budget/i), { target: { value: '55' } })
    fireEvent.change(screen.getByLabelText(/why do you want it/i), { target: { value: 'Expecting a baby' } })
    fireEvent.click(screen.getByRole('button', { name: /send request/i }))

    expect(await screen.findByText(/request submitted/i)).toBeTruthy()
    expect(screen.queryByRole('button', { name: 'Buy' })).toBeNull()
    // The buyer can go straight to a chat with the seller about the new request (id 9)
    expect(screen.getByRole('link', { name: 'Message the seller' }).getAttribute('href')).toBe('/chat/9')
    const post = fetchMock.mock.calls.find(([url]) => String(url).includes('/request_buyer'))
    expect(JSON.parse(post[1].body)).toMatchObject({ item_id: 2, buyer_id: 1, budget: 55 })
  })

  it('lets the buyer close the form again', async () => {
    mockBackend()
    renderPage()

    fireEvent.click(await screen.findByRole('button', { name: 'Buy' }))
    fireEvent.click(screen.getByRole('button', { name: 'Cancel' }))

    expect(screen.getByRole('button', { name: 'Buy' })).toBeTruthy()
  })

  it('does not offer Buy on your own listing, and lists its requests', async () => {
    sessionStorage.setItem('user_id', '2')
    mockBackend({ requests: [PENDING] })
    renderPage()

    expect(await screen.findByText('This is your listing.')).toBeTruthy()
    expect(screen.queryByRole('button', { name: 'Buy' })).toBeNull()
    expect(await screen.findByText('Expecting a baby')).toBeTruthy()
  })

  it('gives the seller a link to the Requests page for this item', async () => {
    sessionStorage.setItem('user_id', '2')
    mockBackend({ requests: [PENDING] })
    renderPage()

    fireEvent.click(await screen.findByRole('link', { name: 'Manage requests' }))

    expect(await screen.findByText('Requests page')).toBeTruthy()
    // The Requests page reads this to know which item's requests to show
    expect(localStorage.getItem('selectedItemId')).toBe('2')
  })

  it('has no Approve or Reject buttons here (that happens on the Requests page, with 2FA)', async () => {
    sessionStorage.setItem('user_id', '2')
    mockBackend({ requests: [PENDING] })
    renderPage()

    await screen.findByText('Expecting a baby')
    expect(screen.queryByRole('button', { name: /accept|approve|decline|reject/i })).toBeNull()
  })

  it('does not show the Manage requests link to a buyer', async () => {
    mockBackend({ requests: [PENDING] })
    renderPage()

    await screen.findByRole('button', { name: 'Buy' })
    expect(screen.queryByRole('link', { name: 'Manage requests' })).toBeNull()
  })

  it('does not offer Buy on an item that is no longer available', async () => {
    mockBackend({ item: { ...STROLLER, status: 'sold' } })
    renderPage()

    expect(await screen.findByText(/no longer available/i)).toBeTruthy()
    expect(screen.queryByRole('button', { name: 'Buy' })).toBeNull()
  })

  it('shows an error when the item does not exist', async () => {
    mockBackend({ item: null })
    renderPage()

    await waitFor(() => expect(screen.getByText(/does not exist/i)).toBeTruthy())
  })
})