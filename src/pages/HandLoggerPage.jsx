import { useState, useEffect, useMemo } from 'react'
import { useParams, useNavigate } from 'react-router-dom'
import PokerTable from '../components/PokerTable'
import CardPicker, { CardBadge } from '../components/CardPicker'
import { getTournamentPlayers, getNextHandNumber, createHand } from '../lib/api'

const ROLES_BY_COUNT = {
  2:  ['BTN', 'BB'],
  3:  ['BTN', 'SB', 'BB'],
  4:  ['BTN', 'SB', 'BB', 'UTG'],
  5:  ['BTN', 'SB', 'BB', 'UTG', 'CO'],
  6:  ['BTN', 'SB', 'BB', 'UTG', 'HJ', 'CO'],
  7:  ['BTN', 'SB', 'BB', 'UTG', 'MP', 'HJ', 'CO'],
  8:  ['BTN', 'SB', 'BB', 'UTG', 'MP', 'MP', 'HJ', 'CO'],
  9:  ['BTN', 'SB', 'BB', 'UTG', 'UTG', 'MP', 'MP', 'HJ', 'CO'],
  10: ['BTN', 'SB', 'BB', 'UTG', 'UTG', 'MP', 'MP', 'HJ', 'CO', 'CO'],
}

function assignRoles(players, dealerIndex) {
  const count = players.length
  const roles = ROLES_BY_COUNT[Math.min(count, 10)] || ROLES_BY_COUNT[10]
  return players.map((p, i) => {
    const roleIndex = (i - dealerIndex + count) % count
    return { ...p, role: roles[roleIndex] || 'MP' }
  })
}

const STREETS = [
  { key: 'flop', label: 'Flop', slots: [0, 1, 2] },
  { key: 'turn', label: 'Turn', slots: [3] },
  { key: 'river', label: 'River', slots: [4] },
]

