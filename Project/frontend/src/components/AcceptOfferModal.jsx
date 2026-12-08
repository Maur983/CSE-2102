import { useState } from 'react'
import { Link } from 'react-router-dom'

export default function AcceptOfferModal({ requestId, onConfirm, onClose }) {
  const [code, setCode] = useState('')
  const [error, setError] = useState('')
  const [needsSetup, setNeedsSetup] = useState(false)
  const [submitting, setSubmitting] = useState(false)

  async function handleSubmit(e) {
    e.preventDefault()
    setError('')
    setNeedsSetup(false)
    if (!/^[0-9]{6}$/.test(code)) {
      setError('Enter the 6-digit code from your authenticator app.')
      return
    }
    setSubmitting(true)
    const result = await onConfirm(code)
    setSubmitting(false)
    if (!result.ok) {
      setError(result.message)
      setNeedsSetup(Boolean(result.needsSetup))
    }
  }

  return (
    <div
      className="modal d-block"
      tabIndex="-1"
      role="dialog"
      style={{ backgroundColor: 'rgba(0, 0, 0, 0.5)' }}
    >
      <div className="modal-dialog modal-dialog-centered">
        <form className="modal-content" onSubmit={handleSubmit}>
          <div className="modal-header">
            <h5 className="modal-title">Confirm approval of request #{requestId}</h5>
            <button type="button" className="btn-close" aria-label="Close" onClick={onClose} />
          </div>
          <div className="modal-body">
            <label className="form-label" htmlFor="twofa-accept-code">
              Enter the 6-digit code from your authenticator app
            </label>
            <input
              id="twofa-accept-code"
              className="form-control"
              inputMode="numeric"
              maxLength={6}
              placeholder="123456"
              autoFocus
              value={code}
              onChange={(e) => setCode(e.target.value.replace(/\D/g, ''))}
            />
            {error && <div className="alert alert-danger mt-3 mb-0">{error}</div>}
            {needsSetup && (
              <p className="small mt-2 mb-0">
                <Link to="/settings">Go to Settings to set up 2FA</Link>
              </p>
            )}
          </div>
          <div className="modal-footer">
            <button type="button" className="btn btn-secondary" onClick={onClose}>
              Cancel
            </button>
            <button type="submit" className="btn btn-success" disabled={submitting}>
              {submitting ? 'Verifying...' : 'Approve'}
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}