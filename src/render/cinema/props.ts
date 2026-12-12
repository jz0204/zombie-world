import { Random, TAU } from '../../game/math'
import { Form } from '../sculpt'
import { tint, type V } from '../geometry'

// Built around their actual grip/pivot, so the actor can lift or swing these
// same objects without a swap between a scenery and a hand model.
export function houseKey() {
  const g = new Form()
  const gold = 0xe4ad4b
  for (let i = 0; i < 18; i++) {
    const a = (i * TAU) / 18,
      b = ((i + 1) * TAU) / 18
    g.tube(
      [0.034 * Math.sin(a), 0.035 * Math.cos(a), 0],
      [0.034 * Math.sin(b), 0.035 * Math.cos(b), 0],
      0.006,
      0.006,
      gold,
      6,
    )
  }
  g.block(0, -0.089, 0, 0.019, 0.119, 0.012, gold, 0.13)
  g.box(-0.004, -0.084, 0.006, 0.004, 0.108, 0.002, 0x93682c)
  for (let i = 0; i < 3; i++)
    g.box(0.013, -0.141 + 0.014 * i, 0.001, i === 1 ? 0.014 : 0.024, 0.009, 0.01, gold)
  g.tube([0, 0.024, 0.001], [-0.007, 0.099, 0], 0.004, 0.005, 0xc43318)
  g.tube([0, 0.024, 0.003], [0.007, 0.101, 0], 0.004, 0.004, 0xe34922)
  g.ellipsoid(0.002, 0.041, 0, 0.009, 0.008, 0.009, 0xe4491a, 8)
  g.tube([0.005, 0.046, 0], [0.034, 0.011, 0.01], 0.006, 0.003, 0xde431d)
  return g
}

export function walkie() {
  const g = new Form()
  g.block(0, 0, 0, 0.153, 0.26, 0.088, 0x242824, 0.28, 0.13)
  g.block(0, 0.018, 0, 0.14, 0.207, 0.097, 0x383f37, 0.18)
  g.box(0, 0.014, 0.052, 0.119, 0.065, 0.012, 0x151a1b)
  g.box(0, 0.02, 0.059, 0.108, 0.045, 0.009, 0xb9cd89)
  g.box(0, 0.019, 0.064, 0.063, 0.012, 0.002, 0x606537)
  for (let i = 0; i < 9; i++) g.box(-0.053 + i * 0.013, 0.083, 0.049, 0.006, 0.042, 0.004, 0x101614)
  for (let i = 0; i < 5; i++) g.box(0, -0.029 - i * 0.012, 0.049, 0.107, 0.005, 0.003, 0x191916)
  g.tube([-0.05, 0.127, 0], [-0.054, 0.324, 0.004], 0.012, 0.006, 0x252426)
  g.tube([-0.05, 0.12, 0], [-0.05, 0.15, 0], 0.019, 0.018, 0x151c1d)
  g.tube([0.046, 0.11, 0], [0.046, 0.153, 0], 0.022, 0.019, 0x181818)
  g.tube([0.046, 0.139, 0], [0.046, 0.146, 0], 0.023, 0.021, 0xd58934)
  g.box(0.077, 0.034, 0, 0.01, 0.06, 0.048, 0xad4824)
  g.at(
    0,
    0.049,
    -0.051,
    0,
    () => {
      g.box(0, 0, 0, 0.143, 0.082, 0.005, 0xf6d791)
      for (let i = 0; i < 5; i++)
        g.box(0.004, 0.028 - 0.013 * i, -0.003, i === 4 ? 0.061 : 0.109, 0.003, 0.001, 0x775134)
    },
    0,
    0.14,
  )
  return g
}

