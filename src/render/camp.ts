import { Geo, tint, type V } from './geometry'
import { bottles, stage, type Farm } from '../game/camp'
import { TAU, type Point } from '../game/math'

// Pressed steel drum, sight glass, canvas funnel and a mesh drain.
export function rainBarrel(g: Geo, level: number) {
  const band = (y: number, h: number, r: number, c: number) => g.tube([0, y, 0], [0, y + h, 0], r, r, c, 14)
  for (const x of [-0.239, 0.239]) g.box(x, 0.065, 0, 0.127, 0.13, 0.68, 0x654425)
  band(0.112, 0.811, 0.36, 0x287889)
  band(0.215, 0.15, 0.364, 0x185568)
  for (const y of [0.122, 0.36, 0.64, 0.901]) {
    band(y - 0.013, 0.024, 0.37, 0x233639)
    band(y, 0.032, 0.376, 0x71918d)
  }
  band(0.842, 0.055, 0.369, 0xe9a442)
  band(0.934, 0.003, 0.34, 0x172d2d)
  g.at(0, 0, 0, -0.53, () => {
    g.box(0, 0.566, 0.369, 0.103, 0.593, 0.035, 0x1e302d)
    g.box(0, 0.56, 0.389, 0.067, 0.533, 0.016, 0xbfcda9)
    if (level) g.box(0, 0.301 + 0.064 * level, 0.402, 0.057, 0.128 * level, 0.012, 0x40c8f1)
    for (let i = 0; i <= 4; i++) g.box(0.031, 0.301 + 0.127 * i, 0.413, 0.047, 0.016, 0.009, 0x443824)
  })
  g.tube([0.1, 0.241, 0.322], [0.1, 0.241, 0.515], 0.051, 0.043, 0xc2803e)
  g.tube([0.1, 0.172, 0.517], [0.1, 0.261, 0.517], 0.046, 0.053, 0xe3bc78)
  g.tube([0.1, 0.249, 0.477], [0.1, 0.331, 0.477], 0.019, 0.018, 0x453122)
  g.box(0.1, 0.335, 0.48, 0.16, 0.028, 0.054, 0xd54321)
  const edge = (i: number): V => {
    const a = (i * TAU) / 12
    const high = i % 3 === 0
    return [Math.sin(a) * (high ? 0.72 : 0.54), high ? 1.37 : 1.258, Math.cos(a) * (high ? 0.72 : 0.54)]
  }
  for (let i = 0; i < 12; i++) {
    const a = edge(i),
      b = edge(i + 1),
      center: V = [0, 0.976, 0]
    const c = i % 3 === 1 ? 0x6e8d84 : 0x59766c
    g.tri(center, a, b, c)
    g.tri(center, b, a, 0x344d48)
    g.tube(a, b, 0.017, 0.017, 0xeba348, 4, false)
    if (i % 3 === 0) {
      g.tube([a[0] * 0.3, 0.27, a[2] * 0.3], a, 0.026, 0.018, 0x695232, 6)
      g.orb(...a, 0.045, 0.05, 0.045, 0xca843a, 1)
    }
  }
  band(1.022, 0.018, 0.118, 0xc68a43)
  band(1.041, 0.01, 0.089, 0x1e312e)
}

