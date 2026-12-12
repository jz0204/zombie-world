import * as T from 'three'
import { Random, TAU, seedAt, type Point } from '../game/math'
import { lake, SHORE, roads, roadDist, dryLand, type World, type Road, type PropType } from '../game/world'
import { Geo } from './geometry'
import { board, texture, type Canvas } from './atlas'

export const TILE = 24
const rate = 48
const horizontal = roads.filter((r) => r.horizontal),
  vertical = roads.filter((r) => !r.horizontal)
function stroke(c: Canvas, x: number, z: number, x2: number, z2: number, width: number, col: string) {
  c.beginPath()
  c.moveTo(x, z)
  c.lineTo(x2, z2)
  c.strokeStyle = col
  c.lineWidth = width
  c.stroke()
}
function spot(
  c: Canvas,
  x: number,
  z: number,
  w: number,
  h: number,
  center: string,
  edge = '#100a0200',
  rot = 0,
) {
  c.save()
  c.translate(x, z)
  c.rotate(rot)
  c.scale(w, h)
  const g = c.createRadialGradient(0, 0, 0.05, 0, 0, 1)
  g.addColorStop(0, center)
  g.addColorStop(
    0.52,
    center.slice(0, 7) +
      Math.round(parseInt(center.slice(7), 16) * 0.45)
        .toString(16)
        .padStart(2, '0'),
  )
  g.addColorStop(1, edge)
  c.fillStyle = g
  c.fillRect(-1, -1, 2, 2)
  c.restore()
}
function noise(rng: Random, r: number, g: number, b: number, strength: number) {
  const c = board(512),
    pixels = c.createImageData(512, 512)
  const values = new Float32Array(512 * 512)
  // Tileable octaves, with most of the variation at the scale of individual stones.
  for (let s = 1; s <= 128; s *= 2) {
    const dim = 512 / s
    const v = Float32Array.from({ length: dim * dim }, () => rng.range(-1, 1))
    for (let z = 0, k = 0; z < 512; z++)
      for (let x = 0; x < 512; x++, k++) {
        const a = Math.floor(z / s),
          t = z / s - a,
          b = Math.floor(x / s),
          u = x / s - b
        const h = (b + 1) % dim,
          top = a * dim,
          bot = ((a + 1) % dim) * dim
        values[k] +=
          ((1 - u) * (v[top + b] * (1 - t) + v[bot + b] * t) + u * (v[top + h] * (1 - t) + v[bot + h] * t)) *
          (s === 1 ? 0.97 : s < 32 ? 0.38 : 0.55)
      }
  }
  for (let i = 0; i < values.length; i++) {
    const n = values[i] * strength
    pixels.data.set([r + n, g + n, b + n * 0.86, 255], i * 4)
  }
  c.putImageData(pixels, 0, 0)
  return c.canvas
}
function crack(c: Canvas, rng: Random, x: number, z: number, dir: number, segments: number, thin = false) {
  const width = thin ? 0.016 : rng.range(0.026, 0.068)
  for (let i = 0; i < segments; i++) {
    const l = rng.range(0.06, 0.31),
      a = dir + rng.range(-0.96, 0.96)
    const x1 = x + Math.cos(a) * l,
      z1 = z + Math.sin(a) * l
    stroke(c, x + 0.017, z + 0.03, x1 + 0.017, z1 + 0.03, width * 1.3, '#d9bc8b4d')
    stroke(c, x, z, x1, z1, width, '#241e1aaf')
    if (!thin && rng.chance(0.28))
      crack(c, rng, x, z, dir + rng.choice([-1, 1]) * rng.range(0.6, 1.55), rng.range(2, 8), true)
    x = x1
    z = z1
  }
}
const stains: [number, number, number][] = [
  [3.13, -0.56, 0.83],
  [-5.9, 0.64, 0.51],
  [-8.3, 0.37, 0.86],
  [9.3, 4.1, 0.66],
  [-2.88, -4.66, 0.46],
  [-0.94, 4.24, 0.37],
]
function splatter(c: Canvas, x: number, z: number, size: number) {
  const rng = new Random(seedAt(x, z))
  c.save()
  c.translate(x, z)
  c.rotate(rng.range(-1, 1))
  c.scale(size, size * 0.78)
  for (let i = 0; i < 130; i++) {
    const a = rng.next() * TAU,
      d = 0.06 + rng.next() ** 2 * 1.29,
      r = rng.range(0.014, 0.115) / (d * 2 + 0.55)
    c.fillStyle = rng.choice(['#591814ce', '#53120c95', '#58140fca', '#491511ba'])
    c.beginPath()
    c.ellipse(Math.cos(a) * d, Math.sin(a) * d, r * 1.32, r, a, 0, TAU)
    c.fill()
  }
  c.restore()
}
function manhole(c: Canvas, x: number, z: number) {
  c.save()
  c.translate(x, z)
  c.fillStyle = '#342f29'
  c.beginPath()
  c.arc(0, 0, 0.49, 0, TAU)
  c.fill()
  c.fillStyle = '#685f50'
  c.beginPath()
  c.arc(0, 0, 0.434, 0, TAU)
  c.fill()
  c.rotate(0.7)
  for (let j = -4; j <= 4; j++) {
    const w = Math.sqrt(0.16 - (0.086 * j) ** 2)
    stroke(c, -w, j * 0.086, w, j * 0.086, 0.034, '#39352e')
    stroke(c, j * 0.086, -w, j * 0.086, w, 0.02, '#403931')
  }
  c.restore()
}
function waterline(c: Canvas, cx: number, cz: number, rng: Random) {
  // Render ripples and wet sand on both sides of the island, in world space.
  const shore = (x: number, z: number, r: number, outside: boolean) => {
    if (outside ? Math.hypot(cx - x, cz - z) < r - 21 : Math.hypot(cx - x, cz - z) > r + 20) return
    c.save()
    c.beginPath()
    if (outside) c.rect(cx - 13, cz - 13, 26, 26)
    c.moveTo(x + r, z)
    c.arc(x, z, r, 0, TAU, outside)
    c.clip('evenodd')
    const water = c.createRadialGradient(x, z, outside ? r : r - 12, x, z, outside ? r + 12 : r)
    water.addColorStop(outside ? 0 : 1, '#78a393')
    water.addColorStop(outside ? 0.35 : 0.65, '#487c7b')
    water.addColorStop(outside ? 1 : 0, '#2c5360')
    c.fillStyle = water
    c.fillRect(cx - 13, cz - 13, 26, 26)
    for (let j = 0; j < 530; j++) {
      const u = cx + rng.range(-12, 12),
        v = cz + rng.range(-12, 12),
        len = rng.range(0.071, 0.89)
      stroke(
        c,
        u,
        v,
        u + len,
        v + len * 0.59,
        rng.range(0.009, 0.062),
        rng.choice(['#9dc6b336', '#fffeec37', '#d7ede425', '#24475336']),
      )
    }
    c.restore()
    // The shore is a continuous line, with the same pebbles on neighbouring tiles.
    const rocks = new Random(r * 738)
    for (let j = 0; j < r * 18; j++) {
      const theta = (TAU * j) / (r * 18)
      const d = r + rocks.range(-0.35, 1.31) * (outside ? -1 : 1),
        u = x + d * Math.cos(theta),
        v = z + d * Math.sin(theta)
      const size = rocks.range(0.09, 0.43),
        col = rocks.choice(['#8d856681', '#bcb083a2', '#f6e4b580', '#504e4057'])
      if (Math.abs(u - cx) > 13 || Math.abs(v - cz) > 13) continue
      spot(c, u, v, size * 2.6, size * 2, '#dabe81bc')
      c.fillStyle = col
      c.beginPath()
      c.ellipse(u, v, size, 0.46 * size, theta, 0, TAU)
      c.fill()
      if (j % 3) {
        const rad = r + (outside ? 0.6 : -0.6) + Math.sin(theta * 22) * 0.18
        c.beginPath()
        c.arc(x, z, rad, theta, theta + 0.33 / r)
        c.strokeStyle = j % 4 ? '#f9f6cf5c' : '#fffcde2c'
        c.lineWidth = 0.065
        c.stroke()
      }
    }
  }
  shore(0, 0, SHORE, true)
  shore(lake.x, lake.z, 26, false)
}

