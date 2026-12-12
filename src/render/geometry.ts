import * as T from 'three'
import { TAU } from '../game/math'

// Geometry is batched by scenery section or moving joint, never one draw call per detail.
export type V = [number, number, number]
const temp = new T.Vector3(),
  other = new T.Vector3(),
  axis = new T.Vector3(),
  up = new T.Vector3(0, 1, 0)
const unit = new T.Vector3(1, 1, 1)
const palette = new Map<number, T.Color>()
export function color(n: number) {
  if (!palette.has(n)) palette.set(n, new T.Color(n))
  return palette.get(n)!
}
export function tint(n: number, v: number) {
  return (
    (Math.min(255, (n >> 16) * v) << 16) |
    (Math.min(255, ((n >> 8) & 255) * v) << 8) |
    Math.min(255, (n & 255) * v)
  )
}

const forms = [
  new T.DodecahedronGeometry(1, 0),
  new T.IcosahedronGeometry(1, 0),
  new T.IcosahedronGeometry(1, 1),
]
const defaultUV = [0.998, 0.998]
type UV = number[]
export class Geo {
  private pos: number[] = []
  private rgb: number[] = []
  private uv: number[] = []
  private matrix = new T.Matrix4()
  private smooth?: Map<number, V>
  get size() {
    return this.pos.length
  }
  private put(a: V, c: T.Color, shade: number, uv = defaultUV) {
    temp.set(...a).applyMatrix4(this.matrix)
    this.pos.push(temp.x, temp.y, temp.z)
    this.rgb.push(c.r * shade, c.g * shade, c.b * shade)
    this.uv.push(uv[0], uv[1])
  }
  tri(a: V, b: V, c: V, col: number, s = 1) {
    const rgb = color(col)
    this.put(a, rgb, s)
    this.put(b, rgb, s)
    this.put(c, rgb, s)
  }
  quad(a: V, b: V, c: V, d: V, col: number, s = 1, t = s, uv?: UV[]) {
    const rgb = color(col)
    this.put(a, rgb, s, uv?.[0])
    this.put(b, rgb, s, uv?.[1])
    this.put(c, rgb, t, uv?.[2])
    this.put(a, rgb, s, uv?.[0])
    this.put(c, rgb, t, uv?.[2])
    this.put(d, rgb, t, uv?.[3])
  }
  // Organic surfaces carry their own normals across the boundaries between
  // rings. Keep flat shading on separate seams, pockets and other hard edges.
  protected surface(points: V[], normals: V[], col: number, low: number, high: number) {
    const start = this.pos.length / 3
    this.quad(points[0], points[1], points[2], points[3], col, low, high)
    this.smooth ??= new Map()
    const vectors = normals.map((n) =>
      temp
        .set(...n)
        .transformDirection(this.matrix)
        .toArray(),
    )
    for (const [i, index] of [0, 1, 2, 0, 2, 3].entries()) this.smooth.set(start + i, vectors[index])
  }
  at(x: number, y: number, z: number, yaw: number, fn: () => void, rx = 0, rz = 0, scale = 1) {
    const m = this.matrix
    const q = new T.Quaternion().setFromEuler(new T.Euler(rx, yaw, rz, 'YXZ'))
    this.matrix = new T.Matrix4().compose(temp.set(x, y, z), q, unit.setScalar(scale)).premultiply(m)
    fn()
    this.matrix = m
  }
  box(x: number, y: number, z: number, w: number, h: number, d: number, col: number, shade = 0.91) {
    const x0 = x - w * 0.5,
      x1 = x + w * 0.5,
      y0 = y - h * 0.5,
      y1 = y + h * 0.5,
      z0 = z - d * 0.5,
      z1 = z + d * 0.5
    const a: V = [x0, y0, z0],
      b: V = [x1, y0, z0],
      c: V = [x1, y0, z1],
      e: V = [x0, y0, z1]
    const f: V = [x0, y1, z0],
      g: V = [x1, y1, z0],
      j: V = [x1, y1, z1],
      k: V = [x0, y1, z1]
    this.quad(e, c, j, k, col, shade, 1)
    this.quad(b, a, f, g, col, shade, 1)
    this.quad(a, e, k, f, col, shade, 1)
    this.quad(c, b, g, j, col, shade, 1)
    this.quad(k, j, g, f, col)
    this.quad(a, b, c, e, col, shade)
  }
  // Octagonal cross section with optional bevels and taper.
  block(
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    col: number,
    cut = 0.16,
    bevel = 0.1,
    taper = 1,
    shade = 0.77,
  ) {
    const b = Math.min(w, h, d) * bevel
    const ring = (rx: number, y: number, rz: number) => {
      const m = Math.min(rx, rz) * cut
      return [
        [x - rx + m, y, z + rz],
        [x + rx - m, y, z + rz],
        [x + rx, y, z + rz - m],
        [x + rx, y, z - rz + m],
        [x + rx - m, y, z - rz],
        [x - rx + m, y, z - rz],
        [x - rx, y, z - rz + m],
        [x - rx, y, z + rz - m],
      ] as V[]
    }
    const r0 = ring(w / 2 - b, y - h / 2, d / 2 - b),
      r1 = ring((w / 2) * taper - b, y + h / 2, (d / 2) * taper - b)
    const lo = b ? ring(w / 2, y - h / 2 + b, d / 2) : r0,
      hi = b ? ring((w / 2) * taper, y + h / 2 - b, (d / 2) * taper) : r1
    for (let i = 0; i < 8; i++) {
      const j = (i + 1) % 8
      this.quad(lo[i], lo[j], hi[j], hi[i], col, shade, 1)
      if (b) {
        this.quad(r0[i], r0[j], lo[j], lo[i], col, shade)
        this.quad(hi[i], hi[j], r1[j], r1[i], col)
      }
      this.tri([x, y + h / 2, z], r1[i], r1[j], col)
      this.tri([x, y - h / 2, z], r0[j], r0[i], col, shade)
    }
  }
  tube(a: V, b: V, r: number, end: number, col: number, n = 8, cap = true, shade = 0.83) {
    const dir = axis.set(b[0] - a[0], b[1] - a[1], b[2] - a[2]).normalize()
    const q = new T.Quaternion().setFromUnitVectors(up, dir)
    const ring = (i: number, v: V, rad: number): V => {
      const t = (i * TAU) / n
      other.set(rad * Math.cos(t), 0, -rad * Math.sin(t)).applyQuaternion(q)
      return [v[0] + other.x, v[1] + other.y, v[2] + other.z]
    }
    let c = ring(0, a, r),
      d = ring(0, b, end)
    for (let i = 1; i <= n; i++) {
      const e = ring(i, a, r),
        f = ring(i, b, end)
      if (end) this.quad(c, e, f, d, col, shade, 1)
      else this.tri(c, e, b, col)
      if (cap) {
        if (end) this.tri(b, d, f, col)
        this.tri(a, e, c, col, shade)
      }
      c = e
      d = f
    }
  }
  beam(a: V, b: V, w: number, d: number, c: number) {
    const m = this.matrix
    const dir = axis.set(b[0] - a[0], b[1] - a[1], b[2] - a[2])
    const length = dir.length()
    const q = new T.Quaternion().setFromUnitVectors(up, dir.normalize())
    this.matrix = new T.Matrix4()
      .compose(temp.set((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2), q, unit.setScalar(1))
      .premultiply(m)
    this.box(0, 0, 0, w, length, d, c)
    this.matrix = m
  }
  orb(x: number, y: number, z: number, w: number, h: number, d: number, col: number, style = 0, shade = 0.65) {
    const attr = forms[style].attributes.position
    const rgb = color(col)
    for (let i = 0; i < attr.count; i++) {
      const v = attr.getY(i)
      this.put([x + attr.getX(i) * w, y + v * h, z + attr.getZ(i) * d], rgb, shade + (1 - shade) * (v + 0.8))
    }
  }
  // Atlas coordinates in pixels with a top-left origin.
  label(x: number, y: number, z: number, w: number, h: number, uv: readonly number[], col = 0xffffff) {
    const x1 = uv[0] / 2048,
      x2 = (uv[0] + uv[2]) / 2048,
      y1 = 1 - uv[1] / 2048,
      y2 = y1 - uv[3] / 2048
    this.quad(
      [x - w / 2, y - h / 2, z],
      [x + w / 2, y - h / 2, z],
      [x + w / 2, y + h / 2, z],
      [x - w / 2, y + h / 2, z],
      col,
      1,
      1,
      [
        [x1, y2],
        [x2, y2],
        [x2, y1],
        [x1, y1],
      ],
    )
  }
  geometry() {
    const g = new T.BufferGeometry()
    g.setAttribute('position', new T.Float32BufferAttribute(this.pos, 3))
    g.setAttribute('color', new T.Float32BufferAttribute(this.rgb, 3))
    g.setAttribute('uv', new T.Float32BufferAttribute(this.uv, 2))
    g.computeVertexNormals()
    if (this.smooth) {
      g.userData.smooth = true
      for (const [i, n] of this.smooth) g.attributes.normal.setXYZ(i, ...n)
    }
    return g
  }
  mesh(mat: T.Material, shadow = true) {
    const obj = new T.Mesh(this.geometry(), mat)
    obj.castShadow = shadow
    obj.receiveShadow = true
    return obj
  }
}
