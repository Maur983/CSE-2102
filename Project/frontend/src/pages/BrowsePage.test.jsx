import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest'
import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import BrowsePage from './BrowsePage'

vi.mock('../api', () => ({
  API_URL: 'http://localhost:5000'
}))

describe('BrowsePage', () => {
  beforeEach(() => {
    vi.stubGlobal('fetch', vi.fn())
  })

  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it('displays marketplace listings from the backend', async () => {
    fetch.mockResolvedValue({
      ok: true,
      json: async () => [
        {
          listing_id: 1,
          title: 'Used Laptop',
          asking_price: 400,
          description: 'Good condition',
          condition: 'Used',
          pickup_location: 'Storrs'
        }
      ]
    })

    render(<BrowsePage />)

    expect(await screen.findByText('Used Laptop'))
      .toBeInTheDocument()

    expect(screen.getByText('$400')).toBeInTheDocument()
    expect(screen.getByText('Good condition'))
      .toBeInTheDocument()
    expect(screen.getByText('Used · Storrs'))
      .toBeInTheDocument()
  })

  it('displays Free for items with a price of zero', async () => {
    fetch.mockResolvedValue({
      ok: true,
      json: async () => [
        {
          listing_id: 2,
          title: 'Free Textbook',
          asking_price: 0,
          description: 'Take it for free',
          condition: 'Good',
          pickup_location: 'UConn'
        }
      ]
    })

    render(<BrowsePage />)

    expect(await screen.findByText('Free Textbook'))
      .toBeInTheDocument()

    expect(screen.getByText('Free')).toBeInTheDocument()
  })

  it('displays multiple listings', async () => {
    fetch.mockResolvedValue({
      ok: true,
      json: async () => [
        {
          listing_id: 1,
          title: 'Laptop',
          asking_price: 400,
          description: 'Used laptop',
          condition: 'Used',
          pickup_location: 'Storrs'
        },
        {
          listing_id: 2,
          title: 'Calculator',
          asking_price: 30,
          description: 'Scientific calculator',
          condition: 'New',
          pickup_location: 'UConn'
        }
      ]
    })

    render(<BrowsePage />)

    expect(await screen.findByText('Laptop'))
      .toBeInTheDocument()

    expect(screen.getByText('Calculator'))
      .toBeInTheDocument()
  })

  it('displays a message when there are no listings', async () => {
    fetch.mockResolvedValue({
      ok: true,
      json: async () => []
    })

    render(<BrowsePage />)

    expect(await screen.findByText('No items found.'))
      .toBeInTheDocument()
  })

  it('displays an error when the backend request fails', async () => {
    fetch.mockResolvedValue({
      ok: false,
      json: async () => []
    })

    render(<BrowsePage />)

    expect(
      await screen.findByText(
        'Could not load listings. Is the backend running?'
      )
    ).toBeInTheDocument()
  })

  it('displays an error when the backend cannot be reached', async () => {
    fetch.mockRejectedValue(new Error('Network error'))

    render(<BrowsePage />)

    expect(
      await screen.findByText(
        'Could not load listings. Is the backend running?'
      )
    ).toBeInTheDocument()
  })

  it('requests listings using the search term', async () => {
    const user = userEvent.setup()

    fetch
      .mockResolvedValueOnce({
        ok: true,
        json: async () => []
      })
      .mockResolvedValueOnce({
        ok: true,
        json: async () => [
          {
            listing_id: 1,
            title: 'Math Textbook',
            asking_price: 25,
            description: 'Calculus textbook',
            condition: 'Used',
            pickup_location: 'Storrs'
          }
        ]
      })

    render(<BrowsePage />)

    // Wait for the initial backend request
    await waitFor(() => {
      expect(fetch).toHaveBeenCalledTimes(1)
    })

    await user.type(
      screen.getByPlaceholderText('Search items...'),
      'Math Textbook'
    )

    await user.click(screen.getByRole('button', { name: 'Search' }))

    expect(await screen.findByText('Math Textbook'))
      .toBeInTheDocument()

    expect(fetch).toHaveBeenLastCalledWith(
      'http://localhost:5000/filter?item=Math%20Textbook'
    )
  })

  it('trims whitespace from search terms', async () => {
    const user = userEvent.setup()

    fetch
      .mockResolvedValueOnce({
        ok: true,
        json: async () => []
      })
      .mockResolvedValueOnce({
        ok: true,
        json: async () => []
      })

    render(<BrowsePage />)

    await waitFor(() => {
      expect(fetch).toHaveBeenCalledTimes(1)
    })

    await user.type(
      screen.getByPlaceholderText('Search items...'),
      '  Laptop  '
    )

    await user.click(screen.getByRole('button', { name: 'Search' }))

    await waitFor(() => {
      expect(fetch).toHaveBeenLastCalledWith(
        'http://localhost:5000/filter?item=Laptop'
      )
    })
  })
})