type Surface = HTMLCanvasElement
const ao: Partial<Record<PropType, [number, number, number]>> = {
  car: [3.7, 1.64, 0.94],
  truck: [3.6, 1.71, 0.95],
  van: [4, 1.7, 0.94],
  tree: [2.5, 2.5, 0.61],
  pine: [2, 2, 0.67],
  bush: [1.6, 1.45, 0.68],
  bin: [1.53, 1.07, 0.92],
  log: [1.65, 1.08, 0.84],
  crate: [1.38, 0.97, 0.89],
  rock: [1.27, 1, 0.75],
  vending: [1.15, 1, 0.9],
  fence: [1, 0.55, 0.79],
  rail: [1, 0.5, 0.82],
  bench: [1.6, 0.81, 0.77],
  barrier: [1.7, 0.7, 0.7],
  trash: [1, 0.81, 0.82],
  cone: [0.53, 0.5, 0.78],
  lamp: [0.74, 0.71, 0.81],
  pole: [0.79, 0.78, 0.72],
  tank: [2.5, 2.5, 0.9],
  well: [1.6, 1.65, 0.84],
}
export class GroundPainter {
  private asphalt: Surface
  private grass: Surface
  private concrete: Surface
  constructor(private world: World) {
    const rng = new Random(2379)
    this.asphalt = noise(rng, 90, 88, 82, 15)
    this.concrete = noise(rng, 168, 157, 136, 13)
    this.grass = noise(rng, 116, 120, 65, 20)
  }
  private fill(c: Canvas, img: Surface, x: number, z: number, w: number, h: number) {
    const p = c.createPattern(img, 'repeat')!
    p.setTransform(new DOMMatrix().scale(12 / 512))
    c.fillStyle = p
    c.fillRect(x, z, w, h)
  }
  private road(c: Canvas, r: Road, mid: number, sidewalk: boolean) {
    const start = Math.max(r.from, Math.floor((mid - TILE / 2 - 2) / 2) * 2)
    const end = Math.min(r.to, mid + TILE / 2 + 2)
    if (end <= start) return
    c.save()
    if (!r.horizontal) c.transform(0, 1, 1, 0, r.center, 0)
    else c.translate(0, r.center)
    const w = r.width / 2
    if (sidewalk) {
      this.fill(c, this.concrete, start, -w - 2.25, end - start, w * 2 + 4.5)
      for (const side of [-1, 1]) {
        const m = w * side
        for (let i = start; i < end; i += 2) {
          const rng = new Random(seedAt(r.center, i + side))
          c.fillStyle = rng.choice(['#4f3f2727', '#cdb99526', '#b9b39921', '#ede3bf17'])
          c.fillRect(i, m, 2, 2.22 * side)
          stroke(c, i, m, i, m + 2.25 * side, 0.038, '#4a433795')
          stroke(c, i + 0.04, m, i + 0.04, m + 2.25 * side, 0.034, '#e9e2c393')
          if (rng.chance(0.28)) crack(c, rng, i, m + side * rng.range(0.3, 1.46), 0, 7, true)
        }
        stroke(c, start, m + 0.27 * side, end, m + 0.27 * side, 0.046, '#3b3b2dac')
        stroke(c, start, m + 0.22 * side, end, m + 0.22 * side, 0.057, '#f2ecc889')
        stroke(c, start, m + 2.24 * side, end, m + 2.24 * side, 0.08, '#302b19a3')
      }
    } else {
      this.fill(c, this.asphalt, start, -w, end - start, r.width)
      for (const side of [-1, 1]) {
        const m = w * side
        stroke(c, start, m - 0.07 * side, end, m - 0.07 * side, 0.14, '#2c292698')
        stroke(c, start, m - 0.31 * side, end, m - 0.31 * side, 0.45, '#57453144')
        stroke(c, start, m - 0.55 * side, end, m - 0.55 * side, 0.097, '#e7ddbec4')
        stroke(c, start, m * 0.4, end, m * 0.4, 0.61, '#392d251e')
        stroke(c, start, m * 0.71, end, m * 0.71, 0.58, '#30251a1f')
        stroke(c, start, side * 0.163, end, side * 0.163, 0.131, '#e9a736e3')
      }
      for (let i = start; i < end; i += 2) {
        const rng = new Random(seedAt(i, r.center))
        for (let j = 0; j < 125; j++) {
          const x = i + rng.next() * 2,
            z = rng.choice([
              rng.range(-0.28, 0.28),
              rng.choice([-1, 1]) * (w - 0.55 + rng.range(-0.095, 0.095)),
            ])
          c.fillStyle = rng.choice(['#493d30b0', '#6f655bc1', '#6458489f'])
          c.fillRect(x, z, rng.range(0.022, 0.124), rng.range(0.02, 0.065))
        }
        if (rng.chance(0.54)) crack(c, rng, i, rng.range(-w, w), rng.range(-2.1, 2.1), rng.range(5, 25))
        if (i % 18 === 0) manhole(c, i, 2.35)
        if (rng.chance(0.16)) splatter(c, i, rng.range(-3, 3), rng.range(0.23, 0.72))
        const m = (w - 0.29) * rng.choice([1, -1])
        if (i % 10 === 0) {
          c.fillStyle = '#312f27'
          c.fillRect(i, m - 0.18, 0.75, 0.36)
          for (let x = 0; x < 8; x++)
            stroke(c, i + x * 0.09, m - 0.18, i + x * 0.09, m + 0.18, 0.035, '#746958')
        }
        if (rng.chance(0.17)) {
          c.save()
          c.translate(i, rng.range(-1.7, 1.7))
          c.rotate(rng.range(-1, 1))
          for (const b of [-0.77, 0.77]) {
            for (let q = 0; q < 3; q++) stroke(c, -2, b + q * 0.085, 2, b + q * 0.085, 0.074, '#1c161453')
          }
          c.restore()
        }
      }
    }
    c.restore()
  }
  private junction(c: Canvas, x: number, z: number) {
    c.save()
    c.translate(x, z)
    const rng = new Random(seedAt(x, z))
    this.fill(c, this.asphalt, -4.3, -4.8, 8.6, 9.6)
    for (let i = 0; i < 4; i++) {
      const l = i % 2 ? 4.8 : 4.3,
        hw = i % 2 ? 4.3 : 4.8
      this.fill(c, this.asphalt, l - 0.12, -hw, 2.5, hw * 2)
      if (i % 2 === 0 || rng.chance(0.5)) {
        for (let j = -4; j <= 4; j++) {
          c.fillStyle = '#e5dfc7ab'
          c.fillRect(l + 0.19, ((hw - 0.89) * j) / 4 - 0.25, 1.62, 0.49)
          for (let k = 0; k < 54; k++) {
            c.fillStyle = rng.choice(['#574d43a6', '#645e5390', '#544c4090'])
            c.fillRect(
              l + 0.13 + rng.next() * 1.6,
              ((hw - 0.89) * j) / 4 + rng.range(-0.27, 0.22),
              rng.range(0.02, 0.21),
              rng.range(0.02, 0.08),
            )
          }
        }
        stroke(c, l + 2.19, 0, l + 2.19, -hw + 0.54, 0.19, '#f2eacbc9')
      }
      crack(c, rng, l, -1.5, 1.8, 17)
      c.rotate(Math.PI / 2)
    }
    c.restore()
  }
  make(cx: number, cz: number) {
    const c = board(TILE * rate)
    c.scale(rate, rate)
    c.translate(TILE / 2 - cx, TILE / 2 - cz)
    const minX = cx - TILE / 2,
      minZ = cz - TILE / 2
    this.fill(c, this.grass, minX, minZ, TILE, TILE)
    const center = { x: cx, z: cz }
    const rng = new Random(seedAt(cx, cz))
    const near = (x: number, z: number, pad = 2) =>
      Math.abs(x - cx) < TILE / 2 + pad && Math.abs(z - cz) < TILE / 2 + pad
    const localRoads = roads.filter((r) => Math.abs(r.center - (r.horizontal ? cz : cx)) < TILE * 0.5 + 8)
    for (let j = 0; j < 110; j++) {
      spot(
        c,
        minX + rng.next() * TILE,
        minZ + rng.next() * TILE,
        rng.range(0.4, 3.1),
        rng.range(0.38, 2.3),
        rng.choice(['#ecd2857e', '#5a4e27a1', '#77603e87', '#383a1966']),
      )
    }
    for (const sidewalk of [true, false])
      for (const r of localRoads) this.road(c, r, r.horizontal ? cx : cz, sidewalk)
    for (const h of horizontal)
      for (const v of vertical)
        if (
          near(v.center, h.center, 8) &&
          v.center > h.from &&
          v.center < h.to &&
          h.center > v.from &&
          h.center < v.to
        )
          this.junction(c, v.center, h.center)
    for (const b of this.world.buildings) {
      if (!near(b.x, b.z, 12)) continue
      const front = b.z + b.d * b.dir * 0.5,
        door = b.x + b.door * b.dir
      this.fill(c, this.concrete, door - 1.28, front, 2.56, b.dir * 2.8)
      for (let k = 1; k < 4; k++)
        stroke(
          c,
          door - 1.26,
          front + k * b.dir * 0.88,
          door + 1.26,
          front + k * b.dir * 0.88,
          0.028,
          '#443c348a',
        )
      for (let j = 0; j < 4; j++) {
        c.fillStyle = '#251c1555'
        const d = j * 0.15
        c.fillRect(b.x - b.w / 2 - d, b.z - b.d / 2 - d, b.w + 2 * d, b.d + 2 * d)
      }
    }
    for (let j = 0; j < 110; j++) {
      const x = minX + rng.next() * TILE,
        z = minZ + rng.next() * TILE
      spot(
        c,
        x,
        z,
        rng.range(0.07, 1.36),
        rng.range(0.11, 0.85),
        rng.choice(['#3021116f', '#b6946360', '#5e452b88', '#3025168b']),
      )
    }
    if (near(30, -119, 8)) {
      this.fill(c, this.concrete, 25.7, -123.3, 11.6, 9.1)
      for (let i = 0; i < 5; i++) stroke(c, 25.7 + i * 2.4, -123.3, 25.7 + i * 2.4, -114.2, 0.04, '#625844bb')
      for (let j = 0; j < 4; j++) stroke(c, 25.7, -123.3 + j * 2.4, 37.3, -123.3 + j * 2.4, 0.04, '#625844bb')
      for (let j = 0; j < 19; j++) {
        const color = j % 2 === 0 ? '#e4a93e' : '#423a2f'
        stroke(c, 26 + j * 0.59, -115.02, 26.4 + j * 0.59, -114.4, 0.436, color)
      }
      const cable = new Random(2994)
      for (let i = 0; i < 16; i++) crack(c, cable, 34, -118, cable.next() * 6.28, 16)
      stroke(c, 35, -120, 31, -121, 0.087, '#25221f')
      stroke(c, 31, -121, 30, -117, 0.087, '#25221f')
    }
    const props = this.world.features.nearby(center, TILE / 2 + 8)
    for (const prop of props) {
      const { x, z, type, size, yaw, length, room } = prop
      if (room) continue
      const o = ao[type]
      if (o) {
        c.globalAlpha = o[2]
        spot(
          c,
          x,
          z,
          length && type !== 'pole' ? length * 0.87 : o[0] * size,
          o[1] * size,
          '#140f0afb',
          '#19130d00',
          -yaw,
        )
        c.globalAlpha = 1
      }
      if (type === 'tree' || type === 'bush') {
        const r = new Random(seedAt(x, z))
        for (let j = 0; j < 250; j++) {
          const a = r.next() * TAU,
            d = r.range(0.21, 4.31)
          c.fillStyle = r.choice(['#985b1dce', '#f9ba43e1', '#83451acc', '#d18a35cc', '#765c19ce'])
          c.fillRect(x + Math.cos(a) * d, z + Math.sin(a) * d, r.range(0.045, 0.16), r.range(0.04, 0.135))
        }
      }
    }
    for (let j = 0; j < 2200; j++) {
      const x = rng.next() * TILE + minX,
        z = rng.next() * TILE + minZ,
        rd = roadDist(x, z)
      if (rd < -0.75 && rng.chance(0.79)) continue
      const size = rng.range(0.025, 0.115)
      c.fillStyle = rng.choice(['#37261880', '#eac77d86', '#34291761', '#a5681ca8', '#322215a5'])
      c.fillRect(x, z, size, size * rng.range(0.4, 1.3))
    }
    for (const [x, z, size] of stains) if (near(x, z)) splatter(c, x, z, size)
    waterline(c, cx, cz, rng)
    const mat = new T.MeshLambertMaterial({ map: texture(c), alphaTest: 0.5 })
    const plane = new T.Mesh(new T.PlaneGeometry(TILE + 0.008, TILE + 0.008), mat)
    plane.rotation.x = -Math.PI / 2
    plane.position.set(cx, 0, cz)
    plane.receiveShadow = true
    return plane
  }
}

