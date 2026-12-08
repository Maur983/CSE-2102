import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { API_URL } from '../api'
import RequestForm from '../components/RequestForm'

// One listing, at /listing/:id. Buyers get a "Buy" button that opens the request
// form. The seller sees the requests for their own item and a link to the
// Requests page, where they approve (with a 2FA code) or reject them.
export default function ListingPage() {
  const { id } = useParams()
  // key={id} makes React start a fresh page (empty form, no old item) whenever
  // the address changes, so no state has to be reset by hand.
  return <Listing key={id} id={id} />
}

// The Requests page shows the requests for the item stored under this key
function rememberSelectedItem(id) {
  try {
    localStorage.setItem('selectedItemId', String(id))
  } catch {
    // Storage blocked: the Requests page falls back to its default item
  }
}

function Listing({ id }) {
  const userId = Number(sessionStorage.getItem('user_id'))

  const [item, setItem] = useState(null)
  const [error, setError] = useState('')
  const [showForm, setShowForm] = useState(false)
  const [submitted, setSubmitted] = useState(false)
  const [newRequestId, setNewRequestId] = useState(null) // the request the buyer just sent
  const [requests, setRequests] = useState([])

  // Load the listing when the page opens
  useEffect(() => {
    let cancelled = false

    async function loadItem() {
      try {
        const res = await fetch(`${API_URL}/listing_buyer?item_id=${encodeURIComponent(id)}`)
        const data = await res.json().catch(() => ({}))
        if (cancelled) return
        if (res.ok) {
          setItem(data)
        } else {
          setError(data.message === 'item not found' ? 'This item does not exist.' : 'Could not load this item.')
        }
      } catch {
        if (!cancelled) setError('Cannot reach the server. Is the backend running?')
      }
    }
    loadItem()
    return () => { cancelled = true }
  }, [id])

  // If this is the viewer's own listing, also load the requests for it
  const isOwner = item !== null && item.seller_id === userId
  useEffect(() => {
    if (!isOwner) return undefined
    let cancelled = false
    async function loadRequests() {
      try {
        const res = await fetch(`${API_URL}/request_seller?item_id=${encodeURIComponent(id)}`)
        const data = await res.json().catch(() => [])
        if (!cancelled && res.ok) setRequests(Array.isArray(data) ? data : [])
      } catch {
        // The list just stays empty; the rest of the page still works.
      }
    }
    loadRequests()
    return () => { cancelled = true }
  }, [isOwner, id])

  if (error) return <div className="alert alert-danger">{error}</div>
  if (item === null) return <p className="text-muted">Loading...</p>

  const isActive = item.status === 'active'

  let action
  if (submitted) {
    action = (
      <div className="alert alert-success mb-0" role="status">
        Request submitted! The seller has been notified.
        {newRequestId !== null && (
          <>
            {' '}
            <Link to={`/chat/${newRequestId}`}>Message the seller</Link>
          </>
        )}
      </div>
    )
  } else if (!isActive) {
    action = <p className="text-muted mb-0">This item is no longer available.</p>
  } else if (isOwner) {
    action = <p className="text-muted mb-0">This is your listing.</p>
  } else if (showForm) {
    action = (
      <>
        <RequestForm
          itemId={item.listing_id}
          buyerId={userId}
          onSuccess={(requestId) => {
            setNewRequestId(requestId ?? null)
            setSubmitted(true)
            setShowForm(false)
          }}
        />
        <button type="button" className="btn btn-link px-0 mt-2" onClick={() => setShowForm(false)}>
          Cancel
        </button>
      </>
    )
  } else {
    action = (
      <button type="button" className="btn btn-primary" onClick={() => setShowForm(true)}>
        Buy
      </button>
    )
  }

  return (
    <>
      <Link to="/" className="small">&larr; Back to browse</Link>

      <div className="card shadow-sm mt-2">
        <div className="card-body">
          <h1 className="h3">{item.title}</h1>
          <p className="text-success fw-semibold fs-5 mb-2">
            {item.asking_price === 0 ? 'Free' : `$${item.asking_price}`}
          </p>
          <p>{item.description}</p>
          <p className="small text-muted">{item.condition} · {item.pickup_location}</p>
          {action}
        </div>
      </div>

      {isOwner && (
        <div className="card shadow-sm mt-4">
          <div className="card-body">
            <h2 className="h5">Requests for this item</h2>
            {requests.length === 0 ? (
              <p className="text-muted mb-0">No requests yet.</p>
            ) : (
              <>
                <ul className="list-group list-group-flush">
                  {requests.map((r) => (
                    <li className="list-group-item px-0" key={r.request_id}>
                      <div className="fw-semibold">
                        ${r.budget} <span className="badge bg-secondary ms-1">{r.status}</span>
                      </div>
                      {r.reason && <div className="small">{r.reason}</div>}
                    </li>
                  ))}
                </ul>
                <Link to="/requests" className="btn btn-outline-primary btn-sm mt-3"
                  onClick={() => rememberSelectedItem(id)}>
                  Manage requests
                </Link>
              </>
            )}
          </div>
        </div>
      )}
    </>
  )
}