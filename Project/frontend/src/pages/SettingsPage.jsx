import { useEffect, useState } from 'react'
import { API_URL } from '../api'
import TwoFactorSetup from '../components/TwoFactorSetup'

const FIELDS = ['username', 'password', 'name', 'email', 'location']

export default function SettingsPage() {
  const userId = sessionStorage.getItem('user_id')
  const [profile, setProfile] = useState({ username: '', password: '', name: '', email: '', location: '' })
  const [form, setForm] = useState(profile)
  const [editing, setEditing] = useState(false)
  const [loading, setLoading] = useState(Boolean(userId))
  const [error, setError] = useState('')

  useEffect(() => {
    if (!userId) return
    fetch(`${API_URL}/settings?user_id=${userId}`)
      .then(async res => {
        const data = await res.json()
        if (!res.ok) throw new Error(data.message)
        setProfile({
          username: data.username || '',
          password: data.password || '',
          name: data.name || '',
          email: data.email || '',
          location: data.location || '',
        })
      })
      .catch(err => setError(err.message || 'Could not load user data.'))
      .finally(() => setLoading(false))
  }, [userId])

  const handleSave = async e => {
    e.preventDefault()
    setError('')
    if (form.password && form.password.trim().length < 8) {
      setError('Password must be at least 8 characters long.')
      return
    }
    const payload = { ...form }
    if (!payload.password) {
      delete payload.password
    }
    try {
      const res = await fetch(`${API_URL}/settings_profile?user_id=${userId}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data.message)

      setProfile({...form,  password: ''})
      setEditing(false)
    } catch (err) {
      setError(err.message || 'Could not update profile.')
    }
  }

  const shownError = userId ? error : 'Not logged in.'

  return (
    <div className="card shadow-sm mx-auto mt-5" style={{ maxWidth: 400 }}>
      <div className="card-body p-4">
        <h2 className="text-center mb-3">Settings</h2>
        {loading && <p className="text-muted text-center">Loading...</p>}
        {shownError && <div className="alert alert-danger">{shownError}</div>}
        {!loading && !editing && (
          <>
            {FIELDS.map(f => (
            <p key={f} className="mb-1">
            {f}: <span className={f === 'name' ? 'text-capitalize' : ''}>{profile[f] || 'None'}</span>
            </p>
            ))}
            <button
              className="btn btn-primary w-100 mt-3"
              onClick={() => { setForm(profile); setError(''); setEditing(true) }}>
              Edit Profile
            </button>
          </>
        )}
        {!loading && editing && (
          <form onSubmit={handleSave}>
            {FIELDS.map(f => (
              <div key={f} className="mb-2">
                <label className="form-label text-capitalize">{f}</label>
                <input
                  type={f === 'email' ? 'email' : 'text'}
                  className="form-control"
                  value={form[f]}
                  onChange={e => setForm({ ...form, [f]: e.target.value })}
                />
              </div>
            ))}
            <div className="d-flex gap-2 mt-3">
              <button type="submit" className="btn btn-success w-100">Save</button>
              <button
                type="button"
                className="btn btn-secondary w-100"
                onClick={() => { setError(''); setEditing(false) }}>
                Cancel
              </button>
            </div>
          </form>
        )}
        {!loading && !editing && userId && <TwoFactorSetup userId={userId} />}
      </div>
    </div>
  )
}