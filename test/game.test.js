import test from 'node:test'
import assert from 'node:assert/strict'
import { deal, hint, legal, movable, play, rank, red, suit, won, FOUNDATION, STOCK, WASTE } from '../src/game.js'
import { finishPlan } from '../src/solve.js'
import { session, apply, restore, save, undo } from '../src/session.js'
import { bestTime, logWin, wins } from '../src/records.js'
import { layout, pick, dropTarget } from '../src/layout.js'
import { cardMetrics, decks, suitHalfHeight } from '../src/card-metrics.js'
import { pipSpots, rankPaths, suitPaths } from '../src/pips.js'
import { atRest, inFlight, transitions } from '../src/motion.js'

function checkCards(state) {
  assert.deepEqual(state.piles.flat().sort((a, b) => a - b), Array.from({ length: 52 }, (_, i) => i))
  for (let i = 0; i < 7; i++) {
    const visible = state.piles[i].slice(state.hidden[i])
    for (let j = 1; j < visible.length; j++) {
      assert.equal(rank(visible[j - 1]), rank(visible[j]) + 1)
      assert.notEqual(red(visible[j - 1]), red(visible[j]))
    }
  }
  for (let i = 7; i < 11; i++) {
    state.piles[i].forEach((card, index) => {
      assert.equal(rank(card), index + 1)
      assert.equal(suit(card), i - 7)
    })
  }
}

function expose(seed, draw) {
  const game = session(seed, draw)
  while (game.current.hidden.some(Boolean)) {
    assert.ok(game.current.moves < 180)
    assert.ok(apply(game, hint(game.current)))
    checkCards(game.current)
  }
  return game
}

test('seeded deal has seven columns, seven exposed cards and 24 in stock', () => {
  const g = deal(185843)
  checkCards(g)
  assert.deepEqual(g.piles.slice(0, 7).map(c => c.length), [1, 2, 3, 4, 5, 6, 7])
  assert.equal(g.piles[STOCK].length, 24)
  assert.deepEqual(g, deal(g.seed))
  assert.notDeepEqual(g, deal(123))
  assert.equal(movable(g, 6, 3), false)
  assert.equal(movable(g, 6, 6), true)
  assert.equal(finishPlan(g), null)
})

test('only the correct suit and next rank can go to a foundation', () => {
  const state = deal(185843)
  assert.equal(play(state, { from: 0, index: 0, to: FOUNDATION }), null)
  assert.equal(play(state, { from: 1, index: 1, to: FOUNDATION }), null)
  const next = play(state, { from: 0, index: 0, to: FOUNDATION + 1 })
  assert.equal(next.score, 10)
  assert.equal(next.piles[0].length, 0)
  assert.equal(state.piles[0].length, 1)
  assert.ok(legal(next, { from: 4, index: 4, to: 0 }))
  assert.ok(!legal(next, { from: 1, index: 1, to: 0 }))
  checkCards(next)
})

test('moving an alternating run flips only the newly exposed card and undo restores it', () => {
  const game = session(185843, 1)
  assert.equal(apply(game, { from: 6, index: 6, to: 3 }), false)
  assert.equal(apply(game, { from: 5, index: 5, to: 2 }), true)
  assert.equal(game.current.hidden[5], 4)
  assert.equal(game.current.score, 5)
  assert.equal(apply(game, { from: 1, index: 1, to: 4 }), true)
  const previous = game.current
  assert.ok(apply(game, { from: 0, index: 0, to: 8 }))
  assert.ok(apply(game, { from: 4, index: 4, to: 0 }))
  assert.equal(game.current.piles[0].length, 2)
  assert.equal(game.current.hidden[4], 3)
  checkCards(game.current)
  assert.ok(undo(game))
  assert.ok(undo(game))
  assert.deepEqual(game.current, previous)
})

