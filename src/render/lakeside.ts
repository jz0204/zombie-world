import { type Random, TAU } from '../game/math'
import { Geo, type V, tint } from './geometry'

const rope = 0xb59a68,
  post = 0x624633,
  iron = 0x404445,
  fadedRed = 0xbc4628,
  white = 0xe5d6b2

// Deck height matches the existing shoe offset and ground plane. The open
// middle lane follows the same local axis as the collision and path tests.
export function pier(g: Geo, r: Random, withLamp: boolean) {
  g.box(0, 0.016, 2.85, 2.65, 0.032, 6.41, 0x33291e)
  for (let j = 0; j < 21; j++) {
    const z = j * 0.303 - 0.18
    const color = r.choice([0xa97b53, 0xb58051, 0x946d49, 0x967552, 0x896849, 0x91654a])
    const x = r.range(-0.048, 0.048)
    g.box(x, 0.024, z, r.range(2.7, 2.87), 0.051, 0.284, color)
    for (const side of [-1, 1]) {
      g.tube([side * 1.05, 0.049, z], [side * 1.05, 0.055, z], 0.024, 0.025, iron, 6)
      for (let i = 0; i < 3; i++) {
        const start = r.range(0.13, 1.24),
          len = r.range(0.18, 1.37),
          y = z + r.range(-0.11, 0.11)
        g.tri(
          [start * side, 0.052, y],
          [(start - len) * side, 0.052, y + 0.011],
          [start * side, 0.052, y + side * 0.016],
          tint(color, r.range(0.73, 1.18)),
        )
      }
    }
  }
  for (const side of [-1, 1]) {
    const x = side * 1.264
    for (let j = 0; j < 4; j++) {
      const z = 0.05 + j * 1.91,
        top = r.range(0.82, 0.93)
      g.tube([x, -0.1, z], [x, top, z], 0.12, 0.115, post, 9)
      g.tube([x, top, z], [x, top + 0.023, z], 0.098, 0.1, 0xbc9567, 9)
      for (let k = 0; k < 3; k++)
        g.tube(
          [x, 0.68 + k * 0.046, z],
          [x, 0.719 + k * 0.046, z],
          0.135,
          0.136,
          tint(rope, 1 - k * 0.073),
          9,
          false,
        )
      if (j > 0 && j < 3) {
        const point = (f: number): V => [x, 0.72 - 0.263 * Math.sin(f * Math.PI), z - 1.91 + 1.91 * f]
        for (let k = 1; k <= 7; k++) g.tube(point((k - 1) / 7), point(k / 7), 0.035, 0.035, rope, 5, false)
      }
    }
    // Reeds and cattails framing the shoreline.
    for (let j = 0; j < 5; j++) {
      const a = side * r.range(1.64, 4.05),
        b = r.range(1.94, 3.21)
      for (let k = 0; k < 9; k++) {
        const t = r.next() * TAU,
          h = r.range(0.31, 0.91)
        const dx = Math.cos(t),
          dz = Math.sin(t)
        const dark = r.choice([0x6f793e, 0x77743c, 0x988445, 0xb4944b])
        const tip: V = [a + dx * h * 0.55, h, b + dz * h * 0.55]
        g.tri(
          [a + dx * 0.18, 0.02, b + dz * 0.18],
          [a + dx * 0.18 + 0.067, 0.02, b + dz * 0.18 + dz * 0.04],
          tip,
          dark,
        )
        g.tri(
          [a + dx * 0.18, 0.02, b + dz * 0.18],
          tip,
          [a + dx * 0.18 + 0.067, 0.02, b + dz * 0.18 + dz * 0.04],
          dark,
        )
      }
      g.tube([a, 0.02, b], [a + 0.07, 0.89, b], 0.018, 0.013, 0x869043, 4, false)
      g.tube([a + 0.07, 0.89, b], [a + 0.095, 1.138, b], 0.052, 0.044, 0x894321, 6)
    }
  }
  if (withLamp) {
    g.tube([1.264, 0.73, 5.78], [1.264, 1.29, 5.78], 0.092, 0.09, post, 8)
    g.at(1.264, 1.29, 5.78, 0, () => lantern(g))
  }
  // Public tackle box, enamel pail and the old rod resting on its support.
  g.at(1, 0.052, 4.75, -0.12, () => {
    g.block(0, 0.137, 0, 0.504, 0.28, 0.86, 0x3c5b59, 0.21)
    g.block(0, 0.298, 0, 0.52, 0.13, 0.88, 0xd7c6a1, 0.17)
    g.box(-0.261, 0.239, 0, 0.037, 0.106, 0.152, iron)
    g.box(0, 0.372, 0, 0.066, 0.047, 0.27, 0x57452f)
  })
  const u = -0.942,
    b = 5.42
  g.tube([u, 0.057, b], [u, 0.384, b], 0.172, 0.216, 0x799091, 11)
  g.tube([u, 0.384, b], [u, 0.417, b], 0.22, 0.23, white, 11)
  g.tube([u, 0.417, b], [u, 0.421, b], 0.193, 0.2, 0x253b40, 11)
  g.tube([-0.94, 0.076, 4.45], [-0.94, 0.78, 4.45], 0.046, 0.041, post, 6)
  g.tube([-0.94, 0.21, 3.51], [-0.94, 0.68, 4.3], 0.058, 0.048, 0xa26837, 7)
  g.tube([-0.94, 0.68, 4.3], [-0.83, 1.96, 6.412], 0.032, 0.016, iron, 7)
  g.tube([-0.83, 1.96, 6.412], [-0.78, 2.068, 7.27], 0.016, 0.01, fadedRed, 6)
  g.tube([-0.78, 2.068, 7.27], [-0.78, 0.083, 7.49], 0.005, 0.005, white, 3, false)
  g.tube([-1.052, 0.5, 4.19], [-0.838, 0.5, 4.19], 0.105, 0.105, 0xb4914f, 10)
  g.orb(-0.78, 0.108, 7.49, 0.093, 0.143, 0.093, white, 0)
  g.tube([-0.78, 0.137, 7.49], [-0.78, 0.27, 7.49], 0.087, 0.044, fadedRed, 8)
}

