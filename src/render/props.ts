import { Random, TAU, seedAt } from '../game/math'
import type { Prop } from '../game/world'
import { Geo, tint, type V } from './geometry'
import { hasLamp } from '../game/keeper'
import { kettle, pier, wildGreens, lookout } from './lakeside'
import { vehicle } from './vehicle'
import { plant } from './nature'
import { labels } from './atlas'

const iron = 0x49463a,
  dark = 0x2a2b24,
  pale = 0xe6ddbb,
  wood = 0x966638,
  red = 0xb5321c
export function propGeometry(g: Geo, p: Prop) {
  const { type: t, length: l } = p
  const r = new Random(seedAt(p.x, p.z))
  const box = g.box.bind(g),
    tube = g.tube.bind(g)
  const both = [-1, 1]
  switch (t) {
    case 'pier':
      pier(g, r, !!p.site && hasLamp(p.site))
      break
    case 'lookout':
      lookout(g)
      break
    case 'tree':
    case 'bush':
    case 'pine':
    case 'rock':
      if (p.site?.kind === 'gather') wildGreens(g, r)
      else plant(g, p, r)
      break
    case 'wreck':
      vehicle(g, { ...p, type: 'car' })
      for (const s of both) {
        g.tube([1.83, 1.26, 0.43 * s], [1.83, 1.57, 0.43 * s], 0.416, 0.416, 0x2b2924, 11)
        g.tube([1.83, 1.57, 0.43 * s], [1.83, 1.588, 0.43 * s], 0.233, 0.232, 0x514939, 9)
      }
      break
    case 'cabinet':
      g.block(0, 0.87, 0, 1.64, 1.714, 0.77, 0x687469, 0.058, 0.05)
      for (const side of both) {
        box(side * 0.408, 0.88, 0.417, 0.743, 1.53, 0.076, 0x859287)
        box(side * 0.126, 0.947, 0.463, 0.067, 0.218, 0.051, dark)
        for (let i = 0; i < 4; i++) box(side * 0.406, 1.28 + 0.08 * i, 0.462, 0.48, 0.023, 0.012, iron)
      }
      box(-0.21, 1.783, 0.09, 0.65, 0.166, 0.46, 0x67462b)
      box(0.33, 1.881, 0, 0.362, 0.331, 0.497, 0x9a744b)
      break
    case 'racks':
      for (const side of both) for (const end of both) box(1.124 * side, 1, 0.57 * end, 0.102, 2, 0.119, iron)
      for (const h of [0.2, 1.14]) {
        box(0, h, 0, 2.421, 0.125, 1.23, 0x845731)
        for (const x of [-0.77, 0, 0.77]) {
          const col = r.choice([0xb78346, 0x805938, 0x647244])
          box(x, h + 0.431, 0, 0.657, 0.72, 1.03, col)
          box(x, h + 0.44, 0, 0.13, 0.733, 1.044, tint(col, 1.28))
          for (const s of both) box(x - 0.196, h + 0.529, 0.522 * s, 0.14, 0.103, 0.035, pale)
        }
      }
      break
    case 'counter':
      box(0, 0.869, 0, 1.33, 0.12, 1.14, pale)
      box(0, 0.438, 0, 0.19, 0.878, 0.19, iron)
      for (const s of both) {
        g.tube([s * 0.357, 0.935, 0], [s * 0.357, 0.974, 0], 0.196, 0.209, 0xf6f2d7, 12)
        g.tube([s * 0.459, 0.931, 0.369], [s * 0.459, 1.114, 0.369], 0.066, 0.075, red, 8)
      }
      box(0.061, 1.111, 0.139, 0.186, 0.342, 0.148, red)
      break
    case 'table':
      box(0, 0.614, 0, 1.508, 0.141, 0.837, wood)
      for (const s of both)
        for (const j of both) box(0.606 * s, 0.292, 0.291 * j, 0.107, 0.599, 0.097, 0x503623)
      g.at(0.349, 0.724, -0.018, 0.216, () => {
        box(0, 0, 0, 0.396, 0.08, 0.523, 0x702b1b)
        box(0, 0.044, 0, 0.156, 0.01, 0.263, pale)
      })
      g.tube([-0.23, 0.688, 0.137], [-0.23, 0.843, 0.137], 0.084, 0.078, 0x596554)
      box(-0.423, 0.696, -0.17, 0.357, 0.032, 0.219, pale)
      break
    case 'van':
    case 'truck':
    case 'car':
      vehicle(g, p)
      break
    case 'lamp':
      g.block(0, 0.276, 0, 0.42, 0.557, 0.425, iron, 0.35, 0.05, 0.72)
      tube([0, 0, 0], [0, 4.74, 0], 0.095, 0.068, iron)
      tube([0, 4.74, 0], [0, 5.12, 0.374], 0.07, 0.067, iron)
      tube([0, 5.12, 0.374], [0, 5.12, 1.57], 0.068, 0.061, iron)
      tube([0, 4.29, 0], [0, 5.12, 0.88], 0.038, 0.036, iron, 6)
      g.block(0, 5.12, 1.63, 0.49, 0.246, 1, 0x545248, 0.33, 0.1, 0.75)
      g.block(0, 4.986, 1.67, 0.41, 0.11, 0.8, 0xffe6ad, 0.47)
      for (const y of [1.26, 1.57]) tube([0, y, 0], [0, y + 0.056, 0], 0.102, 0.102, 0xcaa33b)
      break
    case 'pole':
      tube([0, 0, 0], [0, 5.85, 0], 0.149, 0.109, 0x5f4028, 9)
      for (const y of [4.93, 5.49]) {
        box(0, y, 0, 0.142, 0.152, 2, 0x735237)
        for (const s of [-0.86, -0.48, 0.48, 0.86])
          tube([0, y + 0.05, s], [0, y + 0.24, s], 0.072, 0.064, dark, 6)
      }
      box(0.15, 3.81, 0, 0.37, 0.66, 0.46, 0x868168)
      if (l)
        for (const s of [-0.86, 0, 0.86]) {
          let a: V = [0, 5.7, s]
          for (let i = 1; i <= 14; i++) {
            const b: V = [
              (l * i) / 14,
              5.7 - Math.sin((Math.PI * i) / 14) * (0.95 + s * 0.159),
              s - (1.81 * i) / 14,
            ]
            tube(a, b, 0.018, 0.018, 0x302a23, 4, false)
            a = b
          }
        }
      break
    case 'sign':
      tube([0, 0, 0], [0, 2.59, 0], 0.059, 0.046, 0x777568, 6)
      g.at(
        0,
        1.93,
        0,
        0,
        () => {
          tube([0, 0, -0.061], [0, 0, 0.061], 0.598, 0.598, pale, 8)
          tube([0, 0, 0.061], [0, 0, 0.078], 0.547, 0.547, 0xb61d12, 8)
          g.at(0, 0, 0.081, 0, () => g.label(0, 0, 0, 0.856, 0.41, labels.stop), 0, -Math.PI / 8)
        },
        0,
        Math.PI / 8,
      )
      box(0, 2.696, 0, 1.44, 0.244, 0.075, 0x345342)
      g.label(0, 2.696, 0.04, 1.407, 0.212, labels.sign)
      break
    case 'fence':
    case 'rail': {
      const fence = t === 'fence',
        col = fence ? 0x87582f : 0x555648
      const n = Math.ceil(l / 2.13),
        h = fence ? 1.65 : 1.44
      for (let i = 0; i <= n; i++) box(-l / 2 + (i * l) / n, h / 2, 0, 0.111, h + 0.145, 0.1, col)
      for (const y of [0.246, h - 0.14]) box(0, y, -0.03, l, 0.083, 0.09, col)
      if (fence)
        for (let i = -l / 2 + 0.13; i < l / 2; i += 0.253) {
          if (r.chance(0.082)) continue
          const H = r.range(1.53, 1.79)
          box(i, H / 2, 0.061, 0.225, H, 0.088, r.choice([0x886036, 0x91663a, 0x855431]))
        }
      else
        for (let i = -l / 2; i < l / 2 - 1.22; i += 0.361) {
          g.beam([i, 0.17, 0], [i + 1.23, 1.39, 0], 0.014, 0.016, iron)
          g.beam([i + 1.23, 0.17, 0], [i, 1.39, 0], 0.014, 0.016, iron)
        }
      break
    }
    case 'bin':
      g.block(0, 0.68, 0, 1.62, 1.14, 1.045, 0x375747, 0.09, 0.032, 1.09)
      for (const s of both) {
        box(s * 0.45, 1.29, 0, 0.874, 0.136, 1.185, dark)
        box(s * 0.84, 0.92, 0, 0.26, 0.19, 0.35, iron)
        for (const j of both) box(s * 0.63, 0.117, j * 0.355, 0.17, 0.216, 0.121, 0x231e19)
        for (let i = -1; i < 2; i++) box(s * 0.45 + i * 0.24, 1.373, 0, 0.089, 0.056, 0.96, iron)
      }
      g.label(0, 0.996, 0.577, 0.65, 0.196, labels.hazard)
      break
    case 'trash':
      for (const s of both) {
        g.orb(s * 0.23, 0.34, s * 0.135, 0.415, 0.418, 0.33, 0x2a2a26, 0)
        g.orb(s * 0.24, 0.789, s * 0.145, 0.118, 0.127, 0.145, 0x383932, 1)
      }
      box(-0.34, 0.18, 0.39, 0.42, 0.36, 0.39, 0x997649)
      break
    case 'crate': {
      const green = p.site?.id === 'intro' || p.site?.id === 'fuse' || p.site?.id === 'battery'
      const c = green ? 0x7c8045 : 0x996332,
        strap = green ? 0x464831 : 0x5b452c
      g.block(0, 0.484, 0, 1.31, 0.871, 0.936, c, 0.08, 0.039)
      box(0, 0.928, 0, 1.37, 0.112, 1, c)
      for (const y of [0.106, 0.733]) box(0, y, 0, 1.35, 0.111, 1.006, strap)
      for (const s of both) {
        box(s * 0.48, 0.51, 0, 0.109, 0.99, 1.028, strap)
        box(s * 0.48, 0.787, 0.534, 0.123, 0.159, 0.052, 0xb3985d)
        box(s * 0.674, 0.58, 0, 0.065, 0.122, 0.43, dark)
      }
      box(0, 0.404, 0.48, 0.641, 0.23, 0.039, 0xf2dca5)
      g.label(0, 0.404, 0.506, 0.592, 0.179, labels.hazard)
      box(0, 0.996, 0, 0.124, 0.033, 0.574, 0xe0d4aa)
      box(0, 0.996, 0, 0.605, 0.033, 0.124, 0xe0d4aa)
      break
    }
    case 'log':
      for (let j = 0; j < 3; j++)
        for (let i = 0; i < 3 - j; i++) {
          const y = 0.192 + j * 0.311,
            z = (i - (2 - j) * 0.5) * 0.364
          const w = r.range(0.74, 1.12)
          tube([-w, y, z], [w, y, z], 0.199, 0.199, r.choice([0x624023, 0x75502b, 0x805630]), 9)
          for (const s of both) tube([s * w, y, z], [s * (w + 0.01), y, z], 0.155, 0.155, 0xd4a066, 9)
        }
      break
    case 'barrier':
      for (const s of both) {
        box(s * 0.817, 0.48, 0, 0.11, 0.94, 0.11, iron)
        box(s * 0.817, 0.085, 0, 0.24, 0.12, 0.686, dark)
      }
      box(0, 0.82, 0, 2.12, 0.446, 0.172, pale)
      for (const s of both)
        g.at(0, 0.82, s * 0.088, s < 0 ? Math.PI : 0, () => g.label(0, 0, 0, 2.03, 0.36, labels.hazard))
      break
    case 'cone':
      box(0, 0.049, 0, 0.574, 0.099, 0.574, 0x3e3526)
      tube([0, 0.09, 0], [0, 0.82, 0], 0.251, 0.057, 0xed581a)
      tube([0, 0.41, 0], [0, 0.56, 0], 0.176, 0.132, 0xf4dfb5)
      break
    case 'hydrant':
      tube([0, 0.04, 0], [0, 0.8, 0], 0.174, 0.179, red)
      tube([-0.278, 0.514, 0], [0.28, 0.514, 0], 0.118, 0.118, 0x792816)
      for (const y of [0.086, 0.74]) tube([0, y, 0], [0, y + 0.087, 0], 0.226, 0.226, red)
      g.orb(0, 0.806, 0, 0.19, 0.166, 0.195, 0xcb371b)
      break
    case 'bench':
      for (let i = 0; i < 4; i++) box(0, 0.55, 0.15 * i - 0.237, 2, 0.096, 0.137, wood)
      for (let i = 0; i < 3; i++) box(0, 0.77 + i * 0.166, -0.31, 2, 0.137, 0.075, wood)
      for (const s of both) {
        box(s * 0.784, 0.56, -0.35, 0.076, 1.129, 0.126, dark)
        box(s * 0.784, 0.264, 0.181, 0.105, 0.521, 0.144, dark)
      }
      break
    case 'well':
      for (let i = 0; i < 14; i++) {
        const a = (i * TAU) / 14
        g.at(0.786 * Math.sin(a), 0.539, 0.786 * Math.cos(a), a, () =>
          box(0, 0, 0, 0.36, 1.07, 0.271, r.choice([0x857c69, 0x72685a, 0xa1937c])),
        )
      }
      tube([0, 0, 0], [0, 0.786, 0], 0.711, 0.71, 0x386371, 12)
      for (const s of both) box(0.78 * s, 1.259, 0, 0.146, 2.51, 0.153, wood)
      tube([-0.91, 1.89, 0], [0.91, 1.89, 0], 0.083, 0.095, iron)
      g.block(0, 2.53, 0, 2.33, 0.29, 2.15, 0x885333, 0.06, 0.02, 0.77)
      break
    case 'vending':
      g.block(0, 1.17, 0, 1.24, 2.34, 0.908, 0x8a241c, 0.11, 0.041)
      g.label(-0.117, 1.218, 0.46, 0.845, 1.938, labels.cola)
      box(0.424, 1.3, 0.469, 0.192, 1.48, 0.063, dark)
      for (let i = 0; i < 7; i++)
        box(0.424, 0.997 + i * 0.132, 0.509, 0.134, 0.066, 0.028, r.choice([0xeecc84, 0x80865a, 0xbb5a36]))
      box(-0.117, 0.44, 0.478, 0.75, 0.28, 0.044, 0x221b16)
      break
    case 'shelf':
      box(0, 1.027, -0.328, 2.46, 2.08, 0.117, 0x595644)
      for (const s of both) box(s * 1.192, 1, 0, 0.084, 2, 0.83, iron)
      for (let i = 0; i < 5; i++) {
        box(0, 0.19 + i * 0.452, 0, 2.43, 0.07, 0.796, 0x978d72)
        if (i < 4)
          for (let j = 0; j < 7; j++) {
            if (r.chance(0.5)) continue
            const h = r.range(0.17, 0.364),
              c = r.choice([0xb73d1f, 0xc9ab56, 0x576733, 0x568591, 0x913e2e, 0x725337])
            const x = (j - 3) * 0.32,
              z = r.range(-0.06, 0.19),
              y = 0.227 + i * 0.452
            box(x, y + h / 2, z, 0.21, h, 0.21, c)
            box(x, y + h * 0.66, z, 0.219, 0.067, 0.219, pale)
          }
      }
      break
    case 'desk':
      box(0, 0.523, 0, 1.8, 1, 0.89, 0x735233)
      box(0, 1.065, 0, 1.94, 0.1, 0.983, 0xb09b75)
      g.block(0.46, 1.29, 0, 0.54, 0.336, 0.552, iron, 0.04, 0.044, 0.76)
      box(0.46, 1.447, -0.2, 0.437, 0.235, 0.151, dark)
      box(-0.364, 1.122, 0.166, 0.45, 0.031, 0.404, pale)
      break
    case 'bed':
      box(0, 0.283, 0, 1.496, 0.54, 2.27, wood)
      g.block(0, 0.618, 0, 1.5, 0.269, 2.26, 0xddd1aa)
      g.block(0, 0.753, 0.333, 1.532, 0.239, 1.611, 0x677d74)
      g.block(0, 0.829, -0.798, 1.169, 0.193, 0.505, pale, 0.29)
      break
    case 'sofa':
      g.block(0, 0.37, 0, 2.756, 0.69, 1, 0x714a32)
      g.block(0, 0.799, -0.36, 2.72, 0.79, 0.34, 0x7c4d33)
      for (const s of both) {
        g.block(s * 1.256, 0.697, 0, 0.32, 0.563, 1.04, 0x694531)
        g.block(s * 0.54, 0.713, 0.128, 1.042, 0.163, 0.756, 0x8b6142)
      }
      break
    case 'tower':
      for (const a of both)
        for (const b of both) {
          tube([1.82 * a, 0, 1.82 * b], [0.226 * a, 10, 0.226 * b], 0.104, 0.066, iron, 6)
          for (let i = 0; i < 5; i++) {
            const u = 1.82 - i * 0.32,
              v = u - 0.32
            g.beam([a * u, i * 2, b * u], [-a * v, i * 2 + 2, b * v], 0.074, 0.071, i % 2 ? pale : red)
            g.beam([a * u, i * 2, b * u], [a * v, i * 2 + 2, -b * v], 0.074, 0.071, i % 2 ? pale : red)
          }
        }
      tube([0, 10, 0], [0, 13, 0], 0.117, 0.096, red, 6)
      g.orb(0, 13, 0, 0.2, 0.2, 0.2, 0xff4227)
      tube([0, 7, 0], [0, 7.3, 0.72], 0.23, 1, 0xc6b89d, 12)
      break
    case 'pump':
      g.block(0, 0.71, 0, 1.25, 1.39, 0.799, red)
      box(0, 1.69, 0, 1.35, 0.966, 0.892, pale)
      for (const s of both) box(0, 1.75, 0.46 * s, 0.974, 0.436, 0.064, iron)
      break
    case 'tank':
      tube([0, 0.03, 0], [0, 3.78, 0], 1.271, 1.271, 0x8c8374, 12)
      for (const y of [0.3, 3.44]) tube([0, y, 0], [0, y + 0.1, 0], 1.32, 1.32, iron, 12)
      break
    case 'radio':
      box(0, 0.814, 0, 1.82, 1.6, 1, 0x59604b)
      box(0, 1.262, 0.549, 1.57, 0.41, 0.124, dark)
      g.label(0, 0.55, 0.508, 1.28, 0.278, labels.hazard)
      for (let i = 0; i < 4; i++) box(0.56 - i * 0.3, 1.27, 0.63, 0.12, 0.13, 0.078, i === 0 ? red : 0xafb056)
      break
    case 'graves':
      g.block(0, 0.58, 0, 0.861, 1.16, 0.278, 0x8a8a7a)
      box(0, 0.751, 0.149, 0.411, 0.093, 0.067, iron)
      box(0, 0.63, 0.152, 0.075, 0.545, 0.067, iron)
      break
    case 'boat':
      g.block(0, 0.36, 0, 4, 0.714, 1.57, 0x69462b, 0.389, 0.14)
      g.block(0, 0.703, 0, 3.66, 0.14, 1.2, 0x322516, 0.4)
      for (const x of [-0.95, 0.39]) box(x, 0.817, 0, 0.36, 0.128, 1.4, wood)
      break
  }
}

