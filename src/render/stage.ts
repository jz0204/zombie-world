import * as T from 'three'
import { distance, type Point } from '../game/math'
import { VIEW_ANGLE, type World } from '../game/world'
import { makeAtlas } from './atlas'
import { Geo } from './geometry'
import { GroundPainter, detail } from './ground'
import { building, obstructs } from './buildings'
import { propGeometry } from './props'

export const elevation = 0.771
export const eye = { x: Math.sin(VIEW_ANGLE), z: Math.cos(VIEW_ANGLE) }
export const right = { x: eye.z, z: -eye.x }
export const focus = 0.87
export const sunlight = new T.Vector3(32, 24, 10)

export type Cut = { rooms: number[]; trees: number[] }
export function visibility(world: World, p: Point, camp: Point[] = []): Cut {
  const room = world.room(p)
  const rooms: number[] = [],
    trees: number[] = []
  for (const b of world.buildings) {
    if (Math.abs(b.x - p.x) < 17 && Math.abs(b.z - p.z) < 17 && obstructs(b, p, eye, Math.tan(elevation)))
      rooms.push(b.id)
  }
  for (const o of world.features.nearby(p, 16)) {
    if (o.type !== 'tree' && o.type !== 'pine' && o.type !== 'tower') continue
    const rad = (o.type === 'tree' ? 3.18 : o.type === 'pine' ? 1.84 : 1.56) * o.size
    const h = (o.type === 'tower' ? 12 : 6.9) * o.size
    // While inside, clear branches projected over the room as well as over the player.
    const rise = (h * 0.61) / Math.tan(elevation)
    const coversRoom =
      room &&
      Math.abs(o.x - eye.x * rise - room.x) <= room.w * 0.5 + rad &&
      Math.abs(o.z - eye.z * rise - room.z) <= room.d * 0.5 + rad
    const covers = (pt: Point) => {
      const dx = o.x - pt.x,
        dz = o.z - pt.z
      const depth = dx * eye.x + dz * eye.z
      return (
        depth >= -Math.max(1.2, rad * 0.76) &&
        depth <= h + 2 &&
        Math.abs(dx * right.x + dz * right.z) <= rad + 0.68
      )
    }
    if (coversRoom || covers(p) || camp.some(covers)) trees.push(o.id)
  }
  return { rooms, trees }
}
type Loaded = { group: T.Group; x: number; z: number }
export class Stage {
  private ground: GroundPainter
  private loadedAt: Point = { x: 500, z: 500 }
  private reach = 0
  private staticMat = new T.MeshLambertMaterial({ vertexColors: true, map: makeAtlas(), alphaTest: 0.4 })
  private branches = new T.MeshLambertMaterial({
    vertexColors: true,
    map: this.staticMat.map,
    alphaTest: 0.4,
    shadowSide: T.DoubleSide,
  })
  private fieldMat = new T.MeshLambertMaterial({ vertexColors: true })
  private grounds = new Map<number, T.Mesh<T.PlaneGeometry, T.MeshLambertMaterial>>()
  private chunks = new Map<number, Loaded>()
  private buildings = new Map<number, { inside: T.Mesh; outside: T.Mesh }>()
  private canopy = new Map<number, T.Mesh>()
  constructor(
    private world: World,
    readonly scene = new T.Scene(),
  ) {
    this.ground = new GroundPainter(world)
    const sea = new T.Mesh(new T.PlaneGeometry(510, 510), new T.MeshLambertMaterial({ color: 0x426e69 }))
    sea.rotation.x = -Math.PI / 2
    sea.position.y = -0.15
    this.scene.add(sea)
  }
  update(p: Point, range: number, cut: Cut) {
    this.load(p, range)
    for (const [id, obj] of this.buildings) {
      obj.inside.visible = cut.rooms.includes(id)
      obj.outside.visible = !obj.inside.visible
    }
    for (const [id, mesh] of this.canopy) mesh.visible = !cut.trees.includes(id)
  }
  private addChunk(x: number, z: number, key: number) {
    const group = new T.Group()
    const fixed = new Geo()
    const chunk = this.world.features.nearby({ x, z }, 6)
    for (const p of chunk) {
      if (p.x < x - 6 || p.x >= x + 6 || p.z < z - 6 || p.z >= z + 6) continue
      const hides = p.type === 'tree' || p.type === 'pine' || p.type === 'tower'
      const g = hides ? new Geo() : fixed
      g.at(p.x, p.room ? 0.073 : 0, p.z, p.yaw, () => propGeometry(g, p), 0, 0, p.size)
      if (hides) {
        const mesh = g.mesh(p.type === 'tower' ? this.staticMat : this.branches)
        group.add(mesh)
        this.canopy.set(p.id, mesh)
        if (p.type !== 'tower')
          fixed.tube([p.x, 0, p.z], [p.x, 0.84, p.z], 0.31 * p.size, 0.26 * p.size, 0x634427, 7)
        mesh.userData.pid = p.id
      }
    }
    if (fixed.size) group.add(fixed.mesh(this.staticMat))
    const ground = detail(this.world, { x, z })
    if (ground.size) group.add(ground.mesh(this.fieldMat, false))
    this.scene.add(group)
    this.chunks.set(key, { group, x, z })
  }
  private load(p: Point, range: number) {
    if (distance(p, this.loadedAt) < 1.65 && range <= this.reach + 1) return
    this.reach = range
    const far = Math.min(67, range + 5)
    const area = Math.ceil((far + 14) / 12)
    const tx = Math.round(p.x / 12),
      tz = Math.round(p.z / 12)
    for (let j = tx - area; j <= tx + area; j++)
      for (let k = tz - area; k <= tz + area; k++) {
        const x = j * 12,
          z = k * 12,
          key = j * 512 + k
        const dist = Math.hypot(x - p.x, z - p.z)
        if (dist < far + 6 && !this.chunks.has(key)) this.addChunk(x, z, key)
        if (j % 2 === 0 && k % 2 === 0 && dist < far + 12 && !this.grounds.has(key)) {
          const plane = this.ground.make(x, z)
          this.grounds.set(key, plane)
          this.scene.add(plane)
        }
      }
    for (const [i, ch] of this.chunks)
      if (distance(ch, p) > far + 16) {
        this.scene.remove(ch.group)
        for (const m of ch.group.children) {
          if (m instanceof T.Mesh) m.geometry.dispose()
          if (m.userData.pid) this.canopy.delete(m.userData.pid)
        }
        this.chunks.delete(i)
      }
    for (const [i, m] of this.grounds)
      if (distance(m.position, p) > far + 24) {
        this.scene.remove(m)
        m.material.map?.dispose()
        m.material.dispose()
        m.geometry.dispose()
        this.grounds.delete(i)
      }
    for (const b of this.world.buildings) {
      const d = distance(b, p),
        obj = this.buildings.get(b.id)
      if (!obj && d < far + 8) {
        const outside = building(b).mesh(this.staticMat),
          inside = building(b, true).mesh(this.staticMat)
        for (const m of [outside, inside]) {
          m.rotation.y = b.dir < 0 ? Math.PI : 0
          m.position.set(b.x, 0, b.z)
          this.scene.add(m)
        }
        this.buildings.set(b.id, { outside, inside })
      } else if (obj && d > far + 17) {
        this.scene.remove(obj.inside, obj.outside)
        obj.outside.geometry.dispose()
        obj.inside.geometry.dispose()
        this.buildings.delete(b.id)
      }
    }
    this.loadedAt = { x: p.x, z: p.z }
  }
}
