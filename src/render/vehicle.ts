import { Random, seedAt } from '../game/math'
import type { Prop } from '../game/world'
import { Geo, tint, type V } from './geometry'

export function vehicle(g: Geo, p: Prop) {
  const { tint: c, type } = p,
    rng = new Random(seedAt(p.x, p.z))
  const truck = type === 'truck',
    van = type === 'van',
    length = van ? 2.67 : 2.35,
    metal = 0x8c8c78,
    glass = 0x233333
  const frame = 0x262520,
    wheel = truck ? 0.434 : 0.389
  const rust = [0x673421, 0x5c3723, 0x98512b, 0x9d643c, tint(c, 0.69)]
  g.block(0, 0.52, 0, 4.35, 0.38, 1.84, frame, 0.24, 0.04)
  g.block(0, 0.81, 0, length * 2, 0.675, 2.02, c, 0.19, 0.09, 0.97, 0.53)
  g.block(-length + 0.61, 1.15, 0, 1.16, 0.136, 1.84, tint(c, 1.04), 0.18, 0.16, 0.963)
  const front = van ? -2.07 : -1.23,
    back = truck ? 0.38 : van ? 1.51 : 1.72
  const top = van ? 2.38 : truck ? 2.076 : 1.89,
    low = 1.14
  const f = front + (van ? 0.25 : 0.59),
    b = back - (truck || van ? 0.094 : 0.44)
  g.block((f + b) / 2, top, 0, b - f + 0.17, 0.158, 1.79, c, 0.17, 0.18, 0.974)
  const frontGlass: V[] = [
    [front, low, -0.94],
    [front, low, 0.94],
    [f, top, 0.82],
    [f, top, -0.82],
  ]
  g.quad(frontGlass[0], frontGlass[1], frontGlass[2], frontGlass[3], glass, 0.34, 1)
  g.quad([back, low, 0.94], [back, low, -0.94], [b, top, -0.82], [b, top, 0.82], glass, 0.55, 1)
  // Windshield reflection and radial crack.
  const wind = (h: number, z: number): V => [front + (f - front) * h - 0.012, low + (top - low) * h, z]
  g.quad(wind(0.47, -0.81), wind(0.31, 0.75), wind(0.52, 0.75), wind(0.74, -0.81), 0x34494a)
  if (!van) {
    for (let i = 0; i < 7; i++) {
      const a = i * 0.9
      g.beam(
        wind(0.54, 0.21),
        wind(0.54 + Math.cos(a) * rng.range(0.12, 0.42), 0.21 + Math.sin(a) * rng.range(0.16, 0.42)),
        0.019,
        0.017,
        0x7b8b81,
      )
    }
    g.orb(...wind(0.54, 0.21), 0.085, 0.06, 0.078, 0x101717, 1)
  }
  for (const s of [-1, 1]) {
    g.beam([front, low, s * 0.925], [f, top, s * 0.817], 0.125, 0.124, c)
    g.beam([back, low, s * 0.925], [b, top, s * 0.817], 0.15, 0.162, c)
    g.at(0, 0, 0, 0, () => {
      const r = s > 0
      const face: V[] = [
        [front, low, s * 0.925],
        [back, low, s * 0.925],
        [b, top, s * 0.817],
        [f, top, s * 0.817],
      ]
      if (!r) face.reverse()
      g.quad(face[0], face[1], face[2], face[3], glass, 0.42, 0.95)
      g.box((front + back) * 0.5, 1.145, 0.96 * s, back - front, 0.056, 0.075, frame)
      if (!truck) {
        g.beam([0.25, low, s * 0.94], [0.25, top, s * 0.835], 0.128, 0.097, c)
        g.box(0.25, 0.843, s * 1.008, 0.022, 0.59, 0.021, frame)
        g.box(0.96, 1.016, s * 1.017, 0.262, 0.064, 0.071, metal)
      }
      g.box(front, 0.85, s * 1.007, 0.025, 0.563, 0.023, frame)
      g.box(-0.042, 1.023, s * 1.022, 0.263, 0.061, 0.082, metal)
      g.block(front + 0.35, 1.273, 1.092 * s, 0.277, 0.157, 0.21, frame, 0.26, 0.139)
      for (let j = 0; j < 16; j++)
        g.box(
          rng.range(-length + 0.3, length - 0.3),
          rng.range(0.538, 1.055),
          1.013 * s,
          rng.range(0.04, 0.27),
          rng.range(0.021, 0.106),
          0.017,
          rng.choice(rust),
        )
    })
    for (const a of [-1, 1]) {
      const x = (van ? 1.73 : 1.47) * a
      g.block(x, 0.65, 0.985 * s, 1.054, 0.59, 0.148, tint(c, 0.61), 0.28, 0.16, 0.73)
      g.tube([x, wheel, 0.851 * s], [x, wheel, 1.103 * s], wheel, wheel, 0x211f1d, 14)
      g.tube([x, wheel, 1.105 * s], [x, wheel, 1.122 * s], wheel * 0.665, wheel * 0.67, 0x524d42, 12)
      g.tube([x, wheel, 1.122 * s], [x, wheel, 1.143 * s], wheel * 0.562, wheel * 0.528, metal, 10)
      for (let i = 0; i < 5; i++) {
        const px = x + Math.cos(i * 1.256) * 0.135,
          py = wheel + Math.sin(i * 1.256) * 0.135
        g.box(px, py, 1.151 * s, 0.071, 0.072, 0.019, frame)
      }
      g.box(x, wheel, 1.156 * s, 0.123, 0.125, 0.065, 0x594a37)
    }
    g.block(s * length, 0.55, 0, 0.165, 0.213, 2.075, metal, 0.49, 0.16)
    g.box(-length, 0.932, s * 0.679, 0.108, 0.252, 0.39, frame)
    g.box(-length - 0.058, 0.954, s * 0.657, 0.058, 0.181, 0.285, 0xead59e)
    g.box(-length - 0.054, 0.932, s * 0.868, 0.038, 0.179, 0.1, 0xc27a25)
    g.box(length, 0.925, 0.766 * s, 0.09, 0.293, 0.282, 0x832418)
    g.box(length + 0.053, 0.97, 0.756 * s, 0.031, 0.102, 0.259, 0xe66b27)
  }
  g.box(-length, 0.89, 0, 0.093, 0.38, 0.931, 0x2d2920)
  for (let i = 0; i < 4; i++) g.box(-length - 0.054, 0.765 + i * 0.076, 0, 0.032, 0.039, 0.889, metal)
  g.box(-length - 0.083, 0.573, 0, 0.039, 0.186, 0.446, 0xe0cca2)
  if (truck) {
    g.box(1.352, 1.156, 0, 1.86, 0.122, 1.81, 0x3d3326)
    for (let i = 0; i < 7; i++) g.box(1.33, 1.216, (i - 3) * 0.212, 1.84, 0.047, 0.062, 0x514534)
    for (const s of [-1, 1]) {
      g.box(1.372, 1.28, s * 0.914, 1.92, 0.37, 0.147, c)
      g.box(1.372, 1.482, s * 0.914, 1.95, 0.057, 0.171, metal)
      g.block(1.5, 1.28, s * 0.724, 0.86, 0.318, 0.31, 0x523421)
    }
    g.box(2.265, 1.289, 0, 0.147, 0.356, 1.82, c)
    g.box(2.346, 1.32, 0, 0.055, 0.1, 0.386, metal)
    g.tube([1.56, 1.24, -0.1], [1.56, 1.47, -0.1], 0.443, 0.431, frame, 12)
    g.tube([1.56, 1.47, -0.1], [1.56, 1.49, -0.1], 0.236, 0.232, 0x493b31, 10)
    g.at(0.861, 1.391, 0.158, 0.2, () => g.box(0, 0, 0, 0.53, 0.366, 0.85, 0x7a774c))
  } else if (van) {
    g.block(1.38, 1.74, 0, 2.54, 1.48, 1.979, c, 0.13, 0.08, 0.971)
    for (const s of [-1, 1]) {
      g.box(1.395, 1.34, 0.995 * s, 2.51, 0.204, 0.03, 0x9c291b)
      g.box(1.417, 1.912, 0.985 * s, 0.634, 0.191, 0.033, 0xa92d1a)
      g.box(1.417, 1.912, 0.985 * s, 0.19, 0.638, 0.033, 0xa92d1a)
      g.box(2.668, 1.791, s * 0.43, 0.051, 0.779, 0.766, 0x283030)
    }
    g.box(-1, 2.53, 0, 0.33, 0.21, 1.44, 0x993227)
  }
  for (let i = 0; i < 26; i++)
    g.box(
      rng.range(-length + 0.273, front - 0.062),
      1.225,
      rng.range(-0.72, 0.72),
      rng.range(0.037, 0.23),
      0.012,
      rng.range(0.011, 0.112),
      rng.choice(rust),
    )
  for (let i = 0; i < 31; i++)
    g.box(
      rng.range(f + 0.069, b - 0.038),
      top + 0.083,
      rng.range(-0.73, 0.73),
      rng.range(0.025, 0.268),
      0.012,
      rng.range(0.011, 0.116),
      rng.choice(rust),
    )
}
