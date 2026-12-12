import type { Canvas } from './atlas'
import type { Geo, V } from './geometry'
import { Random, TAU } from '../game/math'

// Eight cutouts share the unused bottom row of the scenery atlas. Colours
// come from the branch mesh, so the same shapes work from green to russet.
const span = 128
const uv = Array.from({ length: 8 }, (_, i) => {
  const x = (span * i + 2) / 2048,
    end = x + (span - 4) / 2048
  return [
    [x, 2 / 2048],
    [end, 2 / 2048],
    [end, (span - 2) / 2048],
    [x, (span - 2) / 2048],
  ]
})
const grey = (v: number) => `rgb(${v},${v},${v})`
function twig(c: Canvas, x: number, y: number, u: number, v: number, stroke: number, value: number) {
  c.strokeStyle = grey(value)
  c.lineWidth = stroke
  c.beginPath()
  c.moveTo(x, y)
  c.lineTo(u, v)
  c.stroke()
}
function broadleaf(c: Canvas, rng: Random, slot: number) {
  const spray = slot >= 4
  const count = spray ? 9 : 18
  const lobes = slot % 2 === 0
  const paths = []
  for (let j = 0; j < count; j++) {
    const t = j / (count - 1)
    const a = j * 2.4 + rng.range(-0.4, 0.4)
    const dist = rng.range(22, 45)
    const x = spray ? 64 + (j % 2 ? -1 : 1) * (1 - t * t) * rng.range(25, 41) : 64 + Math.cos(a) * dist
    const y = spray ? 86 - 64 * t : 64 + Math.sin(a) * dist * 0.92
    const bottom = spray ? Math.min(117, y + 27) : 82
    paths.push({ x, y, bottom })
    twig(c, 64, bottom, x, y, 1.7, 112)
  }
  if (spray) twig(c, 64, 118, 64, 20, 2.2, 95)
  // Short strokes of light on one side of the central vein help leaves read
  // in both overhead sunlight and side-lit areas of the crown.
  const blade = (x: number, y: number, angle: number, r: number, v: number) => {
    const dx = Math.cos(angle) * r,
      dy = Math.sin(angle) * r
    const w = rng.range(0.29, 0.54)
    function point(u: number, l: number) {
      c.lineTo(x + dx * u - dy * l * w, y + dy * u + dx * l * w)
    }
    c.beginPath()
    c.moveTo(x - dx * 0.79, y - dy * 0.79)
    point(-0.36, 0.88)
    if (lobes) {
      point(0.14, 1.27)
      point(0.12, 0.54)
    }
    point(0.56, 0.67)
    point(1.21, 0)
    point(0.36, -0.53)
    if (lobes) {
      point(0.29, -1.11)
      point(-0.05, -0.62)
    }
    point(-0.3, -1)
    c.closePath()
    c.fillStyle = grey(v)
    c.fill()
    c.beginPath()
    point(-0.53, 0.04)
    point(-0.22, 0.72)
    point(0.77, 0.03)
    c.fillStyle = grey(Math.min(255, v + 27))
    c.fill()
  }
  for (const { x, y, bottom } of paths) {
    const size = rng.range(6.2, 9.4)
    const axis = Math.atan2(y - bottom, x - 64)
    const light = rng.range(136, 188) - 0.21 * (y - 65)
    const n = spray ? 14 : 20
    for (let i = 0; i < n; i++) {
      const angle = rng.next() * TAU
      const r = rng.range(1.4, 16)
      const t = i < 5 ? i * 0.18 : 0.94
      const cx = 64 + (x - 64) * t + Math.cos(angle) * r
      const cy = bottom + (y - bottom) * t + Math.sin(angle) * r
      blade(
        cx,
        cy,
        angle * 0.8 + axis * 0.2,
        size * rng.range(0.62, 1.16),
        light + (64 * i) / n + rng.range(-27, 23),
      )
    }
  }
}

function fir(c: Canvas, rng: Random) {
  twig(c, 64, 121, 64, 10, 2.8, 111)
  for (let j = 0; j < 14; j++) {
    const f = j / 14,
      y = 111 - 93 * f
    const half = (50 - 33 * f) * rng.range(0.78, 1.17)
    for (const side of [-1, 1]) {
      const dx = side * half,
        dy = -rng.range(13, 32)
      const value = rng.range(114, 185) + f * 45
      twig(c, 64, y, 64 + dx, y + dy, 2.5, 133)
      for (let n = 0; n < 12; n++) {
        const u = n / 12,
          xx = 64 + dx * u,
          yy = y + dy * u
        const vx = side * rng.range(0.2, 9),
          vy = -rng.range(4, 13)
        for (let k = 0; k < 5; k++) {
          const t = rng.range(-6, 6)
          twig(c, xx, yy, xx + vx + t, yy + vy + t * 0.18, rng.range(1, 2.8), value + rng.range(-17, 48))
        }
      }
    }
  }
}
export function paintFoliage(c: Canvas) {
  const rng = new Random(815016)
  for (let i = 0; i < uv.length; i++) {
    c.save()
    c.translate(i * span, 2048 - span)
    c.clearRect(0, 0, span, span)
    c.beginPath()
    c.rect(4, 4, span - 8, span - 8)
    c.clip()
    if (i < 6) broadleaf(c, rng, i)
    else fir(c, rng)
    c.restore()
  }
}

// Local x spans the bough. The growth axis runs radially from base to tip.
// Keep the normal upwards even on drooping boughs, and vary the bank to
// avoid flat rings when a group is lit from the side.
export function sprig(
  g: Geo,
  base: V,
  azimuth: number,
  tilt: number,
  bank: number,
  width: number,
  length: number,
  colour: number,
  slot: number,
) {
  const dx = Math.cos(azimuth),
    dz = Math.sin(azimuth)
  const half = width * 0.5
  const px = -dz * half,
    pz = dx * half,
    py = half * bank
  const [x, y, z] = base
  const tx = x + Math.cos(tilt) * dx * length
  const tz = z + Math.cos(tilt) * dz * length
  const ty = y + Math.sin(tilt) * length
  g.quad(
    [x - px, y - py, z - pz],
    [x + px, y + py, z + pz],
    [tx + px, ty + py, tz + pz],
    [tx - px, ty - py, tz - pz],
    colour,
    0.6,
    1.28,
    uv[slot],
  )
}
