import { useState, useEffect } from 'react'
import { useParams, useNavigate } from 'react-router-dom'
import { getHands, getTournament } from '../lib/api'
import HandSummary from '../components/HandSummary'

export default function HandHistoryPage() {
  const { id } = useParams()
  const navigate = useNavigate()
  const [hands, setHands] = useState([])
  const [tournament, setTournament] = useState(null)
  const [expandedId, setExpandedId] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)

  useEffect(() => {
    Promise.all([getHands(id), getTournament(id)])
      .then(([h, t]) => { setHands(h); setTournament(t) })
      .catch(e => setError(e.message))
      .finally(() => setLoading(false))
  }, [id])

  return (
    <div className="max-w-lg mx-auto pb-8">
      <div className="sticky top-0 z-20 bg-gray-950 border-b border-gray-800 px-4 py-3 flex items-center gap-3">
        <button onClick={() => navigate(`/tournament/${id}`)} className="text-gray-400 text-xl">←</button>
        <div>
          <h1 className="font-bold text-lg">Hand History</h1>
          <p className="text-xs text-gray-500">{tournament?.name}</p>
        </div>
      </div>

      <div className="px-4 pt-4">
        {error && (
          <div className="bg-red-900/50 border border-red-700 text-red-300 rounded-xl px-4 py-3 text-sm mb-4">
            {error}
          </div>
        )}

        {loading ? (
          <div className="text-center text-gray-500 py-20">Loading...</div>
        ) : hands.length === 0 ? (
          <div className="text-center text-gray-500 py-16">
            <div className="text-3xl mb-2">🃏</div>
            <p>No hands logged yet</p>
          </div>
        ) : (
          hands.map(hand => (
            <HandSummary
              key={hand.id}
              hand={hand}
              expanded={expandedId === hand.id}
              onClick={() => setExpandedId(expandedId === hand.id ? null : hand.id)}
            />
          ))
        )}
      </div>
    </div>
  )
}
