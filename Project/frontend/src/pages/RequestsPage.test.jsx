import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest'
import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'
import RequestsPage from './RequestsPage'

vi.mock('../api', () => ({
  API_URL: 'http://localhost:5000',
}))

// Matches the seeded rows in BUYER_REQUESTS for listing_id = 1
const seededBuyerRequests = [
  {
    request_id: 1,
    listing_id: 1,
    buyer_id: 2,
    proposed_budget: 15.0,
    preferred_location: 'Campus',
    max_distance_miles: 5.0,
    pickup_option: 'Pickup',
    needs_delivery: 0, // SQLite integer 0 -> renders 'No'
    pickup_time: 'Evening',
    status: 'pending',
    created_at: '2026-10-02',
  },
  {
    request_id: 2,
    listing_id: 1,
    buyer_id: 3,
    proposed_budget: 12.0,
    preferred_location: 'Library',
    max_distance_miles: 10.0,
    pickup_option: 'Pickup',
    needs_delivery: 1, // SQLite integer 1 -> renders 'Yes'
    pickup_time: 'Night',
    status: 'pending',
    created_at: '2026-10-02',
  },
]

function renderPage() {
  return render(
    <MemoryRouter>
      <RequestsPage />
    </MemoryRouter>
  )
}

async function openApproveModal(user) {
  const approveButtons = await screen.findAllByRole('button', { name: 'Approve' })
  await user.click(approveButtons[0])
  return screen.getByRole('dialog')
}

