import { Navigate } from 'react-router-dom'

// If nobody is logged in, send them to the login page instead.
export default function ProtectedRoute({ children }) {
  const userId = sessionStorage.getItem('user_id')
  if (!userId) {
    return <Navigate to="/login" replace />
  }
  return children
}