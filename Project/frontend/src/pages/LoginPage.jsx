import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { API_URL } from '../api'

export default function LoginPage() {
  const [username, setUsername] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const navigate = useNavigate()

  async function handleSubmit(e) {
    e.preventDefault() // stops the page from reloading
    setError('')

    // Check the input before sending it to the backend
    if (username.trim() === '' || password === '') {
      setError('Please enter your username and password.')
      return
    }

    try {
      const res = await fetch(`${API_URL}/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username: username.trim(), password }),
      })
      const data = await res.json()

      if (res.ok) {
        sessionStorage.setItem('user_id', data.user_id) // remember who logged in
        navigate('/') // go to Browse
      } else {
        setError('Incorrect username or password. Try again.')
      }
    } catch {
      setError('Cannot reach the server. Is the backend running?')
    }
  }

  return (
    <div className="card shadow-sm mx-auto mt-5" style={{ maxWidth: 400 }}>
      <div className="card-body p-4">
        <h2 className="text-center mb-0">Swap and Sell</h2>
        <p className="text-center text-muted small mb-4">Sign in to continue</p>

        {error && <div className="alert alert-danger py-2">{error}</div>}

        <form onSubmit={handleSubmit}>
          <label className="form-label small" htmlFor="username">Username</label>
          <input id="username" className="form-control mb-3"
            value={username} onChange={(e) => setUsername(e.target.value)} />

          <label className="form-label small" htmlFor="password">Password</label>
          <input id="password" type="password" className="form-control mb-4"
            value={password} onChange={(e) => setPassword(e.target.value)} />

          <button type="submit" className="btn btn-primary w-100">Sign in</button>
        </form>

        <p className="text-center small mt-3 mb-0">
          New here? <Link to="/signup">Create an account</Link>
        </p>
      </div>
    </div>
  )
}
