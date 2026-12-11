import { Random, TAU } from '../game/math'
import type { Prop } from '../game/world'
import { Geo, tint, type V } from './geometry'

export function plant(g: Geo, p: Prop, rng: Random) {
  const { type } = p
  const dark = 0x422e1c,
    bark = 0x5b4128
  if (type === 'rock') {
    g.orb(0, 0.21, 0, 0.67, 0.52, 0.55, rng.choice([0x6e685a, 0x797063, 0x8d7e6b]), 0)
    g.orb(-0.56, 0.15, 0.24, 0.368, 0.31, 0.295, 0x8e8169, 1)
    return
  }
  if (type === 'bush') {
    const c = rng.choice([0x5b6926, 0x7f8c33, 0x868139, 0x57642e, 0xad712a])
    for (let i = 0; i < 11; i++) {
      const a = rng.next() * TAU,
        r = rng.range(0.22, 0.77)
      g.orb(
        Math.cos(a) * r,
        0.39 - r * 0.19,
        Math.sin(a) * r,
        0.486,
        rng.range(0.38, 0.83),
        0.49,
        tint(c, rng.range(0.76, 1.22)),
        i % 2,
        0.38,
      )
    }
    return
  }
  g.tube([0, 0, 0], [0.089, 3.42, -0.104], 0.322, 0.187, bark, 8, true, 0.42)
  for (let i = 0; i < 6; i++) {
    const x = Math.sin(i * 1.047),
      z = Math.cos(i * 1.047)
    g.tube([x * 0.73, 0.02, z * 0.73], [x * 0.135, 0.81, z * 0.132], 0.077, 0.144, dark, 5, false)
  }
  if (type === 'pine') {
    const c = rng.choice([0x344a28, 0x455227, 0x384926, 0x495b30])
    for (let i = 0; i < 7; i++) {
      const y = 1.53 + i * 0.718,
        w = 1.86 - i * 0.21,
        a = rng.next()
      const center: V = [0.09, y + 2.03 - i * 0.089, -0.1]
      for (let j = 0; j < 18; j++) {
        const ang = a + (j * TAU) / 18,
          ang2 = ang + TAU / 18
        const r = w * (j % 2 ? 1 : 0.79)
        const left: V = [r * Math.cos(ang), y + (j % 2 ? 0 : 0.264), r * Math.sin(ang)]
        const next: V = [
          w * (j % 2 ? 0.79 : 1) * Math.cos(ang2),
          y + (j % 2 ? 0.264 : 0),
          w * (j % 2 ? 0.79 : 1) * Math.sin(ang2),
        ]
        g.tri(next, left, center, tint(c, rng.range(0.89, 1.2) + 0.024 * i))
        g.tri(left, next, [0, y + 0.49, 0], tint(c, 0.5))
      }
    }
    return
  }
  const c = p.tint || rng.choice([0xd18527, 0xb8601f, 0xbc4620, 0xa6972c, 0x96902f, 0xe19828, 0x73822d])
  g.tube([0.08, 2.78, -0.1], [-0.2, 5, 0.13], 0.215, 0.089, bark, 7)
  for (let i = 0; i < 9; i++) {
    const a = i * 2.4 + rng.range(-0.33, 0.33)
    const l = i === 8 ? 0.16 : rng.range(1.2, 1.88)
    const x = Math.cos(a) * l,
      z = Math.sin(a) * l,
      y = 3.24 + i * 0.261 + rng.range(-0.22, 0.22)
    const mid: V = [x * 0.66, y - 0.98, z * 0.66]
    g.tube([0, y - 1.96, 0], mid, 0.144, 0.1, bark, 6)
    g.tube(mid, [x, y, z], 0.102, 0.043, bark, 6)
    g.tube(mid, [x * 0.86 + 0.36, y - 0.18, z * 0.92 - 0.34], 0.066, 0.031, bark, 5)
    const leaf = tint(c, 0.78 + i * 0.047)
    g.orb(x, y, z, 1.33, 1.23, 1.24, leaf, 0, 0.41)
    for (let k = 0; k < 8; k++) {
      const t = rng.next() * TAU,
        r = rng.range(0.54, 1.29)
      const px = x + Math.cos(t) * r,
        pz = z + Math.sin(t) * r,
        py = y + rng.range(-0.62, 0.81)
      const s = rng.range(0.41, 0.897)
      const shade = tint(leaf, rng.range(0.85, 1.16))
      g.orb(px, py, pz, s, s * rng.range(0.75, 1.08), s * 0.89, shade, 1, 0.48)
      for (let j = 0; j < 6; j++) {
        const ax = px + rng.range(-s, s),
          ay = py + rng.range(-s, s),
          az = pz + rng.range(-s, s)
        const q = rng.range(0.08, 0.228)
        g.tri([ax - q, ay, az], [ax, ay + q * 0.71, az + q], [ax + q, ay + 0.032, az - q], shade)
      }
    }
  }
}
