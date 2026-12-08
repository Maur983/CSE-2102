import { NavLink, useLocation, useNavigate } from 'react-router-dom'
import NotificationBell from './NotificationBell'
import settings from '../assets/settings.png'

export default function NavBar() {
  useLocation() // re-draws the navbar every time the page changes
  const navigate = useNavigate()
  const loggedIn = sessionStorage.getItem('user_id') !== null

  function handleLogout() {
    sessionStorage.removeItem('user_id')
    navigate('/login')
  }

  return (
    <nav className="navbar navbar-expand navbar-dark bg-primary mb-4">
      <div className="container">
        <span className="navbar-brand fw-bold">Swap &amp; Sell</span>
        <div className="navbar-nav align-items-center">
          {loggedIn ? (
            <>
              <NotificationBell userId={Number(sessionStorage.getItem('user_id'))} />
              <NavLink className="nav-link" to="/">Browse</NavLink>
              <NavLink className="nav-link" to="/requests">Requests</NavLink>
              <NavLink className="nav-link" to="/post-item">Post item</NavLink>
              <NavLink className="nav-link" to="/settings"><img src={settings}className="base" width="25" height="25"/></NavLink>
              <button className="btn btn-outline-light btn-sm ms-2" onClick={handleLogout}>
                Log out
              </button>
            </>
          ) : (
            <NavLink className="nav-link" to="/login">Login</NavLink>
          )}
        </div>
      </div>
    </nav>
  )
}
