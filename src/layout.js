import { FOUNDATION, STOCK, WASTE } from './game.js'
import { cardMetrics, minimumStep } from './card-metrics.js'

// The column of each pile: the seven columns, the four foundations, the stock and the
// waste. The stock sits at the top right, the corner a right thumb reaches first.
export const columnOf = [0, 1, 2, 3, 4, 5, 6, 0, 1, 2, 3, 6, 5]

const minBackStep = .06
// Edges that keep the whole corner index visible under six backs and a run from
// King to 2. Adding the Ace trims at most the foot of a suit.
const fullEdges = 11

// Only the viewport determines the size of the deck and the anchors of all
// thirteen piles. Dealing, dragging and building runs cannot move the slots.
// Sizes and edges fall on whole device pixels, which keeps cards sharp and gaps equal.
function tableGeometry(width, height, deck, { snap, floor }) {
  const narrow = width < 700 && height > width * .78
  const portrait = height > width * .84
  const short = height < 400 && !narrow
  const gap = narrow ? .055 : portrait ? .13 : .23
  const margin = narrow ? 4 : Math.min(48, width * (portrait ? .03 : .04))
  const available = Math.min((width - 2 * margin) / (7 + 6 * gap), 182)
  const gapY = short ? .18 : narrow ? .3 : portrait ? .36 : .25
  const top = short ? .12 : .18
  const bottom = short ? .16 : .25
  // Budget for two full cards and that longest column before play starts.
  // No move can rescale the board.
  const fixed = top + 2.8 + gapY + bottom + 6 * minBackStep
  const fit = small => Math.min(available, height / (fixed + fullEdges * minimumStep(deck, small)))
  const regularSize = fit(false)
  const small = regularSize < 73
  const size = floor(small ? fit(true) : regularSize)
  const tall = snap(1.4 * size)
  const stride = floor((1 + gap) * size)
  const left = snap((width - 6 * stride - size) / 2) + size / 2
  const backStep = short ? .18 : narrow ? .28 : .215
  const free = Math.max(0, height - (fixed + fullEdges * minimumStep(deck, small)) * size)
  const inset = top * size + Math.min(free * .4, (portrait && !narrow ? 1.55 : .35) * size)
  const upperY = snap(inset) + tall / 2
  const lowerY = upperY + tall + snap(gapY * size)
  const room = height - lowerY - tall / 2 - bottom * size
  return { size, tall, stride, left, upperY, lowerY, backStep: snap(backStep * size), room, small }
}

export function layout(state, width, height, deck = 'classic', ratio = 1) {
  const snap = length => Math.round(length * ratio) / ratio
  const floor = length => Math.floor(length * ratio) / ratio
  const { size, tall, stride, left, upperY, lowerY, backStep, room, small } =
    tableGeometry(width, height, deck, { snap, floor })
  const metrics = cardMetrics(deck, small)
  // Tall screens spread the open cards, which makes them easier to tap, as long as six
  // backs and a run from King to Ace still fit.
  const spread = Math.min(1.3 * metrics.step * size, (room - 6 * backStep) / 12)
  const normalStep = snap(Math.max(metrics.step * size, spread))
  const fanStep = snap(metrics.fan * size)
  const stockStep = Math.max(1 / ratio, snap(.019 * size))
  const slots = []
  const cards = []
  for (const [pile, ids] of state.piles.entries()) {
    const tableau = pile < FOUNDATION
    const x = left + columnOf[pile] * stride
    const y = tableau ? lowerY : upperY
    const down = state.hidden[pile] || 0
    // Fit each column independently, tightening its backs before its exposed cards.
    const gaps = tableau ? Math.max(0, ids.length - down - 1) : 0
    const step = gaps ? Math.min(normalStep, floor((room - down * minBackStep * size) / gaps)) : normalStep
    const covered = down ? Math.min(backStep, floor((room - gaps * step) / down)) : 0
    slots.push({ x, y, pile, top: ids.at(-1), face: { small, step: step / size } })
    for (const [index, id] of ids.entries()) {
      const depth = ids.length - index - 1
      const stock = pile === STOCK
      const waste = pile === WASTE
      // Older cards fan out to the left, so the playable one stays beside the stock.
      const fan = waste && state.draw === 3 ? Math.min(depth, 2) : 0
      const offset = tableau
        ? Math.min(index, down) * covered + Math.max(0, index - down) * step
        : stock ? Math.min(3, depth) * stockStep : 0
      cards[id] = {
        id, pile, index, down: stock || index < down,
        x: x - fan * fanStep,
        y: y + offset,
        order: (tableau ? 70 : 0) + index,
        visible: tableau || depth < (stock ? 4 : waste ? 3 : 2),
      }
    }
  }
  return { size, tall, slots, cards }
}

export function pick(board, point) {
  const contains = item => Math.abs(item.x - point.x) <= board.size * .51 &&
    Math.abs(item.y - point.y) <= board.size * .71
  let hit
  for (const card of board.cards) {
    if (card.visible && contains(card) && (!hit || card.index > hit.index)) hit = card
  }
  return hit ?? board.slots.find(contains)
}

export function dropTarget(board, from, point, center) {
  const hit = pick(board, point)
  if (hit && hit.pile !== from && hit.pile < STOCK) return hit.pile
  let closest = .82
  let chosen = -1
  for (const slot of board.slots.slice(0, STOCK)) {
    if (slot.pile === from) continue
    const end = board.cards[slot.top] ?? slot
    const distance = Math.hypot((center.x - end.x) / board.size, (center.y - end.y) / (1.4 * board.size))
    if (distance < closest) {
      closest = distance
      chosen = slot.pile
    }
  }
  return chosen
}
