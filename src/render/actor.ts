import * as T from 'three'
import { type Activity, animateHand, handheld, intensity, reach } from './gestures'
import { Geo, type V } from './geometry'
import { KEEPER, keeperHead, keeperTorso } from './keeper'
import { attach, type FieldPose } from './fieldwork'
import { idleMotion, kneelingFoot, placeHands, mix, ease } from './motion'
import { irises, eyelids, expression, lipShape } from './expression'
import { faceModel } from './faces'
import { armParts, bedroll, legParts, outfit, radio, torso, travelRod } from './wardrobe'
import { footstep, hipLimit, solveLeg, shinLength, thighLength } from './gait'
import { angleDelta, clamp } from '../game/math'
import type { Bag } from '../game/items'

export type Pose = {
  yaw: number
  x: number
  z: number
  stride: number
  walk: number
  swing: number
  hurt: number
  down: number
  crouch?: boolean
  armed?: boolean
  energy?: number
  hp?: number
  bleed?: number
  light?: boolean
  action?: Activity
  motion?: FieldPose
  rain?: boolean
  windup?: number
  focus?: number
  nod?: number
  running?: boolean
  chase?: number
  jacket?: number
  bag?: Bag
  time: number
}

function equippedProp() {
  const tool = new Geo()
  tool.tube([0, -0.04, -0.277], [0, -0.04, 0.872], 0.045, 0.046, 0xad713b, 7)
  tool.tube([0, -0.04, -0.28], [0, -0.04, 0.13], 0.053, 0.054, 0x573423, 7)
  tool.block(0, 0.025, 0.804, 0.139, 0.29, 0.201, 0xb83118, 0.072)
  tool.block(0, -0.17, 0.815, 0.122, 0.181, 0.277, 0xdf411d, 0.11, 0.053, 0.71)
  tool.block(0, -0.28, 0.827, 0.075, 0.093, 0.348, 0xe5dfca, 0.08, 0.058, 0.7)

  return tool.geometry()
}

export function makeRig(skinId: number, jacket = 0) {
  const clothes = outfit(skinId, jacket)
  return {
    skinId,
    jacket,
    torso: skinId === KEEPER ? keeperTorso() : torso(clothes),
    head: skinId === KEEPER ? keeperHead() : faceModel(skinId),
    limbs: [-1, 1].map((s) => ({ ...legParts(clothes, s), ...armParts(clothes, s) })),
    gear:
      skinId === -1 ? { tool: equippedProp(), pack: bedroll(), radio: radio(), rod: travelRod() } : undefined,
  }
}
export type Rig = ReturnType<typeof makeRig>

// Shared, immutable geometry. Switching outfits or spotting another infected
// of the same type only costs a few transform nodes, not a new mesh build.
const rigs = new Map<number, Rig>()
export function rigFor(skinId: number, jacket = 0) {
  const key = skinId === -1 ? -jacket - 3 : skinId
  if (!rigs.has(key)) rigs.set(key, makeRig(skinId, jacket))
  return rigs.get(key)!
}

const builds = [
  [0.92, 1.01, 0.96],
  [1, 0.96, 0.94],
  [1.22, 1.06, 1.2],
  [0.87, 0.97, 0.91],
  [0.92, 0.98, 0.95],
  [1.13, 1.06, 1.09],
] as const
const hunch = [0.36, 0.28, 0.33, 0.47, 0.295, 0.235]
const lurch = [0.082, -0.139, 0.074, 0.117, -0.082, -0.057]

