import { useState, useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import { getTournaments, createTournament, deleteTournament } from '../lib/api'
import { format } from 'date-fns'

export default function HomePage() {
  const navigate = useNavigate()
  const [tournaments, setTournaments] = useState([])
  const [showForm, setShowForm] = useState(false)
  const [name, setName] = useState('')
  const [date, setDate] = useState(new Date().toISOString().slice(0, 10))
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState(null)
  const [confirmDeleteId, setConfirmDeleteId] = useState(null)
  const [deleting, setDeleting] = useState(false)

  useEffect(() => {
    getTournaments()
      .then(setTournaments)
      .catch(e => setError(e.message))
      .finally(() => setLoading(false))
  }, [])

  async function handleDelete(id) {
    setDeleting(true)
    try {
      await deleteTournament(id)
      setTournaments(ts => ts.filter(t => t.id !== id))
      setConfirmDeleteId(null)
    } catch (e) {
      setError(e.message)
    } finally {
      setDeleting(false)
    }
  }

  async function handleCreate(e) {
    e.preventDefault()
    if (!name.trim()) return
    setSaving(true)
    try {
      const t = await createTournament(name, date)
      navigate(`/tournament/${t.id}`)
    } catch (e) {
      setError(e.message)
      setSaving(false)
    }
  }

  return (
    <div className="max-w-lg mx-auto">
      {/* Header */}
      <div className="bg-gray-900 border-b border-gray-800 px-4 py-5 flex items-center justify-between">
        <div>
          <h1 className="text-xl font-bold text-green-400">♠ Poker Tracker</h1>
          <p className="text-xs text-gray-500">Tournament hand logger</p>
        </div>
        <button
          onClick={() => { setShowForm(s => !s); setError(null) }}
          className="btn-primary"
        >
          {showForm ? 'Cancel' : '+ New Tournament'}
        </button>
      </div>

      <div className="px-4 pt-4 space-y-4">
        {error && (
          <div className="bg-red-900/50 border border-red-700 text-red-300 rounded-xl px-4 py-3 text-sm">
            {error}
          </div>
        )}

        {/* New tournament form */}
        {showForm && (
          <form onSubmit={handleCreate} className="card space-y-3">
            <h2 className="font-semibold text-gray-200">New Tournament</h2>
            <div>
              <label className="text-xs text-gray-400 mb-1 block">Name</label>
              <input
                className="input"
                placeholder="e.g. Friday Night #13"
                value={name}
                onChange={e => setName(e.target.value)}
                autoFocus
              />
            </div>
            <div>
              <label className="text-xs text-gray-400 mb-1 block">Date</label>
              <input
                className="input"
                type="date"
                value={date}
                onChange={e => setDate(e.target.value)}
              />
            </div>
            <button type="submit" disabled={saving} className="btn-primary w-full">
              {saving ? 'Creating...' : 'Create Tournament'}
            </button>
          </form>
        )}

        {/* Tournament list */}
        {loading ? (
          <div className="text-center text-gray-500 py-12">Loading...</div>
        ) : tournaments.length === 0 ? (
          <div className="text-center text-gray-500 py-16 space-y-2">
            <div className="text-4xl">🃏</div>
            <p className="text-lg font-semibold text-gray-400">No tournaments yet</p>
            <p className="text-sm">Tap "+ New Tournament" to get started</p>
          </div>
        ) : (
          <div className="space-y-3">
            {tournaments.map(t => (
              <div
                key={t.id}
                onClick={() => confirmDeleteId !== t.id && navigate(`/tournament/${t.id}`)}
                className="card w-full text-left active:scale-[0.99] transition-transform hover:bg-gray-700 cursor-pointer"
              >
                <div className="flex items-center justify-between">
                  <div>
                    <p className="font-semibold text-gray-100">{t.name}</p>
                    <p className="text-sm text-gray-500">
                      {format(new Date(t.date + 'T00:00:00'), 'EEEE, MMMM d, yyyy')}
                    </p>
                  </div>
                  <div className="flex flex-col items-end gap-1">
                    {confirmDeleteId === t.id ? (
                      <div className="flex gap-2" onClick={e => e.stopPropagation()}>
                        <button
                          onClick={() => setConfirmDeleteId(null)}
                          className="text-xs px-2 py-1 rounded-lg bg-gray-700 text-gray-300 hover:bg-gray-600"
                        >
                          Cancel
                        </button>
                        <button
                          onClick={() => handleDelete(t.id)}
                          disabled={deleting}
                          className="text-xs px-2 py-1 rounded-lg bg-red-800 text-red-200 hover:bg-red-700 disabled:opacity-50"
                        >
                          {deleting ? 'Deleting…' : 'Delete'}
                        </button>
                      </div>
                    ) : (
                      <>
                        <span className={`text-xs font-semibold px-2 py-0.5 rounded-full ${
                          t.status === 'active'
                            ? 'bg-green-900 text-green-300'
                            : 'bg-gray-700 text-gray-400'
                        }`}>
                          {t.status}
                        </span>
                        <div className="flex items-center gap-2">
                          <button
                            onClick={e => { e.stopPropagation(); setConfirmDeleteId(t.id) }}
                            className="text-gray-600 hover:text-red-400 text-sm px-1"
                            aria-label="Delete tournament"
                          >
                            🗑
                          </button>
                          <span className="text-gray-500 text-lg">→</span>
                        </div>
                      </>
                    )}
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  )
}