for (const draw of [1, 3]) {
  test('draw ' + draw + ' and recycle preserve order, including a partial last draw', () => {
    const g = deal(9, draw)
    const original = g.piles[STOCK].slice(0, -1)
    g.piles[STOCK] = original
    let state = g
    while (state.piles[STOCK].length) state = play(state, { from: STOCK })
    assert.deepEqual(state.piles[WASTE], original.slice().reverse())
    assert.equal(movable(state, WASTE, 20), false)
    assert.deepEqual(play(state, { from: STOCK }).piles, g.piles)
  })

  test('automatic finish in draw ' + draw + ' uses legal moves, including waste and remaining stock', () => {
    const game = expose(draw === 1 ? 185843 : 32, draw)
    const lastManual = game.history.at(-1)
    const state = game.current
    assert.ok(state.piles[WASTE].length)
    const plan = finishPlan(state)
    assert.ok(plan.length > 0)
    game.autoStart = state.moves
    for (const action of plan) {
      assert.ok(apply(game, action))
      checkCards(game.current)
    }
    assert.ok(won(game.current))
    assert.equal(finishPlan(game.current), null)
    assert.ok(undo(game))
    assert.deepEqual(game.current, lastManual)
    assert.equal(game.current.moves, game.actions.length)
  })
}

