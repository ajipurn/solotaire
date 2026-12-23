import { rank, suit } from './game.js'
import { cardIndex } from './card-metrics.js'
import deckUrl from './assets/faces.webp'

// The public-domain deck is packed by suit, with thirteen 300 × 420 cells per row.
const deck = new Image()
deck.src = deckUrl
export const deckReady = deck.decode()

const paths = [
  'M0 -49 C-11 -31 -47 -14 -47 11 C-47 37 -19 40 -6 22 Q-7 37 -20 47 L20 47 Q7 37 6 22 C19 40 47 37 47 11 C47 -14 11 -31 0 -49 Z',
  'M0 46 C-10 31 -49 6 -49 -19 C-49 -48 -15 -54 0 -31 C15 -54 49 -48 49 -19 C49 6 10 31 0 46 Z',
  'M-13 -5 A24 24 0 1 1 13 -5 A23 23 0 1 1 6 22 Q7 37 20 47 H-20 Q-7 37 -6 22 A23 23 0 1 1 -13 -5 Z',
  'M0 -50 Q17 -22 41 0 Q17 22 0 50 Q-17 22 -41 0 Q-17 -22 0 -50 Z'
].map(p => new Path2D(p))

function surface(width, height, scale) {
  const canvas = document.createElement('canvas')
  canvas.width = Math.round(width * scale)
  canvas.height = Math.round(height * scale)
  const ctx = canvas.getContext('2d')
  ctx.scale(scale, scale)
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
  c.fill(paths[type])
  c.restore()
}

function sparkle(c, x, y, size, fill, ratio = 1) {
  c.save()
  c.translate(x, y)
  c.scale(size, size * ratio)
  path(c, 'M0 -1 Q.08 -.12 1 0 Q.08 .12 0 1 Q-.08 .12 -1 0 Q-.08 -.12 0 -1', fill)
  c.restore()
}

function cardBase(scale = 3.5) {
  const c = surface(100, 140, scale)
  const g = c.createLinearGradient(0, 0, 45, 140)
  g.addColorStop(0, '#fffefa')
  g.addColorStop(1, '#faf8ed')
  box(c, .35, .35, 99.3, 139.3, 7, g, '#e8e5d8', .7)
  return c
}

export const backs = {
  blue: ['#123361', '#204b80', '#f1cc81'],
  wine: ['#631c33', '#9d3344', '#ffd788'],
  violet: ['#34245e', '#5c4088', '#ffdf99'],
}

export function cardBack(theme) {
  const [deep, light, foil] = backs[theme]
  const c = cardBase()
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
  sparkle(c, -2, 2, 2.3, foil, 1.2)
  dot(c, 12, -10, .9, foil)
  dot(c, 11, 1, .8, foil)
  dot(c, -4.5, -9, .7, foil)
  c.restore()
  return c.canvas
}

// Keep a pixel of white between the sampled corner and the illustration.
function indices(c, card, small, stacked = false) {
  const left = (rank(card) - 1) * 300 + 11
  const top = suit(card) * 420
  const index = cardIndex(small)
  const { x, y, width, height, size } = index
  const suitX = stacked ? x + width * 1.22 : x
  const suitY = stacked ? y : index.suitY
  c.drawImage(deck, left, top + 11, 30, 44, x - width / 2, y - height / 2, width, height)
  c.drawImage(deck, left, top + 59, 30, 32, suitX - size / 2, suitY - size / 2, size, size)
}

export function cardFace(card, small) {
  const c = surface(100, 140, small ? 2 : 3)
  box(c, .35, .35, 99.3, 139.3, 6.3, '#fff', '#e3e1d9', .7)
  // Reserve two clear margins for large, mirrored rank-over-suit indices.
  c.imageSmoothingQuality = 'high'
  const inset = small ? 26 : 21
  const height = small ? 106 : 122
  if (rank(card) === 1 && suit(card) !== 0) {
    c.drawImage(deck, 90, suit(card) * 420 + 150, 120, 120, 23, 43, 54, 54)
  } else {
    c.drawImage(deck, (rank(card) - 1) * 300 + 42, suit(card) * 420, 216, 420,
      inset, (140 - height) / 2, 100 - 2 * inset, height)
  }
  for (let i = 0; i < 2; i++) {
    indices(c, card, small)
    c.translate(100, 140)
    c.rotate(Math.PI)
  }
  return c.canvas
}

// A covered card exposes both identifiers even when its vertical index would be hidden.
export function cardStrip(card, small) {
  const c = surface(100, 140, small ? 2 : 3)
  box(c, .35, .35, 99.3, 139.3, 6.3, '#fff', '#e3e1d9', .7)
  indices(c, card, small, true)
  return c.canvas
}

export function slot(type) {
  const c = surface(100, 140, 3)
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

export function effect(kind) {
  const c = surface(140, 180, 2)
  const shadow = kind === 'shadow'
  c.shadowBlur = shadow ? 10 : 18
  c.shadowOffsetY = shadow ? 6 : 0
  c.shadowColor = shadow ? 'rgba(0,15,21,.55)' : '#ffda73'
  box(c, 20, 20, 100, 140, 7, shadow ? '#0008' : null, shadow ? null : '#ffe296', 3)
  return c.canvas
}