export function documentProp(clipboard: boolean) {
  const g = new Form()
  const rng = new Random(521)
  const w = clipboard ? 0.357 : 0.297,
    h = clipboard ? 0.465 : 0.36
  const paper = clipboard ? 0xf0e5cf : 0xf1cf8a
  if (clipboard) g.block(0, 0, 0.016, w + 0.035, h + 0.06, 0.028, 0x905336, 0.083)
  for (let j = 0; j < (clipboard ? 3 : 1); j++)
    g.at(
      0,
      0,
      -0.002 * j,
      0,
      () => {
        g.box(0, 0, 0, w, h, 0.004, paper)
      },
      0,
      (j - 2) * 0.018,
    )
  if (clipboard) {
    g.box(0, h / 2, -0.01, 0.16, 0.079, 0.033, 0x424e50)
    g.box(0, h / 2 - 0.03, -0.028, 0.17, 0.015, 0.014, 0xc1c3b2)
    g.box(0, h / 2 - 0.084, -0.009, 0.021, 0.048, 0.004, 0xb6381d)
    g.box(0, h / 2 - 0.084, -0.009, 0.048, 0.021, 0.004, 0xb6381d)
  }
  for (const side of [-1, 1]) {
    g.box(0, 0, side * 0.009, 0.86 * w, 0.002, 0.001, 0xa68357)
    g.box(-w * 0.207, -0.012, side * 0.009, 0.002, h * 0.59, 0.002, 0x9e8b70)
    for (let i = 0; i < (clipboard ? 5 : 7); i++) {
      const y = (0.252 - 0.081 * i) * h
      g.box(0, y, side * 0.009, 0.86 * w, 0.002, 0.001, 0xbea488)
      for (let j = 0; j < 4; j++)
        g.box(
          w * (-0.32 + j * 0.199),
          y - 0.013,
          side * 0.01,
          rng.range(0.067, 0.161) * w,
          rng.range(0.002, 0.006),
          0.001,
          0x615547,
        )
    }
  }
  if (clipboard) {
    for (const x of [0.045, 0.085]) g.ellipsoid(x, -0.085, -0.018, 0.013, 0.013, 0.003, 0xdc2a16)
    g.box(-0.029, -0.085, -0.018, 0.079, 0.019, 0.004, 0xe22d15)
  } else {
    for (let i = 0; i < 11; i++) {
      const a = rng.range(0, TAU)
      g.orb(0.09 + 0.029 * Math.cos(a), -0.101 + 0.031 * Math.sin(a), 0.009, 0.021, 0.014, 0.003, 0x76411c)
    }
    g.box(0, 0.149, 0.005, 0.209, 0.022, 0.009, 0x994828)
  }
  return g
}

const olive = 0x575e37,
  trim = 0x8b8851,
  iron = 0x282b20
export function crate(lid: boolean) {
  const g = new Form()
  if (lid) {
    g.block(0, 0.05, -0.337, 1.197, 0.116, 0.685, olive, 0.066)
    g.block(0, 0.106, -0.337, 1.045, 0.04, 0.582, trim, 0.07)
    g.box(0, 0.131, -0.337, 0.098, 0.01, 0.313, 0xfceacd)
    g.box(0, 0.131, -0.337, 0.316, 0.01, 0.098, 0xfceacd)
    g.box(0, -0.01, -0.337, 1.053, 0.021, 0.562, 0x383e21)
    for (let i = 0; i < 5; i++) g.box(0, -0.026, -0.126 - 0.104 * i, 1.067, 0.035, 0.029, olive)
    for (const s of [-1, 1]) g.block(0.366 * s, 0.071, -0.34, 0.081, 0.152, 0.708, 0x847945)
  } else {
    g.block(0, 0.179, 0.846, 1.176, 0.344, 0.66, olive, 0.07)
    g.box(0, 0.36, 0.846, 1.053, 0.04, 0.556, 0x222516)
    for (const s of [-1, 1]) {
      g.box(0, 0.46, 0.846 + s * 0.308, 1.109, 0.23, 0.045, olive)
      g.box(s * 0.557, 0.46, 0.846, 0.061, 0.23, 0.658, olive)
      g.box(0, 0.565, 0.846 + s * 0.317, 1.156, 0.043, 0.058, trim)
      g.box(s * 0.568, 0.565, 0.846, 0.058, 0.043, 0.67, trim)
      g.box(0.368 * s, 0.3, 0.846, 0.072, 0.558, 0.677, trim)
      for (const side of [-1, 1]) {
        g.box(s * 0.526, 0.312, 0.846 + side * 0.32, 0.087, 0.538, 0.032, iron)
        for (const y of [0.103, 0.503]) g.orb(s * 0.527, y, 0.846 + side * 0.34, 0.013, 0.013, 0.008, trim, 1)
      }
      g.box(0.361 * s, 0.492, 0.507, 0.115, 0.132, 0.032, iron)
      g.box(0.361 * s, 0.497, 0.486, 0.063, 0.101, 0.036, 0xbb924a)
      g.tube([s * 0.605, 0.447, 0.731], [s * 0.605, 0.447, 0.962], 0.025, 0.025, iron)
      g.box(s * 0.585, 0.286, 0.847, 0.013, 0.142, 0.192, trim)
    }
    g.box(-0.17, 0.421, 0.88, 0.283, 0.126, 0.202, 0xb98944)
    g.block(-0.204, 0.477, 0.712, 0.241, 0.112, 0.117, 0xaca27d)
  }
  return g
}

