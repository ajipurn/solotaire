// A card's id encodes both suit and rank. The top of a pile is its last item.
export const SUITS = ['Sekop', 'Hati', 'Keriting', 'Wajik']
export const RANKS = ['A', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K']
export const FOUNDATION = 7
export const STOCK = 11
export const WASTE = 12
export const suit = card => Math.floor(card / 13)
export const rank = card => card % 13 + 1
export const red = card => suit(card) % 2 === 1
export const nameOf = card => RANKS[rank(card) - 1] + ' ' + SUITS[suit(card)]
export const won = state => state.piles.slice(FOUNDATION, STOCK).every(pile => pile.length === 13)
export const top = (state, pile) => state.piles[pile].at(-1)

function shuffle(seed) {
  const deck = Array.from({ length: 52 }, (_, i) => i)
  // A reproducible Fisher-Yates shuffle lets us store just the seed and moves.
  for (let i = 51; i > 0; i--) {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
    const j = Math.floor((seed / 2 ** 32) * (i + 1))
    ;[deck[i], deck[j]] = [deck[j], deck[i]]
  }
  return deck
}

export function deal(seed, draw = 1) {
  const piles = Array.from({ length: 13 }, () => [])
  piles[STOCK] = shuffle(seed)
  for (let row = 0; row < 7; row++) {
    for (let col = row; col < 7; col++) {
      piles[col].push(piles[STOCK].pop())
    }
  }
  return { seed, draw, piles, hidden: [0, 1, 2, 3, 4, 5, 6], moves: 0, score: 0 }
}

export function movable(state, from, index) {
  const pile = state.piles[from]
  if (!pile || from === STOCK || !Number.isInteger(index) || index < 0 || index >= pile.length) return false
  return from < FOUNDATION ? index >= state.hidden[from] : index === pile.length - 1
}

export function legal(state, { from, index, to }) {
  if (!movable(state, from, index) || from === to || !Number.isInteger(to) || to < 0 || to >= STOCK) return false
  const source = state.piles[from]
  const card = source[index]
  const target = top(state, to)
  if (to >= FOUNDATION) {
    return index === source.length - 1 && suit(card) === to - FOUNDATION &&
      rank(card) === state.piles[to].length + 1
  }
  if (target === undefined) return rank(card) === 13
  return red(target) !== red(card) && rank(card) + 1 === rank(target)
}

export function destinations(state, from, index) {
  const result = []
  if (!movable(state, from, index)) return result
  for (const to of [FOUNDATION + suit(state.piles[from][index]), 0, 1, 2, 3, 4, 5, 6]) {
    if (legal(state, { from, index, to })) result.push(to)
  }
  return result
}

// Every move produces a separate snapshot. Unchanged piles can be shared safely.
export function play(state, action) {
  const { from, index, to } = action
  const piles = state.piles.slice()
  const hidden = state.hidden.slice()
  let score = state.score
  if (from === STOCK) {
    const stock = piles[STOCK]
    const waste = piles[WASTE]
    if (stock.length) {
      piles[WASTE] = waste.concat(stock.slice(-state.draw).reverse())
      piles[STOCK] = stock.slice(0, -state.draw)
    } else if (waste.length) {
      piles[STOCK] = waste.slice().reverse()
      piles[WASTE] = []
    } else return null
  } else {
    if (!legal(state, action)) return null
    piles[to] = piles[to].concat(piles[from].slice(index))
    piles[from] = piles[from].slice(0, index)
    if (to >= FOUNDATION) score += 10
    else if (from === WASTE) score += 5
    else if (from >= FOUNDATION) score -= 15
    if (hidden[from] && hidden[from] === piles[from].length) {
      hidden[from]--
      score += 5
    }
  }
  return { ...state, piles, hidden, score: Math.max(0, score), moves: state.moves + 1 }
}

// The move that makes the most progress on the table, if there is one.
function usefulMove(state) {
  let best = null
  let priority = 0
  for (const from of [0, 1, 2, 3, 4, 5, 6, WASTE]) {
    const first = from === WASTE ? state.piles[from].length - 1 : state.hidden[from]
    for (let index = first; index < state.piles[from].length; index++) {
      for (const to of destinations(state, from, index)) {
        let weight = 0
        if (to >= FOUNDATION) weight = 4
        else if (from === WASTE) weight = 2
        else if (index === first && first > 0) weight = 3
        else if (index === 0 && state.piles[to].length) weight = 1
        else if (index > first && frees(state, from, index - 1)) weight = 1
        if (weight > priority) {
          best = { from, index, to }
          priority = weight
        }
      }
    }
  }
  return best
}

// Whether a covered card could go to its foundation once the cards on it have left.
function frees(state, from, index) {
  const card = state.piles[from][index]
  return rank(card) === state.piles[FOUNDATION + suit(card)].length + 1
}

export function hint(state) {
  const best = usefulMove(state)
  if (best) return best
  // Go through the rest of the stock and then all of it once more. If none of
  // those cards helps, drawing again only leads back to the same table.
  const cards = state.piles[STOCK].length + state.piles[WASTE].length
  let next = state
  for (let draws = 2 * (Math.ceil(cards / state.draw) + 1); cards && draws > 0; draws--) {
    next = play(next, { from: STOCK })
    if (usefulMove(next)) return { from: STOCK }
  }
  return null
}
