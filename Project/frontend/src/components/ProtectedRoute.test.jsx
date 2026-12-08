
import { describe, it, expect, beforeEach } from 'vitest'
import { render, screen } from '@testing-library/react'
import { MemoryRouter, Routes, Route, useLocation } from 'react-router-dom'
import ProtectedRoute from './ProtectedRoute'

function LocationDisplay() {
  const location = useLocation()
  return <p>Current path: {location.pathname}</p>
}

describe('ProtectedRoute', () => {
  beforeEach(() => {
    sessionStorage.clear()
  })

  it('allows logged-in users to access protected content', () => {
    sessionStorage.setItem('user_id', '123')

    render(
      <MemoryRouter initialEntries={['/']}>
        <Routes>
          <Route
            path="/"
            element={
              <ProtectedRoute>
                <h1>Welcome to Browse</h1>
              </ProtectedRoute>
            }
          />
        </Routes>
      </MemoryRouter>
    )

    expect(screen.getByText('Welcome to Browse'))
      .toBeInTheDocument()
  })

  it('redirects logged-out users to login', () => {
    render(
      <MemoryRouter initialEntries={['/']}>
        <LocationDisplay />

        <Routes>
          <Route
            path="/"
            element={
              <ProtectedRoute>
                <h1>Protected Content</h1>
              </ProtectedRoute>
            }
          />

          <Route
            path="/login"
            element={<h1>Login Page</h1>}
          />
        </Routes>
      </MemoryRouter>
    )

    expect(screen.getByText('Login Page'))
      .toBeInTheDocument()

    expect(screen.queryByText('Protected Content'))
      .not.toBeInTheDocument()

    expect(screen.getByText('Current path: /login'))
      .toBeInTheDocument()
  })

  it('does not allow access without a user ID', () => {
    sessionStorage.removeItem('user_id')

    render(
      <MemoryRouter initialEntries={['/']}>
        <Routes>
          <Route
            path="/"
            element={
              <ProtectedRoute>
                <p>Private Marketplace</p>
              </ProtectedRoute>
            }
          />

          <Route path="/login" element={<p>Please log in</p>} />
        </Routes>
      </MemoryRouter>
    )

    expect(screen.queryByText('Private Marketplace'))
      .not.toBeInTheDocument()

    expect(screen.getByText('Please log in'))
      .toBeInTheDocument()
  })
})