const card = name => ['S', 'H', 'C', 'D'].indexOf(name.at(-1)) * 13 +
  ['A', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K'].indexOf(name.slice(0, -1))

function position(draw, columns, stock, waste = []) {
  const piles = Array.from({ length: 13 }, (_, i) => (columns[i] ?? []).map(card))
  piles[STOCK] = stock.map(card)
  piles[WASTE] = waste.map(card)
  return { ...deal(1, draw), piles, hidden: Array(7).fill(0) }
}

test('a hint only suggests drawing while a card in the stock can help', () => {
  const columns = [['5S'], ['5C'], ['9S'], ['9C'], ['KS'], ['KC'], ['2S']]
  const drawAgain = { from: STOCK }
  assert.deepEqual(hint(position(1, columns, ['7S', '4H', '7C'])), drawAgain)
  assert.deepEqual(hint(position(1, columns, [], ['4H', '7S'])), drawAgain, 'the card returns after recycling')
  assert.equal(hint(position(3, columns, ['7S', '4H', '7C'])), null, 'three-card draws never reach it')
  assert.equal(hint(position(1, columns, ['7S', '7C'], ['JS'])), null)
  assert.equal(hint(position(1, columns, [])), null)
})

test('a hint moves part of a run when that frees a card for its foundation', () => {
  const g = position(1, [['5S', '4H'], ['5C'], [], [], [], [], [], ['AS', '2S', '3S', '4S']], [])
  assert.deepEqual(hint(g), { from: 0, index: 1, to: 1 })
})

test('an inaccessible draw-three position never starts a partial automatic finish', () => {
  const g = deal(14, 3)
  g.hidden.fill(0)
  g.piles = Array.from({ length: 13 }, () => [])
  g.piles[STOCK] = Array.from({ length: 52 }, (_, i) => 51 - i)
  // Make the only reachable cards non-aces and non-kings.
  g.piles[STOCK].sort((a, b) => rank(a) - rank(b))
  for (let i = 0; i < 52; i++) {
    if ((i === 0 || i % 3 === 1) && [1, 13].includes(rank(g.piles[STOCK][i]))) {
      const j = i < 4 ? 11 + i * 3 : 17 + (51 - i) * 3
      const pack = g.piles[STOCK]
      ;[pack[i], pack[j]] = [pack[j], pack[i]]
    }
  }
  const before = structuredClone(g)
  assert.equal(finishPlan(g), null)
  assert.deepEqual(g, before)
})

test('portrait, landscape and desktop picking match the drawn cards and targets', () => {
  const g = deal(185843)
  for (const [w, h] of [[390, 576], [844, 288], [1440, 675], [320, 345]]) {
    const board = layout(g, w, h)
    for (const card of board.cards) {
      if (!card.visible) continue
      assert.ok(card.x - board.size / 2 >= 0 && card.x + board.size / 2 <= w)
      assert.ok(card.y - board.size * .7 >= 0 && card.y + board.size * .7 <= h)
      if (!card.down) assert.equal(pick(board, card).id, card.id)
    }
    const goal = board.slots[8]
    assert.equal(dropTarget(board, 0, goal, goal), 8)
  }
})

test('rapid draws keep the last on-screen pose when a flight is reversed', () => {
  const state = deal(12)
  const before = layout(state, 390, 568)
  const after = layout(play(state, { from: STOCK }), 390, 568)
  const id = state.piles[STOCK].at(-1)
  const poses = before.cards.map(atRest)
  const flights = transitions(before, after, poses, [], null, 'move', 0)
  poses[id] = inFlight(after.cards[id], flights[id], 85, after.size)
  const reverse = transitions(after, before, poses, flights, null, 'undo', 85)
  const next = inFlight(before.cards[id], reverse[id], 85, after.size)
  for (const key of ['x', 'y', 'turn', 'tilt', 'lift']) assert.equal(next[key], poses[id][key])
})

test('small screens keep card backs close and leave enough room to tap visible ranks', () => {
  for (const [width, height] of [[320, 358], [390, 574], [412, 629]]) {
    const state = deal(185843)
    const board = layout(state, width, height)
    const [back, queen] = state.piles[1].map(id => board.cards[id])
    assert.ok(queen.y - back.y <= board.size * .3)
    const next = play(state, { from: 1, index: 1, to: 4 })
    const { cards, size } = layout(next, width, height)
    const [king, moved] = next.piles[4].slice(-2).map(id => cards[id])
    assert.ok(moved.y - king.y >= size * .4)
  }
})

test('each column fits its own stack and keeps its visible ranks selectable', () => {
  const state = deal(185843)
  state.piles = [
    [51, 11, 23, 35, 47, 7, 19, 31, 43, 3, 15, 27, 13],
    [38, 50, 10, 22, 34, 20, 32, 18, 30], [], [12], [], [0, 5, 48], [1, 14, 6, 44, 4, 42, 2],
    [], [], [], [], [], [],
  ]
  state.hidden = [0, 0, 0, 0, 0, 2, 2]
  const remaining = new Set(state.piles.flat())
  state.piles[STOCK] = Array.from({ length: 52 }, (_, id) => id).filter(id => !remaining.has(id))
  checkCards(state)
  for (const [width, height] of [[1440, 673], [1024, 574], [390, 574], [320, 358], [844, 288]]) {
    const board = layout(state, width, height)
    const { size, slots, cards } = board
    const normal = slots[3].face.step
    assert.equal(slots[6].face.step, normal)
    assert.equal(slots[1].face.step, normal)
    if (width > height) {
      assert.ok(slots[0].face.step < normal)
    } else if (width === 390) {
      // Tall phones have room for all three columns without tightening.
      assert.equal(slots[0].face.step, normal)
    }
    for (const card of cards.filter(c => !c.down)) {
      const step = size * slots[card.pile].face.step
      const next = state.piles[card.pile][card.index + 1]
      if (next !== undefined) assert.ok(Math.abs(cards[next].y - card.y - step) < .001)
      assert.equal(pick(board, { x: card.x, y: card.y - .7 * size + step / 2 }).id, card.id)
      assert.ok(card.y + .7 * size <= height)
    }
  }
})

test('stacked cards keep the whole rank and suit in sight in both decks', () => {
  for (const deck of Object.keys(decks)) {
    for (const [w, h] of [[1440, 711], [1024, 607], [390, 574], [320, 358], [844, 288], [568, 218]]) {
      const state = deal(42)
      const start = layout(state, w, h, deck)
      const { small } = start.slots[6].face
      const { y, height, suitY, size: suitSize, step } = cardMetrics(deck, small)
      const inkBottom = Math.max(y + height / 2, suitY + suitSize * suitHalfHeight) / 100
      assert.ok(step > inkBottom)
      for (let count = 2; count <= 13; count++) {
        state.piles[6].push(state.piles[STOCK].pop())
        const { slots, cards, size } = layout(state, w, h, deck)
        assert.equal(slots[6].face.small, small)
        assert.equal(size, start.size)
        const run = state.piles[6].slice(6).map(id => cards[id])
        for (let i = 1; i < run.length; i++) {
          const edge = (run[i].y - run[i - 1].y) / size
          // Whole pixels may cost one pixel of the space below the index. Only a full
          // run to the Ace may trim the very foot of the index itself.
          assert.ok(edge + 1 / size >= inkBottom * (count === 13 ? .92 : 1), [deck, w, h, count, edge].join(' '))
        }
        assert.ok(run.at(-1).y + .7 * size <= h - .15 * size)
      }
    }
  }
})

test('full runs above hidden cards and three-card draws fit on the board', () => {
  const state = deal(185843, 3)
  const ids = Array.from({ length: 52 }, (_, i) => i)
  state.piles = Array.from({ length: 13 }, () => [])
  state.hidden = [0, 0, 0, 0, 0, 0, 6]
  state.piles[6] = ids.splice(0, 19)
  state.piles[WASTE] = ids.splice(0, 3)
  state.piles[STOCK] = ids
  for (const deck of Object.keys(decks)) {
    for (const [w, h] of [[1366, 576], [844, 288], [320, 358], [390, 574], [390, 722]]) {
      const { cards, slots, size } = layout(state, w, h, deck)
      const last = cards[state.piles[6].at(-1)]
      assert.ok(last.y + .7 * size < h)
      assert.ok(slots[STOCK].y - .7 * size > 0)
      // The next card must leave the whole rank visible, up to the widest, a 10.
      const { margin, height } = cardMetrics(deck, slots[WASTE].face.small)
      const edge = size * (margin + height * (deck === 'large' ? 1.25 : .643)) / 100
      const [first, second, third] = state.piles[WASTE].map(id => cards[id])
      assert.ok(second.x - first.x > edge)
      assert.ok(third.x - second.x > edge)
      assert.equal(third.x, slots[WASTE].x)
      assert.ok(first.x - size > slots[STOCK - 1].x)
    }
  }
})

test('the stock sits at the top right, with the drawn card beside it', () => {
  const state = play(deal(185843), { from: STOCK })
  for (const [w, h] of [[1440, 675], [820, 928], [390, 722], [844, 288]]) {
    const { slots } = layout(state, w, h)
    const upper = slots.slice(FOUNDATION).sort((a, b) => a.x - b.x).map(slot => slot.pile)
    assert.deepEqual(upper, [7, 8, 9, 10, WASTE, STOCK])
    assert.equal(slots[STOCK].x, slots[6].x)
  }
})

test('tall phones spread open cards and still fit the longest column without tightening it', () => {
  const state = deal(185843)
  const ids = Array.from({ length: 52 }, (_, i) => i)
  state.piles = Array.from({ length: 13 }, () => [])
  state.piles[6] = ids.splice(0, 19)
  state.piles[STOCK] = ids
  state.hidden = [0, 0, 0, 0, 0, 0, 6]
  for (const deck of Object.keys(decks)) {
    const { slots } = layout(state, 390, 722, deck, 3)
    assert.ok(slots[0].face.step > cardMetrics(deck, true).step * 1.15)
    assert.ok(slots[0].face.step - slots[6].face.step < .02)
  }
})

test('cards land on whole pixels with equal gaps on every screen density', () => {
  const state = deal(185843, 3)
  for (let i = 0; i < 6; i++) state.piles[6].push(state.piles[STOCK].pop())
  state.piles[WASTE].push(...state.piles[STOCK].splice(-3))
  for (const deck of Object.keys(decks)) {
    for (const ratio of [1, 1.5, 2, 2.625, 3]) {
      for (const [w, h] of [[1440, 711], [1024, 607], [390, 574], [320, 358], [844, 288]]) {
        const { cards, slots, size, tall } = layout(state, w, h, deck, ratio)
        const whole = length => assert.ok(Math.abs(length * ratio - Math.round(length * ratio)) < 1e-6)
        const distinct = lengths => new Set(lengths.map(length => Math.round(length * ratio))).size
        whole(size)
        whole(tall)
        for (const { x, y } of [...slots, ...cards]) {
          whole(x - size / 2)
          whole(y - tall / 2)
        }
        const gaps = list => list.slice(1).map((item, i) => item - list[i])
        assert.equal(distinct(gaps(slots.slice(0, 7).map(slot => slot.x))), 1)
        const column = state.piles[6].map(id => cards[id].y)
        assert.equal(distinct(gaps(column.slice(0, 7))), 1)
        assert.equal(distinct(gaps(column.slice(6))), 1)
        assert.equal(distinct(gaps(state.piles[WASTE].map(id => cards[id].x))), 1)
        // The table sits in the middle of the screen, to the nearest pixel.
        assert.ok(Math.abs(slots[0].x + slots[6].x - w) <= 1 / ratio + 1e-6)
      }
    }
  }
})

test('growing a full run leaves all six other columns and their animations untouched', () => {
  const initial = deal(42)
  // Give every neighbor exposed edges so a shared change in spacing is observable.
  for (let col = 0; col < 6; col++) initial.piles[col].push(...initial.piles[STOCK].splice(-2))
  for (const [w, h] of [[1440, 673], [1280, 598], [820, 928], [390, 574], [844, 288], [320, 358]]) {
    const before = layout(initial, w, h)
    const anchors = board => board.slots.map(({ x, y }) => [x, y])
    const state = structuredClone(initial)
    for (let i = 0; i < 12; i++) {
      state.piles[6].push(state.piles[STOCK].pop())
      const board = layout(state, w, h)
      assert.equal(board.size, before.size)
      assert.deepEqual(anchors(board), anchors(before))
      const motion = transitions(before, board, before.cards.map(atRest), [], null, 'move', 0)
      for (let col = 0; col < 6; col++) {
        assert.deepEqual(board.slots[col], before.slots[col])
        for (const id of initial.piles[col]) {
          assert.deepEqual(board.cards[id], before.cards[id])
          assert.equal(motion[id], undefined)
        }
      }
      const stack = state.piles[6].map(id => board.cards[id])
      const last = stack.at(-1)
      assert.ok(last.y + board.size * .7 <= h)
      for (let j = state.hidden[6]; j < stack.length - 1; j++) {
        const current = stack[j]
        const next = stack[j + 1]
        const centerY = (current.y + next.y) / 2 - board.size * .7
        assert.equal(pick(board, { x: current.x, y: centerY }).id, current.id)
      }
    }
  }
})

test('a win is logged once and each draw mode keeps its own best time', () => {
  const store = new Map()
  globalThis.localStorage = { getItem: key => store.get(key) ?? null, setItem: (key, value) => store.set(key, value) }
  try {
    assert.deepEqual(wins(), [])
    assert.equal(bestTime([], 1), null)
    const finish = (draw, elapsed) => Object.assign(session(42, draw), { elapsed })
    const slow = finish(1, 300000)
    logWin(slow)
    // The flag survives a reload, so finishing the same game again adds nothing.
    save(slow, {})
    const reloaded = restore({})
    reloaded.elapsed = 1000
    logWin(reloaded)
    logWin(finish(1, 200000.7))
    logWin(finish(3, 90000))
    assert.deepEqual(wins().map(win => [win.draw, win.time]), [[1, 300000], [1, 200000], [3, 90000]])
    assert.equal(bestTime(wins(), 1), 200000)
    assert.equal(bestTime(wins(), 3), 90000)
    for (const key of store.keys()) store.set(key, '{broken')
    assert.deepEqual(wins(), [])
  } finally {
    delete globalThis.localStorage
  }
})

// Trace a path made of absolute M, L, C and Z commands into a polygon.
function outline(d) {
  const points = []
  let last
  for (const [, command, args] of d.matchAll(/([A-Z])([^A-Z]*)/g)) {
    assert.match(command, /[MLCZ]/)
    const n = (args.match(/-?\d*\.?\d+/g) ?? []).map(Number)
    if (command !== 'C') {
      if (n.length) points.push(last = n)
      continue
    }
    for (let i = 0; i < n.length; i += 6) {
      const start = last
      const at = (t, axis) => (1 - t) ** 3 * start[axis] + 3 * (1 - t) ** 2 * t * n[i + axis] +
        3 * (1 - t) * t * t * n[i + 2 + axis] + t ** 3 * n[i + 4 + axis]
      for (let step = 1; step <= 16; step++) points.push(last = [at(step / 16, 0), at(step / 16, 1)])
    }
  }
  return points
}

function extent(points, axis) {
  const values = points.map(p => p[axis])
  return { size: Math.max(...values) - Math.min(...values), middle: (Math.max(...values) + Math.min(...values)) / 2 }
}

test('the four suits look equally large and sit centered', () => {
  const shapes = suitPaths.map(outline)
  const ink = shapes.map(points => Math.abs(points.reduce((sum, [x, y], i) => {
    const [nextX, nextY] = points[(i + 1) % points.length]
    return sum + x * nextY - nextX * y
  }, 0)) / 2)
  const widths = shapes.map(points => extent(points, 0).size)
  assert.ok(Math.min(...ink) / Math.max(...ink) > .85, 'ink ' + ink.map(Math.round))
  assert.ok(Math.min(...widths) / Math.max(...widths) > .93, 'widths ' + widths.map(Math.round))
  for (const points of shapes) {
    assert.ok(Math.abs(extent(points, 0).middle) < .5)
    assert.ok(Math.abs(extent(points, 1).middle) < 1.5)
  }
})

test('ranks share one height and number cards carry the right count of pips', () => {
  assert.equal(rankPaths.length, 13)
  pipSpots.forEach((spots, i) => assert.equal(new Set(spots.map(String)).size, i + 1))
  for (const small of [false, true]) {
    const { margin, x, y, height, pip, column, row, suitX, size, court } = cardMetrics('classic', small)
    // The ink of the corner index starts equally far from both edges of the card.
    assert.ok(Math.abs(x - extent(outline(rankPaths[1]), 0).size * height / 200 - margin) < .05)
    assert.equal(y - height / 2, margin)
    assert.equal(suitX, x)
    // It never touches the outer pips or the frame of a court card.
    assert.ok(50 - column - pip * .455 > x + size * .455 + 2)
    assert.ok(50 - court / 2 > x + height * .3215 + 1)
    for (const spots of pipSpots) {
      for (const [i, a] of spots.entries()) {
        for (const b of spots.slice(i + 1)) {
          assert.ok(Math.hypot((a[0] - b[0]) * column, (a[1] - b[1]) * row) > pip)
        }
      }
    }
  }
})

test('the large deck keeps equal margins and centers its large pip below the index', () => {
  const widest = Math.max(...suitPaths.map(d => extent(outline(d), 0).size))
  for (const small of [false, true]) {
    const { margin, y, height, suitX, suitY, size, pip, pipY } = cardMetrics('large', small)
    assert.equal(y - height / 2, margin)
    assert.equal(suitY, y)
    assert.ok(Math.abs(100 - suitX - size * widest / 200 - margin) < .3)
    const above = pipY - pip * .484 - (margin + height)
    const below = 140 - pipY - pip * .484
    assert.ok(Math.abs(above - below) < .01)
  }
})
