import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest'
import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import SettingsPage from './SettingsPage'

vi.mock('../api', () => ({
  API_URL: 'http://localhost:5000',
}))
const mockUser = {
  user_id: 1,
  name: 'Dani Ortiz',
  email: 'dani@example.com',
  password: 'Password123',
  location: 'Raleigh, NC',
  created_at: '2026-10-01',
  username: 'dani_ortiz',
}
describe('SettingsPage', () => {
  beforeEach(() => {
    vi.stubGlobal('fetch', vi.fn())
    sessionStorage.setItem('user_id', '1')
  })

  afterEach(() => {
    vi.unstubAllGlobals()
    sessionStorage.clear()
  })

  it('shows an error if user is not logged in', async () => {
    sessionStorage.clear()
    render(<SettingsPage />)
    expect(await screen.findByText('Not logged in.')).toBeInTheDocument()
    expect(fetch).not.toHaveBeenCalled()
  })

  it('fetches and displays the user profile', async () => {
    fetch.mockResolvedValueOnce({
      ok: true,
      json: async () => mockUser,
    })
    render(<SettingsPage />)
    expect(screen.getByText('Loading...')).toBeInTheDocument()
    expect(await screen.findByText('dani_ortiz')).toBeInTheDocument()
    expect(screen.getByText('Dani Ortiz')).toBeInTheDocument()
    expect(screen.getByText('dani@example.com')).toBeInTheDocument()
    expect(screen.getByText('Raleigh, NC')).toBeInTheDocument()
    expect(fetch).toHaveBeenCalledWith('http://localhost:5000/settings?user_id=1')
  })
  it('shows an error if fetching user profile fails', async () => {
    fetch.mockResolvedValueOnce({
      ok: false,
      json: async () => ({ message: 'User not found' }),
    })
    render(<SettingsPage />)
    expect(await screen.findByText('User not found')).toBeInTheDocument()
  })
  it('validates password length before submitting', async () => {
    const user = userEvent.setup()
    fetch.mockResolvedValueOnce({
      ok: true,
      json: async () => mockUser,
    })
    render(<SettingsPage />)
    await screen.findByText('dani_ortiz')
    await user.click(screen.getByRole('button', { name: /edit profile/i }))
    const inputs = screen.getAllByRole('textbox')
    // FIELDS order: username [0], password [1], name [2], email [3], location [4]
    await user.clear(inputs[1])
    await user.type(inputs[1], 'short')
    await user.click(screen.getByRole('button', { name: /save/i }))
    expect(
      await screen.findByText('Password must be at least 8 characters long.')
    ).toBeInTheDocument()
    expect(fetch).toHaveBeenCalledTimes(1) // Only the initial GET ran
  })
  it('updates profile and returns to view mode on save', async () => {
    const user = userEvent.setup()
    fetch
      .mockResolvedValueOnce({
        ok: true,
        json: async () => mockUser,
      })
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({ message: 'Updated' }),
      })

    render(<SettingsPage />)
    await screen.findByText('dani_ortiz')

    await user.click(screen.getByRole('button', { name: /edit profile/i }))

    const inputs = screen.getAllByRole('textbox')
    // Clear password so it is omitted from payload, and update location
    await user.clear(inputs[1])
    await user.clear(inputs[4])
    await user.type(inputs[4], 'Durham, NC')

    await user.click(screen.getByRole('button', { name: /save/i }))

    await waitFor(() => {
      expect(screen.getByText('Durham, NC')).toBeInTheDocument()
    })

    expect(fetch).toHaveBeenLastCalledWith(
      'http://localhost:5000/settings_profile?user_id=1',
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          username: 'dani_ortiz',
          name: 'Dani Ortiz',
          email: 'dani@example.com',
          location: 'Durham, NC',
        }),
      }
    )
  })
  it('discards changes and exits edit mode on cancel', async () => {
    const user = userEvent.setup()
    fetch.mockResolvedValueOnce({
      ok: true,
      json: async () => mockUser,
    })
    render(<SettingsPage />)
    await screen.findByText('dani_ortiz')
    await user.click(screen.getByRole('button', { name: /edit profile/i }))
    const inputs = screen.getAllByRole('textbox')
    await user.clear(inputs[2])
    await user.type(inputs[2], 'Changed Name')
    await user.click(screen.getByRole('button', { name: /cancel/i }))
    expect(screen.getByText('Dani Ortiz')).toBeInTheDocument()
    expect(screen.queryByText('Changed Name')).not.toBeInTheDocument()
  })
})