function bowl(g: Form, x: number, z: number, col: number, chip: boolean) {
  g.at(x, 1.006, z, -0.3, () => {
    const v = (j: number, y: number, r: number): V => [
      r * Math.sin((TAU * j) / 24),
      y,
      r * Math.cos((TAU * j) / 24),
    ]
    for (let i = 0; i < 24; i++) {
      const a = v(i, 0, 0.086),
        b = v(i + 1, 0, 0.086),
        c = v(i + 1, 0.052, 0.118),
        d = v(i, 0.052, 0.118)
      const rim = (n: number) => v(n, chip && n === 2 ? 0.087 : 0.124, 0.134)
      g.quad(a, b, c, d, col, 0.52, 0.89)
      g.quad(d, c, rim(i + 1), rim(i), col)
      g.tube(rim(i), rim(i + 1), 0.006, 0.006, chip && (i === 1 || i === 2) ? 0x724327 : 0x35556a, 5)
      g.quad(rim(i), rim(i + 1), b, a, col, 0.83, 0.32)
    }
    g.tube([0, 0, 0], [0, 0.01, 0], 0.088, 0.088, 0x9f9878, 12)
    g.tube([0, 0.064, 0], [0, 0.072, 0], 0.124, 0.125, 0x385974, 24, false)
  })
}

