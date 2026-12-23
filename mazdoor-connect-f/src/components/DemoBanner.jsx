import { USE_BACKEND } from '../api/client.js'
import { useLanguage } from '../context/LanguageContext.jsx'

export default function DemoBanner() {
  const { isHindi } = useLanguage()
  if (USE_BACKEND) return null

  return (
    <aside aria-label={isHindi ? 'डेमो मोड' : 'Demo mode'} className="border-b border-orange-100 bg-orange-50/80">
      <div className="max-w-6xl mx-auto px-6 py-3 flex flex-wrap items-center gap-x-3 gap-y-1.5">
        <span className="rounded-full bg-white border border-orange-100 px-3 py-1 text-xs font-bold text-orange-600">
          {isHindi ? 'डेमो मोड' : 'Demo mode'}
        </span>
        <p className="text-sm text-gray-700">
          {isHindi
            ? 'सैंपल प्रोफ़ाइल देखें और ऐप आज़माएँ। बुकिंग, कॉल और मैसेज केवल डेमो हैं।'
            : 'Explore sample profiles and try the app. Bookings, calls and messages are simulated.'}
        </p>
      </div>
    </aside>
  )
}
