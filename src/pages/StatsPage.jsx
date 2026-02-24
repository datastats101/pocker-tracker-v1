import { useState, useEffect, useMemo } from 'react'
import { useParams, useNavigate } from 'react-router-dom'
import { getHands, getTournament, getTournamentPlayers } from '../lib/api'

function StatBar({ label, value, max, color = 'bg-green-500' }) {
  const pct = max > 0 ? Math.round((value / max) * 100) : 0
  return (
    <div className="space-y-1">
      <div className="flex justify-between text-sm">
        <span className="text-gray-300 font-medium">{label}</span>
        <span className="text-gray-400">{value} / {max} ({pct}%)</span>
      </div>
      <div className="h-2.5 bg-gray-700 rounded-full overflow-hidden">
        <div className={`h-full rounded-full ${color}`} style={{ width: `${pct}%` }} />
      </div>
    </div>
  )
}

export default function StatsPage() {
  const { id } = useParams()
  const navigate = useNavigate()
  const [hands, setHands] = useState([])
  const [tournamentPlayers, setTournamentPlayers] = useState([])
  const [tournament, setTournament] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)

  useEffect(() => {
    Promise.all([getHands(id), getTournamentPlayers(id), getTournament(id)])
      .then(([h, tp, t]) => { setHands(h); setTournamentPlayers(tp); setTournament(t) })
      .catch(e => setError(e.message))
      .finally(() => setLoading(false))
  }, [id])

  const stats = useMemo(() => {
    if (!hands.length) return []

    // Build per-player stats
    const playerMap = {}
    tournamentPlayers.forEach(tp => {
      playerMap[tp.player_id] = {
        name: tp.player?.name,
        handsPlayed: 0,
        handsWon: 0,
        handsShown: 0, // cards revealed at showdown
        eliminated: !tp.is_active,
        finalPosition: tp.final_position,
      }
    })

    for (const hand of hands) {
      for (const hp of hand.hand_players || []) {
        const s = playerMap[hp.player_id]
        if (!s) continue
        s.handsPlayed++
        if (hp.result === 'won') s.handsWon++
        if (hp.cards_known) s.handsShown++
      }
    }

    return Object.values(playerMap)
      .filter(s => s.handsPlayed > 0)
      .sort((a, b) => b.handsWon - a.handsWon)
  }, [hands, tournamentPlayers])

  const maxWins = stats.reduce((m, s) => Math.max(m, s.handsWon), 0)

  return (
    <div className="max-w-lg mx-auto pb-8">
      <div className="sticky top-0 z-20 bg-gray-950 border-b border-gray-800 px-4 py-3 flex items-center gap-3">
        <button onClick={() => navigate(`/tournament/${id}`)} className="text-gray-400 text-xl">←</button>
        <div>
          <h1 className="font-bold text-lg">Statistics</h1>
          <p className="text-xs text-gray-500">{tournament?.name} · {hands.length} hands</p>
        </div>
      </div>

      <div className="px-4 pt-4 space-y-4">
        {error && (
          <div className="bg-red-900/50 border border-red-700 text-red-300 rounded-xl px-4 py-3 text-sm">
            {error}
          </div>
        )}

        {loading ? (
          <div className="text-center text-gray-500 py-20">Loading...</div>
        ) : stats.length === 0 ? (
          <div className="text-center text-gray-500 py-16">
            <div className="text-3xl mb-2">📊</div>
            <p>No data yet — log some hands first</p>
          </div>
        ) : (
          <>
            {/* Win rate leaderboard */}
            <div className="card space-y-4">
              <h2 className="font-semibold text-gray-200">Hands Won</h2>
              {stats.map((s, i) => (
                <div key={s.name}>
                  <div className="flex items-center gap-2 mb-1">
                    <span className="text-gray-500 text-sm w-5">{i + 1}</span>
                    <span className={`flex-1 font-medium ${s.eliminated ? 'text-gray-500' : 'text-gray-100'}`}>
                      {s.name}
                      {s.eliminated && s.finalPosition && (
                        <span className="text-xs text-gray-600 ml-1">(#{s.finalPosition})</span>
                      )}
                    </span>
                    <span className="text-green-400 font-bold text-sm">{s.handsWon}</span>
                  </div>
                  <StatBar
                    label=""
                    value={s.handsWon}
                    max={s.handsPlayed}
                    color={i === 0 ? 'bg-yellow-500' : i === 1 ? 'bg-gray-400' : 'bg-green-600'}
                  />
                </div>
              ))}
            </div>

            {/* Participation table */}
            <div className="card">
              <h2 className="font-semibold text-gray-200 mb-3">Participation</h2>
              <div className="space-y-1">
                <div className="flex text-xs text-gray-500 border-b border-gray-700 pb-1 mb-1">
                  <span className="flex-1">Player</span>
                  <span className="w-16 text-right">Played</span>
                  <span className="w-14 text-right">Won</span>
                  <span className="w-16 text-right">Win%</span>
                  <span className="w-16 text-right">Shown</span>
                </div>
                {stats.map(s => (
                  <div key={s.name} className="flex text-sm py-1 border-b border-gray-800 last:border-0">
                    <span className={`flex-1 ${s.eliminated ? 'text-gray-500' : 'text-gray-200'}`}>{s.name}</span>
                    <span className="w-16 text-right text-gray-400">{s.handsPlayed}</span>
                    <span className="w-14 text-right text-green-400 font-semibold">{s.handsWon}</span>
                    <span className="w-16 text-right text-gray-300">
                      {s.handsPlayed > 0 ? Math.round((s.handsWon / s.handsPlayed) * 100) : 0}%
                    </span>
                    <span className="w-16 text-right text-gray-500">{s.handsShown}</span>
                  </div>
                ))}
              </div>
            </div>

            {/* Summary numbers */}
            <div className="grid grid-cols-2 gap-3">
              <div className="card text-center">
                <p className="text-3xl font-bold text-green-400">{hands.length}</p>
                <p className="text-xs text-gray-500 mt-1">Total Hands</p>
              </div>
              <div className="card text-center">
                <p className="text-3xl font-bold text-blue-400">{tournamentPlayers.length}</p>
                <p className="text-xs text-gray-500 mt-1">Players</p>
              </div>
            </div>
          </>
        )}
      </div>
    </div>
  )
}