export function counter(clinic: boolean) {
  const g = new Form()
  g.box(0, 0.934, 1.013, 5, 0.125, 1.058, clinic ? 0x718788 : 0x73462c)
  const steel = clinic ? 0x476765 : 0x4f382a
  for (const s of [-1, 1]) g.block(0.82 * s, 0.45, 1, 0.407, 0.888, 0.877, steel)
  g.box(0, 0.503, 1.467, 4.89, 0.803, 0.089, steel)
  if (!clinic) {
    for (let i = 0; i < 6; i++)
      g.box(0, 0.997, 0.575 + 0.175 * i, 5, 0.014, 0.172, tint(0x975f36, 0.85 + 0.078 * (i % 3)))
    const rng = new Random(312)
    for (let i = 0; i < 118; i++)
      g.box(
        rng.range(-1.9, 1.9),
        1.005,
        rng.range(0.509, 1.528),
        rng.range(0.02, 0.33),
        0.001,
        rng.range(0.002, 0.005),
        rng.choice([0x744326, 0x603618, 0xca9958]),
      )
    for (const s of [-1, 1]) g.beam([s * 1.65, 0.46, 0.59], [s * 1.65, 1.003, 1.34], 0.07, 0.07, 0x543a27)
    g.at(-0.967, 1.009, 1.007, -0.863, () => {
      g.block(0, 0.266, 0, 0.747, 0.531, 0.455, 0x30332f)
      g.block(0, 0.492, 0, 0.782, 0.114, 0.49, 0x444137)
      g.box(0, 0.289, -0.231, 0.618, 0.214, 0.009, 0xdfb767)
      for (let i = 0; i < 7; i++) g.box(0.173, 0.355 - 0.024 * i, -0.24, 0.181, 0.012, 0.003, 0x603b25)
      for (const s of [-1, 1]) {
        g.tube([s * 0.262, 0.52, 0], [s * 0.262, 0.638, 0], 0.039, 0.031, s === 1 ? 0xc14323 : 0x807253)
        g.tube([s * 0.262, 0.56, 0], [s * 0.262, 0.59, 0], 0.054, 0.054, 0xb6904f)
        g.box(s * 0.328, 0.316, -0.007, 0.064, 0.482, 0.482, 0x262c29)
      }
    })
    for (let j = 0; j < 3; j++)
      bowl(g, -0.411 + j * 0.33, 0.691 + 0.076 * Math.sin(j * 2.36), 0xeee2bf, j === 2)
    for (let j = 0; j < 6; j++)
      g.tube([-0.39 + j * 0.039, 1.014, 1.065], [0.132 + j * 0.046, 1.014, 1.153], 0.008, 0.006, 0xe4bd82, 5)
  } else {
    g.box(0, 1, 1.012, 5, 0.02, 1.035, 0xaec7be)
    for (const s of [-1, 1]) g.box(0, 1.013, 1.012 + 0.522 * s, 5, 0.039, 0.024, 0x536660)
    g.block(-0.77, 1.21, 0.867, 0.768, 0.388, 0.513, 0xb0462d, 0.11)
    g.block(-0.77, 1.384, 0.867, 0.784, 0.096, 0.534, 0xd26744)
    for (const s of [-1, 1]) g.box(-0.77 + 0.242 * s, 1.246, 0.867, 0.062, 0.399, 0.538, 0x332f26)
    g.box(-0.77, 1.442, 0.867, 0.271, 0.013, 0.079, 0xf7f1e3)
    g.box(-0.77, 1.442, 0.867, 0.079, 0.013, 0.27, 0xf7f1e3)
    for (let i = 0; i < 4; i++) {
      const x = 0.623 + 0.176 * (i % 2),
        z = 0.867 + 0.181 * Math.floor(i / 2)
      g.tube([x, 1.015, z], [x, 1.274, z], 0.079, 0.079, 0x91552c, 12)
      g.tube([x, 1.241, z], [x, 1.305, z], 0.068, 0.067, 0xe9e2bb, 10)
      g.tube([x, 1.065, z], [x, 1.2, z], 0.081, 0.081, 0xdfcda2, 12)
      g.tube([x, 1.094, z], [x, 1.13, z], 0.082, 0.082, i % 2 === 1 ? 0x30878d : 0xb9492d, 12)
    }
  }
  return g
}

