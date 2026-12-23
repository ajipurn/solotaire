import { destinations, FOUNDATION, legal, play, STOCK, rank, red, suit, top, WASTE, won } from './game.js'

function* candidates(state) {
  // With no hidden cards, sending the lowest available ranks home frees the
  // next ranks. In draw-three, keep alternate branches in case a card is buried.
  for (const from of [WASTE, 0, 1, 2, 3, 4, 5, 6]) {
    const index = state.piles[from].length - 1
    if (index < 0) continue
    const to = FOUNDATION + suit(top(state, from))
    if (legal(state, { from, index, to })) yield { from, index, to }
  }

  const index = state.piles[WASTE].length - 1
  for (const to of destinations(state, WASTE, index)) {
    if (to < FOUNDATION) yield { from: WASTE, index, to }
  }
  if (index >= 0 && state.draw === 3) {
    // Consider rearrangements that open a landing spot for this waste card.
    const card = top(state, WASTE)
    for (let from = FOUNDATION; from < STOCK; from++) {
      const target = top(state, from)
      if (target === undefined || rank(target) !== rank(card) + 1 || red(target) === red(card)) continue
      const i = state.piles[from].length - 1
      for (const to of destinations(state, from, i)) yield { from, index: i, to }
    }
    for (let from = 0; from < FOUNDATION; from++) {
      const source = state.piles[from]
      for (let i = 0; i < source.length; i++) {
        const target = source[i - 1]
        const fits = i ? rank(target) === rank(card) + 1 && red(target) !== red(card) : rank(card) === 13
        if (!fits) continue
        for (const to of destinations(state, from, i)) {
          if (to < FOUNDATION && (i || state.piles[to].length)) yield { from, index: i, to }
        }
      }
    }
  }
  if (state.piles[STOCK].length || state.piles[WASTE].length) yield { from: STOCK }
}

function key({ piles }) {
  // Switching two tableau columns cannot reveal a new draw order.
  const columns = piles.slice(0, FOUNDATION).map(p => p.join(',')).sort()
  return columns.concat(piles.slice(FOUNDATION)).join('|')
}

export function finishPlan(state) {
  if (state.hidden.some(Boolean) || won(state)) return null
  const path = []
  const seen = new Set()
  function search(current) {
    if (won(current)) return true
    // Bound work on blocked draw-three deals. Never play a partial solution.
    if (path.length >= 360 || seen.size >= 12000) return false
    const position = key(current)
    if (seen.has(position)) return false
    seen.add(position)
    for (const action of candidates(current)) {
      path.push(action)
      if (search(play(current, action))) return true
      path.pop()
      if (seen.size >= 12000) break
    }
    return false
  }
  return search(state) ? path : null
}
