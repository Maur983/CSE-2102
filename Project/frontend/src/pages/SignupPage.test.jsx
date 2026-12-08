import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest'
import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Routes, Route } from 'react-router-dom'
import SignupPage from './SignupPage'
import { validateSignup } from './signupValidation'

vi.mock('../api', () => ({
  API_URL: 'http://localhost:5000'
}))

function renderSignupPage() {
  return render(
    <MemoryRouter initialEntries={['/signup']}>
      <Routes>
        <Route path="/signup" element={<SignupPage />} />
        <Route path="/login" element={<p>Login Page</p>} />
        <Route path="/" element={<p>Browse Page</p>} />
      </Routes>
    </MemoryRouter>
  )
}

async function fillForm(user, { username = 'new_user', password = 'password123', confirm = 'password123', location = '' } = {}) {
  if (username) await user.type(screen.getByLabelText('Username'), username)
  if (password) await user.type(screen.getByLabelText('Password'), password)
  if (confirm) await user.type(screen.getByLabelText('Confirm password'), confirm)
  if (location) await user.type(screen.getByLabelText('Location (optional)'), location)
  await user.click(screen.getByRole('button', { name: 'Sign up' }))
}

describe('validateSignup', () => {
  const valid = { username: 'new_user', password: 'password123', confirmPassword: 'password123', location: '' }

  it('accepts valid input', () => {
    expect(validateSignup(valid)).toBe('')
  })

  it('rejects usernames with special characters', () => {
    expect(validateSignup({ ...valid, username: '<script>' }))
      .toBe('Username must be 3-20 characters: letters, numbers, or underscores.')
  })

  it('rejects usernames that are too short', () => {
    expect(validateSignup({ ...valid, username: 'ab' }))
      .toBe('Username must be 3-20 characters: letters, numbers, or underscores.')
  })

  it('rejects a location over 100 characters', () => {
    expect(validateSignup({ ...valid, location: 'a'.repeat(101) }))
      .toBe('Location must be 100 characters or less.')
  })
})

describe('SignupPage', () => {
  beforeEach(() => {
    sessionStorage.clear()
    vi.stubGlobal('fetch', vi.fn())
  })

  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it('displays the signup form', () => {
    renderSignupPage()
    expect(screen.getByText('Create your account')).toBeInTheDocument()
    expect(screen.getByLabelText('Username')).toBeInTheDocument()
    expect(screen.getByLabelText('Password')).toBeInTheDocument()
    expect(screen.getByLabelText('Confirm password')).toBeInTheDocument()
  })

  it('shows an error when fields are empty', async () => {
    const user = userEvent.setup()
    renderSignupPage()
    await user.click(screen.getByRole('button', { name: 'Sign up' }))
    expect(screen.getByText('Please fill in your username, password, and confirm password.'))
      .toBeInTheDocument()
    expect(fetch).not.toHaveBeenCalled()
  })

  it('shows an error when the password is too short', async () => {
    const user = userEvent.setup()
    renderSignupPage()
    await fillForm(user, { password: 'abc', confirm: 'abc' })
    expect(screen.getByText('Password must be at least 8 characters.')).toBeInTheDocument()
    expect(fetch).not.toHaveBeenCalled()
  })

  it('shows an error when passwords do not match', async () => {
    const user = userEvent.setup()
    renderSignupPage()
    await fillForm(user, { confirm: 'different123' })
    expect(screen.getByText('Passwords do not match.')).toBeInTheDocument()
    expect(fetch).not.toHaveBeenCalled()
  })

  it('sends the signup data to the backend', async () => {
    const user = userEvent.setup()
    fetch.mockResolvedValue({ status: 201, json: async () => ({ message: 'success', user_id: 7 }) })
    renderSignupPage()
    await fillForm(user, { username: ' new_user ', location: 'Storrs, CT' })

    await waitFor(() => {
      expect(fetch).toHaveBeenCalledWith('http://localhost:5000/signup', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username: 'new_user', password: 'password123', location: 'Storrs, CT' })
      })
    })
  })

  it('logs the new user in and goes to Browse', async () => {
    const user = userEvent.setup()
    fetch.mockResolvedValue({ status: 201, json: async () => ({ message: 'success', user_id: 7 }) })
    renderSignupPage()
    await fillForm(user)
    expect(await screen.findByText('Browse Page')).toBeInTheDocument()
    expect(sessionStorage.getItem('user_id')).toBe('7')
  })

  it('shows an error when the username is taken', async () => {
    const user = userEvent.setup()
    fetch.mockResolvedValue({ status: 409, json: async () => ({ message: 'username already taken' }) })
    renderSignupPage()
    await fillForm(user)
    expect(await screen.findByText('That username is already taken. Try another one.'))
      .toBeInTheDocument()
    expect(sessionStorage.getItem('user_id')).toBeNull()
  })

  it('shows an error when the backend cannot be reached', async () => {
    const user = userEvent.setup()
    fetch.mockRejectedValue(new Error('Network error'))
    renderSignupPage()
    await fillForm(user)
    expect(await screen.findByText('Cannot reach the server. Is the backend running?'))
      .toBeInTheDocument()
  })

  it('links back to the login page', async () => {
    const user = userEvent.setup()
    renderSignupPage()
    await user.click(screen.getByRole('link', { name: 'Sign in' }))
    expect(screen.getByText('Login Page')).toBeInTheDocument()
  })
})