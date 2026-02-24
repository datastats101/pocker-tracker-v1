import { useState, useEffect } from 'react'
import { useParams, useNavigate } from 'react-router-dom'
import { format } from 'date-fns'
import {
  getTournament,
  getTournamentPlayers,
  getPlayers,
  createPlayer,
  addPlayerToTournament,
  updatePlayerSeatOrder,
  completeTournament,
  exportTournamentData,
} from '../lib/api'

function exportCSV(rows, filename) {
  if (!rows.length) return
  const headers = Object.keys(rows[0])
  const csv = [
    headers.join(','),
    ...rows.map(row =>
      headers.map(h => {
        const val = row[h] ?? ''
        return String(val).includes(',') ? `"${val}"` : val
      }).join(',')
    ),
  ].join('\n')
  const blob = new Blob([csv], { type: 'text/csv' })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = filename
  a.click()
  URL.revokeObjectURL(url)
}

export default function TournamentPage() {
  const { id } = useParams()
  const navigate = useNavigate()

  const [tournament, setTournament] = useState(null)
  const [tournamentPlayers, setTournamentPlayers] = useState([])
  const [allPlayers, setAllPlayers] = useState([])
  const [tab, setTab] = useState('leaderboard') // 'leaderboard' | 'players'
  const [showAddPlayer, setShowAddPlayer] = useState(false)
  const [newPlayerName, setNewPlayerName] = useState('')
  const [selectedPlayerId, setSelectedPlayerId] = useState('')
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)

  async function reload() {
    const [t, tp, ap] = await Promise.all([
      getTournament(id),
      getTournamentPlayers(id),
      getPlayers(),
    ])
    setTournament(t)
    setTournamentPlayers(tp)
    setAllPlayers(ap)
  }

  useEffect(() => {
    reload().catch(e => setError(e.message)).finally(() => setLoading(false))
  }, [id])

  async function handleAddExistingPlayer() {
    if (!selectedPlayerId) return
    try {
      await addPlayerToTournament(id, selectedPlayerId)
      setSelectedPlayerId('')
      await reload()
    } catch (e) { setError(e.message) }
  }

  async function handleCreateAndAdd() {
    if (!newPlayerName.trim()) return
    try {
      const player = await createPlayer(newPlayerName)
      await addPlayerToTournament(id, player.id)
      setNewPlayerName('')
      setShowAddPlayer(false)
      await reload()
    } catch (e) { setError(e.message) }
  }

  async function handleMovePlayer(playerId, direction) {
    const active = tournamentPlayers.filter(tp => tp.is_active)
    const idx = active.findIndex(tp => tp.player_id === playerId)
    if (idx === -1) return
    const swapIdx = direction === 'up' ? idx - 1 : idx + 1
    if (swapIdx < 0 || swapIdx >= active.length) return

    const reordered = [...active]
    ;[reordered[idx], reordered[swapIdx]] = [reordered[swapIdx], reordered[idx]]

    // Optimistic update
    const inactive = tournamentPlayers.filter(tp => !tp.is_active)
    setTournamentPlayers([...reordered, ...inactive])

    try {
      await updatePlayerSeatOrder(id, reordered.map(tp => tp.player_id))
    } catch (e) {
      setError(e.message)
      await reload()
    }
  }

  async function handleComplete() {
    if (!confirm('Mark this tournament as completed?')) return
    try {
      await completeTournament(id)
      await reload()
    } catch (e) { setError(e.message) }
  }

  async function handleExport() {
    try {
      const rows = await exportTournamentData(id)
      exportCSV(rows, `${tournament.name.replace(/\s+/g, '_')}_hands.csv`)
    } catch (e) { setError(e.message) }
  }

  if (loading) return <div className="text-center text-gray-500 py-20">Loading...</div>
  if (!tournament) return <div className="text-center text-gray-500 py-20">Tournament not found</div>

  const activePlayers = tournamentPlayers.filter(tp => tp.is_active)
  const eliminatedPlayers = tournamentPlayers
    .filter(tp => !tp.is_active)
    .sort((a, b) => (b.final_position || 0) - (a.final_position || 0))

  const enrolledIds = new Set(tournamentPlayers.map(tp => tp.player_id))
  const availablePlayers = allPlayers.filter(p => !enrolledIds.has(p.id))

  return (
    <div className="max-w-lg mx-auto pb-24">
      {/* Header */}
      <div className="bg-gray-900 border-b border-gray-800 px-4 py-4">
        <div className="flex items-center gap-3 mb-3">
          <button onClick={() => navigate('/')} className="text-gray-400 text-xl">←</button>
          <div className="flex-1 min-w-0">
            <h1 className="font-bold text-lg truncate">{tournament.name}</h1>
            <p className="text-xs text-gray-500">
              {format(new Date(tournament.date + 'T00:00:00'), 'EEEE, MMMM d, yyyy')} ·{' '}
              <span className={tournament.status === 'active' ? 'text-green-400' : 'text-gray-400'}>
                {tournament.status}
              </span>
            </p>
          </div>
        </div>

        {/* Action buttons */}
        <div className="flex gap-2 flex-wrap">
          <button onClick={handleExport} className="btn-secondary text-xs py-1.5 px-3">
            ↓ Export CSV
          </button>
          <button onClick={() => navigate(`/tournament/${id}/history`)} className="btn-secondary text-xs py-1.5 px-3">
            Hand History
          </button>
          <button onClick={() => navigate(`/tournament/${id}/stats`)} className="btn-secondary text-xs py-1.5 px-3">
            Stats
          </button>
          {tournament.status === 'active' && (
            <button onClick={handleComplete} className="btn-danger text-xs py-1.5 px-3">
              End Tournament
            </button>
          )}
        </div>
      </div>

      {/* Tabs */}
      <div className="flex border-b border-gray-800">
        {['leaderboard', 'players'].map(t => (
          <button
            key={t}
            onClick={() => setTab(t)}
            className={`flex-1 py-3 text-sm font-semibold capitalize transition-colors ${
              tab === t ? 'text-green-400 border-b-2 border-green-400' : 'text-gray-400'
            }`}
          >
            {t}
          </button>
        ))}
      </div>

      <div className="px-4 pt-4 space-y-4">
        {error && (
          <div className="bg-red-900/50 border border-red-700 text-red-300 rounded-xl px-4 py-3 text-sm">
            {error}
          </div>
        )}

        {tab === 'leaderboard' && (
          <>
            {/* Active players */}
            <div>
              <h2 className="text-xs text-gray-500 font-semibold uppercase tracking-wide mb-2">
                Still Playing ({activePlayers.length})
              </h2>
              {activePlayers.length === 0 ? (
                <p className="text-gray-500 text-sm">No active players. Add players in the Players tab.</p>
              ) : (
                <div className="card divide-y divide-gray-700">
                  {activePlayers.map((tp, i) => (
                    <div key={tp.id} className="flex items-center py-3 first:pt-0 last:pb-0">
                      <span className="w-6 text-gray-500 text-sm font-mono">{i + 1}</span>
                      <span className="flex-1 font-semibold text-gray-100">{tp.player?.name}</span>
                      <span className="text-green-400 text-xs font-semibold">Active</span>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Eliminated players */}
            {eliminatedPlayers.length > 0 && (
              <div>
                <h2 className="text-xs text-gray-500 font-semibold uppercase tracking-wide mb-2">
                  Eliminated
                </h2>
                <div className="card divide-y divide-gray-700">
                  {eliminatedPlayers.map(tp => (
                    <div key={tp.id} className="flex items-center py-3 first:pt-0 last:pb-0">
                      <span className="w-6 text-gray-600 text-sm font-mono">{tp.final_position}</span>
                      <span className="flex-1 text-gray-500 line-through">{tp.player?.name}</span>
                      <span className="text-xs text-gray-600">
                        Hand #{tp.eliminated_at_hand}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </>
        )}

        {tab === 'players' && (
          <>
            <div className="card divide-y divide-gray-700">
              {tournamentPlayers.length === 0 && (
                <p className="text-gray-500 text-sm py-2">No players enrolled yet.</p>
              )}
              {(() => {
                const active = tournamentPlayers.filter(tp => tp.is_active)
                const inactive = tournamentPlayers.filter(tp => !tp.is_active)
                return [...active, ...inactive].map((tp, _, arr) => {
                  const activeList = arr.filter(p => p.is_active)
                  const activeIdx = activeList.findIndex(p => p.player_id === tp.player_id)
                  return (
                    <div key={tp.id} className="flex items-center gap-2 py-2.5 first:pt-0 last:pb-0">
                      {tp.is_active && (
                        <div className="flex flex-col gap-0.5">
                          <button
                            onClick={() => handleMovePlayer(tp.player_id, 'up')}
                            disabled={activeIdx === 0}
                            className="w-7 h-6 flex items-center justify-center rounded text-gray-400 hover:text-white hover:bg-gray-700 disabled:opacity-20 disabled:cursor-not-allowed text-xs leading-none"
                          >▲</button>
                          <button
                            onClick={() => handleMovePlayer(tp.player_id, 'down')}
                            disabled={activeIdx === activeList.length - 1}
                            className="w-7 h-6 flex items-center justify-center rounded text-gray-400 hover:text-white hover:bg-gray-700 disabled:opacity-20 disabled:cursor-not-allowed text-xs leading-none"
                          >▼</button>
                        </div>
                      )}
                      {!tp.is_active && <div className="w-7" />}
                      <span className={`flex-1 font-medium ${tp.is_active ? 'text-gray-200' : 'text-gray-500'}`}>
                        {tp.player?.name}
                      </span>
                      <span className={`text-xs px-2 py-0.5 rounded-full font-semibold ${
                        tp.is_active ? 'bg-green-900 text-green-300' : 'bg-gray-700 text-gray-500'
                      }`}>
                        {tp.is_active ? `seat ${activeIdx + 1}` : `out #${tp.final_position}`}
                      </span>
                    </div>
                  )
                })
              })()}
            </div>

            {/* Add existing player */}
            {availablePlayers.length > 0 && (
              <div className="card space-y-2">
                <p className="text-sm font-semibold text-gray-300">Add Existing Player</p>
                <div className="flex gap-2">
                  <select
                    className="input flex-1"
                    value={selectedPlayerId}
                    onChange={e => setSelectedPlayerId(e.target.value)}
                  >
                    <option value="">Select player...</option>
                    {availablePlayers.map(p => (
                      <option key={p.id} value={p.id}>{p.name}</option>
                    ))}
                  </select>
                  <button onClick={handleAddExistingPlayer} className="btn-primary">Add</button>
                </div>
              </div>
            )}

            {/* Create new player */}
            <div className="card space-y-2">
              <button
                className="text-sm font-semibold text-green-400 w-full text-left"
                onClick={() => setShowAddPlayer(s => !s)}
              >
                {showAddPlayer ? '− Cancel' : '+ Create New Player'}
              </button>
              {showAddPlayer && (
                <div className="flex gap-2">
                  <input
                    className="input flex-1"
                    placeholder="Player name"
                    value={newPlayerName}
                    onChange={e => setNewPlayerName(e.target.value)}
                    onKeyDown={e => e.key === 'Enter' && handleCreateAndAdd()}
                    autoFocus
                  />
                  <button onClick={handleCreateAndAdd} className="btn-primary">Add</button>
                </div>
              )}
            </div>
          </>
        )}
      </div>

      {/* Deal hand FAB */}
      {tournament.status === 'active' && activePlayers.length >= 2 && (
        <div className="fixed bottom-0 left-0 right-0 bg-gray-950 border-t border-gray-800 p-4">
          <button
            onClick={() => navigate(`/tournament/${id}/hand`)}
            className="btn-primary w-full py-4 text-base"
          >
            🃏 Deal Next Hand
          </button>
        </div>
      )}
    </div>
  )
}
