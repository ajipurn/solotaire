import { rank, red, suit } from './game.js'
import { cardMetrics, suitHalfHeight } from './card-metrics.js'
import { pipSpots, rankPaths, suitPaths } from './pips.js'
import courtsUrl from './assets/courts.webp'

// Jack, Queen and King of each suit, packed by suit without their pips.
const court = { width: 300, height: 482, frame: 5 }
const courts = new Image()
courts.src = courtsUrl
export let hasCourts = false
// The game can start before the pictures of the Jacks, Queens and Kings arrive.
export const deckReady = courts.decode().then(() => { hasCourts = true }, () => {})

const suits = suitPaths.map(d => new Path2D(d))
const ranks = rankPaths.map(d => new Path2D(d))
const looks = {
  classic: { paper: '#fff', edge: '#e3e1d9', black: '#17181c', red: '#cf1b2b' },
  large: { paper: '#f3efe5', edge: '#55647a', black: '#0c2340', red: '#c4281c' },
}

// A canvas of the given size in pixels, drawn in artwork units.
function surface(width, height, unitsWide = 100, unitsHigh = 140) {
  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  // Small canvases paint faster and smoother without the graphics card.
  const ctx = canvas.getContext('2d', { willReadFrequently: true })
  ctx.scale(width / unitsWide, height / unitsHigh)
  ctx.lineJoin = 'round'
  ctx.lineCap = 'round'
  return ctx
}

function path(c, d, fill, stroke, width = 1) {
  const shape = new Path2D(d)
  if (fill) {
    c.fillStyle = fill
    c.fill(shape)
  }
  if (stroke) {
    c.lineWidth = width
    c.strokeStyle = stroke
    c.stroke(shape)
  }
}

function dot(c, x, y, r, fill, stroke, width = 1) {
  c.beginPath()
  c.arc(x, y, r, 0, Math.PI * 2)
  if (fill) {
    c.fillStyle = fill
    c.fill()
  }
  if (stroke) {
    c.lineWidth = width
    c.strokeStyle = stroke
    c.stroke()
  }
}

function box(c, x, y, w, h, r, fill, stroke, width = 1) {
  c.beginPath()
  c.roundRect(x, y, w, h, r)
  if (fill) {
    c.fillStyle = fill
    c.fill()
  }
  if (stroke) {
    c.lineWidth = width
    c.strokeStyle = stroke
    c.stroke()
  }
}

function pip(c, type, x, y, size, color, inverted = false) {
  c.save()
  c.translate(x, y)
  if (inverted) c.rotate(Math.PI)
  c.scale(size / 100, size / 100)
  c.fillStyle = color
  c.fill(suits[type])
  c.restore()
}

function sparkle(c, x, y, size, fill, ratio = 1) {
  c.save()
  c.translate(x, y)
  c.scale(size, size * ratio)
  path(c, 'M0 -1 Q.08 -.12 1 0 Q.08 .12 0 1 Q-.08 .12 -1 0 Q-.08 -.12 0 -1', fill)
  c.restore()
}

// The outline of a whole card. Its line covers whole pixels, so it stays crisp.
function cardShape(c, fill, stroke) {
  const pixel = 100 / c.canvas.width
  const line = Math.max(1, Math.round(.7 / pixel)) * pixel
  box(c, line / 2, line / 2, 100 - line, 140 - line, 6.5, fill, stroke, line)
}

function cardBase(width, height) {
  const c = surface(width, height)
  const g = c.createLinearGradient(0, 0, 45, 140)
  g.addColorStop(0, '#fffefa')
  g.addColorStop(1, '#faf8ed')
  cardShape(c, g, '#e8e5d8')
  return c
}

export const backs = {
  blue: ['#123361', '#204b80', '#f1cc81'],
  wine: ['#631c33', '#9d3344', '#ffd788'],
  violet: ['#34245e', '#5c4088', '#ffdf99'],
}

