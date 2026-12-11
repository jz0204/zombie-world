import { Random, type Point } from '../game/math'
import type { Building, Shop } from '../game/world'
import { Geo, tint } from './geometry'
import { labels } from './atlas'

export const height = (type: Shop) =>
  type === 'house' || type === 'lodge' ? 3.32 : type === 'warehouse' ? 5.1 : 4.36
const metal = 0x443e31
const pale = 0xe6d6ac
export function building(b: Building, cut = false) {
  const g = new Geo(),
    rng = new Random(120 + b.id)
  const { w, d, type, door } = b,
    h = height(type),
    face = d / 2,
    hw = w / 2
  const home = type === 'house' || type === 'lodge'
  const gap = type === 'garage' || type === 'warehouse' ? 3.8 : 2.05
  const awning = type === 'market' || type === 'diner'
  const base = type === 'lodge' ? 0x9b6842 : b.tint
  const trim =
    type === 'diner'
      ? 0x387572
      : type === 'garage'
        ? 0x336467
        : type === 'clinic'
          ? 0x6f9690
          : home
            ? 0x665645
            : 0xa43321
  const frontWall = (width: number, open: boolean, hasWindows: boolean, low: boolean) => {
    const wallH = low ? 0.62 : h
    const section = (cx: number, span: number) => {
      g.box(cx, wallH / 2, 0, span, wallH, 0.24, base, 0.58)
      const uv = labels.brick
      g.label(
        cx,
        wallH / 2,
        0.123,
        span,
        wallH,
        [uv[0], uv[1] + uv[3] * (1 - wallH / h), uv[2] * Math.min(1, span / 9), (uv[3] * wallH) / h],
        base,
      )
      g.box(cx, 0.24, 0.015, span + 0.026, 0.46, 0.319, home ? 0x70624f : tint(trim, 0.82))
      g.box(cx, 0.5, 0.015, span + 0.04, 0.09, 0.355, home ? pale : trim)
      if (!hasWindows || low || span < 2.25) return
      const count = Math.max(1, Math.floor(span / 2.35))
      const space = (span - 0.56) / count
      for (let i = 0; i < count; i++) {
        const x = cx + (i - (count - 1) * 0.5) * space,
          wi = space - (home ? 0.61 : 0.12),
          y = home ? 1.75 : 1.57,
          wh = home ? 1.41 : 1.89
        const lx = x - wi / 2,
          rx = x + wi / 2,
          bt = y - wh / 2,
          tp = y + wh / 2
        g.box(x, y, 0.171, wi + 0.13, wh + 0.13, 0.128, 0x2a251f)
        g.box(x, y, 0.25, wi, wh, 0.042, 0x263537, 0.4)
        g.quad([lx, y, 0.274], [rx, tp - 0.22, 0.274], [rx, tp, 0.274], [lx, tp, 0.274], 0x496261, 0.54, 1)
        g.quad(
          [lx, bt + 0.18, 0.275],
          [rx, y + 0.18, 0.275],
          [rx, y + 0.36, 0.275],
          [lx, bt + 0.36, 0.275],
          0x435657,
        )
        for (const s of [-1, 1]) g.box(x + wi * 0.5 * s, y, 0.29, 0.06, wh, 0.08, home ? pale : metal)
        g.box(x, y + wh * 0.24, 0.288, wi, 0.075, 0.08, metal)
        g.box(x, bt, 0.205, wi + 0.24, 0.102, 0.34, tint(base, 1.08))
        if (rng.chance(0.4)) {
          const sx = x + wi * 0.1
          for (let j = 0; j < 5; j++) {
            const a = j * 1.26
            g.beam(
              [sx, y, 0.301],
              [sx + Math.cos(a) * 0.45, y + Math.sin(a) * 0.45, 0.301],
              0.016,
              0.012,
              0x8e988d,
            )
          }
        }
        if (home || i % 3 === 0 || rng.chance(0.21)) {
          for (let j = 0; j < 2; j++) {
            g.at(
              x,
              y + j * 0.33 - 0.17,
              0.381 + j * 0.044,
              0,
              () => {
                const l = wi + 0.34
                g.box(0, 0, 0, l, 0.218, 0.085, rng.choice([0x9b6a39, 0x87522c, 0xb58048]))
                g.box(0, 0.052, 0.044, l - 0.08, 0.017, 0.007, 0x805132)
                for (const s of [-1, 1]) g.box(s * wi * 0.46, 0, 0.052, 0.049, 0.052, 0.028, metal)
              },
              0,
              j === 1 ? -0.31 : 0.27,
            )
          }
        } else if (i % 2 === 1)
          g.label(x, y - 0.17, 0.369, 0.7, 0.86, rng.chance(0.5) ? labels.sale : labels.poster)
      }
    }
    if (open) {
      const left = width / 2 + door - gap / 2,
        right = width - left - gap
      section((left - width) * 0.5, left)
      section((width - right) * 0.5, right)
      if (!low) {
        g.box(door, (h + 2.65) * 0.5, 0, gap + 0.08, h - 2.65, 0.24, base)
        for (const s of [-1, 1]) g.box(door + gap * 0.5 * s, 1.39, 0, 0.12, 2.78, 0.39, metal)
        g.box(door, 2.68, 0, gap + 0.2, 0.14, 0.4, metal)
        if (gap > 3)
          for (let i = 0; i < 6; i++) g.box(door, 2.64 + 0.156 * i, 0.161, gap, 0.13, 0.076, 0x82847a)
        g.box(door, 0.055, 0.46, gap, 0.09, 0.74, 0x938775)
        g.box(door, 0.12, 0.48, 1.37, 0.03, 0.64, 0x463c30)
        if (!home) g.label(door - 0.04, 0.88 + 2, 0.181, 1.2, 0.16, labels.hazard)
      }
    } else section(0, width)
    if (low) return
    if (!home) {
      g.box(0, h - 0.12, 0.053, width + 0.22, 0.19, 0.38, trim)
      g.box(0, h + 0.05, 0.033, width + 0.26, 0.137, 0.426, 0x655b48)
    } else {
      for (let i = 0.76; i < h; i += 0.31) g.box(0, i, -0.01, width, 0.044, 0.292, tint(base, 0.83))
    }
  }
  g.box(0, 0.029, 0, w, 0.058, d, 0x6e5c45)
  if (home) g.at(0, 0.065, 0, 0, () => g.label(0, 0, 0, w, d, labels.wood), -Math.PI / 2)
  else
    for (let i = -hw; i < hw; i += 1.2)
      for (let j = -face; j < face; j += 1.2) {
        const l = Math.min(1.2, hw - i),
          k = Math.min(1.2, face - j)
        g.box(
          i + l / 2,
          0.055,
          j + k / 2,
          l - 0.021,
          0.025,
          k - 0.021,
          rng.choice([0xa09680, 0xb3a791, 0xa9a08e, 0xa79f89]),
        )
      }
  g.at(0, 0, face, 0, () => frontWall(w, true, true, cut && b.dir === 1))
  g.at(0, 0, -face, Math.PI, () => frontWall(w, false, home, cut && b.dir === -1))
  for (const s of [-1, 1])
    g.at(hw * s, 0, 0, (s * Math.PI) / 2, () =>
      frontWall(d, false, home || type === 'diner', cut && s * b.dir === -1),
    )
  if (cut) {
    interior(g, b)
    return g
  }
  if (home) {
    const tilt = 0.38,
      l = (face + 0.59) / Math.cos(tilt)
    for (const s of [1, -1])
      g.at(
        0,
        h + 0.68,
        (s * (face + 0.59)) / 2,
        s < 0 ? Math.PI : 0,
        () => {
          g.box(0, 0, 0, w + 1, 0.17, l, 0x49382a)
          g.at(0, 0.09, 0, 0, () => g.label(0, 0, 0, w + 0.96, l - 0.05, labels.roof), -Math.PI / 2)
        },
        tilt,
      )
    for (const s of [-1, 1]) {
      const x = s * hw
      g.tri([x, h, -face * s], [x, h + 1.6, 0], [x, h, face * s], base)
    }
    g.box(0, h + 1.62, 0, w + 1.1, 0.18, 0.29, 0x644433)
    g.box(-hw * 0.63, h + 1.35, -1, 0.79, 2.1, 0.72, 0x825343)
    g.box(-hw * 0.63, h + 2.41, -1, 0.91, 0.2, 0.88, 0x493e34)
    g.box(door, 2.8, face + 0.51, 3.8, 0.16, 1.8, 0x775438)
    for (const s of [-1, 1]) g.box(door + s * 1.7, 1.44, face + 1.25, 0.13, 2.88, 0.13, pale)
    return g
  }
  g.box(0, h - 0.31, 0, w, 0.19, d, 0x59564b)
  for (let j = -hw + 0.72; j < hw; j += 1.25) g.box(j, h - 0.201, 0, 0.042, 0.04, d, 0x44443d)
  for (let i = 0; i < 2; i++) {
    const x = hw * 0.49 - i * 2.63,
      z = -1.33
    g.box(x, h - 0.05, z, 2, 0.37, 1.72, 0x413e32)
    g.box(x, h + 0.17, z, 1.78, 0.59, 1.52, 0x979582)
    g.box(x, h + 0.5, z, 1.9, 0.118, 1.67, 0xbab59e)
    g.tube([x, h + 0.56, z], [x, h + 0.606, z], 0.61, 0.61, 0x333129, 12)
    for (let k = 0; k < 7; k++) g.box(x, h + 0.612, z + (k - 3) * 0.145, 1.19, 0.048, 0.042, 0x8b8c80)
    for (let k = 0; k < 4; k++) g.box(x, h + k * 0.1, z + 0.765, 1.34, 0.043, 0.04, metal)
  }
  g.box(-hw * 0.52, h - 0.02, -1.25, w * 0.43, 0.33, 0.43, 0x938b75)
  if (awning) {
    const n = Math.ceil((w - 0.4) / 0.64),
      l = (w - 0.4) / n
    for (let i = 0; i < n; i++) {
      const x = (i - (n - 1) / 2) * l,
        c = i % 2 ? 0xf3ddad : trim
      g.at(x, 2.91, face + 0.78, 0, () => g.box(0, 0, 0, l + 0.003, 0.098, 1.52, c), 0.31)
      g.box(x, 2.58, face + 1.49, l + 0.003, 0.22, 0.082, tint(c, 0.91))
    }
    for (let i = 0; i < 4; i++) {
      const x = (i - 1.5) * w * 0.3
      g.beam([x, 2.21, face + 0.14], [x, 2.66, face + 1.42], 0.07, 0.076, metal)
    }
  } else g.box(0, 2.82, face + 0.24, w + 0.24, 0.16, 0.82, trim)
  const width = type === 'garage' ? 8.8 : 7.42
  g.box(0, 3.96, face + 0.26, width + 0.34, 1.66, 0.31, metal)
  g.box(0, 3.96, face + 0.434, width + 0.18, 1.55, 0.113, pale)
  g.label(0, 3.96, face + 0.5, width, 1.4, labels[type])
  for (let i = 0; i < 3; i++) {
    const x = (i - 1) * width * 0.35
    g.tube([x, 4.86, face + 0.25], [x, 4.86, face + 1], 0.034, 0.034, metal, 6)
    g.tube([x, 4.86, face + 1], [x, 4.72, face + 1], 0.086, 0.209, metal, 8)
    g.tube([x, 4.73, face + 1], [x, 4.69, face + 1], 0.11, 0.108, 0xf4daa2, 8)
  }
  for (const s of [-1, 1]) {
    g.tube([hw * s, 0.18, face + 0.21], [hw * s, h, face + 0.21], 0.077, 0.077, 0x625340)
    for (let i = 0; i < 5; i++) g.box(hw * s, i * 0.86 + 0.4, face + 0.21, 0.22, 0.088, 0.21, metal)
  }
  if (type === 'market') {
    for (let k = 0; k < 28; k++) {
      const x = rng.range(hw - 1.1, hw + 0.11),
        y = h - rng.next() ** 2 * 2.15
      g.orb(x, y, face + 0.33, 0.34, 0.25, 0.215, rng.choice([0x535c25, 0x696f27, 0x434e1f]), 1)
    }
  }
  return g
}

