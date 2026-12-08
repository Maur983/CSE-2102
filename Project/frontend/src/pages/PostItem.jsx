import { useEffect, useRef, useState } from 'react'
import { API_URL } from '../api'

const MIN_PHOTOS = 2
const MAX_PHOTOS = 3

export default function PostItem() {
  const [title, setTitle] = useState('')
  const [description, setDescription] = useState('')
  const [price, setPrice] = useState('')
  const [photos, setPhotos] = useState([])
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const photoUrls = useRef([])

  useEffect(() => () => photoUrls.current.forEach((url) => URL.revokeObjectURL(url)), [])

  function handlePhotoChange(event) {
    setError('')
    setNotice('')
    const selected = Array.from(event.target.files || [])
    event.target.value = ''
    if (photos.length + selected.length > MAX_PHOTOS) {
      setError('Choose no more than 3 photos.')
      return
    }
    if (selected.some((file) => !file.type.startsWith('image/'))) {
      setError('Every selected file must be an image.')
      return
    }
    const newPhotos = selected.map((file) => {
      const preview = URL.createObjectURL(file)
      photoUrls.current.push(preview)
      return { file, preview }
    })
    setPhotos((current) => [...current, ...newPhotos])
  }

  function removePhoto(index) {
    setPhotos((current) => {
      URL.revokeObjectURL(current[index].preview)
      photoUrls.current = photoUrls.current.filter((url) => url !== current[index].preview)
      return current.filter((_, photoIndex) => photoIndex !== index)
    })
  }

  async function handleSubmit(event) {
    event.preventDefault()
    setError('')
    setNotice('')

    if (!title.trim()) return setError('Enter an item title.')
    if (!description.trim()) return setError('Enter an item description.')
    if (price.trim() === '' || !Number.isFinite(Number(price)) || Number(price) < 0) {
      return setError('Enter a valid price of 0 or more.')
    }
    if (photos.length < MIN_PHOTOS || photos.length > MAX_PHOTOS) {
      return setError('Choose 2 or 3 photos for your listing.')
    }
    const sellerId = sessionStorage.getItem('user_id')
    if (!sellerId) return setError('Your session has expired. Please sign in again.')

    setSubmitting(true)
    try {
      const response = await fetch(`${API_URL}/listing_seller`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          seller_id: Number(sellerId),
          title: title.trim(),
          description: description.trim(),
          price: Number(price),
          photos: photos.map(({ file }) => file.name),
        }),
      })
      const data = await response.json().catch(() => ({}))
      if (!response.ok) throw new Error(data.message || 'Could not post your item. Please try again.')

      setNotice(`Your item was posted successfully${data.item_id ? ` (listing #${data.item_id})` : ''}.`)
      photos.forEach((photo) => URL.revokeObjectURL(photo.preview))
      photoUrls.current = photoUrls.current.filter((url) => !photos.some((photo) => photo.preview === url))
      setTitle('')
      setDescription('')
      setPrice('')
      setPhotos([])
    } catch (submitError) {
      setError(submitError.message || 'Could not reach the server. Please try again.')
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <section className="card shadow-sm mx-auto" style={{ maxWidth: 720 }}>
      <div className="card-body p-4">
        <h1 className="h3 mb-4">Post an item</h1>
        {error && <div className="alert alert-danger" role="alert">{error}</div>}
        {notice && <div className="alert alert-success" role="status">{notice}</div>}

        <form onSubmit={handleSubmit} noValidate>
          <div className="mb-3">
            <label className="form-label" htmlFor="item-title">Item title</label>
            <input id="item-title" className="form-control" value={title}
              onChange={(event) => setTitle(event.target.value)} required maxLength={120} />
          </div>
          <div className="mb-3">
            <label className="form-label" htmlFor="item-description">Description</label>
            <textarea id="item-description" className="form-control" rows="4" value={description}
              onChange={(event) => setDescription(event.target.value)} required />
          </div>
          <div className="mb-3">
            <label className="form-label" htmlFor="item-price">Price ($)</label>
            <input id="item-price" className="form-control" type="number" min="0" step="any"
              value={price} onChange={(event) => setPrice(event.target.value)} required />
          </div>
          <div className="mb-3">
            <label className="form-label" htmlFor="item-photos">Photos (choose 2–3 images)</label>
            <input id="item-photos" className="form-control" type="file" accept="image/*" multiple
              onChange={handlePhotoChange} disabled={photos.length >= MAX_PHOTOS} />
            <div className="form-text">{photos.length} of {MAX_PHOTOS} selected.</div>
          </div>
          {photos.length > 0 && (
            <div className="d-flex flex-wrap gap-3 mb-4" aria-label="Selected photo previews">
              {photos.map((photo, index) => (
                <div className="text-center" key={`${photo.file.name}-${index}`}>
                  <img src={photo.preview} alt={`Preview of ${photo.file.name}`}
                    className="rounded border" style={{ width: 120, height: 100, objectFit: 'cover' }} />
                  <div><button type="button" className="btn btn-link btn-sm text-danger"
                    onClick={() => removePhoto(index)}>Remove</button></div>
                </div>
              ))}
            </div>
          )}
          <button className="btn btn-primary" type="submit" disabled={submitting}>
            {submitting ? 'Posting…' : 'Post item'}
          </button>
        </form>
      </div>
    </section>
  )
}