export function cardBack(theme, width, height) {
  const [deep, light, foil] = backs[theme]
  const c = cardBase(width, height)
  const bg = c.createRadialGradient(49, 65, 4, 50, 70, 84)
  bg.addColorStop(0, light)
  bg.addColorStop(1, deep)
  box(c, 3.2, 3.2, 93.6, 133.6, 4.4, bg)
  box(c, 5.5, 5.5, 89, 129, 3.2, null, foil, .7)
  c.save()
  box(c, 7.5, 7.5, 85, 125, 2, null)
  c.clip()
  c.globalAlpha = .15
  for (let i = -145; i < 145; i += 10) {
    path(c, 'M' + i + ' 0 l140 140 M' + i + ' 140 l140 -140', null, foil, .5)
  }
  c.globalAlpha = .68
  for (let i = -4; i <= 4; i++) {
    for (let j = -6; j <= 6; j++) {
      const x = i * 10 + 50
      const y = j * 10 + 70
      if ((i + j) % 2) dot(c, x, y, .65, foil)
      else sparkle(c, x, y, 1.6, foil, 1.35)
    }
  }
  c.restore()

  // Mirror each engraved corner and the fan ornaments at the short edges.
  for (const sx of [1, -1]) {
    for (const sy of [1, -1]) {
      c.save()
      c.translate(sx < 0 ? 100 : 0, sy < 0 ? 140 : 0)
      c.scale(sx, sy)
      path(c, 'M8.2 70 V23 Q8.2 18 13 18 Q18 18 18 13 Q18 8.2 23 8.2 H42 L50 15', null, foil, .6)
      path(c, 'M8 8 Q15 7 16 11 Q12 11 11 16 Q7 14 8 8', foil)
      path(c, 'M32 8 Q42 11 47 17 Q40 12 32 8 M50 8 L47 10 L50 13', foil)
      path(c, 'M8 49 Q11 59 14 63 L10 62 Z M8 70 L12 66 L15 70', foil)
      sparkle(c, 19.2, 21, 3.5, foil, 1.45)
      sparkle(c, 33, 32, 2.4, foil, 1.4)
      c.restore()
    }
  }

  c.save()
  c.translate(50, 70)
  for (let i = 0; i < 64; i++) {
    const length = i % 16 === 0 ? 38 : i % 8 === 0 ? 34 : i % 2 ? 26 : 29
    path(c, 'M-.48 -22 L0 -' + length + ' L.48 -22 Z', foil)
    c.rotate(Math.PI / 32)
  }
  dot(c, 0, 0, 22.7, deep, foil, 1)
  dot(c, 0, 0, 20.2, null, foil, .5)
  path(c, 'M-2 -16 A16.2 16.2 0 1 0 15 7 A14.9 14.9 0 0 1 -2 -16', foil)
  sparkle(c, 5, -5, 6.4, foil, 1.25)
  dot(c, 12, -10, .9, foil)
  dot(c, 11, 1, .8, foil)
  c.restore()
  return c.canvas
}

function drawCourt(c, card, [sx, sy, sw, sh], x, y, width) {
  if (!hasCourts) return
  c.imageSmoothingQuality = 'high'
  c.drawImage(courts, (rank(card) - 11) * court.width + sx, suit(card) * court.height + sy, sw, sh,
    x, y, width, width * sh / sw)
}

