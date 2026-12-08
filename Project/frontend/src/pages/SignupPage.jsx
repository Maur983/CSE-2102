import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { API_URL } from '../api'
import { validateSignup } from './signupValidation'

export default function SignupPage() {
  const [username, setUsername] = useState('')
  const [password, setPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [location, setLocation] = useState('')
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)
  const navigate = useNavigate()

  async function handleSubmit(e) {
    e.preventDefault() // stops the page from reloading
    setError('')

    const problem = validateSignup({ username, password, confirmPassword, location })
    if (problem) {
      setError(problem)
      return
    }

    setLoading(true)
    try {
      const res = await fetch(`${API_URL}/signup`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          username: username.trim(),
          password,
          location: location.trim(),
        }),
      })
      const data = await res.json()

      if (res.status === 201) {
        sessionStorage.setItem('user_id', data.user_id) // log the new user in
        navigate('/') // go to Browse
      } else if (res.status === 409) {
        setError('That username is already taken. Try another one.')
      } else {
        setError(data.message || 'Could not create your account. Try again.')
      }
    } catch {
      setError('Cannot reach the server. Is the backend running?')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="card shadow-sm mx-auto mt-5" style={{ maxWidth: 400 }}>
      <div className="card-body p-4">
        <h2 className="text-center mb-0">Swap and Sell</h2>
        <p className="text-center text-muted small mb-4">Create your account</p>

        {error && <div className="alert alert-danger py-2" role="alert">{error}</div>}

        <form onSubmit={handleSubmit} noValidate>
          <label className="form-label small" htmlFor="signup-username">Username</label>
          <input id="signup-username" className="form-control mb-3" autoComplete="username"
            value={username} onChange={(e) => setUsername(e.target.value)} />

          <label className="form-label small" htmlFor="signup-password">Password</label>
          <input id="signup-password" type="password" className="form-control mb-1"
            autoComplete="new-password"
            value={password} onChange={(e) => setPassword(e.target.value)} />
          <div className="form-text mb-3">At least 8 characters.</div>

          <label className="form-label small" htmlFor="signup-confirm">Confirm password</label>
          <input id="signup-confirm" type="password" className="form-control mb-3"
            autoComplete="new-password"
            value={confirmPassword} onChange={(e) => setConfirmPassword(e.target.value)} />

          <label className="form-label small" htmlFor="signup-location">Location (optional)</label>
          <input id="signup-location" className="form-control mb-4" placeholder="e.g. Storrs, CT"
            value={location} onChange={(e) => setLocation(e.target.value)} />

          <button type="submit" className="btn btn-primary w-100" disabled={loading}>
            {loading ? 'Creating account...' : 'Sign up'}
          </button>
        </form>

        <p className="text-center small mt-3 mb-0">
          Already have an account? <Link to="/login">Sign in</Link>
        </p>
      </div>
    </div>
  )
}