export function wildGreens(g: Geo, r: Random) {
  for (let i = 0; i < 37; i++) {
    const a = i * 2.38,
      s = Math.sin(a),
      c = Math.cos(a)
    const radius = r.range(0.2, 0.95),
      h = 1.14 - radius * 0.54 + r.range(-0.12, 0.12)
    const x = radius * s,
      z = radius * c
    const w = r.range(0.076, 0.184)
    const left: V = [x * 0.88 - c * w, h * 0.65, z * 0.88 + s * w],
      right: V = [x * 0.88 + c * w, h * 0.65, z * 0.88 - s * w]
    const tip: V = [x, h, z],
      root: V = [x * 0.34, 0, z * 0.34],
      mid: V = [x * 0.72, h * 0.8, z * 0.72]
    const color = r.choice([0x589132, 0x63862c, 0x829b37, 0x99a542])
    for (const side of [left, right]) {
      g.quad(root, side, tip, mid, color, 0.35, 1.13)
      g.quad(root, mid, tip, side, color, 0.35, 1.13)
    }
    if (i % 3 === 0) {
      const top: V = [x * 0.84, h + 0.14, z * 0.84]
      g.tube(root, top, 0.021, 0.014, 0x6a8933, 4, false)
      g.orb(top[0], top[1], top[2], 0.096, 0.074, 0.09, 0xffbd28, 1)
      g.orb(top[0], top[1] + 0.046, top[2], 0.049, 0.042, 0.053, 0xffefab, 1)
    }
  }
}