export function consoleDesk() {
  const g = new Form()
  g.box(0, 0.903, 1.047, 4, 0.17, 1.131, 0x563623)
  for (const s of [-1, 1]) g.block(0.732 * s, 0.422, 1.047, 0.411, 0.842, 1.011, 0x44372b)
  g.box(0, 0.669, 1.468, 3.91, 0.547, 0.15, 0x69412b)
  g.at(-0.69, 0.984, 1.123, -1.244, () => {
    g.block(0, 0.443, 0, 1.133, 0.881, 0.592, 0x4a5243, 0.122)
    for (let i = 0; i < 2; i++) {
      const y = 0.235 + i * 0.417
      g.block(0, y, -0.304, 1.042, 0.383, 0.051, 0x272d28)
      g.box(0, y, -0.332, 0.991, 0.353, 0.021, 0x5b5d49)
      for (const s of [-1, 1]) {
        for (let k = 0; k < 6; k++)
          g.box(0.374 * s, y - 0.093 + 0.036 * k, -0.348, 0.142, 0.016, 0.015, 0x24221b)
        for (const sign of [-1, 1])
          g.tube(
            [0.457 * s, y + 0.145 * sign, -0.343],
            [0.457 * s, y + 0.145 * sign, -0.355],
            0.015,
            0.013,
            0x261e18,
          )
      }
      for (let j = 0; j < (i ? 2 : 5); j++) {
        const x = i ? j * 0.44 - 0.22 : 0.123 * j - 0.246
        g.tube([x, y, -0.335], [x, y, -0.423], i ? 0.082 : 0.048, i ? 0.067 : 0.04, 0x242619, 12)
        g.box(x, y + 0.016, -0.427, 0.007, 0.04, 0.009, 0xe2c08d)
      }
    }
    g.box(0, 0.646, -0.352, 0.265, 0.233, 0.031, 0x251c17)
    g.box(0, 0.646, -0.371, 0.223, 0.192, 0.016, 0x9b682b)
    for (let j = 0; j < 12; j++)
      g.box(0.018 * j - 0.098, 0.706, -0.382, 0.004, j % 2 === 0 ? 0.033 : 0.019, 0.004, 0x4a2919)
    g.beam([0, 0.581, -0.383], [0.073, 0.711, -0.383], 0.007, 0.005, 0x9b2b17)
    for (let j = 0; j < 9; j++) {
      const a = j * 0.56
      g.tube(
        [-0.49 + j * 0.073, 0.882, 0.051],
        [-0.49 + (j + 1) * 0.073, 0.882 + 0.148 * Math.sin(a), 0.049],
        0.021,
        0.021,
        0x1c201b,
      )
    }
  })
  g.block(0.164, 1.027, 0.718, 0.387, 0.077, 0.304, 0x242b26)
  g.tube([0.197, 1.056, 0.701], [0.197, 1.123, 0.701], 0.092, 0.082, 0xd9ab59, 12)
  g.tube([0.197, 1.103, 0.701], [0.197, 1.155, 0.701], 0.063, 0.064, 0xa23519, 12)
  g.tube([0.111, 1.055, 0.736], [0.11, 1.06, 0.952], 0.018, 0.018, 0x1c1916)
  for (let i = 0; i < 4; i++) g.box(0.383, 1.022, 0.96 + 0.057 * i, 0.43, 0.052, 0.024, 0x282722)
  g.tube([-0.208, 1.016, 1.466], [-0.208, 2.23, 1.466], 0.024, 0.009, 0x68634d)
  return g
}

export function roadside(bench: boolean, ridge: boolean) {
  const g = new Form()
  // Keep a broken silhouette against the distant mountains.
  if (bench || ridge) {
    for (let j = 0; j < (bench ? 4 : 2); j++)
      g.box(
        -0.887,
        (bench ? 0.634 : 0.573) + (bench ? 0.159 : 0.52) * j,
        1.08,
        0.107,
        bench ? 0.132 : 0.139,
        6,
        tint(0x755235, 0.92 + 0.067 * (j % 3)),
      )
    for (const z of [-0.64, 0.99, 2.57]) {
      g.block(-0.87, 0.601, z, 0.132, 1.246, 0.127, bench ? 0x40443b : 0x644833)
      g.box(-0.801, 1.009, z, 0.027, 0.039, 0.041, 0x252418)
      if (bench) {
        g.box(-0.593, 0.389, z, 0.718, 0.153, 0.128, 0x383831)
        g.box(-0.351, 0.246, z, 0.11, 0.48, 0.119, 0x303026)
        g.box(-0.575, 0.732, z, 0.616, 0.081, 0.135, 0x474031)
      }
    }
    if (bench)
      for (let i = 0; i < 4; i++) g.box(-0.741 + 0.133 * i, 0.495, 1.012, 0.127, 0.067, 3.573, 0x875e38)
  } else {
    g.box(-1.432, 1.461, 2.95, 0.117, 2.907, 0.107, 0x514739)
    g.box(-1.432, 2.274, 2.96, 0.168, 0.538, 1.619, 0xd6b467)
    g.box(-1.331, 2.275, 2.96, 0.069, 0.461, 1.547, 0x305043)
    g.box(-1.285, 2.264, 2.974, 0.042, 0.076, 0.666, 0xf4eed5)
    for (const s of [-1, 1])
      g.beam([-1.272, 2.264, 3.291], [-1.272, 2.264 + s * 0.147, 3.138], 0.054, 0.061, 0xffedc7)
    for (let i = 0; i < 3; i++) g.box(-1.431, 0.853 + i * 0.179, 2.945, 0.133, 0.082, 0.12, 0xcc802f)
  }
  return g
}