function plant(g: Geo, size: number, flowers: boolean) {
  const leaf = (x: number, y: number, z: number): V => [x * size, y * size, z * size]
  for (let j = 0; j < 8; j++) {
    g.at(0, 0, 0, j * 2.4, () => {
      const a = leaf(0, 0, 0),
        b = leaf(-0.086, 0.154 + 0.013 * j, 0.133),
        c = leaf(0, 0.209 + 0.018 * j, 0.177)
      const d = leaf(0.068, 0.142 + 0.016 * j, 0.123),
        e = leaf(0, 0.164 + j * 0.035, 0.296 - 0.026 * j)
      const shade = j % 2 ? 0x547832 : 0x79943a
      const col = tint(shade, 1 + j * 0.039)
      for (const [p, q] of [
        [a, b],
        [b, e],
        [e, d],
        [d, a],
      ]) {
        g.tri(p, c, q, col, p === a || q === a ? 0.78 : 1.12)
        g.tri(q, c, p, col, p === a || q === a ? 0.69 : 1)
      }
    })
  }
  if (!flowers) return
  g.tube([0, 0.112, 0], [0.039, 0.52, 0], 0.02, 0.012, 0x82a43c, 4, false)
  for (const s of [-1, 1]) {
    const x = 0.039 * s
    const y = 0.49 + s * 0.04
    const point = (t: number): V => [x + Math.sin(t) * 0.077, y + 0.017, Math.cos(t) * 0.077]
    for (let j = 0; j < 5; j++) {
      const t = (j * TAU) / 5
      g.tri([x, y, 0], point(t - 0.48), point(t + 0.48), 0xffcf37)
    }
    g.orb(x, 0.501 + s * 0.04, 0, 0.029, 0.025, 0.029, 0xe4850d, 1)
  }
}
export function vegetableBed(g: Geo, phase: number) {
  g.box(0, 0.12, 0, 1.23, 0.23, 0.7, phase > 1 ? 0x412b1f : 0x694630)
  for (const s of [-1, 1]) {
    for (let k = 0; k < 2; k++) {
      g.box(0, 0.078 + k * 0.14, 0.367 * s, 1.324, 0.125, 0.066, k ? 0xc38f55 : 0x89582d)
      g.box(0.624 * s, 0.076 + k * 0.14, 0, 0.066, 0.126, 0.71, k ? 0x9b6f41 : 0x7b4a28)
    }
    for (const x of [-0.544, 0, 0.544]) {
      g.box(x, 0.155, s * 0.393, 0.091, 0.31, 0.052, 0x6d442e)
      for (const y of [0.063, 0.231]) g.box(x, y, 0.425 * s, 0.024, 0.026, 0.01, 0xb2a692)
    }
  }
  for (let i = 0; i < 6; i++) {
    const x = ((i % 3) - 1) * 0.404,
      z = i > 2 ? 0.158 : -0.158
    g.orb(x, 0.205, z, 0.209, 0.066, 0.159, phase > 1 ? 0x573022 : 0x875835, 1)
    if (!phase) continue
    if (phase === 1) {
      g.orb(x, 0.27, z, 0.034, 0.023, 0.034, 0xc7a15f, 1)
      continue
    }
    g.at(x, 0.245, z, i * 0.785, () => plant(g, [0, 0, 0.29, 0.54, 0.81, 1][phase], phase === 5 && i % 2 === 0))
  }
  // Hand-painted seed marker.
  g.at(-0.544, 0.416, -0.29, -0.21, () => {
    g.box(0, -0.02, 0, 0.042, 0.372, 0.036, 0xa67a45)
    g.box(0, 0.152, 0, 0.248, 0.162, 0.034, 0xf0d192)
    g.tube([-0.057, 0.105, 0.022], [0.046, 0.203, 0.022], 0.009, 0.008, 0x496239, 4)
    g.orb(0.016, 0.166, 0.02, 0.059, 0.032, 0.016, 0x557834, 1)
  })
}

export const farmKey = (f: Farm, clock: number) =>
  ':' + (f.barrel ? bottles(f.barrel, clock) : '-') + ':' + (f.bed ? stage(f.bed, clock) : '-')
export function farmModels(g: Geo, site: Point, f: Farm, clock: number) {
  const { bed, barrel } = f
  if (barrel) g.at(barrel.x - site.x, 0, barrel.z - site.z, 0, () => rainBarrel(g, bottles(barrel, clock)))
  if (bed) g.at(bed.x - site.x, 0, bed.z - site.z, 0, () => vegetableBed(g, stage(bed, clock)))
}
