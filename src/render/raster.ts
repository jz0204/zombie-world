import * as T from 'three'
import { type Point } from '../game/math'
import { World } from '../game/world'
import { Stage, elevation, eye, focus, sunlight, type Cut } from './stage'

const SHADOW = 1592
const bytes = new WeakMap<T.Texture, Uint32Array>()
function pixels(map: T.Texture) {
  if (!bytes.has(map)) {
    const img = map.image as HTMLCanvasElement
    const c = img.getContext('2d')!
    bytes.set(map, new Uint32Array(c.getImageData(0, 0, img.width, img.height).data.buffer))
  }
  return bytes.get(map)!
}
const srgb = Uint8Array.from(
  { length: 4097 },
  (_, i) => 255 * (i < 13 ? (12.92 * i) / 4096 : 1.055 * (i / 4096) ** (1 / 2.4) - 0.055),
)
const encode = (v: number) => srgb[Math.min(4096, Math.max(0, (v * 4096) | 0))]
const pack = (r: number, g: number, b: number) => 0xff000000 | r | (g << 8) | (b << 16)
const mix = (a: number, b: number, t: number) =>
  pack(
    (a & 255) * (1 - t) + (b & 255) * t,
    ((a >> 8) & 255) * (1 - t) + ((b >> 8) & 255) * t,
    ((a >> 16) & 255) * (1 - t) + ((b >> 16) & 255) * t,
  )
const mul = (p: number, r: number, g: number, b: number) =>
  pack(Math.min(255, (p & 255) * r), Math.min(255, ((p >> 8) & 255) * g), Math.min(255, ((p >> 16) & 255) * b))
interface Layer {
  w: number
  h: number
  z: Float32Array
  col: Uint32Array
  shade: Uint32Array
}
export function layer(w: number, h: number, col?: Uint32Array): Layer {
  return {
    w,
    h,
    z: new Float32Array(w * h),
    col: col ?? new Uint32Array(w * h),
    shade: new Uint32Array(col ? 0 : w * h),
  }
}
enum Pass {
  Light,
  Static,
  Cast,
  Dynamic,
  Portrait,
  Film,
}
const matrix = new T.Matrix4(),
  localSun = new T.Vector3(),
  localSky = new T.Vector3()

export type Request = { origin: Point; w: number; h: number; s: number; cut: Cut; identity: string }
export type Background = Omit<Layer, 'shade'> & {
  origin: Point
  s: number
  scale: number
  identity: string
  map: Float32Array
}

