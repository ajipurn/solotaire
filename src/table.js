import {
  CanvasTexture, LinearFilter, Mesh, MeshBasicMaterial, OrthographicCamera, PlaneGeometry,
  Scene, SRGBColorSpace, WebGLRenderer,
} from 'three'
import { cardBack, cardFace, cardStrip, effect, slot } from './art.js'
import { atRest, heldPose, inFlight, transitions } from './motion.js'
import { Effects } from './effects.js'
import { layout } from './layout.js'
import { FOUNDATION, STOCK, WASTE } from './game.js'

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
    setPixelRatio(ratio) { this.ratio = ratio },
    setSize(w, h) {
      canvas.width = w * this.ratio
      canvas.height = h * this.ratio
      ctx.scale(this.ratio, this.ratio)
      ctx.imageSmoothingQuality = 'high'
    },
    render(scene) {
      ctx.clearRect(0, 0, canvas.width, canvas.height)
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
    this.resize()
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

  resize() {
    const { clientWidth: width, clientHeight: height } = this.canvas
    if (width === this.camera.right && -height === this.camera.bottom) return
    this.camera.right = width
    this.camera.bottom = -height
    this.camera.updateProjectionMatrix()
    this.renderer.setPixelRatio(Math.max(1, Math.min(2, Math.sqrt(3200000 / (width * height)))))
    this.renderer.setSize(width, height, false)
    this.effects.resize(width, height)
    if (this.state) this.update(this.state, 'resize')
  }

  update(state, reason) {
    const now = performance.now()
    const prev = this.board
    this.board = layout(state, this.canvas.clientWidth, this.canvas.clientHeight)
    this.state = state
    this.highlights = []
    const { slots, size } = this.board
    const animate = this.settings.animation && reason !== 'resize' && reason !== 'instant'
    this.motion = animate ? transitions(prev, this.board, this.poses, this.motion, this.drag, reason, now) : []
    if (this.motion.length) this.effects.move(this.board, prev, this.motion, reason)
    else if (!this.settings.animation || reason === 'instant') this.effects.clear()
    this.drag = null
    this.shaking = null

    for (const place of slots) {
      const mesh = this.slots[place.pile]
      const type = place.pile < FOUNDATION ? 'king' : place.pile === STOCK ? 'recycle'
        : place.pile === WASTE ? 'empty' : place.pile - FOUNDATION
      mesh.material = this.material('slot-' + type, () => slot(type))
      mesh.visible = place.top === undefined
      mesh.position.set(place.x, -place.y, 0)
      mesh.scale.set(size, size * 1.4, 1)
      mesh.renderOrder = -1
    }
    this.invalidate()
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
    const { cards, slots, size } = this.board
    const theme = this.settings.theme
    const back = this.material('back-' + theme, () => cardBack(theme))
    const shadow = this.material('shadow', () => effect('shadow'))
    const glow = this.material('glow', () => effect('glow'))
    // A face can depend on a card later in the draw list, even on its landing frame.
    this.motion.forEach((move, id) => {
      if (move && now >= move.start + move.duration) this.motion[id] = null
    })
    for (const card of cards) {
      const { id } = card
      const { face, shade } = this.pieces[id]
      const motion = this.motion[id]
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
      const above = card.above
      const stacked = above !== undefined &&
        (held || !this.drag?.ids.includes(above)) &&
        (motion?.travel || !this.motion[above]?.travel)
      const { small } = slots[card.pile].face
      face.material = down ? back : stacked
        ? this.material('strip-' + id + '-' + small, () => cardStrip(id, small))
        : this.material(id + '-' + small, () => cardFace(id, small))
      face.position.set(x, -y, order + lift * 30)
      face.rotation.set(0, flip, tilt)
      face.scale.set(w, w * 1.4, 1)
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
      mesh.material = glow
      mesh.position.set(item.x, -item.y, 350)
      mesh.scale.set(size * 1.43, size * 1.84, 1)
      mesh.renderOrder = 700
    })
    this.renderer.render(this.scene, this.camera)
  }
}
