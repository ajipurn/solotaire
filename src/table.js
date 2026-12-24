import {
  CanvasTexture, LinearFilter, Mesh, MeshBasicMaterial, OrthographicCamera, PlaneGeometry,
  Scene, SRGBColorSpace, WebGLRenderer,
} from 'three'
import { cardBack, cardFace, effect, hasCourts, slot } from './art.js'
import { atRest, heldPose, inFlight, transitions } from './motion.js'
import { Effects } from './effects.js'
import { layout } from './layout.js'
import { FOUNDATION, STOCK, WASTE, rank } from './game.js'

function buildRenderer(canvas) {
  const gl = canvas.getContext('webgl2', { alpha: true, antialias: false })
  if (gl) {
    const renderer = new WebGLRenderer({ canvas, context: gl, alpha: true, antialias: false })
    renderer.setClearColor(0, 0)
    return renderer
  }

  // Keep the same scene playable if hardware acceleration is disabled.
  const ctx = canvas.getContext('2d')
  return {
    maxPixels: 3200000,
    setSize(w, h) {
      canvas.width = w
      canvas.height = h
      ctx.imageSmoothingQuality = 'high'
    },
    render(scene, camera) {
      ctx.setTransform(1, 0, 0, 1, 0, 0)
      ctx.clearRect(0, 0, canvas.width, canvas.height)
      ctx.scale(canvas.width / (camera.right - camera.left), canvas.height / (camera.top - camera.bottom))
      ctx.translate(-camera.left, camera.top)
      const planes = scene.children.filter(mesh => mesh.visible)
      planes.sort((a, b) => a.renderOrder - b.renderOrder)
      for (const mesh of planes) {
        const { x, y } = mesh.position
        const { x: w, y: h } = mesh.scale
        ctx.save()
        ctx.translate(x, -y)
        ctx.rotate(-mesh.rotation.z)
        ctx.scale(Math.cos(mesh.rotation.y), 1)
        ctx.drawImage(mesh.material.map.image, -w / 2, -h / 2, w, h)
        ctx.restore()
      }
    }
  }
}

export class Table {
  constructor(canvas, settings) {
    this.canvas = canvas
    this.settings = settings
    this.renderer = buildRenderer(canvas)
    this.effects = new Effects(canvas.parentElement)
    this.scene = new Scene()
    this.camera = new OrthographicCamera(0, 1, 0, -1, 1, 4000)
    this.camera.position.z = 2000
    this.geometry = new PlaneGeometry(1, 1)
    this.materials = new Map()
    this.slots = Array.from({ length: 13 }, () => this.plane())
    this.pieces = Array.from({ length: 52 }, () => ({
      face: this.plane(), shade: this.plane()
    }))
    this.outlines = [this.plane(), this.plane()]
    this.highlights = []
    this.poses = []
    this.motion = []
    this.frame = null
    canvas.addEventListener('webglcontextrestored', () => this.invalidate())
    this.observer = new ResizeObserver(() => this.resize())
    this.observer.observe(canvas)
    this.observer.observe(canvas.parentElement)
    this.resize()
    this.watchPixels()
  }

  // Moving to another screen can change the pixel density but not the size.
  watchPixels() {
    matchMedia('(resolution: ' + devicePixelRatio + 'dppx)').addEventListener('change', () => {
      this.resize()
      this.watchPixels()
    }, { once: true })
  }

  plane() {
    const mesh = new Mesh(this.geometry, null)
    mesh.visible = false
    this.scene.add(mesh)
    return mesh
  }

  material(key, paint) {
    if (!this.materials.has(key)) {
      const texture = new CanvasTexture(paint())
      texture.colorSpace = SRGBColorSpace
      texture.magFilter = texture.minFilter = LinearFilter
      texture.generateMipmaps = false
      const material = new MeshBasicMaterial({
        map: texture, transparent: true, depthWrite: false, depthTest: false,
      })
      this.materials.set(key, material)
    }
    return this.materials.get(key)
  }

  // Paint the artwork at the exact size of a card, so a resting card is never
  // rescaled. While a window is being resized, stretch the last artwork instead.
  fitArtwork(wait) {
    clearTimeout(this.repaint)
    const { size, tall } = this.board
    const pixels = [size, tall].map(length => Math.round(length * this.ratio))
    if (String(pixels) === String(this.pixels)) return
    if (wait && this.pixels) {
      this.repaint = setTimeout(() => {
        this.fitArtwork()
        this.placeSlots()
        this.invalidate()
      }, 120)
      return
    }
    this.pixels = pixels
    for (const material of this.materials.values()) {
      material.map.dispose()
      material.dispose()
    }
    this.materials.clear()
  }

  // The canvas fills the screen, so a held card or a spark is never cut off at the
  // bars. The cards are laid out in its parent, between the bars.
  resize() {
    // Browsers place an element on the nearest whole pixels of the screen. Match
    // those pixels one to one, up to a full 5K display.
    const edges = element => {
      const { left, top, right, bottom } = element.getBoundingClientRect()
      return [left, top, right, bottom].map(edge => Math.round(edge * devicePixelRatio))
    }
    const [x0, y0, x1, y1] = edges(this.canvas)
    const area = edges(this.canvas.parentElement)
    const view = [x0, y0, x1, y1, ...area, devicePixelRatio].join()
    if (view === this.view) return
    this.view = view
    const { maxPixels = 5120 * 2880 } = this.renderer
    const shrink = Math.min(1, Math.sqrt(maxPixels / Math.max(1, (x1 - x0) * (y1 - y0))))
    const pixels = [x1 - x0, y1 - y0].map(length => Math.max(1, Math.floor(length * shrink)))
    this.ratio = devicePixelRatio * shrink
    const whole = length => Math.floor(length * shrink) / this.ratio
    this.width = whole(area[2] - area[0])
    this.height = whole(area[3] - area[1])
    this.origin = { x: area[0] / devicePixelRatio, y: area[1] / devicePixelRatio }
    const x = whole(area[0] - x0)
    const y = whole(area[1] - y0)
    const [width, height] = pixels.map(length => length / this.ratio)
    Object.assign(this.camera, { left: -x, right: width - x, top: y, bottom: y - height })
    this.camera.updateProjectionMatrix()
    this.renderer.setSize(...pixels, false)
    this.effects.resize(this.width, this.height, { x, y, width, height })
    if (this.state) this.update(this.state, 'resize')
  }

