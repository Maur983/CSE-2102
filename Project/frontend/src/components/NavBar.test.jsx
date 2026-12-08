
import { describe, it, expect, beforeEach } from 'vitest'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Routes, Route, useLocation } from 'react-router-dom'
import NavBar from './NavBar'

function LocationDisplay() {
  const location = useLocation()
  return <p>Current path: {location.pathname}</p>
}

function renderNavBar() {
  return render(
    <MemoryRouter initialEntries={['/']}>
      <NavBar />
      <LocationDisplay />
      <Routes>
        <Route path="/" element={<p>Browse page</p>} />
        <Route path="/login" element={<p>Login page</p>} />
      </Routes>
    </MemoryRouter>
  )
}

describe('NavBar', () => {
  beforeEach(() => {
    sessionStorage.clear()
  })

  it('displays the Swap & Sell brand', () => {
    renderNavBar()

    expect(screen.getByText('Swap & Sell')).toBeInTheDocument()
  })

  it('displays Login when the user is logged out', () => {
    renderNavBar()

    expect(screen.getByRole('link', { name: 'Login' }))
      .toBeInTheDocument()

    expect(screen.queryByRole('link', { name: 'Browse' }))
      .not.toBeInTheDocument()
  })

  it('displays Browse and Log out when logged in', () => {
    sessionStorage.setItem('user_id', '123')

    renderNavBar()

    expect(screen.getByRole('link', { name: 'Browse' }))
      .toBeInTheDocument()

    expect(screen.getByRole('button', { name: 'Log out' }))
      .toBeInTheDocument()
  })

  it('removes the user ID when logging out', async () => {
    sessionStorage.setItem('user_id', '123')

    renderNavBar()

    await userEvent.click(
      screen.getByRole('button', { name: 'Log out' })
    )

    expect(sessionStorage.getItem('user_id')).toBeNull()
  })

  it('navigates to login after logging out', async () => {
    sessionStorage.setItem('user_id', '123')

    renderNavBar()

    await userEvent.click(
      screen.getByRole('button', { name: 'Log out' })
    )

    expect(screen.getByText('Current path: /login'))
      .toBeInTheDocument()
  })
})