function classicFace(c, card, metrics, ink) {
  const type = suit(card)
  const value = rank(card)
  if (value > 10) {
    const { court: width, courtPip: size } = metrics
    const left = 50 - width / 2
    const top = 70 - width * court.height / court.width / 2
    drawCourt(c, card, [0, 0, court.width, court.height], left, top, width)
    // Set the pip equally far from both sides of the frame, clear of its line.
    const inset = size * suitHalfHeight + 2
    const x = left + inset
    const y = top + inset
    pip(c, type, x, y, size, ink)
    pip(c, type, 100 - x, 140 - y, size, ink, true)
  } else {
    for (const [column, row] of pipSpots[value - 1]) {
      pip(c, type, 50 + column * metrics.column, 70 + row * metrics.row,
        value === 1 ? metrics.ace : metrics.pip, ink, row > 0)
    }
  }
  for (let i = 0; i < 2; i++) {
    c.save()
    c.translate(metrics.x, metrics.y)
    c.scale(metrics.height / 100, metrics.height / 100)
    c.fillStyle = ink
    c.fill(ranks[value - 1], 'evenodd')
    c.restore()
    pip(c, type, metrics.suitX, metrics.suitY, metrics.size, ink)
    c.translate(100, 140)
    c.rotate(Math.PI)
  }
}

function largeFace(c, card, metrics, ink) {
  const type = suit(card)
  const value = rank(card)
  if (value > 10) {
    // Fill the card from edge to edge, level with the top of a large pip, and tint
    // the white paper of the figure like the card.
    const top = metrics.pipY - metrics.pip * .484
    const { frame } = court
    const width = court.width - 2 * frame
    c.save()
    cardShape(c)
    c.clip()
    c.globalCompositeOperation = 'multiply'
    drawCourt(c, card, [frame, frame, width, width * (140 - top) / 100], 0, top, 100)
    c.restore()
  } else pip(c, type, 50, metrics.pipY, metrics.pip, ink)
  c.fillStyle = ink
  const label = ['A', 2, 3, 4, 5, 6, 7, 8, 9, 10, 'J', 'Q', 'K'][value - 1]
  const setSize = size => {
    c.font = '400 ' + size + 'px "DM Serif Display", serif'
    return c.measureText(label)
  }
  // Figures and capitals of this typeface differ in height. Give them all the same
  // height, and start the ink itself, not the blank space beside it, at the margin.
  const { actualBoundingBoxAscent: ascent, actualBoundingBoxLeft: left } = setSize(100)
  const scale = metrics.height / ascent
  setSize(100 * scale)
  c.fillText(label, metrics.margin + left * scale, metrics.margin + metrics.height)
  pip(c, type, metrics.suitX, metrics.suitY, metrics.size, ink)
}

export function cardFace(card, deck, small, width, height) {
  const c = surface(width, height)
  const { paper, edge, black, red: scarlet } = looks[deck]
  const draw = deck === 'large' ? largeFace : classicFace
  cardShape(c, paper)
  draw(c, card, cardMetrics(deck, small), red(card) ? scarlet : black)
  cardShape(c, null, edge)
  return c.canvas
}

export function slot(type, width, height) {
  const c = surface(width, height)
  box(c, 1, 1, 98, 138, 7, 'rgba(0,26,24,.14)', 'rgba(213,244,217,.33)', 1.4)
  const tint = 'rgba(209,238,210,.3)'
  if (typeof type === 'number') pip(c, type, 50, 70, 36, tint)
  if (type === 'king') {
    c.fillStyle = tint
    c.font = '600 32px "DM Sans Variable", sans-serif'
    c.textAlign = 'center'
    c.fillText('K', 50, 81)
  }
  if (type === 'recycle') {
    path(c, 'M65 67 A15 15 0 1 0 62 79 M65 56 V67 H54', null, 'rgba(225,245,218,.65)', 3.2)
  }
  return c.canvas
}

// The shadow or glow around a card, or around a run of the given height.
export function effect(kind, height = 140) {
  const c = surface(280, 2 * (height + 40), 140, height + 40)
  const shadow = kind === 'shadow'
  c.shadowBlur = shadow ? 10 : 18
  c.shadowOffsetY = shadow ? 6 : 0
  c.shadowColor = shadow ? 'rgba(0,15,21,.55)' : '#ffda73'
  box(c, 20, 20, 100, height, 7, shadow ? '#0008' : null, shadow ? null : '#ffe296', 3)
  return c.canvas
}
