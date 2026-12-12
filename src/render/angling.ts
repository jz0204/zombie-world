import * as T from 'three'
import { clamp, TAU } from '../game/math'
import type { Player } from '../game/state'
import { Actor, rigFor } from './actor'
import { ease, envelope, mix, type Motion } from './motion'
import { layer, Raster } from './raster'
import { Form } from './sculpt'
import type { V } from './geometry'

export type LineState = 'ready' | 'cast' | 'hook' | 'miss' | 'land' | 'escape'
const pole = (tip: boolean, own: boolean) => {
  const g = new Form()
  const reed = own ? 0xb57026 : 0x938058
  if (tip) {
    g.tube([0, 0, 0], [0, 0, 0.798], 0.019, 0.009, reed)
    g.tube([0, 0, 0.73], [0, 0, 0.798], 0.015, 0.012, 0xffecb7)
    g.tube([0, 0, 0.798], [0, 0, 0.82], 0.016, 0.014, 0xe14427)
  } else {
    g.tube([0, 0, -0.275], [0, 0, 0.218], 0.041, 0.044, 0x53331c)
    g.tube([0, 0, 0.178], [0, 0, 0.769], 0.033, 0.02, reed)
    g.tube([0, 0, 0.591], [0, 0, 0.637], 0.033, 0.027, 0x383b2e)
    g.tube([0, 0, 0.704], [0, 0, 0.754], 0.022, 0.023, 0x252522)
    g.tube([0, -0.094, 0.059], [0, -0.009, 0.059], 0.023, 0.026, 0x232a25)
    g.tube([-0.062, -0.11, 0.063], [0.062, -0.11, 0.063], 0.087, 0.085, 0x292921, 10)
    g.tube([-0.04, -0.11, 0.063], [0.04, -0.11, 0.063], 0.089, 0.091, own ? 0xfabd5c : 0x9a916d, 11)
    g.tube([-0.073, -0.11, 0.063], [0.073, -0.11, 0.063], 0.034, 0.035, 0xafa381, 8)
  }
  return g
}
function trout() {
  const g = new Form()
  g.loft(0x82b7b2, [
    [-0.481, 0.045, 0.029],
    [-0.417, 0.052, 0.039],
    [-0.292, 0.103, 0.068],
    [-0.184, 0.112, 0.078],
    [-0.07, 0.092, 0.06],
    [0, 0.029, 0.034],
  ])
  g.ellipsoid(-0.047, -0.24, 0, 0.071, 0.209, 0.057, 0xc6cfb5)
  g.ellipsoid(0.068, -0.211, 0, 0.057, 0.194, 0.051, 0x3e6b65)
  for (const s of [-1, 1]) {
    g.ellipsoid(0.006, -0.072, 0.054 * s, 0.018, 0.017, 0.01, 0xe7ac51)
    g.ellipsoid(0.009, -0.071, 0.061 * s, 0.009, 0.011, 0.006, 0x111716)
    g.tube([0, -0.133, 0.071 * s], [0, -0.378, 0.042 * s], 0.018, 0.009, 0xd37b54, 6)
    for (let j = 0; j < 9; j++)
      g.orb(0.041 + 0.021 * (j % 2), -0.116 - 0.023 * j, 0.068 * s, 0.009, 0.009, 0.009, 0x223331, 1)
  }
  g.block(0.009, -0.523, 0, 0.238, 0.147, 0.036, 0xb15a35, 0.45, 0.417, 0.32)
  return g
}
function planks() {
  const g = new Form()
  for (let i = 0; i < 8; i++) {
    const z = 0.479 - i * 0.268
    g.block(0, 0, z, 1.47, 0.149, 0.257, i % 2 === 0 ? 0x895934 : 0x996943, 0.031)
    for (const side of [-1, 1]) g.orb(0.638 * side, 0.076, z, 0.016, 0.009, 0.017, 0x3d372e)
  }
  for (const s of [-1, 1])
    g.tube([s * 0.639, -0.13, 0.486], [s * 0.639, 0.388, 0.486], 0.108, 0.09, 0x513722, 9)
  return g
}