export default function HandLoggerPage() {
  const { tournamentId } = useParams()
  const navigate = useNavigate()

  const [tournamentPlayers, setTournamentPlayers] = useState([])
  const [handNumber, setHandNumber] = useState(1)
  const [dealerSeat, setDealerSeat] = useState(0)
  const [community, setCommunity] = useState(Array(5).fill(null))
  const [playerData, setPlayerData] = useState({}) // playerId → { holeCard1, holeCard2, cards_known, result, chips_won }
  const [eliminations, setEliminations] = useState([])
  const [activeSeat, setActiveSeat] = useState(null)
  const [pickerTarget, setPickerTarget] = useState(null) // 'community' | 'player:<id>'
  const [expandedCommunity, setExpandedCommunity] = useState(true)
  const [expandedStreets, setExpandedStreets] = useState({ flop: true, turn: true, river: true })
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState(null)

  useEffect(() => {
    async function load() {
      const tp = await getTournamentPlayers(tournamentId)
      const active = tp.filter(p => p.is_active)
      setTournamentPlayers(active)
      const n = await getNextHandNumber(tournamentId)
      setHandNumber(n)
      // Init player data
      const init = {}
      active.forEach(tp => {
        init[tp.player_id] = { holeCard1: null, holeCard2: null, cards_known: false, result: 'folded', chips_won: 0 }
      })
      setPlayerData(init)
    }
    load().catch(e => setError(e.message))
  }, [tournamentId])

  const playersWithRoles = useMemo(() => {
    return assignRoles(tournamentPlayers, dealerSeat)
  }, [tournamentPlayers, dealerSeat])

  // All cards currently in use (for CardPicker de-duplication)
  const usedCards = useMemo(() => {
    const cards = community.filter(Boolean)
    Object.values(playerData).forEach(pd => {
      if (pd.holeCard1) cards.push(pd.holeCard1)
      if (pd.holeCard2) cards.push(pd.holeCard2)
    })
    return cards
  }, [community, playerData])

  function handleSeatClick(seatIndex) {
    const tp = playersWithRoles[seatIndex]
    if (!tp) return
    setActiveSeat(seatIndex)
    setPickerTarget(`player:${tp.player_id}`)
    setExpandedCommunity(false)
  }

  function handleDealerChange(seatIndex) {
    setDealerSeat(seatIndex)
  }

  function updateCommunity(cards) {
    const updated = [...community]
    // Fill slots sequentially; cards array from picker maps to community slots
    const streetStart = pickerTarget === 'flop' ? 0 : pickerTarget === 'turn' ? 3 : 4
    const maxSlots = pickerTarget === 'flop' ? 3 : 1
    for (let i = 0; i < maxSlots; i++) {
      updated[streetStart + i] = cards[i] || null
    }
    setCommunity(updated)
  }

  function getCommunitySlice(street) {
    if (street === 'flop') return community.slice(0, 3)
    if (street === 'turn') return [community[3]]
    return [community[4]]
  }

  function updatePlayerCards(playerId, cards) {
    setPlayerData(prev => ({
      ...prev,
      [playerId]: {
        ...prev[playerId],
        holeCard1: cards[0] || null,
        holeCard2: cards[1] || null,
        cards_known: cards.length > 0,
      },
    }))
  }

  function setResult(playerId, result) {
    setPlayerData(prev => ({
      ...prev,
      [playerId]: { ...prev[playerId], result },
    }))
  }

  function toggleElimination(playerId) {
    setEliminations(prev =>
      prev.includes(playerId) ? prev.filter(id => id !== playerId) : [...prev, playerId]
    )
  }

  async function handleSave() {
    const winner = Object.entries(playerData).find(([, pd]) => pd.result === 'won')
    if (!winner) {
      setError('Please mark at least one player as the winner.')
      return
    }
    setSaving(true)
    setError(null)
    try {
      const players = playersWithRoles.map((tp, i) => ({
        playerId: tp.player_id,
        seat: i + 1,
        role: tp.role,
        ...playerData[tp.player_id],
      }))
      await createHand({ tournamentId, handNumber, dealerSeat, community, players, eliminations })
      navigate(`/tournament/${tournamentId}`)
    } catch (e) {
      setError(e.message)
      setSaving(false)
    }
  }

  const activePlayerId = pickerTarget?.startsWith('player:') ? pickerTarget.split(':')[1] : null
  const activePlayerData = activePlayerId ? playerData[activePlayerId] : null
  const activePlayerCards = activePlayerData
    ? [activePlayerData.holeCard1, activePlayerData.holeCard2].filter(Boolean)
    : []

  const activePlayer = playersWithRoles.find(p => p.player_id === activePlayerId)

  return (
    <div className="max-w-lg mx-auto pb-32">
      {/* Header */}
      <div className="sticky top-0 z-20 bg-gray-950 border-b border-gray-800 px-4 py-3 flex items-center gap-3">
        <button onClick={() => navigate(-1)} className="text-gray-400 text-xl">←</button>
        <div>
          <h1 className="font-bold text-lg">Hand #{handNumber}</h1>
          <p className="text-xs text-gray-500">Tap a seat to log cards</p>
        </div>
      </div>

      <div className="px-4 pt-4 space-y-4">
        {error && (
          <div className="bg-red-900/50 border border-red-700 text-red-300 rounded-xl px-4 py-3 text-sm">
            {error}
          </div>
        )}

        {/* Dealer selector */}
        <div className="card">
          <p className="text-xs text-gray-400 mb-2 font-semibold uppercase tracking-wide">Dealer (Button)</p>
          <div className="flex flex-wrap gap-2">
            {playersWithRoles.map((tp, i) => (
              <button
                key={tp.player_id}
                onClick={() => handleDealerChange(i)}
                className={`px-3 py-1.5 rounded-lg text-sm font-semibold border transition-colors ${
                  dealerSeat === i
                    ? 'bg-yellow-500 border-yellow-400 text-black'
                    : 'bg-gray-700 border-gray-600 text-gray-300'
                }`}
              >
                {tp.player?.name}
              </button>
            ))}
          </div>
        </div>

        {/* Poker table */}
        <div className="card p-2">
          <PokerTable
            seats={playersWithRoles.map((tp, i) => ({
              player: tp.player,
              role: tp.role,
              cards: playerData[tp.player_id]?.cards_known
                ? [playerData[tp.player_id].holeCard1, playerData[tp.player_id].holeCard2]
                : null,
              eliminated: false,
            }))}
            activeSeatIndex={activeSeat}
            onSeatClick={handleSeatClick}
          />
        </div>

        {/* Community cards */}
        <div className="card">
          <button
            className="w-full flex items-center justify-between"
            onClick={() => { setExpandedCommunity(e => !e); setPickerTarget(expandedCommunity ? null : 'community'); setActiveSeat(null) }}
          >
            <span className="text-sm font-semibold">Board Cards</span>
            <div className="flex gap-1">
              {community.map((c, i) => (
                <CardBadge key={i} card={c} size="sm" />
              ))}
              {community.filter(Boolean).length === 0 && (
                <span className="text-gray-500 text-xs">tap to log</span>
              )}
            </div>
          </button>

          {expandedCommunity && (
            <div className="mt-4 space-y-4">
              {STREETS.map(street => {
                const streetCards = getCommunitySlice(street.key)
                const pickerCards = streetCards.filter(Boolean)
                return (
                  <div key={street.key}>
                    <button
                      className="w-full flex items-center justify-between mb-2"
                      onClick={() => setExpandedStreets(prev => ({ ...prev, [street.key]: !prev[street.key] }))}
                    >
                      <span className="text-xs text-gray-400 font-semibold uppercase">{street.label}</span>
                      <div className="flex items-center gap-1">
                        {streetCards.map((c, i) => (
                          <CardBadge key={i} card={c} size="sm" />
                        ))}
                        <span className="text-gray-500 text-xs ml-1">
                          {expandedStreets[street.key] ? '▲' : '▼'}
                        </span>
                      </div>
                    </button>
                    {expandedStreets[street.key] && (
                      <CardPicker
                        value={pickerCards}
                        onChange={cards => {
                          const updated = [...community]
                          const start = street.key === 'flop' ? 0 : street.key === 'turn' ? 3 : 4
                          const slots = street.key === 'flop' ? 3 : 1
                          for (let i = 0; i < slots; i++) {
                            updated[start + i] = cards[i] || null
                          }
                          setCommunity(updated)
                        }}
                        max={street.key === 'flop' ? 3 : 1}
                        usedCards={usedCards.filter(c => !pickerCards.includes(c))}
                      />
                    )}
                  </div>
                )
              })}
            </div>
          )}
        </div>

        {/* Player cards panel */}
        {activePlayer && pickerTarget?.startsWith('player:') && (
          <div className="card">
            <div className="flex items-center justify-between mb-3">
              <div>
                <h3 className="font-bold">{activePlayer.player?.name}</h3>
                <span className="text-xs text-gray-400">{activePlayer.role}</span>
              </div>
              <button onClick={() => { setActiveSeat(null); setPickerTarget(null) }} className="text-gray-400 text-lg">✕</button>
            </div>

            {/* Result buttons */}
            <div className="flex gap-2 mb-3">
              {['won', 'lost', 'folded'].map(r => (
                <button
                  key={r}
                  onClick={() => setResult(activePlayerId, r)}
                  className={`flex-1 py-2 rounded-lg text-sm font-semibold border transition-colors capitalize ${
                    playerData[activePlayerId]?.result === r
                      ? r === 'won' ? 'bg-green-600 border-green-500 text-white'
                        : r === 'folded' ? 'bg-gray-600 border-gray-500 text-white'
                        : 'bg-red-700 border-red-600 text-white'
                      : 'bg-gray-800 border-gray-600 text-gray-400'
                  }`}
                >
                  {r}
                </button>
              ))}
            </div>

            {/* Elimination toggle */}
            <button
              onClick={() => toggleElimination(activePlayerId)}
              className={`w-full py-2 rounded-lg text-sm font-semibold border mb-3 transition-colors ${
                eliminations.includes(activePlayerId)
                  ? 'bg-red-800 border-red-600 text-red-200'
                  : 'bg-gray-800 border-gray-600 text-gray-400'
              }`}
            >
              {eliminations.includes(activePlayerId) ? '☠ Eliminated this hand' : 'Mark as eliminated'}
            </button>

            {/* Hole cards — only if not folded */}
            {playerData[activePlayerId]?.result !== 'folded' && (
              <>
                <p className="text-xs text-gray-400 mb-2 font-semibold uppercase">Hole Cards (shown)</p>
                <CardPicker
                  value={activePlayerCards}
                  onChange={cards => updatePlayerCards(activePlayerId, cards)}
                  max={2}
                  usedCards={usedCards.filter(c => !activePlayerCards.includes(c))}
                />
              </>
            )}
          </div>
        )}

        {/* All players summary */}
        <div className="card">
          <h3 className="text-sm font-semibold mb-3 text-gray-300">Player Results</h3>
          <div className="space-y-2">
            {playersWithRoles.map(tp => {
              const pd = playerData[tp.player_id] || {}
              return (
                <div
                  key={tp.player_id}
                  className="flex items-center justify-between py-1.5 border-b border-gray-700 last:border-0 cursor-pointer"
                  onClick={() => { setActiveSeat(playersWithRoles.indexOf(tp)); setPickerTarget(`player:${tp.player_id}`); setExpandedCommunity(false) }}
                >
                  <div className="flex items-center gap-2">
                    <span className={`font-medium text-sm ${eliminations.includes(tp.player_id) ? 'text-red-400' : 'text-gray-200'}`}>
                      {tp.player?.name}
                      {eliminations.includes(tp.player_id) && ' ☠'}
                    </span>
                    <span className="text-xs text-gray-500">{tp.role}</span>
                  </div>
                  <div className="flex items-center gap-2">
                    {pd.cards_known && (
                      <div className="flex gap-0.5">
                        <CardBadge card={pd.holeCard1} size="sm" />
                        <CardBadge card={pd.holeCard2} size="sm" />
                      </div>
                    )}
                    <span className={`text-xs font-semibold capitalize ${
                      pd.result === 'won' ? 'text-green-400' : pd.result === 'folded' ? 'text-gray-500' : 'text-gray-400'
                    }`}>
                      {pd.result || 'folded'}
                    </span>
                  </div>
                </div>
              )
            })}
          </div>
        </div>
      </div>

      {/* Save button */}
      <div className="fixed bottom-0 left-0 right-0 bg-gray-950 border-t border-gray-800 p-4">
        <button
          onClick={handleSave}
          disabled={saving}
          className="btn-primary w-full py-4 text-base"
        >
          {saving ? 'Saving...' : `Save Hand #${handNumber}`}
        </button>
      </div>
    </div>
  )
}
