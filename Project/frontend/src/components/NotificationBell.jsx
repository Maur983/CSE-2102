import { useCallback, useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { API_URL } from '../api'

const POLL_MS = 30000 // look for new notifications every 30 seconds

// Bell with an unread badge for the NavBar. Opening it lists the user's
// notifications (a seller sees new buyer requests here) and marks them read.
//   userId - user_id of the logged-in user
export default function NotificationBell({ userId }) {
  const [unread, setUnread] = useState(0)
  const [items, setItems] = useState([])
  const [open, setOpen] = useState(false)

  // State is only set inside the .then callbacks (never directly in the effect).
  // Server unreachable or a bad reply: keep what we have and try again at the next check.
  const load = useCallback(() => (
    Promise.resolve()
      .then(() => fetch(`${API_URL}/notifications?user_id=${userId}`))
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (!data) return
        setItems(Array.isArray(data.notifications) ? data.notifications : [])
        setUnread(Number(data.unread_count) || 0)
      })
      .catch(() => {})
  ), [userId])

  useEffect(() => {
    load()
    const timer = setInterval(load, POLL_MS)
    return () => clearInterval(timer)
  }, [load])

  async function toggle() {
    const opening = !open
    setOpen(opening)
    if (opening && unread > 0) {
      try {
        const res = await fetch(`${API_URL}/notifications_read`, {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ user_id: Number(userId) }),
        })
        // Clear the badge; each item stays bold while the list is open
        if (res.ok) setUnread(0)
      } catch {
        // The badge clears next time
      }
    }
  }

  return (
    <div className="dropdown position-relative ms-2">
      <button type="button" className="btn btn-outline-light btn-sm"
        aria-label="Notifications" aria-expanded={open} onClick={toggle}>
        🔔
        {unread > 0 && <span className="badge bg-danger ms-1">{unread}</span>}
      </button>

      {open && (
        <div className="dropdown-menu dropdown-menu-end show shadow"
          style={{ right: 0, left: 'auto', width: 320, maxHeight: 360, overflowY: 'auto' }}>
          {items.length === 0 ? (
            <p className="dropdown-item-text text-muted small mb-0">No notifications yet.</p>
          ) : (
            items.map((n) => (
              <Link key={n.notification_id}
                to={n.type === 'new_message' ? `/chat/${n.request_id}` : `/listing/${n.listing_id}`}
                className={`dropdown-item small text-wrap${n.is_read ? '' : ' fw-semibold'}`}
                onClick={() => setOpen(false)}>
                {n.message}
                <div className="text-muted fw-normal">{n.created_at}</div>
              </Link>
            ))
          )}
        </div>
      )}
    </div>
  )
}