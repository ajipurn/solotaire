import { STOCK } from './game.js'

const ease = t => 1 - (1 - t) ** 3
const mix = (a, b, t) => a + (b - a) * t

// Ease changes in overlap without lifting cards that stay in their pile.
const reflowDuration = 215

export function atRest(card) {
  return { x: card.x, y: card.y, turn: Number(card.down), tilt: 0, lift: 0, order: card.order }
}

// Keep unrelated flights running. A new move on an in-flight card starts at the
// last rendered pose, including its partial flip, rather than jumping to a slot.
export function transitions(previous, board, poses, active, drag, reason, now) {
  const next = []
  for (const card of board.cards) {
    const { id, pile, index } = card
    const old = previous?.cards[id]
    const held = drag?.ids.includes(id)
    if (reason === 'deal') {
      if (pile === STOCK) continue
      const sequence = index * 7 - index * (index + 1) / 2 + pile
      next[id] = {
        origin: atRest({ ...board.slots[STOCK], down: true }),
        start: now + sequence * 18, duration: 355, order: 200 + sequence, travel: true,
      }
      continue
    }
    if (!old || !(card.visible || old.visible || active[id])) continue
    const changed = old.pile !== pile || held
    if (!changed && old.x === card.x && old.y === card.y && old.down === card.down) {
      next[id] = active[id]
      continue
    }
    const origin = poses[id] ?? atRest(old)
    const automatic = reason === 'auto'
    const flip = old.down !== card.down
    const delay = !changed && flip ? 65 : 0
    const distance = Math.hypot(origin.x - card.x, origin.y - card.y) / board.size
    next[id] = {
      origin,
      start: now + delay,
      duration: !changed && !flip ? reflowDuration
        : automatic ? 184 : Math.min(330, (held ? 140 : 213) + distance * 21),
      order: changed ? 250 + index : card.order,
      travel: changed,
    }
  }
  return next
}

export function inFlight(card, motion, now, size) {
  const { origin, start, duration, travel, order } = motion
  const t = Math.max(0, Math.min(1, (now - start) / duration))
  const arc = travel || origin.turn !== Number(card.down) ? Math.sin(t * Math.PI) : 0
  const progress = travel ? 1 - (1 - t) ** 2.4 : ease(t)
  const tilt = Math.max(-.052, Math.min(.052, (origin.x - card.x) / size * .016))
  return {
    x: mix(origin.x, card.x, progress),
    y: mix(origin.y, card.y, progress) - (travel ? arc * size * .09 : 0),
    turn: mix(origin.turn, Number(card.down), t * t * (3 - 2 * t)),
    tilt: origin.tilt * (1 - progress) + arc * tilt,
    lift: origin.lift * (1 - progress) + arc * (travel ? .93 : .28),
    order,
  }
}

export function heldPose(card, drag, now, size) {
  const lift = ease(Math.min(1, Math.max(0, now - drag.start) / 92))
  return {
    x: card.x + drag.dx,
    y: card.y + drag.dy - lift * size * (drag.touch ? .47 : .035),
    turn: 0, lift, tilt: -.025 * lift, order: 400 + card.index,
  }
}