export function detail(world: World, p: Point) {
  const g = new Geo(),
    rng = new Random(seedAt(p.x, p.z))
  const nearPier = world.piers.some((pier) => Math.hypot(pier.x - p.x, pier.z - p.z) < 16)
  const leafColors = [0x986021, 0xd98129, 0xc67827, 0xdb9d3c, 0x773619, 0xd7b039, 0x70512b]
  const greens = [0x757c37, 0x909042, 0xac9e55, 0x898637, 0x657330, 0x545e28, 0xa5a441]
  for (let i = 0; i < 1250; i++) {
    const x = p.x + rng.range(-6, 6),
      z = p.z + rng.range(-6, 6),
      d = roadDist(x, z)
    if (!dryLand(x, z) || world.room({ x, z }, 0.03) || (x > 25.7 && x < 37.3 && z > -123.3 && z < -114.2))
      continue
    if (nearPier && world.onPier({ x, z }, 0.51)) continue
    const beach = Math.hypot(x, z) > SHORE - 1.73 || Math.hypot(x - lake.x, z - lake.z) < 27.73
    if (beach && rng.chance(0.32)) {
      g.orb(x, 0.042, z, 0.216, 0.153, 0.186, rng.choice([0x91866a, 0xb0a07d, 0x5b5849]), 1)
      continue
    }
    if (d > 2.19 || (d > -0.18 && d < 0.12 && rng.chance(0.41))) {
      const h = rng.range(0.08, 0.39) * (d > 1 ? 1 : 0.74),
        c = rng.choice(greens)
      for (let j = 0; j < rng.range(3, 7); j++) {
        const u = x + rng.range(-0.14, 0.14),
          v = z + rng.range(-0.14, 0.14),
          s = rng.range(0.016, 0.069)
        const a = rng.next() * TAU,
          cs = Math.cos(a) * s,
          sn = Math.sin(a) * s
        const top: [number, number, number] = [u + sn * 1.4, h * rng.range(0.6, 1.27), v - cs * 1.4]
        g.tri([u - cs, 0, v - sn], [u + cs, 0, v + sn], top, c)
        g.tri([u + cs, 0, v + sn], [u - cs, 0, v - sn], top, c)
      }
      if (rng.chance(0.025)) g.orb(x, h, z, 0.069, 0.071, 0.08, rng.choice([0xffeda6, 0xf4bc18]), 1)
    } else if (rng.chance(d > -0.65 ? 0.7 : 0.135)) {
      const size = rng.range(0.036, 0.092)
      g.at(x, 0.013, z, rng.next() * TAU, () =>
        g.quad(
          [-size, 0, 0],
          [0, 0.014, size * 0.7],
          [size, 0.018, 0],
          [0, 0.015, -size * 0.7],
          rng.choice(leafColors),
        ),
      )
    }
  }
  for (let i = 0; i < 34; i++) {
    const x = p.x + rng.range(-6, 6),
      z = p.z + rng.range(-6, 6)
    if (roadDist(x, z) > 2.05 || !dryLand(x, z) || (nearPier && world.onPier({ x, z }, 0.51))) continue
    if (rng.chance(0.68))
      g.orb(
        x,
        0.031,
        z,
        0.131,
        rng.range(0.046, 0.093),
        0.099,
        rng.choice([0x4a4032, 0x888073, 0x695b49, 0x35352d]),
        1,
      )
    else
      g.at(x, 0.022, z, rng.next() * TAU, () => {
        g.box(0, 0, 0, 0.25, 0.015, 0.32, rng.choice([0xcbb993, 0xd9ccb6, 0xb8ada0]))
        for (let j = 0; j < 4; j++) g.box(0, 0.01, 0.11 - j * 0.039, 0.19, 0.004, 0.012, 0x776d63)
      })
  }
  return g
}