export class Actor {
  root = new T.Group()
  private body: T.Mesh
  private head: T.Mesh
  private mouth?: T.Mesh
  private eyes?: { pupils: T.Mesh; lids: T.Mesh }
  private hips = new T.Group()
  private legs: T.Mesh[] = []
  private arms: T.Mesh[] = []
  private forearms: T.Mesh[] = []
  private calves: T.Mesh[] = []
  private feet: T.Mesh[] = []
  private gear?: { tool: T.Mesh; pack: T.Mesh; radio: T.Mesh; rod: T.Mesh; prop: T.Mesh; lamp: T.Mesh }
  private tired = 0
  private strain = 0
  private breathing = 0
  private source = new T.Vector3()
  private mat = new T.MeshLambertMaterial({ vertexColors: true })
  private run = 0
  private crouch = 0
  private aggression = 0
  private attention = 0
  private yawLag = 0
  private previousYaw?: number
  private acceleration = 0
  private speed = 0
  private turn = 0
  private direction = 1
  private last?: number
  private previousX = 0
  private previousZ = 0
  constructor(
    readonly rig: Rig,
    private hero: boolean,
  ) {
    const join = (parent: T.Object3D, geo: T.BufferGeometry, ...v: V) => {
      const part = new T.Mesh(geo, this.mat)
      part.userData.survivor = rig.skinId === -1
      part.userData.dynamic = true
      part.castShadow = part.receiveShadow = true
      parent.add(part)
      part.position.set(...v)
      return part
    }
    if (rig.skinId === KEEPER) this.root.scale.set(0.89, 0.962, 0.943)
    if (!hero) this.root.scale.set(...(builds[rig.skinId] as V))
    this.root.add(this.hips)
    this.body = join(this.root, rig.torso, 0, 1.1, 0)
    this.head = join(this.body, rig.head, 0, 0.746, 0.039)
    if (hero)
      this.eyes = {
        pupils: join(this.head, irises(rig.skinId === KEEPER), 0, 0, 0),
        lids: join(this.head, eyelids(rig.skinId === KEEPER, 0), 0, 0, 0),
      }
    if (hero) this.mouth = join(this.head, lipShape(), 0, 0.057, rig.skinId === KEEPER ? 0.152 : 0.161)
    for (const [i, limb] of rig.limbs.entries()) {
      const s = i * 2 - 1
      const leg = join(this.hips, limb.thigh, s * 0.113, 0, 0)
      const arm = join(this.body, limb.arm, s * 0.261, 0.594, 0)
      const calf = join(leg, limb.shin, 0, -thighLength, 0)
      this.legs.push(leg)
      this.arms.push(arm)
      this.forearms.push(join(arm, limb.fore, 0, -0.374, 0))
      this.calves.push(calf)
      this.feet.push(join(calf, limb.boot, 0, -shinLength, 0))
    }
    if (rig.gear) {
      this.gear = {
        tool: join(this.forearms[0], rig.gear.tool, 0, -0.372, 0.017),
        pack: join(this.body, rig.gear.pack, 0, 0, 0),
        rod: join(this.body, rig.gear.rod, 0, 0, 0),
        lamp: join(this.body, handheld('lamp'), -0.173, 0.513, 0.347),
        prop: join(this.body, handheld('drink'), 0, 0, 0),
        radio: join(this.body, rig.gear.radio, 0, 0, 0),
      }
      this.gear.tool.scale.setScalar(0.87)
    }
  }
  contact(leg: number) {
    return this.feet[leg].localToWorld(new T.Vector3(0, -0.106, 0.068))
  }
  heldPoint(x: number, y: number, z: number) {
    const prop = this.gear?.prop
    return prop?.visible ? prop.localToWorld(new T.Vector3(x, y, z)) : undefined
  }
  lampPosition() {
    return this.gear?.lamp.getWorldPosition(this.source)
  }
  dispose() {
    this.mat.dispose()
  }
  pose(p: Pose) {
    const { hero, root, body, head } = this
    const id = this.rig.skinId
    const delta = this.last === undefined ? 1 : clamp((p.time - this.last) * 10)
    let heading = 0,
      direction = 1
    if (this.last !== undefined && p.walk > 0.16) {
      const x = p.x - this.previousX,
        z = p.z - this.previousZ
      if (Math.abs(x) + Math.abs(z) > 0.00001) {
        heading = angleDelta(Math.atan2(x, z) - p.yaw)
        if (Math.abs(heading) > Math.PI * 0.5) {
          heading = angleDelta(heading + Math.PI)
          direction = -1
        }
      } else {
        heading = this.turn
        direction = this.direction
      }
    }
    this.turn += (heading - this.turn) * delta
    this.direction += (direction - this.direction) * delta
    const pivot = angleDelta(p.yaw - (this.previousYaw ?? p.yaw))
    this.previousYaw = p.yaw
    this.yawLag = clamp(this.yawLag * (1 - delta * 0.67) + pivot, -0.75, 0.75)
    const speed = p.walk * (0.66 + this.run * 0.34)
    this.acceleration = clamp(this.acceleration * (1 - delta * 0.45) + (speed - this.speed), -1, 1)
    this.speed = speed
    this.attention += (clamp(p.focus ?? 0, -0.87, 0.87) - this.attention) * delta * 0.62
    this.previousX = p.x
    this.previousZ = p.z
    this.run += (Number(!!p.running) - this.run) * delta
    this.crouch += (Number(!!p.crouch) - this.crouch) * delta
    this.aggression += (Number(!!p.chase) - this.aggression) * delta
    const winded = this.gear ? clamp(1 - (p.energy ?? 100) / 34) : 0
    const sore = this.gear ? Math.max(p.bleed ? 1 : 0, clamp(1 - (p.hp ?? 100) / 58)) : 0
    this.strain += (sore - this.strain) * delta * 0.86
    this.tired += (winded - this.tired) * delta
    if (this.last !== undefined) this.breathing += Math.max(0, p.time - this.last) * this.tired * 2.87
    this.last = p.time
    const crouch = this.crouch,
      run = this.run,
      walk = p.walk * (1 - p.down)
    const wave = Math.sin(p.stride) * walk,
      gait = Math.cos(p.stride) * walk * this.direction
    const fatigue = this.tired * (1 - crouch * 0.65) * (1 - walk * 0.61)
    const breath = Math.sin(p.time * (hero ? 2.35 : 2.95) + this.breathing)
    const ache = this.strain * (1 - p.down) * (1 - clamp(p.swing * 8))
    const rest =
      (1 - walk) * (1 - p.down) * (1 - fatigue) * (1 - ache) * (p.action || p.swing || p.hurt ? 0 : 1)
    const m: FieldPose | undefined =
      p.motion ?? (this.gear && rest > 0.01 ? idleMotion(p.time, rest, !!p.rain, !!p.bag?.pack) : undefined)
    const kneel = m?.kneel ?? 0
    const stagger = Math.sin(Math.PI * p.hurt) * (1 - p.down)
    const brace = hero ? 0 : (p.windup ?? 0)
    const hit = Math.sin(Math.PI * p.swing)
    const braking = this.acceleration * (hero ? 0.132 : 0.054)
    const phase = !hero ? id * 0.96 + p.time * 1.72 : 0
    const sway = hero ? 0 : lurch[id] + 0.065 * Math.sin(phase) + 0.073 * wave
    const lean = hero
      ? 0.076 + crouch * (1 - kneel) * 0.482 + walk * 0.065 + run * 0.165 + fatigue * 0.241 + ache * 0.128
      : hunch[id] + breath * 0.043 + walk * 0.078
    const feet = [-1, 1].map((side) => footstep(p.stride, walk, run, crouch, !hero, side, this.direction))
    if (kneel) feet.forEach((step, i) => kneelingFoot(step, i * 2 - 1, kneel))
    // Shorter recovery on the injured leg, with the weight carried across
    // onto its opposite number. Displacement still comes from the simulation.
    const limp = ache * walk * (0.5 + 0.5 * Math.sin(p.stride + 0.61))
    feet[0].lift *= 1 - 0.61 * ache
    const bob = (0.029 + 0.049 * run) * Math.sin(p.stride * 2 - 1.43) * walk
    const height = Math.min(
      mix(
        1.106 -
          0.277 * crouch +
          (hero ? 0.034 * (1 - walk) * (1 - crouch) : -0.047 - 0.043 * wave) +
          bob +
          (0.005 + 0.013 * fatigue) * breath -
          fatigue * 0.053 -
          0.074 * limp -
          0.051 * stagger -
          0.052 * brace -
          Math.abs(braking) * 0.21,
        0.627 + 0.004 * breath,
        kneel,
      ),
      hipLimit(feet[0]),
      hipLimit(feet[1]),
    )
    const fall = ease(0, 0.94, p.down)
    const sideFall = !hero && id % 2 === 1 ? -1 : 1
    root.position.set(p.x, 0.024 + fall * 0.308, p.z)
    root.rotation.set(
      -fall * 1.561 - p.hurt * 0.052,
      p.yaw + 0.18 * fall * sideFall,
      fall * 0.182 * sideFall,
      'YXZ',
    )
    this.hips.position.set(0.024 * wave, height, 0)
    this.hips.rotation.y = this.turn - 0.04 * wave - 0.67 * this.yawLag
    body.position.set(0.024 * wave, height, -0.03 * crouch - 0.024 * run)
    body.rotation.set(
      lean +
        0.18 * hit -
        0.16 * p.hurt +
        breath * (0.013 + 0.035 * fatigue) +
        braking +
        (m?.bend ?? 0) +
        0.105 * limp -
        0.12 * brace -
        0.08 * stagger,
      gait * 0.133 +
        this.turn * 0.26 +
        (hero ? 0.62 : 0) * hit +
        (m?.twist ?? 0) -
        this.yawLag * 0.28 +
        (0.23 * stagger - 0.26 * brace) * (id % 2 ? 1 : -1),
      sway - 0.037 * wave + ache * 0.116 - 0.122 * limp + (m?.lean ?? 0) - this.yawLag * walk * 0.19,
      'YXZ',
    )
    head.rotation.set(
      -lean * 0.76 + 0.018 + 0.034 * breath - 0.041 * run + fatigue * 0.15,
      -body.rotation.y * 0.73 + 0.044 * Math.sin(p.time * 1.49),
      hero ? 0 : sway * 0.83,
    )
    head.rotation.x += (m?.pitch ?? 0) - braking * 0.57 - 0.17 * stagger
    head.rotation.y += (m?.look ?? 0) + 0.27 * this.yawLag + this.attention * (1 - walk * 0.54)
    head.rotation.z += (m?.tilt ?? 0) + 0.115 * stagger
    if (!hero) {
      head.rotation.z += 0.105 * Math.sin(phase * 0.81)
      head.rotation.y += (1 - this.aggression) * 0.267 * Math.sin(phase * 0.51)
      head.rotation.x += 0.067 * Math.cos(phase * 1.23) - brace * 0.127
    }
    if (this.mouth) {
      const open = Math.max(m?.speak ?? 0, fatigue * (0.21 + 0.135 * breath))
      this.mouth.visible = open > 0.026
      this.mouth.scale.y = open
      this.mouth.position.y = (id === KEEPER ? 0.058 : 0.06) - open * 0.004
    }
    if (this.eyes) {
      const keeper = id === KEEPER
      const { closed, gaze } = expression(
        p.time,
        keeper,
        Math.max(p.hurt * 0.94, p.down, ache * 0.18 + fatigue * 0.22, m?.blink ?? 0),
      )
      const still = (1 - walk) * (1 - p.down) * (p.action || p.motion ? 0 : 1)
      head.rotation.x += 0.127 * (p.nod ?? 0)
      head.rotation.y += 0.094 * still * Math.sin(p.time * 0.85 - 0.128)
      head.rotation.z += still * (keeper ? 0.037 : 0.021) * Math.sin(p.time * 1.14)
      this.eyes.lids.geometry = eyelids(keeper, closed)
      this.eyes.pupils.visible = closed < 8
      this.eyes.pupils.position.x = clamp(gaze * still + (m?.gaze ?? 0), -1, 1) * 0.0055
    }
    this.mat.emissive.setRGB(p.hurt * 0.79, p.hurt * 0.19, p.hurt * 0.09)
    for (let i = 0; i < 2; i++) {
      const s = i * 2 - 1
      const leg = solveLeg(height, feet[i])
      this.legs[i].rotation.set(leg.upper - p.down * 0.15, 0, leg.roll + s * 0.15 * p.down, 'ZXY')
      this.calves[i].rotation.x = leg.knee
      this.feet[i].rotation.set(leg.ankle, s * (0.088 + 0.094 * crouch), -leg.roll, 'XYZ')
      const step = gait * s
      if (hero) {
        const ready = i === 0 && p.armed
        this.arms[i].rotation.set(
          ready ? -0.189 + step * 0.29 + hit * 0.53 : 0.122 + step * (0.47 + run * 0.28) - hit * 0.72,
          ready ? hit * 1.39 : 0.06 * s,
          s * (0.137 + 0.047 * walk + hit * 0.32 + crouch * 0.147 + 0.012 * breath),
          'YXZ',
        )
        this.forearms[i].rotation.set(
          ready ? -0.669 - hit * 0.42 - 0.053 * breath : -0.339 - 0.327 * walk - 0.38 * run - hit * 0.26,
          s * 0.088,
          -s * 0.07,
        )
      } else {
        const reach = this.aggression
        this.arms[i].rotation.set(
          -0.61 -
            0.77 * reach +
            step * 0.319 -
            s * (0.19 + 0.034 * id) +
            0.154 * breath -
            hit * 0.73 +
            brace * (0.53 + s * 0.16) +
            0.116 * Math.cos(phase + s) +
            0.36 * stagger,
          s * 0.128,
          s * (0.237 + 0.093 * breath + 0.1 * wave + 0.26 * brace + 0.34 * stagger),
        )
        this.forearms[i].rotation.set(-0.407 - 0.134 * s - hit * 0.231, -s * 0.06, s * 0.085)
      }
      if (id === KEEPER) {
        this.arms[i].rotation.set(i === 0 ? 0.12 : 0.17, 0.035 * s, 0.209 * s + 0.016 * breath)
        this.forearms[i].rotation.set(i === 0 ? -1.06 + 0.042 * breath : -0.46, 0.11 * s, -s * 0.52)
      }
      if (p.down) {
        this.arms[i].rotation.x *= 1 - p.down
        this.arms[i].rotation.z += s * 0.741 * p.down
      }
    }
    if (id === KEEPER && m) placeHands(m, body, this.arms, this.forearms)
    if (this.gear) {
      const { prop, lamp } = this.gear
      lamp.visible = !!p.light && !p.down
      lamp.rotation.set(0.09 - lean, -0.032, 0)
      const activity = p.down || p.swing ? undefined : p.action
      if (activity?.name === 'bandage') {
        const amount = intensity(activity.phase)
        reach(this.arms[0], this.forearms[0], this.source.set(0.059, 0.368, 0.329), amount)
        head.rotation.x += 0.403 * amount
        head.rotation.y -= 0.229 * amount
      }
      animateHand(this.arms[1], this.forearms[1], head, prop, activity, ache)
      if (m && !activity && !p.down) {
        placeHands(m, body, this.arms, this.forearms)
        if ('carry' in m && m.carry) attach(m.carry, prop, this.arms[1], this.forearms[1])
      }
      this.gear.pack.visible = !!p.bag?.pack
      this.gear.rod.visible = !!p.bag?.rod
      this.gear.radio.visible = !!p.bag?.radio
      this.gear.tool.visible = !!p.armed && !p.down && !m?.right && activity?.name !== 'bandage'
      this.gear.tool.rotation.set(0.347 + hit * 0.49, -0.74 + hit * 0.86, -0.54)
    }
  }
}
