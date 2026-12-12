import { Vector3 } from 'three'
import { isSet, type Shot } from '../../game/screenplay'
import type { Run } from '../../game/state'
import type { Pulse } from '../../game/story'
import { clamp, Random, TAU } from '../../game/math'
import { ease, envelope } from '../motion'
import { glow, paintScenery } from './scenery'
import { type Cast, Sequence } from './sequence'

type Plane = { x: number; y: number; w: number; h: number }
type Projected = ReturnType<Sequence['draw']>
type Paint = CanvasRenderingContext2D

function flock(c: Paint, x: number, y: number, w: number, t: number) {
  c.save()
  c.lineWidth = Math.max(1, w * 0.00096)
  c.lineCap = 'round'
  c.strokeStyle = '#1d1a16c9'
  for (let i = 0; i < 7; i++) {
    const u = (t % 22) / 22
    const a = x + w * (0.76 - u * 0.94 + 0.034 * i),
      b = y + w * (0.048 * Math.sin(2.67 * u + i * 0.22) - 0.027 * Math.sin(i * 2))
    const span = w * (0.0032 + i * 0.0004)
    const up = span * Math.sin(i * 5 + t * (5 + i * 0.474))
    c.beginPath()
    c.moveTo(a - span, b - up * 0.91)
    c.quadraticCurveTo(a - span * 0.53, b - 0.28 * span, a, b)
    c.quadraticCurveTo(a + 0.41 * span, b - 0.32 * span, a + span, b - up)
    c.stroke()
  }
  c.restore()
}

function signal(t: number) {
  let beat = 0
  for (const [i, at] of [0.36, 0.66, 1.08].entries()) {
    const tail = i === 2 ? 0.48 : 0.14
    beat += envelope(t, at, at + 0.04, at + tail, at + tail + 0.087)
  }
  return beat
}

// Cues are anchored to the visible crop of the original painting. The
// artwork stays still. Everything from the beacon to the growing flock is
// drawn independently, using the same clock as the transmission.
function illustration(c: Paint, image: Shot, plane: Plane, t: number, tx: number) {
  const { x, y, w, h } = plane
  c.save()
  c.beginPath()
  c.rect(x, y, w, h)
  c.clip()
  const light = (a: number, b: number, r: number, alpha: number, ink = '#ffbb47bf') => {
    c.globalAlpha = clamp(alpha)
    glow(c, x + w * a, y + h * b, w * r, ink)
    c.globalAlpha = 1
  }
  const rhythm = signal(t) + signal(t - 3.04)
  switch (image) {
    case 'valley': {
      const lit = signal((t + 0.15) % 6.65)
      light(0.622, 0.089, 0.114, 0.45 + 0.11 * Math.sin(t * 0.67))
      light(0.616, 0.113, 0.032, lit, '#ff380acf')
      light(0.616, 0.113, 0.006, lit, '#fff4a3fc')
      flock(c, x, y + h * 0.139, w, t + 4)
      break
    }
    case 'radio':
      light(0.707, 0.699, 0.151, 0.224 + rhythm * 0.7)
      light(0.707, 0.69, 0.046, rhythm, '#ff7c21e2')
      for (let i = 0; i < 15; i++)
        light(
          0.54 + i * 0.017,
          0.684 + i * 0.001,
          0.011,
          rhythm * (0.52 + Math.sin(i - t * 19) * 0.27),
          '#ffc761af',
        )
      break
    case 'home':
      light(0.539, 0.116, 0.267, 0.172 + rhythm * 0.21)
      light(0.732, 0.673, 0.07, 0.17 + 0.11 * rhythm)
      break
    case 'market':
      light(0.157, 0.256, 0.207, 0.298 + 0.12 * Math.sin(t * 1.273))
      light(0.734, 0.57, 0.1, 0.33 * envelope(t, 2.61, 3.57, 4.18, 5.83))
      break
    case 'key':
      light(0.738, 0.231, 0.13, 0.16 + tx * 0.72)
      light(0.54, 0.162, 0.052, 0.48 + tx * 0.48)
      light(0.618, 0.444, 0.064, tx, '#fff3aadd')
      light(0.79, 0.448, 0.055, tx * 0.85)
      break
    case 'reply':
      light(0.875, 0.143, 0.175, 0.33 + 0.062 * Math.cos(t * 8) + 0.029 * Math.cos(t * 18))
      light(0.478, 0.584, 0.057, signal(t) * 0.86)
      for (let i = 0; i < 9; i++)
        light(0.111 + i * 0.022, 0.408, 0.014, 0.26 + 0.24 * Math.sin(3 * i + t), '#ffdd91da')
      break
  }
  c.restore()
}

