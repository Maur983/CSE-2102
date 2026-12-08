const USERNAME_PATTERN = /^[A-Za-z0-9_]{3,20}$/

// Check the form before anything is sent to the backend.
// Returns an error message, or '' if everything is valid.
export function validateSignup({ username, password, confirmPassword, location }) {
  if (username.trim() === '' || password === '' || confirmPassword === '') {
    return 'Please fill in your username, password, and confirm password.'
  }
  if (!USERNAME_PATTERN.test(username.trim())) {
    return 'Username must be 3-20 characters: letters, numbers, or underscores.'
  }
  if (password.length < 8) {
    return 'Password must be at least 8 characters.'
  }
  if (password !== confirmPassword) {
    return 'Passwords do not match.'
  }
  if (location.trim().length > 100) {
    return 'Location must be 100 characters or less.'
  }
  return ''
}
