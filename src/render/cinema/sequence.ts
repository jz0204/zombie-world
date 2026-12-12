import * as T from 'three'
import type { SetName } from '../../game/screenplay'
import type { Bag } from '../../game/items'
import { Actor, rigFor } from '../actor'
import { KEEPER } from '../keeper'
import { Collie } from '../collie'
import { layer, Raster } from '../raster'
import { ease, mix } from '../motion'
import { returningBoat } from './scenery'
import { blocking, type Lens } from './blocking'
import {
  foldedCoat,
  foldedNote,
  consoleDesk,
  counter,
  crate,
  documentProp,
  houseKey,
  roadside,
  walkie,
} from './props'
import type { Geo } from '../geometry'

export type Cast = { jacket: number; bag: Bag; dog: boolean; lamps: number }
// A narrow screen needs room for both subjects. Keep the dog, the radio
// meter and the reader's hand in frame instead of cropping a wide shot.
const mobile: Record<SetName, [number, number]> = {
  lantern: [0.841, 2.336],
  letter: [0.685, 1.455],
  arrival: [0.572, 1.177],
  receiver: [0.687, 1.639],
  garage: [0.691, 1.769],
  clinic: [0.699, 1.737],
  signal: [0.765, 2.184],
  barley: [0.804, 2.215],
  ridge: [0.58, 1.436],
  dusk: [0.695, 2.554],
}
export function projection(lens: Lens, w: number, h: number, name: SetName) {
  const portrait = ease(1.28, 0.615, w / h)
  const insert = name === 'clinic' && lens.field < 1
  const [anchor, span] = insert ? [1.049, 0.94] : mobile[name]
  const x = mix(lens.x, anchor, portrait)
  const y = mix(0.509, 0.343, portrait)
  const s = Math.min(
    (h / lens.field) * (1 - 0.374 * portrait),
    w / mix(0.59 * lens.field, Math.max(0.728 * lens.field, span), portrait),
  )
  const a = Math.cos(lens.tilt),
    b = Math.sin(lens.tilt)
  return new T.Matrix4().set(
    s,
    0,
    0,
    w * x,
    0,
    -s * a,
    s * b,
    h * y + s * lens.height * a,
    0,
    b,
    a,
    0,
    0,
    0,
    0,
    1,
  )
}