export function castPose(event: LineState, t: number, bite: boolean, time: number) {
  const flick = event === 'cast' ? envelope(t, 0, 0.157, 0.176, 0.391) : 0
  const hooked = event === 'hook' || event === 'land'
  const kick = hooked || event === 'miss' || event === 'escape' ? envelope(t, 0, 0.124, 0.207, 0.418) : 0
  const tension = event === 'hook' ? ease(0, 0.2, t) : 0
  const land = event === 'land' ? ease(0, 0.76, t) : 0
  const steady = event === 'ready' || event === 'escape'
  const angle =
    (steady ? 0.402 : 0.168) +
    0.508 * flick +
    0.346 * kick +
    0.296 * tension +
    0.642 * land +
    0.034 * Math.sin(time * 3.1)
  const pull = 0.185 * flick + 0.112 * kick + 0.089 * tension
  const start: V = [0.116, 1.487 + pull, 0.449 - pull]
  const bend = 0.34 * tension + 0.073 * Math.sin(time * 3.7) + (bite ? 0.158 : 0) + 0.089 * land
  const crank = tension * 0.059 * Math.sin(t * 18.4)
  const motion: Motion = {
    look: -0.254 - 0.09 * kick,
    pitch: 0.173 - 0.36 * pull - 0.128 * land,
    twist: 0.106 + 0.173 * pull,
    bend: 0.057 - 0.824 * pull - 0.104 * land,
    right: { at: [0.016, start[1] - 0.104 + crank, start[2] + 0.053 + 0.051 * tension * Math.cos(t * 18.4)] },
    left: { at: [start[0] + 0.041, start[1] + 0.117 * Math.sin(angle), start[2] + 0.117 * Math.cos(angle)] },
  }
  return { angle, bend, start, motion }
}

