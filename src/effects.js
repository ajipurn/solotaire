import { FOUNDATION, STOCK } from './game.js'
import { inFlight } from './motion.js'

const star = new Path2D('M0 -1 Q.09 -.1 .78 0 Q.09 .1 0 1 Q-.09 .1 -.78 0 Q-.09 -.1 0 -1')
const colors = ['#ffda74', '#fff9d3', '#8df1ce', '#fca68a', '#9cbeff']
const random = (min, max) => min + Math.random() * (max - min)

function glint(c, x, y, r, color, angle) {
  c.save()
  c.translate(x, y)
  c.rotate(angle)
  c.scale(r, r)
  c.fillStyle = color
  c.fill(star)
  c.restore()
}

function sheen(c, card, w, t) {
  c.save()
  c.translate(card.x, card.y)
  c.beginPath()
  c.roundRect(-w / 2, -.7 * w, w, w * 1.4, w * .07)
  c.clip()
  c.rotate(.38)
  const x = (t * 2 - 1) * w
  const light = c.createLinearGradient(x - w * .3, 0, x + w * .32, 0)
  light.addColorStop(0, '#fff6c700')
  light.addColorStop(.42, '#fff5bb47')
  light.addColorStop(.57, '#ffffffaa')
  light.addColorStop(.63, '#fffad245')
  light.addColorStop(1, '#fff2a300')
  c.fillStyle = light
  c.fillRect(-w, -w, 2 * w, 2 * w)
  c.restore()
}

// This layer has its own short-lived frame loop. Fading particles do not force
// the Three.js scene to render again after the cards have come to rest.
export class Effects {
  constructor(parent) {
    this.canvas = document.createElement('canvas')
    this.canvas.id = 'effects'
    this.canvas.setAttribute('aria-hidden', 'true')
    parent.append(this.canvas)
    this.ctx = this.canvas.getContext('2d')
    this.events = []
    this.frame = null
    this.lastSpark = 0
  }

  // Particles start in the play area but may fly over the rest of the screen.
  resize(width, height, screen) {
    this.clear()
    const ratio = Math.min(1.5, devicePixelRatio)
    this.canvas.width = Math.round(screen.width * ratio)
    this.canvas.height = Math.round(screen.height * ratio)
    this.ctx.scale(ratio, ratio)
    this.ctx.translate(screen.x, screen.y)
    this.width = width
    this.height = height
    this.screen = screen
  }

  wipe() {
    if (!this.screen) return
    const { x, y, width, height } = this.screen
    this.ctx.clearRect(-x, -y, width, height)
  }

  clear() {
    cancelAnimationFrame(this.frame)
    this.frame = null
    this.events.length = 0
    this.wipe()
  }

  add(time, duration, draw) {
    this.events.push({ time, duration, draw })
    if (this.frame === null) this.frame = requestAnimationFrame(now => this.paint(now))
  }

  paint(now) {
    const c = this.ctx
    this.wipe()
    this.events = this.events.filter(({ time, duration, draw }) => {
      const t = (now - time) / duration
      if (t >= 1) return false
      if (t >= 0) {
        c.save()
        draw(c, t)
        c.restore()
      }
      return true
    })
    this.frame = this.events.length ? requestAnimationFrame(frame => this.paint(frame)) : null
  }

  sparkle(x, y, w, now) {
    if (now - this.lastSpark < 26) return
    this.lastSpark = now
    const radius = random(3, 7)
    const dx = random(-.16, .16) * w
    this.add(now, 320, (c, t) => {
      c.globalAlpha = 1 - t
      glint(c, x + t * dx, y + t * w * .18, radius * (1 - t * .5), '#ffe6a1', t * .85)
    })
  }

