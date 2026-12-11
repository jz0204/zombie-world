// Orthographic fallback for machines with no hardware WebGL. Cache opaque scenery,
// including its depth, so articulated 3D actors still pass behind individual objects.
import * as T from 'three'
import type { Point } from '../game/math'
import { clamp } from '../game/math'

import { Raster, layer, type Background } from './raster'
import { elevation, eye, type Cut } from './stage'
import Painter from './background.worker?worker&inline'

export function softwarePreferred() {
  const mode = new URLSearchParams(location.search).get('render')
  if (mode === 'cpu') return true
  const gl = document.createElement('canvas').getContext('webgl2')
  if (!gl) return true
  const debug = gl.getExtension('WEBGL_debug_renderer_info')
  const name = debug ? gl.getParameter(debug.UNMASKED_RENDERER_WEBGL) : ''
  gl.getExtension('WEBGL_lose_context')?.loseContext()
  return mode !== 'webgl' && /swiftshader|llvmpipe|software|lavapipe/i.test(name)
}
export class Software {
  private ctx: CanvasRenderingContext2D
  private image!: ImageData
  private back?: Background
  private output!: ReturnType<typeof layer>
  private raster = new Raster()
  private worker?: Worker
  private pending = false
  private margin = 0
  private px = 0
  private last?: Point
  ready = false
  constructor(private canvas: HTMLCanvasElement) {
    this.ctx = canvas.getContext('2d', { alpha: false })!
    if (typeof OffscreenCanvas !== 'undefined' && typeof Worker !== 'undefined') {
      try {
        this.worker = new Painter()
        this.worker.onmessage = ({ data }: MessageEvent<Background>) => {
          if (data.w === this.output.w + this.margin * 2 && data.h === this.output.h + this.margin * 2)
            this.back = data
          this.pending = false
        }
        this.worker.onerror = () => {
          this.worker?.terminate()
          this.worker = undefined
          this.pending = false
        }
      } catch {
        this.worker = undefined
      }
    }
  }
  resize(w: number, h: number) {
    this.px = Math.min(Math.max(1.1, devicePixelRatio), 1740 / w, 1230 / h)
    const rw = (this.canvas.width = Math.round(w * this.px)),
      rh = (this.canvas.height = Math.round(h * this.px))
    this.canvas.style.width = w + 'px'
    this.canvas.style.height = h + 'px'
    this.image = this.ctx.createImageData(rw, rh)
    this.output = layer(rw, rh, new Uint32Array(this.image.data.buffer))
    this.margin = Math.min(370, Math.round(rh * 0.367))
    this.back = undefined
    this.ready = false
  }
  render(scene: T.Scene, center: Point, ratio: number, cut: Cut) {
    const s = ratio * this.px,
      sin = Math.sin(elevation)
    const { back, output, margin } = this
    const identity = [s.toFixed(4), cut.rooms.join(','), cut.trees.join(',')].join(':')
    const dx = center.x - (back?.origin.x ?? center.x),
      dz = center.z - (back?.origin.z ?? center.z)
    const ox = Math.round((back?.s ?? s) * (dx * eye.z - dz * eye.x)),
      oy = Math.round((back?.s ?? s) * sin * (dx * eye.x + dz * eye.z))
    const shift = Math.max(Math.abs(ox), Math.abs(oy))
    if (!this.pending && (identity !== back?.identity || shift > margin * 0.34)) {
      const origin = { ...center }
      if (this.last && shift > margin * 0.34 && shift < margin) {
        // Stream a little ahead of a moving player, before reaching the edge.
        const x = center.x - this.last.x,
          z = center.z - this.last.z
        const len = Math.hypot(x, z)
        if (len > 0.005) {
          origin.x += (x / len) * 1.66
          origin.z += (z / len) * 1.66
        }
      }
      const req = { origin, w: output.w + 2 * margin, h: output.h + 2 * margin, s, cut, identity }
      if (this.worker) {
        this.pending = true
        this.worker.postMessage(req)
      } else this.back = this.raster.background(req)
    }
    this.last = { ...center }
    if (!back) return
    this.raster.drawActors(
      scene,
      back,
      center,
      output,
      clamp(ox + margin, 0, 2 * margin),
      clamp(oy + margin, 0, 2 * margin),
    )
    this.ctx.putImageData(this.image, 0, 0)
    this.ready = true
  }
}