export function kettle(g: Geo) {
  for (const side of [-1, 1]) {
    g.tube([side * 0.91, 0.01, 0.06], [side * 0.73, 1.43, 0.06], 0.055, 0.044, post, 6)
  }
  g.tube([-0.94, 1.37, 0.06], [0.94, 1.37, 0.06], 0.035, 0.035, iron, 7)
  g.tube([0, 1.39, 0.06], [0, 1.25, 0.06], 0.022, 0.02, iron, 5)
  for (const side of [-1, 1]) g.tube([0, 1.25, 0.06], [side * 0.344, 1.01, 0.06], 0.02, 0.017, iron, 5)
  g.tube([0, 0.688, 0.06], [0, 0.807, 0.06], 0.215, 0.319, 0x242620, 13)
  g.tube([0, 0.807, 0.06], [0, 1.028, 0.06], 0.319, 0.357, 0x394342, 13)
  g.tube([0, 1.028, 0.06], [0, 1.07, 0.06], 0.366, 0.366, 0x928062, 13)
  g.tube([0, 1.07, 0.06], [0, 1.081, 0.06], 0.317, 0.316, 0x713e22, 13)
  for (let j = 0; j < 9; j++)
    g.orb(
      Math.cos(j * 2.36) * 0.201,
      1.085,
      0.06 + Math.sin(j * 2.36) * 0.207,
      0.059,
      0.026,
      0.043,
      j % 2 ? 0xe0ac57 : 0x98a039,
      1,
    )
}

function lantern(g: Geo) {
  g.tube([0, 0, 0], [0, 0.113, 0], 0.157, 0.141, 0x363a34, 10)
  g.tube([0, 0.11, 0], [0, 0.38, 0], 0.132, 0.102, 0x936c32, 12)
  for (const side of [-1, 1]) {
    g.tube([side * 0.154, 0.094, 0], [side * 0.124, 0.411, 0], 0.019, 0.018, iron, 6)
    g.tube([side * 0.092, 0.432, 0], [0, 0.575, 0], 0.012, 0.01, iron, 6)
  }
  g.tube([0, 0.38, 0], [0, 0.438, 0], 0.177, 0.088, 0x303734, 10)
  g.tube([0, 0.438, 0], [0, 0.47, 0], 0.092, 0.093, 0xa87b39, 9)
}

export function lookout(g: Geo) {
  // A hand-built trading table against the front of the lakeside lodge.
  g.at(0, 0, 1.03, 0, () => {
    for (const x of [-0.88, 0.88]) {
      for (const z of [-0.239, 0.239]) g.box(x, 0.403, z, 0.09, 0.806, 0.081, post)
      g.box(x, 0.678, 0, 0.116, 0.111, 0.683, post)
    }
    g.box(0, 0.243, 0, 1.86, 0.093, 0.128, post)
    for (let i = -1; i <= 1; i++) g.box(0, 0.823, i * 0.232, 2.096, 0.101, 0.225, tint(0x906246, 1 + i * 0.09))
    g.box(-0.22, 0.881, 0, 0.771, 0.021, 0.722, 0x386359)
    g.box(-0.22, 0.722, 0.363, 0.771, 0.329, 0.027, 0x2c5a55)
    g.box(-0.22, 0.621, 0.379, 0.771, 0.031, 0.006, 0xdfaf54)
    g.tri([-0.36, 0.689, 0.381], [-0.081, 0.689, 0.381], [-0.224, 0.87, 0.381], 0xdeb35f)
    g.at(-0.2, 0.916, 0.025, 0.22, () => {
      g.box(0, 0, 0, 0.475, 0.023, 0.314, 0xe5ca8c)
      for (let i = 0; i < 5; i++) g.box(-0.128, 0.015, i * 0.044 - 0.07, 0.128, 0.008, 0.009, 0x644936)
      g.box(0, 0.032, 0, 0.019, 0.093, 0.017, 0x82512b)
    })
    for (let j = 0; j < 3; j++) {
      const x = 0.214 + j * 0.184
      g.tube([x, 0.87, -0.163], [x, 1.114, -0.163], 0.082, 0.082, j === 1 ? 0x8e452b : 0xc1702a, 9)
      g.tube([x, 1.114, -0.163], [x, 1.13, -0.163], 0.09, 0.091, 0x837660, 9)
      g.tube([x, 0.916, -0.163], [x, 1.046, -0.163], 0.085, 0.085, 0xdeca88, 9, false)
    }
    g.block(0.71, 0.992, 0.094, 0.401, 0.217, 0.272, 0x65513f, 0.2)
    g.box(0.71, 1.106, 0.094, 0.401, 0.032, 0.267, 0x8d6a45)
    g.box(0.71, 1.02, 0.231, 0.065, 0.061, 0.017, 0xa79463)
    g.at(-0.795, 0.874, -0.01, 0.5, () => lantern(g))
  })
}