// Cross-section when the camera's line to the player passes through the building.
export function obstructs(b: Building, p: Point, dir: Point, tan: number) {
  const end = (height(b.type) + (b.type === 'house' || b.type === 'lodge' ? 1.65 : 0.65)) / tan
  for (let i = 0; i < end; i += 0.32) {
    if (Math.abs(b.x - p.x - i * dir.x) < b.w * 0.5 + 0.7 && Math.abs(b.z - p.z - i * dir.z) < b.d * 0.5 + 0.84)
      return true
  }
  return false
}

function interior(g: Geo, b: Building) {
  const r = new Random(b.id * 171),
    x = b.w / 2,
    z = b.d / 2,
    type = b.type
  const home = type === 'house' || type === 'lodge'
  const box = g.box.bind(g)
  // Door mat, weathered skirting and wall fittings give each room its own landmarks.
  box(b.door, 0.083, z - 0.519, 1.89, 0.026, 0.913, 0x534a37)
  for (let i = -3; i <= 3; i++) box(b.door + i * 0.227, 0.099, z - 0.49, 0.082, 0.011, 0.77, 0x6b5b46)
  for (const side of [-1, 1]) {
    box(0, 0.188, side * (z - 0.135), b.w - 0.25, 0.21, 0.061, 0x4c4233)
    box(side * (x - 0.135), 0.188, 0, 0.076, 0.21, b.d - 0.15, 0x4c4233)
  }
  const back = (dx: number, y: number, w: number, h: number, col: number) =>
    box(dx, y, -z + 0.16, w, h, 0.087, col)
  const placard = type === 'clinic' ? 0xcad7ca : home ? 0xb69768 : 0x907858
  if (b.dir === 1) {
    back(-x * 0.5, 2.02, 2.34, 1.31, metal)
    box(-x * 0.5, 2.02, -z + 0.188, 2.25, 1.24, 0.05, placard)
    for (let i = 0; i < 4; i++)
      g.at(
        -x * 0.5 - 0.81 + i * 0.513,
        2 + r.range(-0.16, 0.16),
        -z + 0.217,
        r.range(-0.035, 0.035),
        () => {
          if (i === 1) g.label(0, 0, 0, 0.497, 0.751, type === 'market' ? labels.sale : labels.poster)
          else {
            box(0, 0, 0, 0.42, 0.631, 0.016, r.choice([0xeadbba, 0xe3c89a, 0x9eae8f]))
            for (let j = 0; j < 5; j++) box(0, 0.16 - j * 0.081, 0.021, 0.273, 0.028, 0.014, 0x624c36)
          }
        },
        0,
        r.range(-0.21, 0.21),
      )
    if (!home) {
      for (let i = 0; i < 2; i++) {
        const y = 3.36 + i * 0.169
        back(0, y, b.w - 0.4, 0.076, 0x5c625a)
        for (let j = -x + 0.4; j < x; j += 2.1) box(j, y, -z + 0.19, 0.08, 0.129, 0.16, 0x383a33)
      }
      g.at(x - 0.16, 2.81, 0.249, -Math.PI / 2, () => g.label(0, 0, 0, 3.1, 0.74, labels[type]))
    }
  }
  if (home) {
    const c = r.choice([0x823e30, 0x4d6863, 0x986038])
    box(-x + 2.37, 0.079, 0.843, 3.81, 0.015, 2.48, c)
    for (const side of [-1, 1]) {
      box(-x + 2.37 + side * 1.7, 0.093, 0.843, 0.058, 0.014, 2.31, pale)
      box(-x + 2.37, 0.093, 0.843 + side * 1.074, 3.55, 0.012, 0.069, pale)
    }
    for (let j = 0; j < 7; j++) box(-x + 1 + j * 0.434, 0.092, 1.7, 0.226, 0.018, 0.08, 0xc89d69)
    const px = -x + 0.458
    g.tube([px, 0.077, -0.21], [px, 1.79, -0.21], 0.035, 0.033, 0x694a27)
    g.tube([px, 0.087, -0.21], [px, 0.146, -0.21], 0.218, 0.209, metal)
    g.tube([px, 1.53, -0.21], [px, 1.907, -0.21], 0.331, 0.19, pale, 10)
  } else if (type === 'garage' || type === 'warehouse') {
    for (const side of [-1, 1]) {
      box(-2.39 + side * 1.28, 0.093, 0, 0.094, 0.022, 5.32, 0xc4a845)
      for (let k = 0; k < 3; k++) {
        const py = 0.096 + k * 0.262
        g.tube([x - 0.794, py, -2], [x - 0.794, py + 0.26, -2], 0.432, 0.437, 0x252823, 12)
      }
    }
    g.tube([x - 0.794, 0.872, -2], [x - 0.794, 0.88, -2], 0.264, 0.261, 0x100e0c, 12)
    if (type === 'garage') g.at(-2.399, 0.09, -0.236, 0, () => box(0, 0, 0, 3.2, 0.021, 0.069, 0xdaba53))
  } else if (type === 'clinic') {
    for (const s of [-1, 1]) box(s * 0.833, 0.078, 0, 0.117, 0.012, b.d - 0.3, 0x538e82)
    box(-0.77, 2.5, -z + 0.24, 0.711, 0.187, 0.034, 0xbc3628)
    box(-0.77, 2.5, -z + 0.24, 0.189, 0.71, 0.036, 0xbc3628)
    for (let j = 0; j < 2; j++) {
      const u = -x + 2.36 + j * 2.331
      g.tube([u, 0, -2.51], [u, 2.246, -2.51], 0.031, 0.029, metal)
      box(u, 2.21, -2.51, 0.48, 0.04, 0.04, metal)
      box(u - 0.166, 1.989, -2.51, 0.183, 0.354, 0.124, 0xd6dad1)
    }
  } else if (type === 'diner') {
    for (const s of [-1, 1])
      for (const a of [-1, 1]) {
        const u = s * 2,
          v = a * 1
        g.tube([u, 0.097, v], [u, 0.449, v], 0.086, 0.082, metal)
        g.tube([u, 0.449, v], [u, 0.617, v], 0.337, 0.335, 0x9b3b29, 10)
      }
  }
  for (let j = 0; j < (home ? 8 : 34); j++) {
    const u = r.range(-x + 0.39, x - 0.39),
      v = r.range(-z + 0.27, z - 0.38)
    g.at(u, 0.104, v, r.next() * Math.PI, () => {
      if (r.chance(0.45)) {
        box(0, 0, 0, 0.257, 0.012, 0.33, r.choice([0xcdb997, 0xbdb7a2, 0xc9c1ac]))
        for (let k = 0; k < 3; k++) box(0, 0.009, k * 0.049, 0.168, 0.012, 0.021, 0x857969)
      } else if (r.chance(0.27))
        g.orb(0, 0.045, 0, 0.083, 0.087, 0.156, r.choice([0x8c391e, 0x427566, metal]), 1)
      else box(0, 0, 0, r.range(0.06, 0.26), 0.026, 0.132, 0x655b49)
    })
  }
}