// The viewport is independent of world time, which stays paused while the
// fishing meter runs. The line starts at the actual projected flexible tip.
export class Angler {
  private model: Actor
  private scene = new T.Group()
  private pivot = new T.Group()
  private rod: T.Mesh
  private tip: T.Mesh
  private fish: T.Mesh
  private material = new T.MeshLambertMaterial({ vertexColors: true })
  private raster = new Raster()
  private frame: ReturnType<typeof layer>
  private img: ImageData
  private c: CanvasRenderingContext2D
  private axis = new T.Vector3()
  private built: T.Mesh[] = []
  constructor(
    canvas: HTMLCanvasElement,
    private player: Player,
  ) {
    const w = (canvas.width = Math.ceil(Math.max(260, canvas.clientWidth) * 1.55))
    const h = (canvas.height = Math.ceil(Math.max(100, canvas.clientHeight) * 1.55))
    const ctx = (this.c = canvas.getContext('2d')!)
    this.img = ctx.createImageData(w, h)
    this.frame = layer(w, h, new Uint32Array(this.img.data.buffer))
    this.model = new Actor(rigFor(-1, player.jacket), true)
    const add = (parent: T.Object3D, g: Form) => {
      const mesh = g.mesh(this.material)
      this.built.push(mesh)
      parent.add(mesh)
      return mesh
    }
    this.scene.add(this.pivot)
    this.pivot.rotation.y = -1.882
    this.pivot.add(this.model.root)
    this.rod = add(this.pivot, pole(false, !!player.bag.rod))
    this.tip = add(this.rod, pole(true, !!player.bag.rod))
    this.tip.position.z = 0.753
    this.fish = add(this.scene, trout())
    add(this.pivot, planks()).position.y = -0.078
  }
  draw(event: LineState, t: number, time: number, bite: boolean) {
    const { c } = this
    const { w, h } = this.frame
    const s = Math.min(h / 2.984, w / 4.897)
    const { angle, bend, start, motion } = castPose(event, t, bite, time)
    this.model.pose({
      x: 0,
      z: 0,
      yaw: 0,
      time,
      down: 0,
      walk: 0,
      swing: 0,
      hurt: 0,
      stride: 0,
      motion,
      bag: { ...this.player.bag, rod: 0 },
    })
    this.rod.position.set(...start)
    this.rod.rotation.x = -angle
    this.tip.rotation.x = bend
    this.pivot.position.x = (w * 0.289) / s
    const endpoint = this.tip.localToWorld(this.axis.set(0, 0, 0.82))
    const k = Math.sin(0.088),
      v = Math.cos(0.088),
      height = 1.368
    const x0 = w * 0.5 + s * endpoint.x,
      y0 = h * 0.5 + s * ((height - endpoint.y) * v + endpoint.z * k)
    const cast = event === 'cast' || event === 'hook' || event === 'miss'
    const hook = event === 'hook'
    const landed = event === 'land'
    // The float accelerates downwards in flight. It dips, rings and gives
    // way to a wriggling trout on the second successful input.
    const flight = event === 'cast' ? clamp((t - 0.237) / 0.367) : 1
    const raised = landed ? ease(0, 0.664, t) : 0
    const water = h * (0.711 + 0.008 * Math.sin(time * 5.4))
    const x1 = mix(x0, w * (hook ? 0.354 : 0.29), flight)
    const y1 = mix(y0 + 0.113 * h, water, flight) - 4 * flight * (1 - flight) * h * 0.19
    const x = mix(x1, x0 + 0.039 * h + 0.047 * h * Math.sin(t * 7.17) * Math.exp(-t), raised)
    const y = mix(y1, y0 + 0.217 * h + 0.017 * h * Math.cos(t * 5.41), raised)
    this.fish.visible = landed || (hook && t < 0.493)
    const leap = hook && t < 0.493 ? Math.sin((t / 0.493) * Math.PI) : 0
    this.fish.position.set((x - w * 0.5) / s, height + (h * 0.5 - y + h * 0.164 * leap) / s / v, 0)
    this.fish.rotation.set(
      0.14 * Math.sin(time * 8),
      0.126 * Math.sin(t * 11),
      0.36 * Math.sin(19 * t) * Math.exp(-0.868 * t) - leap * 0.91,
    )
    this.fish.scale.setScalar(landed ? 1.06 : leap)
    this.raster.portrait(this.scene, this.frame, s, height)
    c.putImageData(this.img, 0, 0)
    if (!cast && !landed) return
    const wet = cast && flight >= 1
    const dip = wet && bite
    if (wet) {
      for (let j = 0; j < 3; j++) {
        const age = (time * (dip ? 1.527 : 0.568) + j / 3) % 1
        c.strokeStyle = `rgba(201,249,246,${0.8 - age * 0.79})`
        c.lineWidth = h * 0.004
        c.beginPath()
        c.ellipse(x, y, (0.051 + age * 0.129) * h, (0.014 + age * 0.032) * h, 0, 0, TAU)
        c.stroke()
      }
    }
    const end = y - h * (landed ? 0.003 : dip ? 0.04 : 0.091)
    const sag = landed || hook ? 0.027 : 0.093
    c.beginPath()
    c.moveTo(x0, y0)
    c.quadraticCurveTo(0.59 * x0 + 0.41 * x, 0.47 * y0 + 0.53 * end + h * sag, x, end)
    c.strokeStyle = '#171b1e85'
    c.lineWidth = h * 0.009
    c.stroke()
    c.strokeStyle = '#f6f3decf'
    c.lineWidth = Math.max(h * 0.004, 1)
    c.stroke()
    if (!landed) {
      c.save()
      c.translate(x, y)
      c.rotate(dip ? 0.43 : 0.117 * Math.cos(time * 3.93))
      c.fillStyle = '#ff5028'
      c.fillRect(-h * 0.005, end - y, h * 0.01, y - end)
      c.beginPath()
      c.ellipse(0, dip ? -h * 0.007 : -h * 0.029, h * 0.026, h * 0.037, 0, 0, TAU)
      c.fill()
      c.clip()
      c.fillStyle = '#ffecc5'
      c.fillRect(-h * 0.04, dip ? -h * 0.017 : -h * 0.033, h * 0.08, h * 0.041)
      c.restore()
    }
    const splash = (t - (event === 'cast' ? 0.609 : 0)) / 0.495
    if (splash > 0 && splash < 1) {
      c.fillStyle = `rgba(202,255,249,${1 - splash})`
      for (let i = 0; i < 17; i++) {
        const px = x1 + Math.cos(i * 2.237) * splash * h * 0.157
        const py = water - h * 4 * splash * (1 - splash) * (0.068 + 0.122 * (i % 5) * 0.25)
        c.fillRect(px, py, h * 0.011, h * 0.024)
      }
    }
  }
  dispose() {
    for (const m of this.built) m.geometry.dispose()
    this.model.dispose()
    this.material.dispose()
  }
}
