import { useState } from 'react'

const SUITS = [
  { key: 's', label: '♠', color: 'text-gray-900' },
  { key: 'h', label: '♥', color: 'text-red-600' },
  { key: 'd', label: '♦', color: 'text-red-600' },
  { key: 'c', label: '♣', color: 'text-gray-900' },
]

const RANKS = ['A', 'K', 'Q', 'J', 'T', '9', '8', '7', '6', '5', '4', '3', '2']

/**
 * CardPicker — lets the user select up to `max` cards.
 * @param {string[]} value        currently selected cards e.g. ["Ah","Kd"]
 * @param {function} onChange     called with updated card array
 * @param {number}   max          max cards to select (default 2)
 * @param {string[]} usedCards    cards already in use elsewhere (grayed out)
 */
export default function CardPicker({ value = [], onChange, max = 2, usedCards = [] }) {
  const [activeSuit, setActiveSuit] = useState('s')

  function toggleCard(card) {
    if (usedCards.includes(card) && !value.includes(card)) return
    if (value.includes(card)) {
      onChange(value.filter(c => c !== card))
    } else if (value.length < max) {
      onChange([...value, card])
    }
  }

  const isRed = suit => suit === 'h' || suit === 'd'

  return (
    <div className="bg-gray-900 rounded-2xl p-3 space-y-3">
      {/* Suit selector */}
      <div className="grid grid-cols-4 gap-2">
        {SUITS.map(suit => (
          <button
            key={suit.key}
            onClick={() => setActiveSuit(suit.key)}
            className={`py-2 rounded-xl text-2xl font-bold transition-colors ${
              activeSuit === suit.key
                ? 'bg-gray-200 ' + suit.color
                : 'bg-gray-700 text-gray-400'
            }`}
          >
            {suit.label}
          </button>
        ))}
      </div>

      {/* Rank grid */}
      <div className="grid grid-cols-7 gap-1.5">
        {RANKS.map(rank => {
          const card = rank + activeSuit
          const selected = value.includes(card)
          const used = usedCards.includes(card) && !selected
          const red = isRed(activeSuit)

          return (
            <button
              key={card}
              onClick={() => toggleCard(card)}
              disabled={used}
              className={`
                aspect-[2/3] rounded-lg text-sm font-bold transition-all border
                ${used
                  ? 'bg-gray-800 border-gray-700 text-gray-600 cursor-not-allowed'
                  : selected
                    ? 'bg-green-500 border-green-400 text-white scale-105 shadow-lg shadow-green-900'
                    : red
                      ? 'bg-white border-gray-300 text-red-600 active:scale-95'
                      : 'bg-white border-gray-300 text-gray-900 active:scale-95'
                }
              `}
            >
              {rank}
            </button>
          )
        })}
      </div>

      {/* Selected cards display */}
      {value.length > 0 && (
        <div className="flex gap-2 flex-wrap pt-1">
          {value.map(card => (
            <CardBadge key={card} card={card} onRemove={() => toggleCard(card)} />
          ))}
        </div>
      )}
    </div>
  )
}

export function CardBadge({ card, onRemove, size = 'sm' }) {
  if (!card) return (
    <span className={`playing-card-unknown ${size === 'lg' ? 'w-10 h-14 text-base' : 'w-7 h-10 text-xs'}`}>?</span>
  )
  const rank = card.slice(0, -1)
  const suit = card.slice(-1)
  const isRed = suit === 'h' || suit === 'd'
  const suitSymbol = { s: '♠', h: '♥', d: '♦', c: '♣' }[suit]

  return (
    <span
      className={`
        ${isRed ? 'playing-card-red' : 'playing-card-black'}
        ${size === 'lg' ? 'w-10 h-14 text-base' : 'w-7 h-10 text-xs'}
        ${onRemove ? 'cursor-pointer' : ''}
        flex-col leading-none gap-0
      `}
      onClick={onRemove}
      title={onRemove ? 'Tap to remove' : undefined}
    >
      <span>{rank}</span>
      <span className="text-[10px]">{suitSymbol}</span>
    </span>
  )
}
