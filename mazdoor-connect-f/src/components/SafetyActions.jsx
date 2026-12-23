import { useState } from 'react'
import { safetyAPI } from '../api/client.js'
export default function SafetyActions({ userId }) {
  const [reason, setReason] = useState('')
  const [message, setMessage] = useState('')
  const [busy, setBusy] = useState(false)
  async function act(action) {
    setBusy(true); setMessage('')
    try { await action(); setMessage('Saved. Manage blocked users from Safety in the navigation.'); setReason('') }
    catch (error) { setMessage(error.message) }
    finally { setBusy(false) }
  }
  return <details className="bg-white border rounded-xl p-4 my-4">
    <summary className="cursor-pointer font-semibold">Report or block this person</summary>
    <p className="text-sm my-2">Blocking prevents new jobs, status changes, reviews and chat between you.</p>
    <button disabled={busy} onClick={() => act(() => safetyAPI.block(userId))} className="btn-outline">Block user</button>
    <form className="mt-4" onSubmit={e => { e.preventDefault(); act(() => safetyAPI.report(userId, reason)) }}>
      <label className="block">Reason for report<textarea required minLength={5} maxLength={500} value={reason} onChange={e => setReason(e.target.value)} className="dashboard-input" /></label>
      <button disabled={busy} className="btn-outline mt-2">Send report</button>
    </form>
    {message && <p role="status" className="text-sm mt-3">{message}</p>}
  </details>
}

