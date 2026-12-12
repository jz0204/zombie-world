import { Random, TAU } from '../game/math'
import { sprig } from './foliage'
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
    for (let i = 0; i < 20; i++) {
      const a = i * 2.4 + rng.next() * 0.37
      const l = rng.range(0.91, 1.37),
        tilt = i * 0.053 + 0.05
      sprig(
        g,
        [0, 0.164, 0],
        a,
        tilt,
        rng.range(-0.27, 0.27),
        rng.range(0.65, 1.24),
        l,
        tint(c, rng.range(0.9, 1.25) + i * 0.016),
        i % 6,
      )
    }
    return
  }
  const conifer = type === 'pine'
  const fork: V = [0.089, 2.9, -0.104]
  g.tube([0, 0, 0], fork, 0.305, 0.174, bark, 9, true, 0.47)
  for (let i = 0; i < 6; i++) {
    const a = (i * TAU) / 6,
      x = Math.sin(a),
      z = Math.cos(a)
    g.tube([x * 0.73, 0.02, z * 0.73], [x * 0.135, 0.81, z * 0.132], 0.061, 0.132, dark, 5, false)
  }
  if (conifer) {
    g.tube(fork, [0.11, 7.13, 0.021], 0.178, 0.028, bark, 7)
    const c = rng.choice([0x455933, 0x556a37, 0x364d31, 0x4f6538])
    // Whorls droop downwards at the foot and grow upright at the tip.
    for (let i = 0; i < 11; i++) {
      const r = 2.32 - i * 0.173,
        y = 2.37 + i * 0.46
      const off = rng.next() * TAU
      const shoots = 12 - Math.floor(i * 0.58)
      for (let j = 0; j < shoots; j++) {
        const a = off + (j * TAU) / shoots + rng.range(-0.13, 0.13)
        const len = r * rng.range(0.79, 1.09)
        const tilt = rng.range(-0.6, -0.27) + i * 0.061 + (i > 8 ? 0.34 : 0)
        const base: V = [0.07, y + rng.range(-0.17, 0.17), -0.06]
        const col = tint(c, rng.range(0.92, 1.35) + 0.025 * i)
        sprig(g, base, a, tilt, rng.range(-0.47, 0.47), len * 0.78, len, col, 6 + (j % 2))
        if (j % 2 === 0) sprig(g, base, a + 0.21, tilt + 0.4, 0.2, len * 0.67, len * 0.72, tint(col, 1.12), 7)
      }
    }
    return
  }

  const c = p.tint || rng.choice([0xd18527, 0xb8601f, 0xbc4620, 0xa6972c, 0x96902f, 0xe19828, 0x73822d])
  g.tube(fork, [-0.2, 5.12, 0.13], 0.175, 0.078, bark, 7)
  for (let i = 0; i < 9; i++) {
    const a = i * 2.4 + rng.range(-0.29, 0.29)
    const l = i === 8 ? 0.16 : rng.range(1.15, 1.84)
    const x = Math.cos(a) * l,
      z = Math.sin(a) * l
    const y = 3.16 + i * 0.268 + rng.range(-0.22, 0.22)
    const mid: V = [x * 0.69, y - 0.91, z * 0.64]
    g.tube([0.04, y - 1.89, -0.05], mid, 0.125, 0.081, bark, 6)
    g.tube(mid, [x, y, z], 0.092, 0.028, bark, 5)
    for (const side of [-1, 1]) {
      const tx = x * 0.84 + side * 0.46,
        tz = z * 0.89 - side * 0.53
      g.tube(mid, [tx, y - 0.2, tz], 0.054, 0.024, dark, 4)
      sprig(g, [tx, y - 0.22, tz], a + side * 0.63, -0.17, 0.18 * side, 1.22, 1.35, c, side < 0 ? 4 : 5)
    }
    const leaf = tint(c, 0.91 + i * 0.051)
    for (let j = 0; j < 17; j++) {
      const bearing = a + 2.4 * j + rng.range(-0.24, 0.24)
      const tilt = -0.54 + 0.087 * j + rng.range(-0.18, 0.18)
      const base: V = [x * 0.86, y - 0.14 + rng.range(-0.13, 0.18), z * 0.86]
      const width = rng.range(1.36, 2.07),
        length = rng.range(1.47, 2.09)
      const shade = tint(leaf, rng.range(0.81, 1.08) + j * 0.013)
      sprig(g, base, bearing, tilt, rng.range(-0.42, 0.42), width, length, shade, j % 4)
    }
  }
}
