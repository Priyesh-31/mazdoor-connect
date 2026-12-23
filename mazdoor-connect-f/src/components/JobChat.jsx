import { useEffect, useState, useRef } from 'react'
import { io } from 'socket.io-client'
import { BASE_URL, USE_BACKEND } from '../api/client.js'
export default function JobChat({ jobs }) {
  const [jobId, setJobId] = useState('')
  const [text, setText] = useState('')
  const [messages, setMessages] = useState([])
  const socketRef = useRef(null)
  const [status, setStatus] = useState('')
  useEffect(() => {
    if (!USE_BACKEND) return
    const connection = io(new URL(BASE_URL).origin, { auth: { token: localStorage.getItem('mc_token') } })
    socketRef.current = connection
    connection.on('connect', () => setStatus('Connected'))
    connection.on('disconnect', () => setStatus('Disconnected. Messages cannot be sent.'))
    connection.on('connect_error', () => setStatus('Chat unavailable. Check your session or connection.'))
    connection.on('chat:message', message => setMessages(current => [...current.slice(-99), message]))
    return () => connection.disconnect()
  }, [])
  function send(event) {
    event.preventDefault()
    const socket = socketRef.current
    if (!socket?.connected) { setStatus('Connect before sending a message.'); return }
    socket.timeout(5000).emit('chat:message', { jobId, text }, (error, result) => {
      if (error || !result?.ok) setStatus(result?.error || 'Delivery was not confirmed.')
      else { setText(''); setStatus('Sent') }
    })
  }
  if (!USE_BACKEND) return null
  return <section className="bg-white border rounded-xl p-5 my-5">
    <h2 className="font-bold">Job chat</h2><p className="text-xs text-gray-500 my-2">Live messages only. Chat history is not stored.</p>
    <label>Booking<select className="dashboard-input" value={jobId} onChange={e => setJobId(e.target.value)}><option value="">Choose a booking</option>{jobs.map(job => <option key={job.id} value={job.id}>{job.title}</option>)}</select></label>
    <ul aria-live="polite" className="my-3">{messages.filter(message => message.jobId === jobId).map((message, index) => <li key={index} className="p-2 bg-gray-50 my-1">{message.text}</li>)}</ul>
    <form onSubmit={send} className="flex gap-2"><input aria-label="Message" required maxLength={2000} value={text} onChange={e => setText(e.target.value)} className="dashboard-input" /><button disabled={!jobId} className="btn-primary">Send</button></form>
    <p role="status" className="text-sm mt-2">{status}</p>
  </section>
}

