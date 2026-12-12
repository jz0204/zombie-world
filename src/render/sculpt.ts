import { Geo, type V } from './geometry'
import { TAU } from '../game/math'

// Cross sections run from bottom to top. Offset the centres independently to
// shape the calf, jaw, bent wrists and the drape of fabric over the shoulders.
export type Ring = [y: number, rx: number, rz: number, z?: number, light?: number, x?: number]

function normal(left: V, right: V, below: V, above: V): V {
  const a = right[0] - left[0],
    b = right[2] - left[2]
  const x = above[0] - below[0],
    y = above[1] - below[1],
    z = above[2] - below[2]
  return [-b * y, b * x - a * z, a * y]
}
export class Form extends Geo {
  constructor(readonly sides = 12) {
    super()
  }

  loft(col: number, sections: Ring[], count = this.sides, caps = true) {
    const rings = sections.map(([y, rx, rz, z = 0, , x = 0]) =>
      Array.from({ length: count }, (_, i): V => {
        const t = (i * TAU) / count
        return [x + Math.sin(t) * rx, y, z + Math.cos(t) * rz]
      }),
    )
    const end = rings.length - 1
    const normals = rings.map((ring, i) =>
      ring.map((_, j) =>
        normal(
          ring[(j + count - 1) % count],
          ring[(j + 1) % count],
          rings[Math.max(0, i - 1)][j],
          rings[Math.min(end, i + 1)][j],
        ),
      ),
    )
    for (let i = 0; i < end; i++) {
      const a = rings[i],
        b = rings[i + 1],
        n = normals[i],
        m = normals[i + 1]
      for (let j = 0; j < count; j++) {
        const k = (j + 1) % count
        this.surface(
          [a[j], a[k], b[k], b[j]],
          [n[j], n[k], m[k], m[j]],
          col,
          sections[i][4] ?? 1,
          sections[i + 1][4] ?? 1,
        )
      }
    }
    if (caps)
      for (let j = 1; j < count - 1; j++) {
        this.tri(rings[0][0], rings[0][j + 1], rings[0][j], col, sections[0][4] ?? 0.72)
        this.tri(rings[end][0], rings[end][j], rings[end][j + 1], col, sections[end][4] ?? 1)
      }
  }
  // Draw an inset strip along the front or back of the garment.
  seam(c: number, w: number, path: V[]) {
    for (let i = 1; i < path.length; i++) {
      const [x, y, z] = path[i - 1],
        [u, v, h] = path[i]
      this.quad([x - w, y, z], [x + w, y, z], [u + w, v, h], [u - w, v, h], c)
    }
  }
  ellipsoid(x: number, y: number, z: number, rx: number, ry: number, rz: number, col: number, n = 8) {
    const rings: Ring[] = []
    for (let i = 0; i <= 5; i++) {
      const a = 1.435 * (i / 2.5 - 1),
        t = Math.cos(a)
      rings.push([y + ry * Math.sin(a), rx * t, rz * t, z, 0.73 + 0.068 * i, x])
    }
    this.loft(col, rings, n)
  }
}
