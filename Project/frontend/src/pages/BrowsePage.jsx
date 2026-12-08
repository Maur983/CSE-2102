import { useEffect, useState } from 'react'
import { API_URL } from '../api'

function requestListings(searchWord = '') {
  const url = searchWord
    ? `${API_URL}/filter?item=${encodeURIComponent(searchWord)}`
    : `${API_URL}/filter`
  return fetch(url).then((res) => {
    if (!res.ok) throw new Error()
    return res.json()
  })
}

const LOAD_ERROR = 'Could not load listings. Is the backend running?'

export default function BrowsePage() {
  const [listings, setListings] = useState([])
  const [search, setSearch] = useState('')
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  // Runs once when the page first opens
  useEffect(() => {
    requestListings()
      .then((data) => setListings(data))
      .catch(() => setError(LOAD_ERROR))
      .finally(() => setLoading(false))
  }, [])

  async function handleSearch(e) {
    e.preventDefault() // no page reload
    setLoading(true)
    setError('')
    try {
      setListings(await requestListings(search.trim()))
    } catch {
      setError(LOAD_ERROR)
    } finally {
      setLoading(false)
    }
  }

  return (
    <>
      <div className="d-flex flex-wrap justify-content-between align-items-center gap-2 mb-4">
        <h1 className="h3 mb-0">Browse items</h1>
        <form className="d-flex gap-2" onSubmit={handleSearch}>
          <input className="form-control" placeholder="Search items..."
            value={search} onChange={(e) => setSearch(e.target.value)} />
          <button className="btn btn-primary" type="submit">Search</button>
        </form>
      </div>

      {loading && <p className="text-muted">Loading...</p>}
      {error && <div className="alert alert-danger">{error}</div>}
      {!loading && !error && listings.length === 0 && (
        <p className="text-muted">No items found.</p>
      )}

      <div className="row g-4">
        {listings.map((item) => (
          <div className="col-12 col-md-6 col-lg-4" key={item.listing_id}>
            <div className="card h-100 shadow-sm">
              <div className="card-body">
                <h5 className="card-title">{item.title}</h5>
                <p className="text-success fw-semibold mb-2">
                  {item.asking_price === 0 ? 'Free' : `$${item.asking_price}`}
                </p>
                <p className="card-text small">{item.description}</p>
                <p className="small text-muted mb-0">
                  {item.condition} · {item.pickup_location}
                </p>
                {/* A plain link, so this page does not need a Router around it in tests */}
                <a className="btn btn-outline-primary btn-sm mt-3" href={`/listing/${item.listing_id}`}>
                  View item
                </a>
              </div>
            </div>
          </div>
        ))}
      </div>
    </>
  )
}