describe('RequestsPage', () => {
  beforeEach(() => {
    vi.stubGlobal('fetch', vi.fn())
    localStorage.setItem('selectedItemId', '1')
    sessionStorage.setItem('user_id', '1')
  })

  afterEach(() => {
    vi.unstubAllGlobals()
    localStorage.clear()
    sessionStorage.clear()
  })

  it('displays seller requests from the backend', async () => {
    fetch.mockResolvedValueOnce({
      ok: true,
      json: async () => seededBuyerRequests,
    })

    renderPage()

    // Verify GET endpoint is called with itemId from localStorage
    expect(fetch).toHaveBeenCalledWith('http://localhost:5000/request_seller?item_id=1')

    // Verify first seeded request (Marcus Lee, buyer_id: 2)
    expect(await screen.findByText('Request #1')).toBeInTheDocument()
    expect(screen.getByText('Proposed Budget: $15')).toBeInTheDocument()
    expect(screen.getByText(/Pickup · Campus \(5 mi\)/)).toBeInTheDocument()
    expect(screen.getByText(/Pickup Time: Evening · Delivery Needed: No/)).toBeInTheDocument()
    expect(screen.getByText(/Buyer #2 · Listing #1 · 2026-10-02/)).toBeInTheDocument()

    // Verify second seeded request (Priya S, buyer_id: 3)
    expect(screen.getByText('Request #2')).toBeInTheDocument()
    expect(screen.getByText('Proposed Budget: $12')).toBeInTheDocument()
    expect(screen.getByText(/Pickup · Library \(10 mi\)/)).toBeInTheDocument()
    expect(screen.getByText(/Pickup Time: Night · Delivery Needed: Yes/)).toBeInTheDocument()
    expect(screen.getByText(/Buyer #3 · Listing #1 · 2026-10-02/)).toBeInTheDocument()
  })

  it('approves Request #1 with a 2FA code and refreshes the list', async () => {
    const user = userEvent.setup()

    fetch
      .mockResolvedValueOnce({
        ok: true,
        json: async () => seededBuyerRequests,
      })
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({ message: 'request accepted, item marked sold' }),
      })
      .mockResolvedValueOnce({
        ok: true,
        json: async () => [
          { ...seededBuyerRequests[0], status: 'accepted' },
          seededBuyerRequests[1],
        ],
      })

    renderPage()

    const dialog = await openApproveModal(user)
    await user.type(within(dialog).getByLabelText(/6-digit code/), '123456')
    await user.click(within(dialog).getByRole('button', { name: 'Approve' }))

    await waitFor(() => {
      expect(fetch).toHaveBeenCalledWith('http://localhost:5000/request_accept', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          request_id: 1,
          seller_id: 1,
          accept: true,
          code: '123456',
        }),
      })
    })

    expect(await screen.findByText('accepted')).toBeInTheDocument()
    expect(screen.getByText('Transaction successful. The item is marked as sold.')).toBeInTheDocument()
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    // Only Request #2 should still have Approve/Reject buttons
    expect(screen.getAllByRole('button', { name: 'Approve' })).toHaveLength(1)
  })

  it('opens the 2FA popup instead of approving right away', async () => {
    const user = userEvent.setup()
    fetch.mockResolvedValueOnce({ ok: true, json: async () => seededBuyerRequests })

    renderPage()
    const dialog = await openApproveModal(user)

    expect(within(dialog).getByText('Confirm approval of request #1')).toBeInTheDocument()
    expect(fetch).toHaveBeenCalledTimes(1) // only the initial GET
  })

  it('does not send a code that is not 6 digits', async () => {
    const user = userEvent.setup()
    fetch.mockResolvedValueOnce({ ok: true, json: async () => seededBuyerRequests })

    renderPage()
    const dialog = await openApproveModal(user)
    const input = within(dialog).getByLabelText(/6-digit code/)

    await user.type(input, '12ab')
    expect(input).toHaveValue('12') // letters are stripped out
    await user.click(within(dialog).getByRole('button', { name: 'Approve' }))

    expect(
      within(dialog).getByText('Enter the 6-digit code from your authenticator app.')
    ).toBeInTheDocument()
    expect(fetch).toHaveBeenCalledTimes(1) // no PUT was sent
  })

  it('shows an error and keeps the popup open when the code is wrong', async () => {
    const user = userEvent.setup()
    fetch
      .mockResolvedValueOnce({ ok: true, json: async () => seededBuyerRequests })
      .mockResolvedValueOnce({
        ok: false,
        json: async () => ({ message: 'invalid or expired code' }),
      })

    renderPage()
    const dialog = await openApproveModal(user)
    await user.type(within(dialog).getByLabelText(/6-digit code/), '000000')
    await user.click(within(dialog).getByRole('button', { name: 'Approve' }))

    expect(await within(dialog).findByText('invalid or expired code')).toBeInTheDocument()
    expect(screen.getByRole('dialog')).toBeInTheDocument()
    expect(screen.queryByText('accepted')).not.toBeInTheDocument()
  })

  it('links to Settings when the seller has not set up 2FA', async () => {
    const user = userEvent.setup()
    fetch
      .mockResolvedValueOnce({ ok: true, json: async () => seededBuyerRequests })
      .mockResolvedValueOnce({
        ok: false,
        json: async () => ({
          message: 'set up two-factor authentication before accepting',
          needs_setup: true,
        }),
      })

    renderPage()
    const dialog = await openApproveModal(user)
    await user.type(within(dialog).getByLabelText(/6-digit code/), '123456')
    await user.click(within(dialog).getByRole('button', { name: 'Approve' }))

    expect(
      await within(dialog).findByRole('link', { name: 'Go to Settings to set up 2FA' })
    ).toBeInTheDocument()
  })

  it('closes the popup when Cancel is clicked', async () => {
    const user = userEvent.setup()
    fetch.mockResolvedValueOnce({ ok: true, json: async () => seededBuyerRequests })

    renderPage()
    const dialog = await openApproveModal(user)
    await user.click(within(dialog).getByRole('button', { name: 'Cancel' }))

    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
  })

  it('rejects a request without asking for a code', async () => {
    const user = userEvent.setup()
    fetch
      .mockResolvedValueOnce({ ok: true, json: async () => seededBuyerRequests })
      .mockResolvedValueOnce({ ok: true, json: async () => ({ message: 'request rejected' }) })
      .mockResolvedValueOnce({
        ok: true,
        json: async () => [
          { ...seededBuyerRequests[0], status: 'rejected' },
          seededBuyerRequests[1],
        ],
      })

    renderPage()
    const rejectButtons = await screen.findAllByRole('button', { name: 'Reject' })
    await user.click(rejectButtons[0])

    await waitFor(() => {
      expect(fetch).toHaveBeenCalledWith('http://localhost:5000/request_accept', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ request_id: 1, seller_id: 1, accept: false }),
      })
    })
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    expect(await screen.findByText('rejected')).toBeInTheDocument()
  })
})
