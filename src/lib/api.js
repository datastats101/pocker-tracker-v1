import { supabase } from './supabase'

// ── Players ──────────────────────────────────────────────────────────────────

export async function getPlayers() {
  const { data, error } = await supabase
    .from('players')
    .select('*')
    .order('name')
  if (error) throw error
  return data
}

export async function createPlayer(name) {
  const { data, error } = await supabase
    .from('players')
    .insert({ name: name.trim() })
    .select()
    .single()
  if (error) throw error
  return data
}

export async function deletePlayer(id) {
  const { error } = await supabase.from('players').delete().eq('id', id)
  if (error) throw error
}

// ── Tournaments ───────────────────────────────────────────────────────────────

export async function getTournaments() {
  const { data, error } = await supabase
    .from('tournaments')
    .select('*')
    .order('date', { ascending: false })
  if (error) throw error
  return data
}

export async function getTournament(id) {
  const { data, error } = await supabase
    .from('tournaments')
    .select('*')
    .eq('id', id)
    .single()
  if (error) throw error
  return data
}

export async function createTournament(name, date) {
  const { data, error } = await supabase
    .from('tournaments')
    .insert({ name: name.trim(), date })
    .select()
    .single()
  if (error) throw error
  return data
}

export async function completeTournament(id) {
  const { data, error } = await supabase
    .from('tournaments')
    .update({ status: 'completed' })
    .eq('id', id)
    .select()
    .single()
  if (error) throw error
  return data
}

export async function deleteTournament(id) {
  const { error } = await supabase.from('tournaments').delete().eq('id', id)
  if (error) throw error
}

// ── Tournament Players ────────────────────────────────────────────────────────

export async function getTournamentPlayers(tournamentId) {
  const { data, error } = await supabase
    .from('tournament_players')
    .select('*, player:players(*)')
    .eq('tournament_id', tournamentId)
    .order('seat_order', { nullsFirst: true })
  if (error) throw error
  return data
}

export async function addPlayerToTournament(tournamentId, playerId) {
  const { count } = await supabase
    .from('tournament_players')
    .select('id', { count: 'exact', head: true })
    .eq('tournament_id', tournamentId)
  const { data, error } = await supabase
    .from('tournament_players')
    .insert({ tournament_id: tournamentId, player_id: playerId, seat_order: (count ?? 0) + 1 })
    .select('*, player:players(*)')
    .single()
  if (error) throw error
  return data
}

export async function updatePlayerSeatOrder(tournamentId, orderedPlayerIds) {
  await Promise.all(
    orderedPlayerIds.map((playerId, index) =>
      supabase
        .from('tournament_players')
        .update({ seat_order: index + 1 })
        .eq('tournament_id', tournamentId)
        .eq('player_id', playerId)
    )
  )
}

export async function eliminatePlayer(tournamentId, playerId, handNumber, finalPosition) {
  const { data, error } = await supabase
    .from('tournament_players')
    .update({
      is_active: false,
      final_position: finalPosition,
      eliminated_at_hand: handNumber,
    })
    .eq('tournament_id', tournamentId)
    .eq('player_id', playerId)
    .select()
    .single()
  if (error) throw error
  return data
}

// ── Hands ─────────────────────────────────────────────────────────────────────

export async function getHands(tournamentId) {
  const { data, error } = await supabase
    .from('hands')
    .select(`
      *,
      hand_players (
        *,
        player:players(id, name)
      )
    `)
    .eq('tournament_id', tournamentId)
    .order('hand_number', { ascending: false })
  if (error) throw error
  return data
}

export async function getNextHandNumber(tournamentId) {
  const { data, error } = await supabase
    .from('hands')
    .select('hand_number')
    .eq('tournament_id', tournamentId)
    .order('hand_number', { ascending: false })
    .limit(1)
  if (error) throw error
  return data.length > 0 ? data[0].hand_number + 1 : 1
}

export async function createHand({ tournamentId, handNumber, dealerSeat, community, players, eliminations }) {
  // Insert hand
  const { data: hand, error: handError } = await supabase
    .from('hands')
    .insert({
      tournament_id: tournamentId,
      hand_number: handNumber,
      dealer_seat: dealerSeat,
      flop_1: community[0] || null,
      flop_2: community[1] || null,
      flop_3: community[2] || null,
      turn: community[3] || null,
      river: community[4] || null,
    })
    .select()
    .single()
  if (handError) throw handError

  // Insert hand_players rows
  const handPlayerRows = players.map(p => ({
    hand_id: hand.id,
    player_id: p.playerId,
    seat: p.seat,
    role: p.role,
    hole_card_1: p.cards_known ? p.holeCard1 || null : null,
    hole_card_2: p.cards_known ? p.holeCard2 || null : null,
    cards_known: p.cards_known,
    result: p.result,
    chips_won: p.chips_won || 0,
    eliminated: eliminations.includes(p.playerId),
  }))

  const { error: hpError } = await supabase.from('hand_players').insert(handPlayerRows)
  if (hpError) throw hpError

  // Update eliminated players in tournament_players
  for (const playerId of eliminations) {
    const activePlayers = await getTournamentPlayers(tournamentId)
    const remaining = activePlayers.filter(tp => tp.is_active).length
    await eliminatePlayer(tournamentId, playerId, handNumber, remaining + eliminations.indexOf(playerId) + 1)
  }

  return hand
}

// ── Export ────────────────────────────────────────────────────────────────────

export async function exportTournamentData(tournamentId) {
  const { data, error } = await supabase
    .from('hands')
    .select(`
      hand_number,
      played_at,
      dealer_seat,
      flop_1, flop_2, flop_3, turn, river,
      hand_players (
        seat, role, hole_card_1, hole_card_2, cards_known, result, chips_won, eliminated,
        player:players(name)
      )
    `)
    .eq('tournament_id', tournamentId)
    .order('hand_number')
  if (error) throw error

  // Flatten to rows for CSV
  const rows = []
  for (const hand of data) {
    for (const hp of hand.hand_players) {
      rows.push({
        hand_number: hand.hand_number,
        played_at: hand.played_at,
        dealer_seat: hand.dealer_seat,
        board: [hand.flop_1, hand.flop_2, hand.flop_3, hand.turn, hand.river]
          .filter(Boolean).join(' '),
        player: hp.player?.name ?? '',
        seat: hp.seat,
        role: hp.role,
        hole_cards: hp.cards_known
          ? [hp.hole_card_1, hp.hole_card_2].filter(Boolean).join(' ')
          : 'unknown',
        result: hp.result,
        chips_won: hp.chips_won,
        eliminated: hp.eliminated ? 'yes' : 'no',
      })
    }
  }
  return rows
}