  update(state, reason) {
    const now = performance.now()
    const prev = this.board
    this.board = layout(state, this.width, this.height, this.settings.deck, this.ratio)
    this.state = state
    this.highlights = []
    this.fitArtwork(reason === 'resize')
    const animate = this.settings.animation && reason !== 'resize' && reason !== 'instant'
    this.motion = animate ? transitions(prev, this.board, this.poses, this.motion, this.drag, reason, now) : []
    if (this.motion.length) this.effects.move(this.board, prev, this.motion, reason)
    else if (!this.settings.animation || reason === 'instant') this.effects.clear()
    this.drag = null
    this.shaking = null

    this.placeSlots()
    this.invalidate()
  }

  placeSlots() {
    const { slots, size, tall } = this.board
    for (const place of slots) {
      const mesh = this.slots[place.pile]
      const type = place.pile < FOUNDATION ? 'king' : place.pile === STOCK ? 'recycle'
        : place.pile === WASTE ? 'empty' : place.pile - FOUNDATION
      mesh.material = this.material('slot-' + type, () => slot(type, ...this.pixels))
      mesh.visible = place.top === undefined
      mesh.position.set(place.x, -place.y, 0)
      mesh.scale.set(size, tall, 1)
      mesh.renderOrder = -1
    }
  }

  dragBy(ids, dx, dy, touch) {
    this.drag ??= { ids, start: performance.now(), touch }
    this.drag.dx = dx
    this.drag.dy = dy
    if (this.settings.animation) {
      const card = this.board.cards[ids[0]]
      const w = this.board.size
      this.effects.sparkle(card.x + dx + (Math.random() < .5 ? -.5 : .5) * w, card.y + dy + w * .4, w, performance.now())
    }
    this.invalidate()
  }

  highlight(...piles) {
    this.highlights = piles
    this.invalidate()
  }

  shake(id) {
    if (!this.settings.animation) return
    this.shaking = { id, time: performance.now() }
    this.invalidate()
  }

  // Only render while the board changes. An idle table uses no animation loop.
  invalidate() {
    if (this.frame !== null) return
    this.frame = requestAnimationFrame(now => {
      this.frame = null
      this.render(now)
    })
  }

  render(now) {
    const { cards, slots, size, tall } = this.board
    const { deck, theme } = this.settings
    const back = this.material('back-' + theme, () => cardBack(theme, ...this.pixels))
    const shadow = this.material('shadow', () => effect('shadow'))
    for (const card of cards) {
      const { id } = card
      const { face, shade } = this.pieces[id]
      let motion = this.motion[id]
      if (motion && now >= motion.start + motion.duration) motion = this.motion[id] = null
      if (!motion && !card.visible) {
        this.poses[id] = null
        face.visible = shade.visible = false
        continue
      }
      let pose
      const held = this.drag?.ids.includes(id)
      if (held) {
        pose = heldPose(card, this.drag, now, size)
        if (pose.lift < 1) this.invalidate()
      } else if (motion) {
        pose = inFlight(card, motion, now, size)
        this.invalidate()
      } else pose = atRest(card)
      this.poses[id] = pose
      const { y, turn, order, lift, tilt } = pose
      let { x } = pose
      const down = turn > .5
      const flip = (down ? turn - 1 : turn) * Math.PI
      if (this.shaking?.id === id) {
        const t = (now - this.shaking.time) / 260
        if (t < 1) {
          x += Math.sin(t * 6 * Math.PI) * (1 - t) * 7
          this.invalidate()
        } else this.shaking = null
      }
      const w = size * (1 + lift * .052)
      face.visible = true
      const { small } = slots[card.pile].face
      face.material = down ? back : this.material([deck, id, small, rank(id) > 10 && hasCourts].join('-'), () => cardFace(id, deck, small, ...this.pixels))
      face.position.set(x, -y, order + lift * 30)
      face.rotation.set(0, flip, tilt)
      face.scale.set(w, w * tall / size, 1)
      face.renderOrder = order * 2 + 1
      shade.visible = true
      shade.material = shadow
      shade.position.set(x + lift * 3, -y - lift * 9, order - .5)
      shade.scale.set(w * 1.4, w * 1.8, 1)
      shade.rotation.copy(face.rotation)
      shade.renderOrder = order * 2
    }
    this.outlines.forEach((mesh, i) => {
      const pick = this.highlights[i]
      mesh.visible = pick != null
      if (!mesh.visible) return
      const item = typeof pick === 'number' ? cards[slots[pick].top] ?? slots[pick] : pick
      // Frame the whole run that moves along with a covered card.
      const end = cards[slots[item.pile].top] ?? item
      const run = Math.max(0, end.y - item.y)
      const height = Math.round(140 + 100 * run / size)
      mesh.material = this.material('glow-' + height, () => effect('glow', height))
      mesh.position.set(item.x, -item.y - run / 2, 350)
      mesh.scale.set(size * 1.43, size * 1.43 * (height + 40) / 140, 1)
      mesh.renderOrder = 700
    })
    this.renderer.render(this.scene, this.camera)
  }
}
