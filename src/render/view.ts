import * as T from 'three'
import { Software, softwarePreferred } from './software'
import { angleDelta, angleTo, clamp, distance, type Point } from '../game/math'
import { type World } from '../game/world'
import { board, texture } from './atlas'
import { Geo } from './geometry'
import { Stage, visibility, eye, elevation, right, sunlight, focus } from './stage'
import type { Game } from '../game/simulation'
import { barricade, campModel, propGeometry } from './props'
import { farmKey, farmModels } from './camp'
import { duration } from './gestures'
import { infectedTypes, type Gesture, type FieldAction } from '../game/state'
import { actionTime, fieldPose } from './fieldwork'
import { envelope } from './motion'
import { Collie } from './collie'
import type { Dog } from '../game/companion'
import { Weather } from './weather'
import { KEEPER } from './keeper'
import { Actor, rigFor, type Pose } from './actor'

export type MobPose = Pose & { id: number; skin: number }
export type Frame = {
  player: Pose
  mobs: MobPose[]
  hour: number
  rain?: boolean
  dog?: Dog
}
function blobMaterial() {
  const c = board(64),
    g = c.createRadialGradient(32, 32, 0, 32, 32, 32)
  g.addColorStop(0, '#160e08e6')
  g.addColorStop(0.39, '#1a120dbf')
  g.addColorStop(1, '#20170900')
  c.fillStyle = g
  c.fillRect(0, 0, 64, 64)
  return new T.MeshBasicMaterial({ map: texture(c), transparent: true, depthWrite: false })
}
function pointer() {
  const grp = new T.Group()
  const white = new T.MeshBasicMaterial({
    color: 0xfff7d8,
    transparent: true,
    opacity: 0.93,
    depthWrite: false,
  })
  for (let i = 0; i < 4; i++) {
    const arc = new T.Mesh(
      new T.RingGeometry(0.708, 0.742, 14, 1, Math.PI * 0.5 * i + 0.095, Math.PI * 0.5 - 0.19),
      white,
    )
    arc.rotation.x = -Math.PI / 2
    grp.add(arc)
  }
  const g = new Geo()
  g.tri([0, 0, 1.053], [0.154, 0, 0.805], [-0.154, 0, 0.805], 0xffffff)
  grp.add(g.mesh(white, false))
  return grp
}

