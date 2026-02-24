import { CardBadge } from './CardPicker'

const ROLE_COLORS = {
  BTN: 'bg-yellow-500 text-black',
  SB:  'bg-blue-500 text-white',
  BB:  'bg-red-600 text-white',
  UTG: 'bg-gray-600 text-white',
  MP:  'bg-gray-600 text-white',
  HJ:  'bg-gray-600 text-white',
  CO:  'bg-purple-600 text-white',
}

/**
 * Displays an oval poker table with seats positioned around the edge.
 * Clicking a seat triggers onSeatClick(seatIndex).
 */
export default function PokerTable({ seats, activeSeatIndex, onSeatClick }) {
  const count = seats.length
  if (count === 0) return null

  // Position seats evenly around an ellipse
  // Seat 0 (dealer button) starts at the top
  const cx = 50
  const cy = 50
  const rx = 38
  const ry = 28

  return (
    <div className="relative w-full" style={{ paddingBottom: '70%' }}>
      {/* Table felt */}
      <div className="absolute inset-0 mx-4 my-2 bg-felt rounded-[50%] border-8 border-felt-dark shadow-2xl flex items-center justify-center">
        <span className="text-felt-light text-xs font-semibold opacity-60 tracking-widest">POKER</span>
      </div>

      {/* Seats */}
      {seats.map((seat, i) => {
        const angle = (2 * Math.PI * i) / count - Math.PI / 2
        const x = cx + rx * Math.cos(angle)
        const y = cy + ry * Math.sin(angle)
        const isActive = activeSeatIndex === i
        const isEliminated = seat?.eliminated

        return (
          <button
            key={i}
            onClick={() => onSeatClick && onSeatClick(i)}
            className={`
              absolute transform -translate-x-1/2 -translate-y-1/2
              flex flex-col items-center gap-0.5
              transition-transform active:scale-95
              ${isActive ? 'z-10' : 'z-0'}
            `}
            style={{ left: `${x}%`, top: `${y}%` }}
          >
            {/* Seat circle */}
            <div className={`
              w-12 h-12 rounded-full border-2 flex items-center justify-center
              text-xs font-bold shadow-lg
              ${isEliminated
                ? 'bg-gray-800 border-gray-600 text-gray-500'
                : isActive
                  ? 'bg-green-400 border-green-300 text-gray-900'
                  : seat?.player
                    ? 'bg-gray-700 border-gray-500 text-white'
                    : 'bg-gray-800 border-dashed border-gray-500 text-gray-500'
              }
            `}>
              {seat?.player
                ? <span className="truncate max-w-[40px] text-center leading-tight px-0.5">
                    {seat.player.name.split(' ')[0]}
                  </span>
                : <span className="text-gray-500">{i + 1}</span>
              }
            </div>

            {/* Role badge */}
            {seat?.role && !isEliminated && (
              <span className={`text-[9px] font-bold px-1 py-0.5 rounded ${ROLE_COLORS[seat.role] || 'bg-gray-600 text-white'}`}>
                {seat.role}
              </span>
            )}

            {/* Cards */}
            {seat?.cards && !isEliminated && (
              <div className="flex gap-0.5 mt-0.5">
                {seat.cards.map((c, ci) => (
                  <CardBadge key={ci} card={c || null} size="sm" />
                ))}
              </div>
            )}
          </button>
        )
      })}
    </div>
  )
}
