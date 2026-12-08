import { useEffect, useState } from 'react'
import { API_URL } from '../api'
import AcceptOfferModal from '../components/AcceptOfferModal'

function requestSellerRequests(itemId) {
  return fetch(`${API_URL}/request_seller?item_id=${itemId}`).then((res) => {
    if (!res.ok) throw new Error()
    return res.json()
  })
}

const LOAD_ERROR = 'Could not load buyer requests.'

export default function RequestsPage() {
  const itemId = Number(localStorage.getItem('selectedItemId')) || 1
  const sellerId = Number(sessionStorage.getItem('user_id'))
  const [requests, setRequests] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')
  const [acceptance, setAcceptance] = useState(null)
  const [approvingId, setApprovingId] = useState(null)

  useEffect(() => {
    if (!sellerId) return
    requestSellerRequests(itemId)
      .then((data) => setRequests(data))
      .catch(() => setError(LOAD_ERROR))
      .finally(() => setLoading(false))
  }, [itemId, sellerId])

  async function refreshRequests() {
    try {
      setRequests(await requestSellerRequests(itemId))
    } catch {
      setError(LOAD_ERROR)
    }
  }

  async function handleRequestDecision(requestId, isAccepted, code) {
    setAcceptance(requestId)
    setError('')
    setSuccess('')
    try {
      const body = { request_id: requestId, seller_id: sellerId, accept: isAccepted }
      if (isAccepted) {
        body.code = code
      }
      const response = await fetch(`${API_URL}/request_accept`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      })
      const data = await response.json()

      if (!response.ok) {
        return {
          ok: false,
          message: data.message || 'Failed to update request.',
          needsSetup: Boolean(data.needs_setup),
        }
      }

      if (isAccepted) {
        setApprovingId(null)
        setSuccess('Transaction successful. The item is marked as sold.')
      }
      await refreshRequests()
      return { ok: true }
    } catch {
      return { ok: false, message: 'Something went wrong while updating the request.' }
    } finally {
      setAcceptance(null)
    }
  }

  async function handleReject(requestId) {
    const result = await handleRequestDecision(requestId, false)
    if (!result.ok) {
      setError(result.message)
    }
  }

  if (!sellerId) {
    return <div className="alert alert-danger">Not logged in.</div>
  }

  return (
    <>
      <div className="d-flex flex-wrap justify-content-between align-items-center gap-2 mb-4">
        <h1 className="h3 mb-0">Your Seller Requests</h1>
      </div>

      {loading && <p className="text-muted">Loading...</p>}
      {error && <div className="alert alert-danger">{error}</div>}
      {success && <div className="alert alert-success">{success}</div>}
      {!loading && !error && requests.length === 0 && (
        <p className="text-muted">No buyer requests found.</p>
      )}

      <div className="row g-4">
        {requests.map((req) => (
          <div className="col-12 col-md-6 col-lg-4" key={req.request_id}>
            <div className="card h-100 shadow-sm">
              <div className="card-body">
                <div className="d-flex justify-content-between align-items-center mb-2">
                  <h5 className="card-title mb-0">Request #{req.request_id}</h5>
                  <span className="badge bg-secondary text-capitalize">{req.status}</span>
                </div>
                <p className="text-success fw-semibold mb-2">
                  Proposed Budget: ${req.proposed_budget}
                </p>
                <p className="card-text small mb-1">
                  {req.pickup_option} · {req.preferred_location} ({req.max_distance_miles} mi)
                </p>
                <p className="card-text small mb-2">
                  Pickup Time: {req.pickup_time} · Delivery Needed: {req.needs_delivery ? 'Yes' : 'No'}
                </p>
                <p className="small text-muted mb-0">
                  Buyer #{req.buyer_id} · Listing #{req.listing_id} · {req.created_at}
                </p>
              </div>
              {req.status === 'pending' && (
                <div className="button-row">
                  <button
                    type="button"
                    className="btn btn-success btn-sm"
                    disabled={acceptance === req.request_id}
                    onClick={() => setApprovingId(req.request_id)}
                  >
                    Approve
                  </button>
                  <button
                    type="button"
                    className="btn btn-outline-danger btn-sm"
                    disabled={acceptance === req.request_id}
                    onClick={() => handleReject(req.request_id)}
                  >
                    Reject
                  </button>
                </div>
              )}
              <a className="btn btn-primary btn-sm mt-auto align-self-start" href={`/chat/${req.request_id}`}>Message</a>
            </div>
          </div>
        ))}
      </div>

      {approvingId !== null && (
        <AcceptOfferModal
          requestId={approvingId}
          onConfirm={(code) => handleRequestDecision(approvingId, true, code)}
          onClose={() => setApprovingId(null)}
        />
      )}
    </>
  )
}