function projection(dest: Layer, p: Point, s: number) {
  const sin = Math.sin(elevation),
    cos = Math.cos(elevation)
  const x = eye.z * s,
    z = -eye.x * s,
    u = eye.x * sin * s,
    v = eye.z * sin * s
  return new T.Matrix4().set(
    x,
    0,
    z,
    dest.w / 2 - p.x * x - p.z * z,
    u,
    -cos * s,
    v,
    dest.h / 2 - u * p.x - v * p.z + focus * cos * s,
    0,
    1,
    0,
    0,
    0,
    0,
    0,
    1,
  )
}
export class Raster {
  private stage?: Stage
  private scale = 0
  private origin: Point = { x: 0, z: 0 }
  private direction = sunlight.clone().normalize()
  private shadows: Float32Array = new Float32Array(0)
  background({ origin: center, w, h, s, cut, identity }: Request): Background {
    const stage = (this.stage ??= new Stage(new World()))
    const sin = Math.sin(elevation)
    const range = (0.5 * Math.hypot(w, h / sin)) / s
    stage.update(center, range, cut)
    const cache = layer(w, h)
    const light = new T.Matrix4()
    const a = SHADOW / (2 * range + 8)
    const shadow: Layer = {
      w: SHADOW,
      h: SHADOW,
      z: new Float32Array(SHADOW * SHADOW),
      col: new Uint32Array(),
      shade: new Uint32Array(),
    }
    const fixed: T.Mesh[] = []
    stage.scene.updateMatrixWorld()
    stage.scene.traverseVisible((m) => {
      if (m instanceof T.Mesh) fixed.push(m)
    })
    const view = projection(cache, center, s)
    light.set(
      a,
      (-this.direction.x / this.direction.y) * a,
      0,
      SHADOW / 2 - center.x * a,
      0,
      (-this.direction.z / this.direction.y) * a,
      a,
      SHADOW / 2 - center.z * a,
      0,
      1,
      0,
      0,
      0,
      0,
      0,
      1,
    )
    shadow.z.fill(-10)
    for (const mesh of fixed) if (mesh.castShadow) this.raster(mesh, light, shadow, Pass.Light)
    cache.z.fill(-2)
    cache.col.fill(0xff82603d)
    for (const mesh of fixed) this.raster(mesh, view, cache, Pass.Static)
    const shadowCoords = light.clone().multiply(view.clone().invert()).elements
    const map = shadow.z
    for (let j = 0, k = 0; j < cache.h; j++) {
      let u = shadowCoords[4] * j + shadowCoords[12],
        v = shadowCoords[5] * j + shadowCoords[13]
      for (let i = 0; i < cache.w; i++, k++, u += shadowCoords[0], v += shadowCoords[1]) {
        const h = cache.z[k]
        const x = u + h * shadowCoords[8],
          z = v + h * shadowCoords[9],
          ii = x | 0,
          jj = z | 0,
          idx = ii + jj * SHADOW
        const d = h + 0.057
        const b0 = +(map[idx] > d),
          b1 = +(map[idx + 1] > d),
          b2 = +(map[idx + SHADOW] > d),
          b3 = +(map[idx + SHADOW + 1] > d)
        if (b0 + b1 + b2 + b3 > 0) {
          const t = (b0 + (b1 - b0) * (x - ii)) * (1 - z + jj) + (b2 + (b3 - b2) * (x - ii)) * (z - jj)
          cache.col[k] = mix(cache.col[k], cache.shade[k], t)
        }
      }
    }

    return { origin: center, w, h, s, scale: a, identity, map, z: cache.z, col: cache.col }
  }
  drawActors(scene: T.Scene, cache: Background, center: Point, output: Layer, ox: number, oy: number) {
    this.shadows = cache.map
    this.origin = cache.origin
    this.scale = cache.scale
    const moving: T.Mesh[] = []
    scene.updateMatrixWorld()
    scene.traverseVisible((m) => {
      if (m instanceof T.Mesh && m.userData.dynamic) moving.push(m)
    })
    for (let j = 0; j < output.h; j++) {
      const i = (j + oy) * cache.w + ox
      output.col.set(cache.col.subarray(i, i + output.w), j * output.w)
      output.z.set(cache.z.subarray(i, i + output.w), j * output.w)
    }
    const view = projection(output, center, cache.s)
    const cast = view
      .clone()
      .multiply(
        new T.Matrix4().set(
          1,
          -this.direction.x / this.direction.y,
          0,
          0,
          0,
          0,
          0,
          0.03,
          0,
          -this.direction.z / this.direction.y,
          1,
          0,
          0,
          0,
          0,
          1,
        ),
      )
    for (const m of moving) if (m.castShadow) this.raster(m, cast, output, Pass.Cast)
    for (const m of moving) this.raster(m, view, output, Pass.Dynamic)
  }
  // The equipment panel can turn the same articulated mesh even without a
  // second WebGL context. The transparent layer uses a front-facing camera.
  portrait(root: T.Group, dest: Layer, scale: number, height: number) {
    const a = 0.088,
      sin = Math.sin(a),
      cos = Math.cos(a)
    const project = new T.Matrix4().set(
      scale,
      0,
      0,
      dest.w / 2,
      0,
      -scale * cos,
      scale * sin,
      dest.h * 0.5 + height * scale * cos,
      0,
      sin,
      cos,
      0,
      0,
      0,
      0,
      1,
    )
    dest.col.fill(0)
    dest.z.fill(-Infinity)
    this.direction.set(-0.63, 0.89, 0.94).normalize()
    root.updateMatrixWorld()
    root.traverseVisible((m) => {
      if (m instanceof T.Mesh) this.raster(m, project, dest, Pass.Portrait)
    })
  }
  // The same geometry and software path power the in-game close-ups on
  // every device. Use a tighter shadow map here so a visor shades the eyes
  // and hands cast shadows onto the page instead of floating above it.
  private detail?: Layer
  private warmth = 0
  film(root: T.Group, dest: Layer, project: T.Matrix4, height: number, warmth: number) {
    this.warmth = warmth
    this.direction.set(-0.98, 0.827, 0.581).normalize()
    dest.col.fill(0)
    dest.z.fill(-Infinity)
    root.updateMatrixWorld()
    const size = 768
    const shadow = (this.detail ??= {
      w: size,
      h: size,
      z: new Float32Array(size * size),
      col: new Uint32Array(),
      shade: new Uint32Array(),
    })
    shadow.z.fill(-Infinity)
    const right = new T.Vector3().crossVectors(new T.Vector3(0, 1, 0), this.direction).normalize()
    const up = new T.Vector3().crossVectors(this.direction, right).normalize()
    const light = new T.Matrix4()
      .makeTranslation(size / 2, size / 2, 0)
      .multiply(new T.Matrix4().makeScale(size / 3.68, -size / 3.68, 1))
      .multiply(new T.Matrix4().makeBasis(right, up, this.direction).transpose())
      .multiply(new T.Matrix4().makeTranslation(0, -height, 0))
    root.traverseVisible((m) => {
      if (m instanceof T.Mesh) {
        if (m.castShadow) this.raster(m, light, shadow, Pass.Light)
        this.raster(m, project, dest, Pass.Film)
      }
    })
    const c = light.multiply(project.clone().invert()).elements
    const z = dest.z,
      map = shadow.z
    for (let y = 0, k = 0; y < dest.h; y++) {
      let u = c[4] * y + c[12],
        v = c[5] * y + c[13],
        d = c[6] * y + c[14]
      for (let x = 0; x < dest.w; x++, k++, u += c[0], v += c[1], d += c[2]) {
        if (z[k] === -Infinity) continue
        const a = u + z[k] * c[8],
          b = v + z[k] * c[9]
        if (a < 0 || b < 0 || a >= size - 1 || b >= size - 1) continue
        const i = a | 0,
          j = b | 0,
          l = j * size + i,
          depth = d + z[k] * c[10] + 0.016
        const top = +(map[l] > depth) * (1 - a + i) + +(map[l + 1] > depth) * (a - i)
        const bot = +(map[l + size] > depth) * (1 - a + i) + +(map[l + size + 1] > depth) * (a - i)
        const amount = top * (1 - b + j) + bot * (b - j)
        if (amount > 0) dest.col[k] = mul(dest.col[k], 1 - 0.39 * amount, 1 - 0.329 * amount, 1 - 0.18 * amount)
      }
    }
  }
  private raster(mesh: T.Mesh, projection: T.Matrix4, dest: Layer, pass: Pass) {
    const m = matrix.multiplyMatrices(projection, mesh.matrixWorld).elements
    const geo = mesh.geometry
    if (!geo.boundingSphere) geo.computeBoundingSphere()
    const { center, radius } = geo.boundingSphere!
    const cx = m[0] * center.x + m[4] * center.y + m[8] * center.z + m[12]
    const cy = m[1] * center.x + m[5] * center.y + m[9] * center.z + m[13]
    const reach = radius * Math.hypot(m[0], m[4], m[8]) * 1.28
    if (cx + reach < 0 || cy + reach < 0 || cx - reach > dest.w || cy - reach > dest.h) return
    const mat = mesh.material as T.MeshLambertMaterial
    const light = pass === Pass.Light,
      cast = pass === Pass.Cast,
      dynamic = pass === Pass.Dynamic
    const survivor = dynamic && mesh.userData.survivor
    const pos = geo.attributes.position.array,
      norm = geo.attributes.normal?.array,
      colors = geo.attributes.color?.array,
      uv = geo.attributes.uv?.array
    const indices = geo.index?.array
    const start = geo.drawRange.start
    const l = Math.min(indices?.length ?? pos.length / 3, start + geo.drawRange.count)
    const map = mat.map,
      tw = map?.image.width || 0,
      th = map?.image.height || 0,
      cutoff = mat.alphaTest * 255
    const e = mesh.matrixWorld.elements,
      s = this.direction
    localSun
      .set(
        s.x * e[0] + s.y * e[1] + s.z * e[2],
        s.x * e[4] + s.y * e[5] + s.z * e[6],
        s.x * e[8] + s.y * e[9] + s.z * e[10],
      )
      .normalize()
    localSky.set(e[1], e[5], e[9]).normalize()
    const { w, h, col, z, shade } = dest
    const sm = this.shadows
    const sc = this.scale,
      original = this.origin
    const u0 = (mesh.matrixWorld.elements[12] - original.x) * sc + SHADOW / 2,
      v0 = (mesh.matrixWorld.elements[14] - original.z) * sc + SHADOW / 2
    const dark = dynamic && sm[Math.floor(u0) + Math.floor(v0) * SHADOW] > e[13] + 0.06
    const film = pass === Pass.Film
    const portrait = pass === Pass.Portrait || film
    const smooth = (dynamic || portrait) && geo.userData.smooth
    // Interpolate lighting across wide triangles of organic surfaces. Tiny
    // triangles still take the cheaper per-face path used for scenery.
    const lightVertex = (index: number) => {
      const x = norm[index],
        y = norm[index + 1],
        z = norm[index + 2]
      const lum = dark ? 0 : Math.max(0, x * localSun.x + y * localSun.y + z * localSun.z)
      const sky = 0.5 + 0.5 * (x * localSky.x + y * localSky.y + z * localSky.z)
      const rim = portrait ? Math.pow(1 - Math.min(1, Math.abs(x * e[2] + y * e[6] + z * e[10])), 3) * 0.13 : 0
      const rgb = mat.emissive
      if (film) {
        const warm = this.warmth
        // A soft cool fill and a warm grazing light for the silhouette.
        const edge = rim * Math.max(0, 0.8 - 0.55 * (x * e[0] + y * e[4] + z * e[8]))
        return pack(
          encode(colors[index] * (0.145 + 0.139 * sky + lum * (1.07 + warm * 0.64)) + rgb.r + edge * 1.5),
          encode(
            colors[index + 1] * (0.177 + 0.187 * sky + lum * (1.092 + warm * 0.026)) + rgb.g + edge * 0.819,
          ),
          encode(colors[index + 2] * (0.225 + 0.26 * sky + lum * (0.97 - warm * 0.562)) + rgb.b + edge * 0.318),
        )
      }
      return pack(
        encode(colors[index] * (0.39 + 0.089 * sky + 0.957 * lum) + rgb.r + rim),
        encode(colors[index + 1] * (0.415 + 0.141 * sky + 0.767 * lum) + rgb.g + rim * 0.58),
        encode(colors[index + 2] * (0.437 + 0.234 * sky + 0.488 * lum) + rgb.b + rim * 0.19),
      )
    }
    for (let k = start; k < l; k += 3) {
      const i0 = indices ? indices[k] : k,
        i1 = indices ? indices[k + 1] : k + 1,
        i2 = indices ? indices[k + 2] : k + 2
      const a = i0 * 3,
        b = i1 * 3,
        c = i2 * 3
      const x0 = m[0] * pos[a] + m[4] * pos[a + 1] + m[8] * pos[a + 2] + m[12]
      const y0 = m[1] * pos[a] + m[5] * pos[a + 1] + m[9] * pos[a + 2] + m[13]
      const x1 = m[0] * pos[b] + m[4] * pos[b + 1] + m[8] * pos[b + 2] + m[12]
      const y1 = m[1] * pos[b] + m[5] * pos[b + 1] + m[9] * pos[b + 2] + m[13]
      const x2 = m[0] * pos[c] + m[4] * pos[c + 1] + m[8] * pos[c + 2] + m[12]
      const y2 = m[1] * pos[c] + m[5] * pos[c + 1] + m[9] * pos[c + 2] + m[13]
      const ax = x1 - x0,
        ay = y1 - y0,
        bx = x2 - x0,
        by = y2 - y0,
        area = ax * by - bx * ay
      if (area >= -0.008) continue
      const loX = Math.max(0, Math.ceil(Math.min(x0, x1, x2))),
        hiX = Math.min(w - 1, Math.max(x0, x1, x2) | 0)
      const loY = Math.max(0, Math.ceil(Math.min(y0, y1, y2))),
        hiY = Math.min(h - 1, Math.max(y0, y1, y2) | 0)
      if (hiX < loX || hiY < loY) continue
      const z0 = m[2] * pos[a] + m[6] * pos[a + 1] + m[10] * pos[a + 2] + m[14]
      const za = m[2] * pos[b] + m[6] * pos[b + 1] + m[10] * pos[b + 2] + m[14] - z0
      const zb = m[2] * pos[c] + m[6] * pos[c + 1] + m[10] * pos[c + 2] + m[14] - z0
      let bright = 0,
        dim = 0,
        ar = 0,
        ag = 0,
        ab = 0,
        sr = 0,
        sg = 0,
        sb = 0
      let tex: Uint32Array | undefined,
        tx = 0,
        ty = 0,
        ta = 0,
        tb = 0,
        ua = 0,
        ub = 0
      const interpolate = smooth && area < -6
      let from = 0,
        to = 0
      // Match the GPU's cutout on both passes, including the silhouette
      // cast by branches. Flat materials use a single constant atlas UV.
      if (map && (!light || cutoff) && (uv[i0 * 2] !== uv[i1 * 2] || uv[i0 * 2] !== uv[i2 * 2])) {
        tex = pixels(map)
        tx = uv[i0 * 2] * tw
        ty = (1 - uv[i0 * 2 + 1]) * th
        ta = uv[i1 * 2] * tw - tx
        tb = uv[i2 * 2] * tw - tx
        ua = (1 - uv[i1 * 2 + 1]) * th - ty
        ub = (1 - uv[i2 * 2 + 1]) * th - ty
      }
      if (interpolate) {
        bright = lightVertex(a)
        from = lightVertex(b)
        to = lightVertex(c)
      } else if (!light && !cast) {
        const nx = smooth ? (norm[a] + norm[b] + norm[c]) / 3 : norm[a],
          ny = smooth ? (norm[a + 1] + norm[b + 1] + norm[c + 1]) / 3 : norm[a + 1],
          nz = smooth ? (norm[a + 2] + norm[b + 2] + norm[c + 2]) / 3 : norm[a + 2]
        const direct = dark ? 0 : Math.max(0, nx * localSun.x + ny * localSun.y + nz * localSun.z)
        const y = 0.5 + 0.5 * (nx * localSky.x + ny * localSky.y + nz * localSky.z)
        ar = 0.39 + 0.089 * y
        ag = 0.415 + 0.141 * y
        ab = 0.437 + 0.234 * y
        sr = ar + direct * 0.957
        sg = ag + direct * 0.767
        sb = ab + direct * 0.488
        if (film) {
          sr = 0.125 + 0.142 * y + direct * (1.1 + this.warmth * 0.65)
          sg = 0.167 + 0.172 * y + direct * 1.089
          sb = 0.219 + 0.264 * y + direct * (0.953 - this.warmth * 0.59)
        }
        const mr = mat.emissive?.r || 0,
          mg = mat.emissive?.g || 0,
          mb = mat.emissive?.b || 0
        const cr = colors ? (colors[a] + colors[b] + colors[c]) / 3 : mat.color.r
        const cg = colors ? (colors[a + 1] + colors[b + 1] + colors[c + 1]) / 3 : mat.color.g
        const cb = colors ? (colors[a + 2] + colors[b + 2] + colors[c + 2]) / 3 : mat.color.b
        bright = pack(encode(cr * sr + mr), encode(cg * sg + mg), encode(cb * sb + mb))
        dim = pack(encode(cr * ar + mr), encode(cg * ag + mg), encode(cb * ab + mb))
        if (tex) {
          ar = (cr * ar) ** 0.455
          ag = (cg * ag) ** 0.455
          ab = (cb * ab) ** 0.455
          sr = (cr * sr) ** 0.455
          sg = (cg * sg) ** 0.455
          sb = (cb * sb) ** 0.455
        }
      }
      const dx = by / area,
        dy = -bx / area,
        ex = -ay / area,
        ey = ax / area
      for (let j = loY; j <= hiY; j++) {
        let u = (loX - x0) * dx + (j - y0) * dy,
          v = (loX - x0) * ex + (j - y0) * ey,
          idx = j * w + loX
        for (let i = loX; i <= hiX; i++, idx++, u += dx, v += ex) {
          if (u < -0.000001 || v < -0.000001 || u + v > 1.000001) continue
          if (cast) {
            if (z[idx] < 0.081) {
              col[idx] = mul(col[idx], 0.645, 0.701, 0.83)
              z[idx] = 0.083
            }
            continue
          }
          const height = z0 + za * u + zb * v
          if (height < z[idx]) {
            // A streamed roof or canopy can lag one scenery update behind a sprint.
            // Tint only hidden fragments, once per pixel, until the cutaway arrives.
            if (survivor && z[idx] > 2.45 && z[idx] !== Infinity) {
              col[idx] = mix(col[idx], pack(255, 212, 134), 0.68)
              z[idx] = Infinity
            }
            continue
          }
          if (interpolate) {
            const f = 1 - u - v
            col[idx] = pack(
              (bright & 255) * f + (from & 255) * u + (to & 255) * v,
              ((bright >> 8) & 255) * f + ((from >> 8) & 255) * u + ((to >> 8) & 255) * v,
              ((bright >> 16) & 255) * f + ((from >> 16) & 255) * u + ((to >> 16) & 255) * v,
            )
          } else if (tex) {
            const pixel = tex[((ty + ua * u + ub * v) | 0) * tw + ((tx + ta * u + tb * v) | 0)]
            if (pixel >>> 24 <= cutoff) continue
            if (!light) {
              col[idx] = mul(pixel, sr, sg, sb)
              shade[idx] = mul(pixel, ar, ag, ab)
            }
          } else if (!light) {
            col[idx] = bright
            shade[idx] = dim
          }
          z[idx] = height
        }
      }
    }
  }
}
