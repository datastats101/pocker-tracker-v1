import { CardBadge } from './CardPicker'
import { format } from 'date-fns'

const RESULT_COLORS = {
  won: 'text-green-400',
  lost: 'text-gray-400',
  folded: 'text-gray-500',
}

export default function HandSummary({ hand, expanded, onClick }) {
  const winner = hand.hand_players?.find(hp => hp.result === 'won')
  const board = [hand.flop_1, hand.flop_2, hand.flop_3, hand.turn, hand.river].filter(Boolean)

  return (
    <div
      className="card mb-3 cursor-pointer active:scale-[0.99] transition-transform"
      onClick={onClick}
    >
      {/* Header row */}
      <div className="flex items-center justify-between mb-2">
        <div className="flex items-center gap-2">
          <span className="text-green-400 font-bold text-sm">Hand #{hand.hand_number}</span>
          <span className="text-gray-500 text-xs">
            {hand.played_at ? format(new Date(hand.played_at), 'HH:mm') : ''}
          </span>
        </div>
        {winner && (
          <span className="text-green-300 text-xs font-semibold">
            {winner.player?.name} won
          </span>
        )}
      </div>

      {/* Board cards */}
      {board.length > 0 && (
        <div className="flex gap-1 mb-2">
          {board.map((c, i) => (
            <CardBadge key={i} card={c} size="sm" />
          ))}
          {board.length < 5 && Array(5 - board.length).fill(null).map((_, i) => (
            <span key={i} className="w-7 h-10 rounded-md bg-gray-700 border border-gray-600" />
          ))}
        </div>
      )}

      {/* Expanded player list */}
      {expanded && (
        <div className="mt-3 space-y-1.5 border-t border-gray-700 pt-3">
          {hand.hand_players?.map(hp => (
            <div key={hp.id} className="flex items-center justify-between text-sm">
              <div className="flex items-center gap-2">
                <span className={`font-medium ${hp.eliminated ? 'text-red-400' : 'text-gray-200'}`}>
                  {hp.player?.name}
                  {hp.eliminated && ' ☠'}
                </span>
                {hp.role && (
                  <span className="text-xs bg-gray-700 px-1.5 py-0.5 rounded text-gray-300">{hp.role}</span>
                )}
              </div>
              <div className="flex items-center gap-1.5">
                {hp.cards_known
                  ? <><CardBadge card={hp.hole_card_1} size="sm" /><CardBadge card={hp.hole_card_2} size="sm" /></>
                  : <span className="text-gray-500 text-xs">folded</span>
                }
                <span className={`text-xs font-semibold ml-1 ${RESULT_COLORS[hp.result]}`}>
                  {hp.result}
                </span>
              </div>
            </div>
          ))}
        </div>
      )}

      <div className="text-xs text-gray-600 mt-1 text-right">
        {expanded ? '▲ collapse' : '▼ expand'}
      </div>
    </div>
  )
}