export function campModel(g: Geo) {
  kettle(g)
  for (let i = 0; i < 12; i++) {
    const a = (i * TAU) / 12
    g.orb(
      0.72 * Math.sin(a),
      0.166,
      0.72 * Math.cos(a),
      0.23,
      0.197,
      0.223,
      tint(0x736859, 1 + 0.2 * Math.sin(a * 3)),
      1,
    )
    if (i % 3 === 0)
      g.tube(
        [0.56 * Math.sin(a), 0.114, 0.56 * Math.cos(a)],
        [-0.22 * Math.sin(a), 0.611, -0.22 * Math.cos(a)],
        0.144,
        0.114,
        0x573620,
        6,
      )
  }
  g.orb(0, 0.29, 0, 0.46, 0.19, 0.46, 0xe45511)
}

export function barricade(g: Geo) {
  for (const sign of [-1, 1]) {
    g.box(sign * 0.922, 0.863, 0, 0.149, 1.726, 0.185, 0x5e3e26)
    g.at(
      0,
      0.984,
      0.085 * sign,
      0,
      () => {
        g.box(0, 0, 0, 2.54, 0.191, 0.105, 0x966238)
        for (const side of [-1, 1]) g.box(side * 1.1, 0, 0.07 * sign, 0.037, 0.038, 0.044, 0x39362e)
      },
      0,
      sign * 0.46,
    )
  }
  for (let i = 0; i < 6; i++) {
    g.box(0, 0.168 + i * 0.267, 0, 2.19, 0.234, 0.091, i % 2 ? 0x895633 : 0xa6723e)
    for (const sign of [-1, 1]) g.box(0.904 * sign, 0.183 + i * 0.267, 0, 0.09, 0.06, 0.233, 0x463e31)
  }
  g.box(0, 1.68, 0, 2.21, 0.077, 0.263, 0x65412a)
}