function weather(c: Paint, image: Shot, w: number, h: number, t: number) {
  const r = new Random(942)
  const leaves =
    image === 'arrival' ||
    image === 'dusk' ||
    image === 'market' ||
    image === 'barley' ||
    image === 'receiver' ||
    image === 'home' ||
    image === 'valley'
  const scale = Math.min(h, w)
  if (leaves) {
    for (let i = 0; i < 16; i++) {
      const age = (r.next() + t * r.range(0.05, 0.107)) % 1
      const a = t * r.range(1.34, 2.65) + i * 2.15
      const size = scale * r.range(0.003, 0.014)
      const x = ((r.next() + age * 0.383) % 1) * w + size * 4 * Math.sin(a),
        y = h * (age * 1.22 - 0.128) + size * 2 * Math.sin(a * 1.43)
      c.save()
      c.translate(x, y)
      c.rotate(0.57 * Math.sin(a) + a * 0.407)
      c.scale(size, size * Math.cos(a * 0.746))
      c.fillStyle = r.choice(['#db4914', '#ffb735', '#8c3216', '#fb7021'])
      c.globalAlpha = 0.42 + 0.21 * Math.sin(a)
      c.beginPath()
      c.moveTo(-1.2, 0)
      c.lineTo(-0.56, -0.16)
      c.lineTo(-0.23, -0.81)
      c.lineTo(0.11, -0.41)
      c.lineTo(1.05, -0.12)
      c.lineTo(0.36, 0.264)
      c.lineTo(-0.03, 0.759)
      c.lineTo(-0.417, 0.316)
      c.closePath()
      c.fill()
      c.restore()
    }
  }
  if (image === 'ridge' || image === 'arrival') flock(c, 0, h * 0.13, w, t + 5.33)
  if (image === 'clinic') {
    c.strokeStyle = '#ccffff57'
    c.lineWidth = 1
    c.beginPath()
    for (let i = 0; i < 47; i++) {
      const x = r.range(0.105, 0.483) * w,
        y = (0.291 + ((r.next() + t * r.range(0.93, 1.73)) % 1) * 0.233) * h
      c.moveTo(x, y)
      c.lineTo(x - 2, y + r.range(3, 17))
    }
    c.stroke()
  }
  c.fillStyle = '#ffe39a'
  for (let i = 0; i < 46; i++) {
    const x = (r.next() + t * 0.019) % 1,
      y = (r.next() + 1 - ((t * 0.027) % 1)) % 1
    c.globalAlpha = (0.22 + 0.21 * Math.sin(i * 2.344 + t * 1.476)) * Math.sin(y * Math.PI)
    c.beginPath()
    c.arc(w * x + 11 * Math.sin(y * 17 + i), h * y, scale * r.range(0.0009, 0.0031), 0, TAU)
    c.fill()
  }
  c.globalAlpha = 1
}

function spill(c: Paint, w: number, h: number, shot: Shot, t: number, { project, light }: Projected) {
  c.save()
  c.globalCompositeOperation = 'screen'
  if (shot === 'signal') {
    const { x, y } = new Vector3(-0.33, 1.63, 1.004).applyMatrix4(project)
    c.globalAlpha = light
    glow(c, x, y, 0.245 * h, '#ff8320c4')
    glow(c, x, y, 0.084 * h, '#ffcc57e1')
    glow(c, w * 0.59, h * 0.46, 0.52 * h, '#ff9a1936')
  } else if (shot === 'clinic') {
    glow(c, w * 0.31, h * 0.33, h * 0.574, '#639a9c52')
  } else {
    const x = w * (shot === 'ridge' ? 0.313 : 0.36)
    glow(c, x, 0.286 * h, h * 0.47, '#ffad5b54')
    const rays = c.createLinearGradient(x, 0.186 * h, x + 0.161 * h, 0.799 * h)
    rays.addColorStop(0, '#ffc07112')
    rays.addColorStop(1, '#ffa95100')
    c.fillStyle = rays
    for (let j = 0; j < 9; j++) {
      const d = h * (0.061 + 0.193 * j + 0.041 * Math.cos(t * 0.427 + j))
      c.beginPath()
      c.moveTo(x, h * 0.182)
      c.lineTo(x - d * 0.32, h)
      c.lineTo(x - d * 0.32 + 0.134 * h, h)
      c.closePath()
      c.fill()
    }
  }
  c.restore()
}