type Char = { actor: Actor; blob: T.Mesh }
export class View {
  renderer?: T.WebGLRenderer
  private cpu?: Software
  scene = new T.Scene()
  private camera = new T.OrthographicCamera(-1, 1, 1, -1, 0.1, 159)
  private sun = new T.DirectionalLight(0xffe5be, 3.03)
  private sky = new T.HemisphereLight(0xddeaff, 0xb4bbc3, 1.97)
  private staticMat = new T.MeshLambertMaterial({ vertexColors: true })
  private shadeMat = blobMaterial()
  private blobGeo = new T.PlaneGeometry(1.62, 1.16)
  private survivor: Char
  private working?: { name: FieldAction; start: number; origin: Point; target?: Point }
  private consuming?: { name: Gesture; start: number }
  private keeper?: Char
  private collie?: Collie
  private keeperYaw: number
  private greeting = 4
  private greeted = false
  private characters = new Map<number, Char>()
  private focus = pointer()
  private stage?: Stage
  private weather = new Weather()
  private reduced = window.matchMedia('(prefers-reduced-motion: reduce)')
  get ready() {
    return this.cpu?.ready ?? true
  }
  private additions = new Map<string, T.Mesh>()
  private shadowAt: Point = { x: 500, z: 500 }
  private vw = 0
  private vh = 0
  private size = 16.9
  private targetSize = 16.9
  private center: Point = { x: 0, z: 0 }
  private sx = 1
  private sy = Math.sin(elevation)
  private camHeight = focus
  private res = 1
  constructor(
    canvas: HTMLCanvasElement,
    private world: World,
  ) {
    this.keeperYaw = world.lookout.yaw
    if (softwarePreferred()) this.cpu = new Software(canvas)
    else {
      this.renderer = new T.WebGLRenderer({
        canvas,
        antialias: true,
        alpha: false,
        powerPreference: 'high-performance',
      })
      this.renderer.shadowMap.enabled = true
      this.renderer.shadowMap.type = T.PCFSoftShadowMap
    }
    const sun = this.sun
    sun.castShadow = true
    sun.shadow.mapSize.set(2048, 2048)
    sun.shadow.bias = -0.00025
    sun.shadow.normalBias = 0.029
    Object.assign(sun.shadow.camera, { left: -25, right: 25, bottom: -24, top: 24, near: 0.5, far: 90 })
    this.scene.add(sun, sun.target, this.sky, this.focus)
    this.scene.background = new T.Color(0x5d817a)
    this.scene.add(this.weather.mesh)
    this.focus.traverse((n) => (n.userData.dynamic = true))
    if (!this.cpu) this.stage = new Stage(world, this.scene)
    this.survivor = this.spawn(-1)
    this.resize()
  }
  private spawn(skin: number, jacket = 0) {
    const actor = new Actor(rigFor(skin, jacket), skin < 0)
    const blob = new T.Mesh(this.blobGeo, this.shadeMat)
    blob.rotation.x = -Math.PI / 2
    actor.root.traverse((n) => (n.userData.dynamic = true))
    blob.userData.skip = true
    this.scene.add(actor.root, blob)
    return { actor, blob }
  }
  reset() {
    this.consuming = this.working = undefined
    this.greeted = false
    this.greeting = 4
    this.size = this.targetSize = 16.9
    this.resize()
  }
  resize() {
    this.vw = window.innerWidth
    this.vh = window.innerHeight
    if (this.cpu) this.cpu.resize(this.vw, this.vh)
    this.renderer?.setPixelRatio(Math.min(devicePixelRatio, 1.6, 1920 / this.vw) * this.res)
    this.renderer?.setSize(this.vw, this.vh)
    this.updateFrustum()
  }
  private updateFrustum() {
    const h = this.size * Math.max(1, Math.min(1.52, (1.49 * this.vh) / this.vw))
    const w = (h * this.vw) / this.vh
    this.sx = this.vw / w
    Object.assign(this.camera, { left: -w / 2, right: w / 2, top: h / 2, bottom: -h / 2 })
    this.camera.updateProjectionMatrix()
  }
  zoom(delta: number) {
    this.targetSize = clamp(this.targetSize + delta, 6.2, 23.5)
  }
  screen(p: Point, h = 0) {
    const x = p.x - this.center.x,
      z = p.z - this.center.z
    return {
      x: this.vw / 2 + (x * right.x + z * right.z) * this.sx,
      y:
        this.vh / 2 +
        ((x * eye.x + z * eye.z) * this.sy - (h - this.camHeight) * Math.cos(elevation)) * this.sx,
    }
  }
  scenePoint(x: number, y: number, h = 0) {
    const side = (x - this.vw / 2) / this.sx,
      dist = ((y - this.vh / 2) / this.sx + (h - this.camHeight) * Math.cos(elevation)) / this.sy
    return {
      x: this.center.x + side * right.x + dist * eye.x,
      z: this.center.z + side * right.z + dist * eye.z,
    }
  }
  private updateCharacters(frame: Frame, dt: number) {
    const update = (c: Char, p: Pose) => {
      c.actor.pose(p)
      c.blob.position.set(p.x, 0.087, p.z)
    }
    const p = frame.player
    if (this.survivor.actor.rig.jacket !== (p.jacket ?? 0)) {
      this.scene.remove(this.survivor.actor.root, this.survivor.blob)
      this.survivor.actor.dispose()
      this.survivor = this.spawn(-1, p.jacket)
    }
    update(this.survivor, p)
    if (frame.dog && distance(p, frame.dog) < 39) {
      if (!this.collie) {
        this.collie = new Collie()
        this.scene.add(this.collie.root)
      }
      this.collie.root.visible = true
      this.collie.pose(frame.dog, p.time, dt)
    } else if (this.collie) this.collie.root.visible = false
    const npc = this.world.lookout
    const range = distance(npc, p)
    if (range > 11) this.greeted = false
    if (!this.greeted && range < 6.57 && !this.reduced.matches) {
      this.greeting = 0
      this.greeted = true
    }
    this.greeting += dt
    if (range < 32) {
      const keeper = (this.keeper ??= this.spawn(KEEPER))
      keeper.actor.root.visible = keeper.blob.visible = true
      const heading =
        range < 5.5 ? npc.yaw + clamp(angleDelta(angleTo(npc, p) - npc.yaw), -1.25, 1.25) : npc.yaw
      this.keeperYaw += angleDelta(heading - this.keeperYaw) * Math.min(1, dt * 4.3)
      update(keeper, {
        x: npc.x,
        z: npc.z,
        time: p.time + 0.4,
        walk: 0,
        swing: 0,
        down: 0,
        stride: 0,
        hurt: 0,
        yaw: this.keeperYaw,
        motion:
          this.greeting < 2
            ? {
                left: {
                  at: [0.52, 0.991 + 0.057 * Math.sin(this.greeting * 12), 0.279],
                  weight: envelope(this.greeting, 0, 0.49, 1.284, 2),
                  chest: true,
                },
                tilt: 0.08 * Math.sin(this.greeting * 3.14),
                look: clamp(angleDelta(angleTo(npc, p) - this.keeperYaw), -0.39, 0.39),
              }
            : undefined,
      })
    } else if (this.keeper) {
      this.keeper.actor.root.visible = this.keeper.blob.visible = false
    }
    this.focus.position.set(p.x, 0.093, p.z)
    this.focus.rotation.y = p.yaw
    const use = new Set<number>()
    for (const m of frame.mobs) {
      let c = this.characters.get(m.id)
      if (c && c.actor.rig.skinId !== m.skin) {
        this.scene.remove(c.actor.root, c.blob)
        c.actor.dispose()
        c = undefined
      }
      if (!c) {
        c = this.spawn(m.skin)
        this.characters.set(m.id, c)
      }
      update(c, m)
      use.add(m.id)
    }
    for (const [id, c] of this.characters)
      if (!use.has(id)) {
        this.scene.remove(c.actor.root, c.blob)
        c.actor.dispose()
        this.characters.delete(id)
      }
  }
  private extras(game: Game) {
    const near: Point[] = []
    const ids = new Set<string>()
    for (const obj of [...game.state.extra, ...game.doors]) {
      if (game.empty(obj) || distance(obj, game.p) > 31) continue
      const farm = obj.kind === 'camp' ? game.state.farms[obj.id] : undefined
      if (obj.kind === 'camp' && distance(obj, game.p) < 4.25) {
        near.push(obj)
        if (farm?.bed) near.push(farm.bed)
        if (farm?.barrel) near.push(farm.barrel)
      }
      const key = obj.id + (farm ? farmKey(farm, game.state.clock) : '')
      ids.add(key)
      if (this.additions.has(key)) continue
      const g = new Geo()
      if (obj.kind === 'gate') barricade(g)
      else if (obj.kind === 'camp') {
        campModel(g)
        if (farm) farmModels(g, obj, farm, game.state.clock)
      } else if (obj.id.startsWith('supply'))
        propGeometry(g, { ...obj, type: 'crate', id: 0, length: 0, tint: 0, size: 1, yaw: 0 })
      else {
        g.block(0, 0.25, 0, 0.633, 0.395, 0.433, 0x868044, 0.41)
        g.block(0, 0.35, 0, 0.661, 0.117, 0.453, 0x584434, 0.31)
      }
      const m = g.mesh(this.staticMat)
      m.position.set(obj.x, 0.071, obj.z)
      m.userData.dynamic = true
      this.additions.set(key, m)
      this.scene.add(m)
    }
    for (const [id, m] of this.additions)
      if (!ids.has(id)) {
        this.scene.remove(m)
        m.geometry.dispose()
        this.additions.delete(id)
      }
    return near
  }
  perform(name: FieldAction, time: number, p: Point, target?: Point) {
    this.consuming = undefined
    this.working = { name, start: time, origin: { x: p.x, z: p.z }, target }
  }
  gesture(name: Gesture, time: number) {
    this.working = undefined
    this.consuming = { name, start: time }
  }
  foot(leg: number) {
    return this.survivor.actor.contact(leg)
  }
  private fieldPhase = 0
  get emitter() {
    if (!this.working) return
    const { name } = this.working
    const actor = this.survivor.actor
    const position =
      name === 'pour'
        ? actor.heldPoint(0, 0.099, 0.36)
        : name === 'lamp'
          ? actor.heldPoint(0, -0.18, 0)
          : name === 'cook'
            ? actor.heldPoint(0, -0.312, 0.02)
            : name === 'gather'
              ? actor.heldPoint(0, 0.174, 0)
              : undefined
    if (position) return { name, position, phase: this.fieldPhase, yaw: actor.root.rotation.y }
  }
  lampPosition() {
    return this.survivor.actor.lampPosition()
  }
  update(game: Game, dt: number, time: number) {
    const camp = this.extras(game)
    const frame: Frame = {
      player: { ...game.p, rain: game.rain && !game.indoors, time, down: game.dead ? 1 : 0 },
      hour: game.hour,
      rain: game.rain,
      dog: game.state.dog,
      mobs: game.nearby
        .filter((e) => e.hp > 0 || e.fading > 0)
        .map((e) => ({
          ...e,
          windup: e.windup ? clamp(1 - e.windup / infectedTypes[e.skin].delay) : 0,
          time: time + e.id * 1.7,
          down: e.hp ? 0 : clamp((21 - e.fading) * 2.45),
        })),
    }
    const hero = frame.player
    const nearDog = frame.dog && frame.dog.mode !== 'stray' && distance(hero, frame.dog) < 2.58
    const interest = game.closest ?? (nearDog ? frame.dog : undefined)
    if (interest && !this.working && !this.consuming && !hero.swing && !this.reduced.matches) {
      const glance = angleDelta(angleTo(hero, interest) - hero.yaw)
      if (Math.abs(glance) < 1.67) hero.focus = 0.57 * glance
    }
    if (this.working) {
      const { name, start, origin, target } = this.working
      const phase = (this.fieldPhase = (time - start) / actionTime[name])
      // An action may start behind the inventory. Its clock runs only when
      // play resumes and control always wins over the cosmetic follow-through.
      if (phase >= 1 || game.dead || hero.swing || hero.hurt || distance(origin, hero) > 0.171)
        this.working = undefined
      else {
        hero.motion = fieldPose(name, phase)
        if (target && distance(hero, target) > 0.09) {
          const weight = envelope(phase, 0, 0.217, 0.76, 1)
          hero.yaw += angleDelta(angleTo(hero, target) - hero.yaw) * weight
        }
      }
    }
    if (this.consuming) {
      const { name, start } = this.consuming
      const phase = (time - start) / duration[name]
      if (phase >= 1 || game.dead || game.p.swing) this.consuming = undefined
      else frame.player.action = { name, phase }
    }
    this.draw(frame, dt, camp)
  }
  draw(frame: Frame, dt: number, camp?: Point[]) {
    const p = frame.player
    if (Math.abs(this.size - this.targetSize) > 0.005) {
      this.size = this.cpu
        ? this.targetSize
        : this.size + (this.targetSize - this.size) * (1 - Math.exp(-dt * 11))
      this.updateFrustum()
    }
    this.center = { x: p.x, z: p.z }
    const { x, z } = this.center
    const cut = visibility(this.world, p, camp)
    const reach = Math.hypot(this.camera.right, this.camera.top / this.sy)
    this.stage?.update(p, reach, cut)
    this.weather.update(this.world, p, p.time, reach, !!frame.rain, cut.trees, this.reduced.matches)
    this.camera.position.set(x + eye.x * 45, this.camHeight + Math.tan(elevation) * 45, z + eye.z * 45)
    this.camera.lookAt(x, this.camHeight, z)
    const sun = this.sun
    if (distance(this.shadowAt, this.center) > 3) {
      sun.position.copy(sunlight).add(new T.Vector3(x, 0, z))
      sun.target.position.set(x, 0, z)
      this.shadowAt = this.center
    }
    this.updateCharacters(frame, dt)
    this.renderer?.render(this.scene, this.camera)
    this.cpu?.render(this.scene, this.center, this.sx, cut)
  }
}
