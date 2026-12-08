import { useState } from 'react'
import { QRCodeSVG } from 'qrcode.react'
import { API_URL } from '../api'

function getSecret(uri) {
  if (!uri) return ''
  try {
    return new URL(uri).searchParams.get('secret') || ''
  } catch {
    return ''
  }
}

export default function TwoFactorSetup({ userId }) {
  const [uri, setUri] = useState('')
  const [code, setCode] = useState('')
  const [message, setMessage] = useState('')
  const [error, setError] = useState('')

  async function startSetup() {
    setError('')
    setMessage('')
    try {
      const res = await fetch(`${API_URL}/2fa/setup`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ user_id: Number(userId) }),
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data.message)
      setUri(data.otpauth_uri)
      setCode('')
    } catch (err) {
      setError(err.message || 'Could not start 2FA setup.')
    }
  }

  async function confirmSetup(e) {
    e.preventDefault()
    setError('')
    if (!/^[0-9]{6}$/.test(code)) {
      setError('Enter the 6-digit code from your authenticator app.')
      return
    }
    try {
      const res = await fetch(`${API_URL}/2fa/verify_setup`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ user_id: Number(userId), code }),
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data.message)
      setUri('')
      setMessage('Two-factor authentication is on.')
    } catch (err) {
      setError(err.message || 'Invalid code. Try again.')
    }
  }

  const secret = getSecret(uri)

  return (
    <div className="border-top pt-3 mt-4">
      <h5>Two-factor authentication</h5>
      <p className="small text-muted">
        Required to approve a buyer&apos;s request. Use Google Authenticator, Duo, or a similar app.
      </p>

      {!uri && (
        <button type="button" className="btn btn-outline-primary w-100" onClick={startSetup}>
          {message ? 'Reset 2FA' : 'Set up 2FA'}
        </button>
      )}

      {uri && (
        <form onSubmit={confirmSetup}>
          <p className="small mb-2">1. Scan this QR code with your authenticator app:</p>
          <div className="text-center mb-2">
            <QRCodeSVG value={uri} size={170} />
          </div>
          {secret && (
            <p className="small text-muted text-break">
              Or enter this key manually: <code>{secret}</code>
            </p>
          )}
          <label className="form-label small" htmlFor="twofa-setup-code">
            2. Enter the 6-digit code from the app:
          </label>
          <input
            id="twofa-setup-code"
            className="form-control mb-2"
            inputMode="numeric"
            maxLength={6}
            placeholder="123456"
            value={code}
            onChange={(e) => setCode(e.target.value.replace(/\D/g, ''))}
          />
          <button type="submit" className="btn btn-success w-100">Turn on 2FA</button>
        </form>
      )}

      {message && <div className="alert alert-success mt-3 mb-0">{message}</div>}
      {error && <div className="alert alert-danger mt-3 mb-0">{error}</div>}
    </div>
  )
}