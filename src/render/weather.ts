import * as T from 'three'
import { TAU, clamp, distance, seedAt, sq, type Point } from '../game/math'
import { lake, SHORE, type World } from '../game/world'
import { color } from './geometry'

const quads = 1728
const circles = Array.from({ length: 9 }, (_, i) => ({
  x: Math.cos((i * TAU) / 8),
  z: Math.sin((i * TAU) / 8),
}))
const amber = [0xf3a938, 0xb75b23, 0xecc849, 0xdf812c, 0xca6025]

// A single reusable surface for wind-blown leaves, little wave crests and
// raindrops. In world space the pier, shore, roofs and people occlude them
// naturally, and camera motion never drags the water along with the player.
export class Weather {
  private coords = new T.BufferAttribute(new Float32Array(quads * 12), 3).setUsage(T.DynamicDrawUsage)
  private shades = new T.BufferAttribute(new Float32Array(quads * 12), 3).setUsage(T.DynamicDrawUsage)
  private used = 0
  readonly mesh = new T.Mesh(new T.BufferGeometry(), new T.MeshLambertMaterial({ vertexColors: true }))
  constructor() {
    const g = this.mesh.geometry
    g.setAttribute('position', this.coords)
    g.setAttribute('color', this.shades)
    const normals = new T.BufferAttribute(new Float32Array(quads * 12), 3)
    const index: number[] = []
    for (let j = 0; j < quads * 4; j += 4) {
      index.push(j, j + 1, j + 2, j, j + 2, j + 3)
      for (let k = 0; k < 4; k++) normals.setY(j + k, 1)
    }
    g.setAttribute('normal', normals)
    g.setIndex(index)
    g.setDrawRange(0, 0)
    g.boundingSphere = new T.Sphere()
    this.mesh.userData.dynamic = true
    this.mesh.visible = false
    this.mesh.receiveShadow = true
  }
  private paint(rgb: number, light: number) {
    const c = color(rgb)
    for (let i = 0; i < 4; i++) {
      const tone = i === 1 ? light * 0.84 : light
      this.shades.setXYZ(this.used++, c.r * tone, c.g * tone, c.b * tone)
    }
  }
  private blade(
    x: number,
    y: number,
    z: number,
    dx: number,
    dz: number,
    w: number,
    fold: number,
    rgb: number,
    light: number,
  ) {
    if (this.used >= quads * 4) return
    const i = this.used
    this.coords.setXYZ(i, x - dx, y - fold, z - dz)
    this.coords.setXYZ(i + 1, x - dz * w, y + Math.abs(fold) * 0.42, z + dx * w)
    this.coords.setXYZ(i + 2, x + dx, y + fold, z + dz)
    this.coords.setXYZ(i + 3, x + dz * w, y, z - dx * w)
    this.paint(rgb, light)
  }
  private leaves(world: World, p: Point, time: number, range: number, wind: number, cut: number[]) {
    for (const tree of world.features.nearby(p, range + 6)) {
      if (tree.type !== 'tree' || cut.includes(tree.id) || distance(tree, p) > range + 5) continue
      for (let j = 0; j < 4; j++) {
        const phase = tree.id * 43.169 + j * 9.273
        const height = (3 + j * 0.33) * tree.size
        const cycle = (time * (0.123 + 0.017 * j) + phase) % 1
        const drift = time * 2.24 + phase
        const flutter = drift + 1.31 * Math.sin(phase + time * 3.17)
        const turn = 0.73 * Math.sin(flutter) + phase
        const x = tree.x + Math.cos(phase) * 1.89 + cycle * 2.61 * wind + 0.36 * Math.sin(drift)
        const z = tree.z + Math.sin(phase) * 1.96 + cycle * 1.43 * wind + 0.23 * Math.cos(drift * 1.19)
        const y = 0.076 + height * (1 - cycle) * (1 + 0.044 * Math.cos(flutter))
        const length = 0.094 * clamp(cycle * 12) * clamp((1 - cycle) * 15)
        const roll = Math.sin(flutter)
        this.blade(
          x,
          y,
          z,
          length * Math.cos(turn),
          length * Math.sin(turn),
          0.11 + 0.55 * Math.abs(roll),
          length * Math.cos(flutter) * 0.61,
          amber[(tree.id + j) % amber.length],
          0.92 + 0.29 * roll,
        )
      }
    }
  }
  private ring(x: number, z: number, size: number, phase: number) {
    if (this.used + 32 > quads * 4) return
    const r = size * phase,
      inner = r * 0.89
    for (let j = 0; j < 8; j++) {
      const a = circles[j],
        b = circles[j + 1],
        i = this.used
      this.coords.setXYZ(i, x + inner * a.x, 0.033, z + inner * a.z)
      this.coords.setXYZ(i + 1, x + inner * b.x, 0.033, z + inner * b.z)
      this.coords.setXYZ(i + 2, x + r * b.x, 0.033, z + r * b.z)
      this.coords.setXYZ(i + 3, x + r * a.x, 0.033, z + r * a.z)
      this.paint(0xadd7cf, 1 - phase * 0.68)
    }
  }
  private waves(p: Point, time: number, range: number, rain: boolean) {
    if (distance(p, lake) > range + 27 && Math.hypot(p.x, p.z) < SHORE - range - 1) return
    const edge = range + 1,
      step = 1.57
    const radius = sq(range)
    // Thin evenly at distant zoom levels instead of exhausting the
    // vertex buffer on the near half of the lake.
    const rainDensity = Math.min(1, 460 / radius)
    for (let u = Math.floor((p.x - edge) / step); u <= (p.x + edge) / step; u++) {
      for (let v = Math.floor((p.z - edge) / step); v <= (p.z + edge) / step; v++) {
        const seed = seedAt(u + 1.2, v - 0.82) >>> 0
        const col = (seed & 255) / 255,
          row = ((seed >>> 8) & 255) / 255
        const x = (u + col) * step,
          z = (v + row) * step
        if (sq(x - p.x) + sq(z - p.z) > radius) continue
        if (sq(x - lake.x) + sq(z - lake.z) > sq(25.22) && sq(x) + sq(z) < sq(SHORE + 0.77)) continue
        const n = (seed >>> 16) / 65536
        const crest = time * (0.7 + col * 0.64) + n * 85
        const shimmer = clamp((Math.sin(crest) - 0.04) * 1.03)
        if (shimmer > 0.12) {
          const width = (0.13 + row * 0.31) * shimmer
          const dx = 0.31 * Math.cos(crest * 0.87)
          this.blade(
            x + dx,
            0.022,
            z,
            0.86 * width,
            0.51 * width,
            0.087,
            0,
            0xbcdfd8,
            (rain ? 0.39 : 0.49) + 0.53 * shimmer,
          )
          if (col > 0.57 && shimmer > 0.49)
            this.blade(
              x + dx - 0.34,
              0.022,
              z - 0.075,
              width * 0.53,
              width * 0.3,
              0.11,
              0,
              0xc2f4ec,
              0.72 * shimmer,
            )
        }
        if (rain && n < rainDensity) {
          const phase = (time * (0.65 + row * 0.57) + col * 55) % 1
          if (phase < 0.6) this.ring(x, z, 0.15 + 0.18 * n, phase / 0.6)
        }
      }
    }
  }
  update(world: World, p: Point, time: number, reach: number, rain: boolean, cut: number[], still: boolean) {
    this.used = 0
    const range = Math.min(38, reach + 1.6)
    if (!still) {
      this.leaves(world, p, time, range, rain ? 1.71 : 1, cut)
      this.waves(p, time, range, rain)
    }
    this.mesh.visible = this.used > 0
    const g = this.mesh.geometry
    g.setDrawRange(0, this.used * 1.5)
    if (this.mesh.visible) {
      g.boundingSphere!.center.set(p.x, 0, p.z)
      g.boundingSphere!.radius = range + 14
      for (const a of [this.coords, this.shades]) {
        a.clearUpdateRanges()
        a.addUpdateRange(0, this.used * 3)
        a.needsUpdate = true
      }
    }
  }
}