// Stage coordinates are actor-relative. A single shared camera transform
// keeps the projection of clothing, hands, glass, dust and lamps in sync.
export class Sequence {
  private actor: Actor
  private dog?: Collie
  private keeper?: Actor
  private stage = new T.Group()
  private lens = new Raster()
  private material = new T.MeshLambertMaterial({ vertexColors: true })
  private built: T.Mesh[] = []
  private item?: T.Mesh
  private lid?: T.Mesh
  private scenery: T.Mesh
  private image?: ImageData
  private pixels?: ReturnType<typeof layer>
  private ctx: CanvasRenderingContext2D
  constructor(
    private name: SetName,
    private cast: Cast,
    canvas: HTMLCanvasElement,
  ) {
    this.ctx = canvas.getContext('2d')!
    this.actor = new Actor(rigFor(-1, cast.jacket), true)
    this.stage.add(this.actor.root)
    const add = (g: Geo) => {
      const mesh = g.mesh(this.material)
      this.stage.add(mesh)
      this.built.push(mesh)
      return mesh
    }
    switch (name) {
      case 'lantern':
        this.scenery = add(roadside(false, true))
        this.keeper = new Actor(rigFor(KEEPER), true)
        this.stage.add(this.keeper.root)
        this.item = add(foldedCoat())
        break
      case 'letter':
        this.scenery = add(crate(false))
        this.item = add(foldedNote(false))
        this.lid = add(foldedNote(true))
        this.item.add(this.lid)
        this.lid.position.z = 0.009
        this.lid.castShadow = false
        this.item.castShadow = false
        break
      case 'garage':
      case 'clinic':
        this.scenery = add(counter(name === 'clinic'))
        this.item = add(documentProp(name === 'clinic'))
        break
      case 'signal':
        this.scenery = add(consoleDesk())
        break
      case 'receiver':
        this.scenery = add(crate(false))
        this.lid = add(crate(true))
        this.lid.position.set(0, 0.584, 1.17)
        this.item = add(walkie())
        break
      default:
        this.scenery = add(roadside(name === 'barley', name === 'ridge' || name === 'dusk'))
        if (name !== 'barley') this.item = add(houseKey())
        if (name === 'barley' || ((name === 'ridge' || name === 'dusk') && cast.dog)) {
          this.dog = new Collie()
          this.stage.add(this.dog.root)
        }
    }
  }
  draw(t: number, w: number, h: number) {
    const { name, cast, ctx } = this
    if (!this.image || this.image.width !== w || this.image.height !== h) {
      ctx.canvas.width = w
      ctx.canvas.height = h
      this.image = ctx.createImageData(w, h)
      this.pixels = layer(w, h, new Uint32Array(this.image.data.buffer))
    }
    const {
      lens,
      walk = 0,
      travel = 0,
      motion,
      keeper,
      prop,
      hinge = 0,
      light = 0,
      touch = 0,
    } = blocking(name, t, !!this.dog)
    this.actor.pose({
      x: 0,
      z: 0,
      yaw: 0,
      walk,
      stride: travel * 3.57 + 0.145,
      hurt: 0,
      down: 0,
      swing: 0,
      time: t,
      motion,
      bag: name === 'arrival' ? {} : { ...cast.bag, radio: name === 'receiver' ? 0 : cast.bag.radio },
    })
    if (this.keeper && keeper) {
      this.keeper.pose({
        x: 0,
        z: 1.52,
        yaw: Math.PI,
        time: t + 0.434,
        walk: 0,
        stride: 0,
        hurt: 0,
        down: 0,
        swing: 0,
        motion: keeper,
      })
    }
    this.stage.rotation.y = -lens.yaw
    this.scenery.position.z = -travel
    if (this.lid) this.lid.rotation.x = hinge
    if (this.item && prop) {
      this.item.visible = prop.visible !== false
      this.item.position.set(...prop.at)
      this.item.position.y += this.actor.root.position.y
      this.item.rotation.set(...prop.rotation, 'YXZ')
    }
    if (this.dog) {
      const close = name === 'barley' || name === 'dusk'
      this.dog.pose(
        {
          mode: 'stay',
          x: name === 'dusk' ? 0.353 : close ? 0.218 : 0.656,
          z: name === 'dusk' ? 1.506 : close ? 1.326 : -0.165,
          yaw: close ? Math.PI - 0.042 : -0.41,
          finds: 0,
          stride: 0,
          walk: 0,
        },
        t,
        0.035,
        true,
        touch,
      )
    }
    const project = projection(lens, w, h, name)
    // Thin paper catches the window through its fibres. Disable self-
    // shadowing on the writing sheet, the hands still cast onto it.
    if (this.item && name === 'clinic') this.item.castShadow = false
    const warmth = name === 'clinic' ? 0.174 : name === 'signal' ? light : 0.92
    this.lens.film(this.stage, this.pixels!, project, lens.height, warmth)
    ctx.putImageData(this.image, 0, 0)
    project.multiply(this.stage.matrixWorld)
    // Soft contact at the feet remains visible in wide and upright framing.
    ctx.save()
    ctx.globalCompositeOperation = 'destination-over'
    const shade = (x: number, z: number, size: number) => {
      const p = new T.Vector3(x, 0, z).applyMatrix4(project)
      if (p.y > h + size * 72) return
      const width = size * Math.hypot(project.elements[0], project.elements[8])
      ctx.save()
      ctx.translate(p.x, p.y)
      ctx.scale(width, width * 0.235)
      const ink = ctx.createRadialGradient(0, 0, 0, 0, 0, 1)
      ink.addColorStop(0, '#080605eb')
      ink.addColorStop(1, '#08070400')
      ctx.fillStyle = ink
      ctx.fillRect(-1, -1, 2, 2)
      ctx.restore()
    }
    shade(0, 0, 0.71)
    if (this.dog) shade(this.dog.root.position.x, this.dog.root.position.z, 0.917)
    if (this.keeper) shade(0, 1.52, 0.723)
    if (name === 'receiver' || name === 'letter') shade(0, 0.86, 1.14)
    if (name === 'barley') shade(-0.71, 1, 1.926)
    if (name === 'lantern') returningBoat(ctx, w, h, t)
    ctx.restore()
    return { project, light }
  }
  dispose() {
    this.actor.dispose()
    this.dog?.dispose()
    this.keeper?.dispose()
    this.material.dispose()
    for (const mesh of this.built) mesh.geometry.dispose()
  }
}