  move(board, previous, motions, reason) {
    if (reason === 'deal') this.clear()
    const { size: w } = board
    for (const card of board.cards) {
      const motion = motions[card.id]
      if (!motion || card.down) continue
      const was = previous?.cards[card.id]
      const arrival = motion.start + motion.duration
      const home = card.pile >= FOUNDATION && card.pile < STOCK
      if (reason === 'deal' || was?.down && card.pile < FOUNDATION) {
        this.add(arrival, 375, (c, t) => sheen(c, card, w, t))
      }
      if (reason === 'deal' || reason === 'undo' || reason === 'cancel' || card.pile === was?.pile) continue
      if (home) this.landing(card, w, arrival, reason === 'auto')
      if ((!home && card.pile >= FOUNDATION) || card.id !== board.slots[card.pile].top) continue
      const distance = Math.hypot(card.x - motion.origin.x, card.y - motion.origin.y)
      if (distance < w * 1.1) continue
      // Sample the exact flight path. Only the tail outside the card is drawn.
      const samples = Array.from({ length: 16 }, (_, i) => inFlight(
        card, motion, motion.start + motion.duration * i / 16, w
      ))
      this.add(motion.start, motion.duration + 170, (c, t) => {
        const age = t * (motion.duration + 170)
        for (const [i, pos] of samples.entries()) {
          const fade = (age - motion.duration * i / 16) / 170
          if (fade <= 0 || fade >= 1) continue
          c.globalAlpha = (1 - fade) * .75
          glint(c, pos.x + Math.sin(i * 4) * w * .23, pos.y + Math.cos(i * 3) * w * .22,
            (1 - fade) * (i % 3 ? 4 : 9), '#ffdc7a', i * .31)
        }
      })
    }
  }

  landing(card, w, time, auto) {
    const count = auto ? 7 : 16
    const sparks = Array.from({ length: count }, (_, i) => {
      const angle = (i + Math.random()) * 2 * Math.PI / count
      const edge = 1 / Math.max(Math.abs(Math.cos(angle)), Math.abs(Math.sin(angle)))
      return {
        x: Math.cos(angle) * edge * .47, y: Math.sin(angle) * edge * .66,
        radius: random(3, 10), speed: random(.3, .9),
      }
    })
    this.add(time - 60, auto ? 390 : 610, (c, t) => {
      const spread = 1 - (1 - t) ** 3
      const width = w * (1 + spread * .15)
      c.translate(card.x, card.y)
      c.globalAlpha = (1 - t) ** 2
      c.strokeStyle = '#ffe08b'
      c.lineWidth = 3.5 * (1 - t)
      c.beginPath()
      c.roundRect(-width / 2, -width * .7, width, width * 1.4, width * .1)
      c.stroke()
      for (const [i, p] of sparks.entries()) {
        c.globalAlpha = Math.sin(Math.PI * (1 - t) ** 2)
        const radius = w * (1 + spread * p.speed)
        glint(c, p.x * radius, p.y * radius + w * .17 * t ** 2,
          p.radius * (1 - t * .55), colors[i % 2], t + i)
      }
    })
    this.add(time, 360, (c, t) => sheen(c, card, w, t))
  }

  fireworks() {
    const w = this.width
    const h = this.height
    for (const [i, x] of [.24, .76, .5].entries()) {
      const time = performance.now() + 150 + i * 165
      const length = Math.min(w * .25, h * .38)
      const y = h * (i === 2 ? .32 : .48)
      const sparks = Array.from({ length: 44 }, (_, j) => {
        const angle = j * Math.PI * 2 / 44
        const speed = length * random(.36, 1.1)
        return { vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed, size: random(4, 11) }
      })
      this.add(time, 850, (c, t) => {
        const speed = 1 - (1 - t) ** 3
        c.globalAlpha = 1 - t ** 2
        for (const [j, p] of sparks.entries()) {
          glint(c, x * w + p.vx * speed, y + p.vy * speed + t ** 2 * h * .3,
            p.size * (1 - t), colors[j % colors.length], t * 3 + j)
        }
      })
    }
  }
}
