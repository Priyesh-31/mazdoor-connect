import { useState } from 'react'
export default function LocationPicker({ value, onChange }) {
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  function locate() {
    if (!navigator.geolocation) { setError('Location is unavailable in this browser.'); return }
    setBusy(true)
    navigator.geolocation.getCurrentPosition(position => {
      onChange({ latitude: position.coords.latitude, longitude: position.coords.longitude }); setBusy(false); setError('')
    }, () => { setError('Location permission denied or unavailable. You can continue without it.'); setBusy(false) }, { timeout: 10000 })
  }
  return <div className="my-4">
    <p className="text-sm mb-2">Add your location to appear in nearby searches. Your coordinates will be visible on your public profile data.</p>
    <button type="button" disabled={busy} onClick={locate} className="btn-outline">{busy ? 'Finding location...' : 'Use current location'}</button>
    {value.latitude != null && <span className="ml-3 text-sm">Location added <button type="button" onClick={() => onChange({ latitude: null, longitude: null })}>Remove</button></span>}
    {error && <p role="alert" className="text-sm mt-2">{error}</p>}
  </div>
}

