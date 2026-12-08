import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest'
import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import PostItem from './PostItem'

vi.mock('../api', () => ({
  API_URL: 'http://localhost:5000',
}))

function makePhoto(name = 'photo.jpg', type = 'image/jpeg') {
  return new File(['binary-image-data'], name, { type })
}

function renderPage() {
  return render(<PostItem />)
}

describe('PostItem', () => {
  beforeEach(() => {
    vi.stubGlobal('fetch', vi.fn())
    vi.spyOn(URL, 'createObjectURL').mockImplementation((file) => `blob:${file.name}`)
    vi.spyOn(URL, 'revokeObjectURL').mockImplementation(() => {})
    sessionStorage.setItem('user_id', '1')
  })

  afterEach(() => {
    vi.unstubAllGlobals()
    vi.restoreAllMocks()
    sessionStorage.clear()
  })

  it('renders the form fields and initial photo counter', () => {
    renderPage()
    expect(screen.getByRole('heading', { name: 'Post an item' })).toBeInTheDocument()
    expect(screen.getByLabelText('Item title')).toBeInTheDocument()
    expect(screen.getByLabelText('Description')).toBeInTheDocument()
    expect(screen.getByLabelText('Price ($)')).toBeInTheDocument()
    expect(screen.getByLabelText('Photos (choose 2–3 images)')).toBeInTheDocument()
    expect(screen.getByText('0 of 3 selected.')).toBeInTheDocument()
  })

  it('posts a new listing with 2 photos and resets the form', async () => {
    const user = userEvent.setup()

    fetch.mockResolvedValueOnce({
      ok: true,
      json: async () => ({ item_id: 42 }),
    })

    renderPage()

    await user.type(screen.getByLabelText('Item title'), '  Calculus Textbook  ')
    await user.type(screen.getByLabelText('Description'), '  8th edition, like new  ')
    await user.type(screen.getByLabelText('Price ($)'), '25.5')
    await user.upload(screen.getByLabelText('Photos (choose 2–3 images)'), [
      makePhoto('cover.jpg'),
      makePhoto('back.jpg'),
    ])

    expect(screen.getByText('2 of 3 selected.')).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'Post item' }))

    await waitFor(() => {
      expect(fetch).toHaveBeenCalledWith('http://localhost:5000/listing_seller', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          seller_id: 1,
          title: 'Calculus Textbook',
          description: '8th edition, like new',
          price: 25.5,
          photos: ['cover.jpg', 'back.jpg'],
        }),
      })
    })

    expect(await screen.findByRole('status')).toHaveTextContent(
      'Your item was posted successfully (listing #42).'
    )

    // Form fields and previews reset after posting
    expect(screen.getByLabelText('Item title')).toHaveValue('')
    expect(screen.getByLabelText('Description')).toHaveValue('')
    expect(screen.getByLabelText('Price ($)')).toHaveValue(null)
    expect(screen.getByText('0 of 3 selected.')).toBeInTheDocument()
    expect(URL.revokeObjectURL).toHaveBeenCalledTimes(2)
  })

  it('validates title, description, price, and minimum photo count before submitting', async () => {
    const user = userEvent.setup()
    renderPage()

    // Missing title
    await user.click(screen.getByRole('button', { name: 'Post item' }))
    expect(screen.getByRole('alert')).toHaveTextContent('Enter an item title.')

    // Missing description
    await user.type(screen.getByLabelText('Item title'), 'Desk Lamp')
    await user.click(screen.getByRole('button', { name: 'Post item' }))
    expect(screen.getByRole('alert')).toHaveTextContent('Enter an item description.')

    // Invalid / negative price
    await user.type(screen.getByLabelText('Description'), 'LED desk lamp')
    await user.type(screen.getByLabelText('Price ($)'), '-5')
    await user.click(screen.getByRole('button', { name: 'Post item' }))
    expect(screen.getByRole('alert')).toHaveTextContent('Enter a valid price of 0 or more.')

    // Fewer than 2 photos
    await user.clear(screen.getByLabelText('Price ($)'))
    await user.type(screen.getByLabelText('Price ($)'), '0')
    await user.upload(screen.getByLabelText('Photos (choose 2–3 images)'), [makePhoto('one.jpg')])
    await user.click(screen.getByRole('button', { name: 'Post item' }))
    expect(screen.getByRole('alert')).toHaveTextContent('Choose 2 or 3 photos for your listing.')

    expect(fetch).not.toHaveBeenCalled()
  })

  it('allows up to 3 photos, disables input at max, and lets the user remove a photo', async () => {
    const user = userEvent.setup()
    renderPage()

    const fileInput = screen.getByLabelText('Photos (choose 2–3 images)')
    await user.upload(fileInput, [
      makePhoto('1.jpg'),
      makePhoto('2.jpg'),
      makePhoto('3.jpg'),
    ])

    expect(screen.getByText('3 of 3 selected.')).toBeInTheDocument()
    expect(fileInput).toBeDisabled()
    expect(screen.getAllByRole('img')).toHaveLength(3)

    const removeButtons = screen.getAllByRole('button', { name: 'Remove' })
    await user.click(removeButtons[0])

    expect(URL.revokeObjectURL).toHaveBeenCalledWith('blob:1.jpg')
    expect(screen.getByText('2 of 3 selected.')).toBeInTheDocument()
    expect(fileInput).not.toBeDisabled()
  })

  it('rejects selecting more than 3 photos or non-image files', async () => {
    // applyAccept: false lets userEvent pass non-image files to test the component's MIME check
    const user = userEvent.setup({ applyAccept: false })
    renderPage()

    const fileInput = screen.getByLabelText('Photos (choose 2–3 images)')

    await user.upload(fileInput, [
      makePhoto('1.jpg'),
      makePhoto('2.jpg'),
      makePhoto('3.jpg'),
      makePhoto('4.jpg'),
    ])
    expect(screen.getByRole('alert')).toHaveTextContent('Choose no more than 3 photos.')

    await user.upload(fileInput, [new File(['text'], 'notes.txt', { type: 'text/plain' })])
    expect(screen.getByRole('alert')).toHaveTextContent('Every selected file must be an image.')
  })

  it('shows an error when sessionStorage has no user_id', async () => {
    sessionStorage.removeItem('user_id')
    const user = userEvent.setup()
    renderPage()

    await user.type(screen.getByLabelText('Item title'), 'Mini Fridge')
    await user.type(screen.getByLabelText('Description'), 'Works great')
    await user.type(screen.getByLabelText('Price ($)'), '40')
    await user.upload(screen.getByLabelText('Photos (choose 2–3 images)'), [
      makePhoto('1.jpg'),
      makePhoto('2.jpg'),
    ])

    await user.click(screen.getByRole('button', { name: 'Post item' }))

    expect(screen.getByRole('alert')).toHaveTextContent(
      'Your session has expired. Please sign in again.'
    )
    expect(fetch).not.toHaveBeenCalled()
  })

  it('displays the backend error message when posting fails', async () => {
    const user = userEvent.setup()

    fetch.mockResolvedValueOnce({
      ok: false,
      json: async () => ({ message: 'Seller account is not verified' }),
    })

    renderPage()
    await user.type(screen.getByLabelText('Item title'), 'Bike')
    await user.type(screen.getByLabelText('Description'), 'Mountain bike')
    await user.type(screen.getByLabelText('Price ($)'), '80')
    await user.upload(screen.getByLabelText('Photos (choose 2–3 images)'), [
      makePhoto('1.jpg'),
      makePhoto('2.jpg'),
    ])
    await user.click(screen.getByRole('button', { name: 'Post item' }))

    expect(await screen.findByRole('alert')).toHaveTextContent('Seller account is not verified')
  })
})
