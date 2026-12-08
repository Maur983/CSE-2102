import { useState } from 'react'
import { API_URL } from '../api'

const MAX_REASON = 500

// Form a buyer fills in to send a purchase request for one listing.
//   itemId    - listing_id of the item being requested
//   buyerId   - user_id of the logged-in buyer
//   onSuccess - called with the new request_id after the server accepts it
export default function RequestForm({ itemId, buyerId, onSuccess }) {
  const [budget, setBudget] = useState('')
  const [reason, setReason] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState('')

  async function handleSubmit(e) {
    e.preventDefault() // stops the page from reloading
    setError('')

    // Same rules the backend checks, so the buyer gets instant feedback
    const budgetNumber = Number(budget)
    if (budget.trim() === '' || Number.isNaN(budgetNumber) || budgetNumber < 0) {
      setError('Enter a budget of 0 or more.')
      return
    }
    if (reason.trim() === '') {
      setError('Tell the seller why you want this item.')
      return
    }

    setSubmitting(true)
    try {
      const res = await fetch(`${API_URL}/request_buyer`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          item_id: Number(itemId), // the backend requires integers
          buyer_id: Number(buyerId),
          budget: budgetNumber,
          request: reason.trim(),
        }),
      })
      const data = await res.json().catch(() => ({}))

      if (res.ok) {
        if (onSuccess) onSuccess(data.request_id)
      } else {
        // e.g. "you already have a pending request for this item"
        setError(data.message || 'Something went wrong. Try again.')
      }
    } catch {
      setError('Cannot reach the server. Is the backend running?')
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <form onSubmit={handleSubmit} className="card card-body shadow-sm mt-3">
      <h2 className="h5">Request this item</h2>

      {error && <div className="alert alert-danger py-2" role="alert">{error}</div>}

      <label className="form-label small" htmlFor="budget">Your budget ($)</label>
      <input id="budget" type="number" min="0" step="0.01" className="form-control mb-3"
        value={budget} onChange={(e) => setBudget(e.target.value)} />

      <label className="form-label small" htmlFor="reason">Why do you want it?</label>
      <textarea id="reason" rows={4} maxLength={MAX_REASON} className="form-control"
        placeholder="e.g. Expecting a baby in the spring"
        value={reason} onChange={(e) => setReason(e.target.value)} />
      <div className="form-text text-end mb-3">{reason.length}/{MAX_REASON}</div>

      <button type="submit" className="btn btn-primary" disabled={submitting}>
        {submitting ? 'Sending...' : 'Send request'}
      </button>
    </form>
  )
}