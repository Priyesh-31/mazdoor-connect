import { useState } from 'react'

export default function VoiceSearchButton({ onResult }) {
  const [listening, setListening] = useState(false)

  function startListening() {
    const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition
    if (!SpeechRecognition) return

    const recognition = new SpeechRecognition()
    recognition.lang = localStorage.getItem('mc_lang') === 'hi' ? 'hi-IN' : 'en-IN'
    recognition.interimResults = false
    recognition.onstart = () => setListening(true)
    recognition.onend = () => setListening(false)
    recognition.onerror = () => setListening(false)
    recognition.onresult = event => onResult(event.results[0][0].transcript)
    recognition.start()
  }

  const supported = typeof window !== 'undefined'
    && Boolean(window.SpeechRecognition || window.webkitSpeechRecognition)

  if (!supported) return null

  return (
    <button
      type="button"
      aria-label={listening ? 'Stop voice search' : 'Start voice search'}
      title={listening ? 'Listening' : 'Voice search'}
      onClick={startListening}
      className={`px-3 rounded-lg border text-lg ${listening ? 'border-orange text-orange bg-orange-50' : 'border-gray-200 text-gray-500'}`}
    >
      {listening ? '●' : '🎙️'}
    </button>
  )
}