export function castOf({ player, keeper, dog }: Run): Cast {
  return { jacket: player.jacket, bag: player.bag, dog: dog.mode !== 'stray', lamps: keeper.lit.length }
}
export class Film {
  private sequence?: Sequence
  private last = -Infinity
  private plane?: Plane
  private previousWidth = 0
  private previousHeight = 0
  private next = 0
  private quality = 1
  private slowFrames = 0
  private tx?: { start: number; duration: number }
  private art: HTMLElement | null
  private back: HTMLCanvasElement
  private actor: HTMLCanvasElement
  private effects: Paint
  constructor(
    private image: Shot,
    root: HTMLElement,
    private cast: Cast,
  ) {
    this.art = root.querySelector('.shot-' + image)
    this.back = root.querySelector('.film-back')!
    this.actor = root.querySelector('.film-actor')!
    this.effects = root.querySelector<HTMLCanvasElement>('.film-air')!.getContext('2d')!
    this.actor.hidden = this.back.hidden = !isSet(image)
    if (isSet(image)) this.sequence = new Sequence(image, cast, this.actor)
  }
  pulse(t: number, pulse: Pulse) {
    this.tx = { start: t, duration: pulse === 'long' ? 0.48 : 0.14 }
    this.last = -Infinity
  }
  draw(t: number, still: boolean) {
    const { image, art, effects: c, sequence } = this
    const vw = innerWidth,
      vh = innerHeight
    if (vw !== this.previousWidth || vh !== this.previousHeight) {
      this.previousWidth = vw
      this.previousHeight = vh
      const scale = Math.min(devicePixelRatio, Math.sqrt((sequence ? 720000 : 960000) / (vw * vh)), 1.65)
      const w = Math.round(vw * scale),
        h = Math.round(vh * scale)
      c.canvas.width = w
      c.canvas.height = h
      if (isSet(image)) paintScenery(this.back, w, h, image, this.cast.lamps)
      else if (art) {
        const style = getComputedStyle(art)
        const view = art.getBoundingClientRect()
        const k = Math.max(view.width / 1672, view.height / 941) * scale
        this.plane = {
          w: 1672 * k,
          h: 941 * k,
          x: ((view.width * scale - 1672 * k) * parseFloat(style.backgroundPositionX)) / 100,
          y: ((view.height * scale - 941 * k) * parseFloat(style.backgroundPositionY)) / 100,
        }
      }
      this.last = -Infinity
    }
    const { width: w, height: h } = c.canvas
    if (still && this.last !== -Infinity) return
    if (this.last === -Infinity || t < this.last) this.next = t
    if (t < this.next - 0.001) return
    // Keep the 30 Hz cadence on 60, 90 and 120 Hz panels. A long draw
    // already used the frame budget, so never wait an extra frame for it.
    this.next = Math.max(this.next + 1 / 30, t + 1 / 60)
    this.last = t
    c.clearRect(0, 0, w, h)
    if (sequence) {
      const start = performance.now()
      const scale = still ? 1 : this.quality
      const iw = Math.max(1, Math.round(w * scale)),
        ih = Math.max(1, Math.round(h * scale))
      const frame = sequence.draw(t, iw, ih)
      c.save()
      c.scale(w / iw, h / ih)
      spill(c, iw, ih, image, t, frame)
      c.restore()
      // Ignore isolated stalls (first frame, garbage collection, resizing).
      // Only the expensive articulated layer changes, for this shot alone.
      const cost = performance.now() - start
      if (!still && this.quality > 0.65 && iw * ih > 215000) {
        this.slowFrames = Math.max(0, this.slowFrames + (cost > 26 ? 1 : -1))
        if (this.slowFrames >= 6) {
          this.quality = Math.max(0.64, this.quality * 0.8)
          this.slowFrames = 0
        }
      }
    } else if (!still && this.plane) {
      const tx = this.tx ? ease(this.tx.duration + 0.12, this.tx.duration, t - this.tx.start) : 0
      illustration(c, image, this.plane, t, tx)
    }
    if (!still) weather(c, image, w, h, t)
  }
  dispose() {
    this.sequence?.dispose()
  }
}
