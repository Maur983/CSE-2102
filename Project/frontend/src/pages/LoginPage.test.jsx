
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest'
import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Routes, Route, useLocation } from 'react-router-dom'
import LoginPage from './LoginPage'

vi.mock('../api', () => ({
  API_URL: 'http://localhost:5000'
}))

function LocationDisplay() {
  const location = useLocation()
  return <p>Current path: {location.pathname}</p>
}

function renderLoginPage() {
  return render(
    <MemoryRouter initialEntries={['/login']}>
      <LocationDisplay />
      <Routes>
        <Route path="/login" element={<LoginPage />} />
        <Route path="/" element={<p>Browse Page</p>} />
      </Routes>
    </MemoryRouter>
  )
}

describe('LoginPage', () => {
  beforeEach(() => {
    sessionStorage.clear()
    vi.stubGlobal('fetch', vi.fn())
  })

  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it('displays the login page', () => {
    renderLoginPage()

    expect(screen.getByText('Swap and Sell'))
      .toBeInTheDocument()

    expect(screen.getByText('Sign in to continue'))
      .toBeInTheDocument()

    expect(screen.getByLabelText('Username'))
      .toBeInTheDocument()

    expect(screen.getByLabelText('Password'))
      .toBeInTheDocument()
  })

  it('displays an error when username is empty', async () => {
    const user = userEvent.setup()

    renderLoginPage()

    await user.type(
      screen.getByLabelText('Password'),
      'password123'
    )

    await user.click(screen.getByRole('button', { name: 'Sign in' }))

    expect(
      screen.getByText('Please enter your username and password.')
    ).toBeInTheDocument()

    expect(fetch).not.toHaveBeenCalled()
  })

  it('displays an error when password is empty', async () => {
    const user = userEvent.setup()

    renderLoginPage()

    await user.type(
      screen.getByLabelText('Username'),
      'student1'
    )

    await user.click(screen.getByRole('button', { name: 'Sign in' }))

    expect(
      screen.getByText('Please enter your username and password.')
    ).toBeInTheDocument()

    expect(fetch).not.toHaveBeenCalled()
  })

  it('successfully logs in and stores the user ID', async () => {
    const user = userEvent.setup()

    fetch.mockResolvedValue({
      ok: true,
      json: async () => ({ user_id: 123 })
    })

    renderLoginPage()

    await user.type(
      screen.getByLabelText('Username'),
      'student1'
    )

    await user.type(
      screen.getByLabelText('Password'),
      'password123'
    )

    await user.click(screen.getByRole('button', { name: 'Sign in' }))

    expect(await screen.findByText('Browse Page'))
      .toBeInTheDocument()

    expect(sessionStorage.getItem('user_id')).toBe('123')
  })

  it('sends the correct login information to the backend', async () => {
    const user = userEvent.setup()

    fetch.mockResolvedValue({
      ok: true,
      json: async () => ({ user_id: 123 })
    })

    renderLoginPage()

    await user.type(
      screen.getByLabelText('Username'),
      ' student1 '
    )

    await user.type(
      screen.getByLabelText('Password'),
      'password123'
    )

    await user.click(screen.getByRole('button', { name: 'Sign in' }))

    await waitFor(() => {
      expect(fetch).toHaveBeenCalledWith(
        'http://localhost:5000/login',
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            username: 'student1',
            password: 'password123'
          })
        }
      )
    })
  })

  it('displays an error when credentials are incorrect', async () => {
    const user = userEvent.setup()

    fetch.mockResolvedValue({
      ok: false,
      json: async () => ({ message: 'Invalid credentials' })
    })

    renderLoginPage()

    await user.type(
      screen.getByLabelText('Username'),
      'student1'
    )

    await user.type(
      screen.getByLabelText('Password'),
      'wrongpassword'
    )

    await user.click(screen.getByRole('button', { name: 'Sign in' }))

    expect(
      await screen.findByText(
        'Incorrect username or password. Try again.'
      )
    ).toBeInTheDocument()
  })

  it('displays an error when the backend cannot be reached', async () => {
    const user = userEvent.setup()

    fetch.mockRejectedValue(new Error('Network error'))

    renderLoginPage()

    await user.type(
      screen.getByLabelText('Username'),
      'student1'
    )

    await user.type(
      screen.getByLabelText('Password'),
      'password123'
    )

    await user.click(screen.getByRole('button', { name: 'Sign in' }))

    expect(
      await screen.findByText(
        'Cannot reach the server. Is the backend running?'
      )
    ).toBeInTheDocument()
  })
})