// A folded patrol coat, with the same teal cloth, piping and reflective
// stripes as the wearable version. Both actors hold this single mesh.
export function foldedCoat() {
  const g = new Form()
  const teal = 0x187571
  g.block(0, 0, 0, 0.535, 0.171, 0.341, teal, 0.21)
  g.block(0, -0.067, 0.002, 0.523, 0.077, 0.338, 0x135654, 0.22)
  g.block(0, 0.079, 0, 0.514, 0.077, 0.344, 0x228582, 0.27)
  for (const s of [-1, 1]) {
    g.at(s * 0.124, 0.129, 0.008, 0.82 * s, () => {
      g.block(0, 0, 0, 0.169, 0.089, 0.367, teal, 0.32)
      g.block(0, 0.009, -0.093, 0.172, 0.091, 0.064, 0xe7c884, 0.26)
      g.block(0, 0.011, -0.089, 0.173, 0.094, 0.023, 0xfff6d6, 0.27)
    })
    g.box(s * 0.26, 0, 0, 0.022, 0.135, 0.123, 0xc6994e)
    g.box(s * 0.263, 0, 0, 0.022, 0.139, 0.046, 0xf4edd0)
    g.tube([-0.17, -0.015, 0.171 * s], [0.17, -0.015, 0.171 * s], 0.006, 0.006, 0x14373b)
    g.tube([-0.097, 0.16, 0.083 * s], [0.097, 0.16, 0.083 * s], 0.017, 0.018, 0x14373b)
  }
  return g
}

// Both halves hinge about the fold at y = 0. Handwriting faces the reader.
// The seal on the outside repeats the short, short, long family knock.
export function foldedNote(cover: boolean) {
  const g = new Form()
  const ink = 0x473e38
  const rng = new Random(842)
  g.box(0, -0.102, 0, 0.336, 0.204, 0.005, cover ? 0xf0cd88 : 0xffedb7)
  if (cover) {
    for (const side of [-1, 1])
      g.beam([0.167 * side, -0.004, 0.004], [0, -0.113, 0.004], 0.0027, 0.004, 0xba8e4a)
    g.box(0, -0.01, 0.004, 0.336, 0.002, 0.003, 0xbe8945)
    const strip = (x: number, width: number) => g.box(x, -0.113, 0.005, width, 0.024, 0.004, 0xbc3924)
    strip(-0.079, 0.032)
    strip(-0.024, 0.032)
    strip(0.066, 0.089)
  }
  for (let r = 0; r < 4; r++) {
    let x = -0.138
    const y = -0.049 - 0.031 * r
    for (let k = 0; k < 8; k++) {
      const w = rng.range(0.01, 0.031)
      const end = x + w
      if (end > 0.134) break
      const slope = rng.range(-0.006, 0.006)
      g.beam([x, y, -0.004], [end, y + slope, -0.004], 0.004, 0.003, ink)
      if (!cover) g.beam([x, y, 0.004], [end, y + slope, 0.004], 0.004, 0.003, ink)
      x = end + rng.range(0.006, 0.017)
    }
  }
  return g
}
