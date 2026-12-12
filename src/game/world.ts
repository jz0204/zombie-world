import { Grid, Random, clamp, dist2, distance, offset, seedAt, turn, sq, type Point } from './math'
import type { Bag, Item } from './items'

export const VIEW_ANGLE = -0.57
export const TOWN = 156
export const SHORE = 172
export type Shop = 'market' | 'clinic' | 'garage' | 'house' | 'diner' | 'station' | 'warehouse' | 'lodge'
export type Building = Point & {
  id: number
  w: number
  d: number
  type: Shop
  dir: 1 | -1
  door: number
  tint: number
}
export type PropType =
  | 'car'
  | 'truck'
  | 'van'
  | 'tree'
  | 'pine'
  | 'bush'
  | 'rock'
  | 'bin'
  | 'crate'
  | 'log'
  | 'lamp'
  | 'pole'
  | 'sign'
  | 'barrier'
  | 'cone'
  | 'fence'
  | 'rail'
  | 'hydrant'
  | 'trash'
  | 'bench'
  | 'well'
  | 'vending'
  | 'shelf'
  | 'bed'
  | 'desk'
  | 'sofa'
  | 'tower'
  | 'pump'
  | 'tank'
  | 'radio'
  | 'graves'
  | 'boat'
  | 'pier'
  | 'lookout'
  | 'wreck'
  | 'table'
  | 'cabinet'
  | 'counter'
  | 'racks'
export type Prop = Point & {
  id: number
  type: PropType
  yaw: number
  size: number
  tint: number
  length: number
  room?: number
  site?: Site
}
const highlightHeight: Partial<Record<PropType, number>> = {
  van: 2.45,
  car: 1.65,
  truck: 1.89,
  wreck: 1.64,
  vending: 2.1,
  shelf: 1.93,
  cabinet: 2.11,
  racks: 2.35,
  bin: 1.6,
  log: 0.86,
}
export type Site = Point & {
  id: string
  label: string
  radius: number
  kind: 'loot' | 'bed' | 'well' | 'tower' | 'camp' | 'gate' | 'fish' | 'gather' | 'keeper' | 'dog'
  stock: Bag
  room?: number
  height?: number
}
export type Road = { horizontal: boolean; center: number; from: number; to: number; width: number }
export type EnemySpawn = Point & { id: number; skin: number }
export type Landmark = Point & { name: string; icon: string }
export type Bounds = Point & { hw: number; hd: number; cos: number; sin: number; wall: boolean }
const defaultColors = [0xba4830, 0xc2b693, 0x588481, 0x3d6278, 0x817252, 0x999d9a, 0x875345]
export const roads: Road[] = [
  ...[
    [-94.5, -114, 86],
    [-46.5, -132, 129],
    [1.5, -148, 148],
    [49.5, -140, 123],
    [97.5, -64, 90],
  ].map(([center, from, to]) => ({ horizontal: true, center, from, to, width: 9.6 })),
  ...[
    [-85, -113, 49],
    [-37, -137, 130],
    [11, -119, 145],
    [59, -113, 123],
    [107, -74, 76],
  ].map(([center, from, to]) => ({ horizontal: false, center, from, to, width: 8.6 })),
]
export const lake = { x: -90, z: 87 }
export const roadDist = (x: number, z: number) => {
  let d = Infinity
  for (const r of roads) {
    const along = r.horizontal ? x : z
    d = Math.min(
      d,
      Math.max(Math.abs((r.horizontal ? z : x) - r.center) - r.width / 2, r.from - along, along - r.to),
    )
  }
  return d
}
export const dryLand = (x: number, z: number) =>
  sq(x) + sq(z) < sq(SHORE - 1) && sq(x - lake.x) + sq(z - lake.z) > sq(27)
export function district(p: Point) {
  if (p.z < -101) return '北岭林场'
  if ((p.z > 61 && p.x < -49) || distance(p, lake) < 35) return '明镜湖畔'
  if (Math.hypot(p.x, p.z) > 131) return '松湾海岸'
  if (p.x < -82) return '西郊农场'
  if (p.x > 68) return '东港工业区'
  if (p.z > 56) return '南岸营地'
  if (p.z < -41) return '北山住宅区'
  return p.x < -35 ? '松溪西区' : p.x > 15 ? '公路服务区' : '松溪镇'
}
export function inside(b: Building, p: Point, margin = 0) {
  return Math.abs(b.x - p.x) < b.w / 2 + margin && Math.abs(b.z - p.z) < b.d / 2 + margin
}
export function collide(p: Point, r: number, o: Bounds, resolve = false) {
  const dx = p.x - o.x,
    dz = p.z - o.z
  const x = dx * o.cos - dz * o.sin,
    z = dx * o.sin + dz * o.cos
  if (Math.abs(x) >= o.hw + r || Math.abs(z) >= o.hd + r) return false
  const rx = x - clamp(x, -o.hw, o.hw),
    rz = z - clamp(z, -o.hd, o.hd)
  const d = rx * rx + rz * rz
  if (d >= r * r) return false
  if (resolve) {
    let ox = 0,
      oz = 0
    if (d > 0.000001) {
      const k = r / Math.sqrt(d) - 1
      ox = rx * k
      oz = rz * k
    } else if (o.hw - Math.abs(x) < o.hd - Math.abs(z)) ox = (x < 0 ? -1 : 1) * (o.hw + r) - x
    else oz = (z < 0 ? -1 : 1) * (o.hd + r) - z
    p.x += ox * o.cos + oz * o.sin
    p.z += oz * o.cos - ox * o.sin
  }
  return true
}
export class World {
  buildings: Building[] = []
  props: Prop[] = []
  sites = new Map<string, Site>()
  features = new Grid<Prop>()
  interact = new Grid<Site>()
  solids = new Grid<Bounds>()
  spawns: EnemySpawn[] = []
  piers: Prop[] = []
  readonly lookout: Prop
  patches: Site[] = []
  landmarks: Landmark[] = []
  random = new Random(38101)
  private nth = 0

  constructor() {
    const bench = this.center()
    this.outskirts()
    this.streets()
    this.forest()
    this.furnish()
    this.infected()
    this.fishingAndForage()
    const stand = this.prop('lookout', -89.43, 127.06, -0.29)
    this.lookout = stand
    const desk = offset(stand, stand.yaw, 1.03)
    this.block(stand.x, stand.z, 0.61, 0.56, stand.yaw)
    this.block(desk.x, desk.z, 2.04, 0.67, stand.yaw)
    this.site(stand, '守湖人林岚', {}, 2.78, 'keeper', 'keeper')
    this.site(bench, '长椅旁的牧羊犬', {}, 2.15, 'dog', 'dog', { x: -9.9, z: 8.57 })
  }

  // Add new locations last to keep every generated loot id and enemy spawn stable.
  private fishingAndForage() {
    const pier = (id: string, label: string, degrees: number, coast = false) => {
      const angle = (degrees * Math.PI) / 180,
        yaw = angle + (coast ? 0 : Math.PI)
      const start = offset(coast ? { x: 0, z: 0 } : lake, angle, coast ? 169.5 : 28.6)
      const p = this.prop('pier', start.x, start.z, yaw)
      this.piers.push(p)
      this.site(p, label, {}, 2.65, 'fish', id, offset(p, yaw, 4.4))
    }
    pier('eastPier', '明镜湖东栈桥', 130)
    pier('westPier', '明镜湖西栈桥', 265)
    pier('southPier', '明镜湖南栈桥', 60)
    pier('bayPier', '松湾海钓台', 0, true)

    for (const bush of this.props) {
      if (bush.type !== 'bush' || bush.site || !this.free(bush, 0.45)) continue
      if (this.interact.nearby(bush, 12).some((s) => distance(s, bush) < (s.kind === 'gather' ? 19 : 3.4)))
        continue
      this.patches.push(this.site(bush, '野菜', {}, 1.78, 'gather', 'greens' + bush.id))
    }
  }
  onPier(p: Point, margin = 0) {
    for (const pier of this.piers) {
      if (dist2(p, pier) > 56) continue
      const local = turn(p.x - pier.x, p.z - pier.z, -pier.yaw)
      if (Math.abs(local.x) < 1.11 + margin && local.z > -0.45 && local.z < 5.85 + margin)
        return { pier, local }
    }
  }
  walkable(p: Point) {
    return dryLand(p.x, p.z) || !!this.onPier(p)
  }

  private block(x: number, z: number, w: number, d: number, yaw = 0, wall = false) {
    this.solids.add(
      { x, z, hw: w / 2, hd: d / 2, cos: Math.cos(yaw), sin: Math.sin(yaw), wall },
      Math.hypot(w, d) * 0.5 + 1,
    )
  }
  free(p: Point, r = 0.38) {
    if (!this.walkable(p)) return false
    for (const b of this.solids.at(p.x, p.z)) if (collide(p, r, b)) return false
    return true
  }
  move(p: Point, dx: number, dz: number, r = 0.36) {
    const oldX = p.x,
      oldZ = p.z
    p.x += dx
    p.z += dz
    for (const b of this.solids.at(p.x, p.z)) collide(p, r, b, true)
    if (!this.walkable(p)) {
      // Project diagonal movement onto the pier edge so the player can walk
      // along it even when it does not line up with WASD.
      const hit = this.onPier(p, 0.42)
      if (hit && this.onPier({ x: oldX, z: oldZ })) {
        const { pier, local } = hit
        const v = turn(clamp(local.x, -1.1, 1.1), Math.min(local.z, 5.84), pier.yaw)
        p.x = pier.x + v.x
        p.z = pier.z + v.z
        if (this.free(p, r)) return
      } else if (dryLand(oldX, oldZ)) {
        // Keep the tangential component on the curved shoreline. Rejecting the
        // entire step could strand a walker just centimetres from a deck.
        const inner = dist2(p, lake) <= 27 * 27
        const cx = inner ? lake.x : 0,
          cz = inner ? lake.z : 0
        const stretch = (inner ? 27.0001 : SHORE - 1.0001) / Math.max(0.001, Math.hypot(p.x - cx, p.z - cz))
        p.x = cx + (p.x - cx) * stretch
        p.z = cz + (p.z - cz) * stretch
        if (this.free(p, r)) return
      }
      p.x = oldX
      p.z = oldZ
    }
  }
  pathClear(a: Point, b: Point, r = 0.3, onlyWall = false) {
    const nearWater = !onlyWall && (dist2(b, lake) < 34 * 34 || sq(b.x) + sq(b.z) > sq(SHORE - 7))
    const n = Math.ceil(distance(a, b) / (nearWater ? 0.083 : 0.29))
    const p = { x: a.x, z: a.z }
    for (let i = 1; i < n; i++) {
      p.x += (b.x - a.x) / n
      p.z += (b.z - a.z) / n
      if (!onlyWall && !this.walkable(p)) return false
      for (const o of this.solids.at(p.x, p.z)) if ((!onlyWall || o.wall) && collide(p, r, o)) return false
    }
    return true
  }
  room(p: Point, margin = 0) {
    return this.buildings.find((b) => inside(b, p, margin))
  }
  private site(
    prop: Prop,
    label: string,
    stock: Bag,
    radius = 1.9,
    kind: Site['kind'] = 'loot',
    id = 's' + prop.id,
    p: Point = prop,
  ) {
    const site = {
      id,
      x: p.x,
      z: p.z,
      label,
      kind,
      radius,
      stock,
      room: prop.room,
      height: highlightHeight[prop.type] ?? 1.19,
    }
    this.sites.set(id, site)
    this.interact.add(site)
    prop.site = site
    return site
  }
  private goods(...pool: Item[]) {
    const rng = this.random
    const stock: Bag = {}
    const n = rng.choice([1, 2, 2, 3, 4])
    for (let i = 0; i < n; i++) {
      const id = rng.choice(pool)
      stock[id] = (stock[id] ?? 0) + 1
    }
    return stock
  }
  private prop(type: PropType, x: number, z: number, yaw = 0, size = 1, tint = 0, length = 0, room?: number) {
    const p: Prop = { id: ++this.nth, type, x, z, yaw, size, tint, length, room }
    this.props.push(p)
    this.features.add(p)
    const box = (w: number, d = w, high = false) => this.block(x, z, w * size, d * size, yaw, high)
    switch (type) {
      case 'car':
      case 'truck':
      case 'van':
        box(type === 'van' ? 5.3 : 4.65, 1.94, true)
        this.site(
          p,
          '废弃' + { car: '轿车', truck: '皮卡', van: '货车' }[type],
          this.goods('metal', 'metal', 'water', 'cloth', 'bandage', 'can'),
          3.35,
        )
        break
      case 'tree':
      case 'pine':
        box(0.5)
        break
      case 'trash':
        box(0.68)
        break
      case 'lamp':
      case 'sign':
      case 'pole':
      case 'hydrant':
        box(0.28)
        break
      case 'bin':
        box(1.65, 1.04)
        this.site(p, '垃圾箱', this.goods('metal', 'cloth', 'cloth', 'wood', 'can'))
        break
      case 'crate':
        box(1.24, 0.96)
        break
      case 'log':
        box(1.82, 1.1)
        this.site(p, '木料堆', { wood: this.random.choice([2, 3, 4]) })
        break
      case 'barrier':
        box(2.1, 0.5)
        break
      case 'fence':
      case 'rail':
        box(length, 0.18)
        break
      case 'bench':
        box(1.95, 0.6)
        break
      case 'rock':
        if (size > 0.7) box(0.95, 0.8)
        break
      case 'vending':
        box(1.22, 0.9)
        this.site(p, '自动售货机', { water: 2, can: 1 })
        break
      case 'bed':
        box(1.5, 2.3)
        this.site(p, '床铺', {}, 2, 'bed')
        break
      case 'shelf':
        box(2.45, 0.83)
        break
      case 'desk':
        box(1.82, 0.88)
        break
      case 'sofa':
        box(2.75, 1)
        break
      case 'well':
        box(1.55)
        this.site(p, '水井', {}, 1.95, 'well')
        this.landmarks.push({ x, z, name: '水井', icon: 'water' })
        break
      case 'pump':
        box(1.35, 0.85)
        break
      case 'tank':
        box(2.6)
        break
      case 'tower':
        for (const a of [-1, 1]) for (const b of [-1, 1]) this.block(x + 1.82 * a, z + 1.82 * b, 0.45, 0.45)
        break
      case 'radio':
        box(1.8, 1)
        this.site(p, '广播控制台', {}, 2.1, 'tower', 'tower')
        break
      case 'boat':
        box(4, 1.6)
        break
      case 'wreck':
        box(4.65, 1.94, true)
        break
      case 'table':
        box(1.46, 0.81)
        break
      case 'racks':
        box(2.38, 1.27)
        break
      case 'counter':
        box(1.36, 1.19)
        break
      case 'cabinet':
        box(1.69, 0.84)
        break
    }
    return p
  }
  private house(type: Shop, x: number, z: number, w = 10, d = 8, dir: 1 | -1 = 1, tint = 0) {
    const id = this.buildings.length + 1,
      door = type === 'market' ? w * 0.19 : 0
    const b: Building = {
      x,
      z,
      type,
      w,
      d,
      id,
      dir,
      door,
      tint: tint || this.random.choice([0xe2cc9e, 0xb4b598, 0xb96548, 0x91a3a0, 0xd6b89e]),
    }
    this.buildings.push(b)
    const along = (offs: number) => z + dir * offs
    const across = (offs: number) => x + dir * offs
    const gap = type === 'garage' || type === 'warehouse' ? 3.8 : 2.05
    this.block(x, along(-d / 2), w, 0.23, 0, true)
    for (const side of [-1, 1]) {
      this.block(x + (side * w) / 2, z, 0.24, d, 0, true)
      const span = w / 2 - door * side - gap / 2
      this.block(across((side * (w - span)) / 2), along(d / 2), span, 0.23, 0, true)
    }
    const furn = (kind: PropType, dx: number, dz: number, rot = 0) =>
      this.prop(kind, across(dx), along(dz), rot + (dir < 0 ? Math.PI : 0), 1, 0, 0, id)
    const supply = () => {
      if (type === 'clinic') return this.goods('bandage', 'kit', 'water', 'cloth')
      if (type === 'market' || type === 'diner') return this.goods('can', 'water', 'can', 'water', 'cloth')
      if (type === 'warehouse' || type === 'garage') return this.goods('wood', 'metal', 'metal', 'cloth')
      return this.goods('water', 'cloth', 'wood', 'bandage', 'can')
    }
    const home = type === 'house' || type === 'lodge'
    if (home) {
      const gate: Site = {
        id: 'door' + id,
        x,
        z: along(d / 2),
        kind: 'gate',
        radius: 1.87,
        stock: {},
        room: id,
        label: '房屋入口',
      }
      this.sites.set(gate.id, gate)
      this.interact.add(gate)
    }
    if (home || type === 'clinic') {
      furn('bed', -w / 2 + 1.4, -d / 2 + 1.68)
      furn('sofa', -w / 2 + 1.92, d / 2 - 1.37, Math.PI)
    } else {
      this.site(furn('shelf', -w / 2 + 1, -0.2, Math.PI / 2), '货架', supply(), 2.24)
      this.site(furn('desk', -w / 2 + 2.7, d / 2 - 1.65), '柜台', supply(), 2)
    }
    this.site(furn('shelf', w / 2 - 1.9, -d / 2 + 0.68), home ? '储物柜' : '置物架', supply(), 2.24)
    if (type === 'garage' && x === 34)
      this.site(
        furn('crate', w / 2 - 1.6, d / 2 - 1.85),
        '汽修工具箱',
        { battery: 1, metal: 3 },
        2,
        'loot',
        'battery',
      )
    else if (type === 'clinic' && x === -56)
      this.site(furn('crate', w / 2 - 1.6, d / 2 - 1.85), '应急电源箱', { fuse: 1, kit: 1 }, 2, 'loot', 'fuse')
    else if (!home) this.site(furn('crate', w / 2 - 1.38, d / 2 - 1.6), '物资箱', supply())
    else this.site(furn('desk', w / 2 - 1.6, d / 2 - 1), '抽屉', supply())
    if (!home) this.site(furn('shelf', type === 'garage' ? 1.5 : -0.1, -d / 2 + 1.2), '货架', supply(), 2.23)
    if (type === 'market' || type === 'diner')
      this.prop('vending', across(-w / 2 + 1), along(d / 2 + 0.62), dir === 1 ? 0 : Math.PI)
    if (type === 'house' || type === 'lodge') this.prop('log', across(-w / 2 + 1.63), along(d / 2 + 0.85))
    return b
  }
  private center() {
    const p = this.prop.bind(this)
    this.house('market', -5.25, -10.85, 11.8, 8.55, 1, 0xe0cb9c)
    this.site(
      p('crate', -5.32, -5.15, -0.09),
      '街边补给箱',
      { radio: 1, wood: 3, cloth: 3, can: 1 },
      2.1,
      'loot',
      'intro',
    )
    p('trash', -8.47, -5.51)
    p('bin', -12.57, -6.85, 0.16)
    p('tree', -13.76, -5.97, 0, 1.24, 0xb36127)
    p('bush', -11.85, -5.1, 0, 0.9)
    p('tree', 2.65, -6.4, 0, 0.99, 0xd89425)
    p('bush', 1.55, -5.42, 0, 1.15)
    p('bush', 3.8, -5.85, 0, 1.4)
    p('fence', 3, -9.8, Math.PI / 2, 1, 0, 6)
    p('lamp', -1.07, -3.82, 0)
    p('hydrant', -7.86, -3.82)
    p('sign', 5.62, -4.34, -Math.PI / 2)
    p('pole', -14.8, -3.91, 0, 1, 0, 20)
    p('pole', 5.2, -5.72)
    p('car', -9.54, -0.95, 0.18, 1, 0x719394)
    p('truck', 6.1, 4.32, 0.22, 1, 0xb64328)
    p('cone', 3.38, 4.84, 0.2)
    p('cone', 2.63, 3.45, -0.2)
    p('van', 15.82, -0.7, -0.21, 1, 0xe5dfc8)
    p('cone', 13.1, -1.35)
    p('barrier', 12.8, -3.75, -0.62)
    p('bin', -3.41, 7.62, -0.07)
    p('trash', -1.76, 7.72)
    p('rail', -0.5, 8.98, 0, 1, 0, 10)
    p('bush', 1.9, 9.59, 0, 1.35)
    p('tree', -13.1, 9.79, 0, 1.07, 0xaa6221)
    p('tree', 4.2, 15.1, 0, 1.07, 0x849534)
    p('bush', 4.92, 8.68, 0, 1.3)
    p('sign', 5.4, 7.2, 0.35)
    p('lamp', 15.97, 7.35, Math.PI)
    p('pine', 17.42, -6.81, 0, 1.28)
    p('pine', 19.92, -8.46, 0, 0.99)
    p('bush', 17.65, -5.9, 0, 1.4)
    this.house('clinic', -56, -11.5, 14, 9, 1, 0xd7d8c8)
    this.house('garage', 34, -11.3, 14, 9, 1, 0x899794)
    this.house('lodge', -21, 15, 10.6, 8, -1)
    p('well', -12.8, 10.71)
    const bench = p('bench', -10.3, 9.74, Math.PI)
    p('well', 78, -53)
    p('well', -60, -56)
    p('well', 28, 63)
    p('well', -112, 30)
    p('tower', 30, -119)
    p('radio', 30, -116.67)
    p('tank', 35, -120)
    this.landmarks.push(
      { x: -5, z: -11, name: '便利店', icon: 'shop' },
      { x: 34, z: -11, name: '汽修厂', icon: 'tool' },
      { x: -56, z: -11, name: '诊所', icon: 'plus' },
      { x: 30, z: -119, name: '广播站', icon: 'tower' },
      { x: -21, z: 15, name: '林间小屋', icon: 'home' },
    )
    return bench
  }
  private outskirts() {
    const rng = this.random
    for (let col = -2; col <= 2; col++)
      for (let row = -2; row <= 1; row++) {
        const cx = 11 + col * 48 - 24,
          cz = 1.5 + row * 48 + 24
        if ((col === -2 && row === 1) || Math.hypot(cx, cz) > 127) continue
        for (const s of [-1, 1] as const) {
          const z = col === -1 && row === 1 && s === 1 ? 113.3 : cz + s * 11.4,
            x = cx
          if (s === 1 && row === -1 && Math.abs(col) <= 1) continue
          if (s === -1 && row === 0 && col === 0) continue
          if (s === -1 && row === 0 && col === 1) {
            this.house('station', x, z + 1.7, 13, 8, -1, 0xd8be8a)
            this.prop('pump', x - 3, z - 5.42)
            this.prop('pump', x + 3, z - 5.42)
            this.landmarks.push({ x, z, name: '加油站', icon: 'gas' })
            continue
          }
          if (row === 1 && s === -1 && col === -1) {
            this.prop('rail', x, z - 6.7, 0, 1, 0, 17)
            for (let u = -3; u <= 3; u++)
              for (let v = -1; v <= 1; v++) this.prop('graves', x + u * 3, z + v * 3, rng.range(-0.27, 0.27))
            continue
          }
          if (rng.chance(0.21)) continue
          if (col === 2 || rng.chance(0.26)) {
            const type = col === 2 ? 'warehouse' : rng.choice(['diner', 'market', 'garage'] as const)
            this.house(type, x, z, 14, 9, s)
            this.prop('bin', x - 9, z)
            this.prop('truck', x + 10, z, 1.4, 1, rng.choice(defaultColors))
          } else {
            for (const q of [-1, 1]) {
              const tx = x + q * 8.75
              if (rng.chance(0.2)) {
                this.prop('bench', tx, z)
                this.prop('log', tx - 3, z)
                continue
              }
              this.house('house', tx, z, rng.range(8.6, 11.9), rng.range(7.7, 9.1), s)
              this.prop('fence', tx + q * 6.8, z, Math.PI / 2, 1, 0, 11.65)
              this.prop('bush', tx + q * 4, z + s * 5.22, 0, 1.12)
            }
          }
        }
      }
    this.house('warehouse', -130, -12, 15, 10)
    this.house('lodge', -93, 122, 10, 8)
    this.house('lodge', -51, 83, 9.6, 8, -1)
    this.house('lodge', -44, -121, 10.2, 8)
    this.prop('boat', -80, 59.4, 0.17)
    this.prop('boat', -61.6, 94, 1.4)
    this.landmarks.push({ x: -130, z: -12, name: '农场仓库', icon: 'home' })
  }
  private streets() {
    const rng = this.random
    for (const r of roads) {
      for (let k = r.from + 4; k < r.to; k += rng.range(6, 14)) {
        const dist = r.center + rng.choice([-1, 1]) * (r.width / 2 + 1.06)
        const x = r.horizontal ? k : dist,
          z = r.horizontal ? dist : k
        if ((Math.abs(x) < 22 && Math.abs(z) < 24) || roadDist(x, z) < 0.4 || !this.free({ x, z }, 1.22))
          continue
        const a = (r.horizontal ? 0 : Math.PI / 2) + (dist > r.center ? Math.PI : 0)
        this.prop(rng.choice(['lamp', 'lamp', 'bin', 'hydrant', 'bench', 'trash', 'pole']), x, z, a)
      }
      for (let k = r.from + 3; k < r.to; k += rng.range(9, 25)) {
        const dist = r.center + rng.choice([-1, 1]) * rng.range(0.54, r.width / 2 - 1.16)
        const x = r.horizontal ? k : dist,
          z = r.horizontal ? dist : k
        if ((Math.abs(x) < 22 && Math.abs(z) < 15) || !this.free({ x, z }, 3.6)) continue
        const a = (r.horizontal ? 0 : Math.PI / 2) + rng.range(-0.5, 0.5) + (rng.chance(0.5) ? Math.PI : 0)
        if (rng.chance(0.22)) {
          this.prop('barrier', x, z, a + 1.4)
          this.prop('cone', x + 1, z - 1.5)
        } else this.prop(rng.choice(['car', 'car', 'van', 'truck']), x, z, a, 1, rng.choice(defaultColors))
      }
    }
  }
  private forest() {
    const rng = this.random
    for (let i = 0; i < 6000; i++) {
      const x = rng.range(-170, 170),
        z = rng.range(-170, 170)
      if (!dryLand(x, z) || roadDist(x, z) < 2.55 || this.room({ x, z }, 1.7)) continue
      if ((Math.abs(x) < 14 && Math.abs(z) < 12) || !this.free({ x, z }, 1.4)) continue
      if (Math.hypot(x - 30, z + 117) < 6.2) continue
      const type = rng.choice(['tree', 'tree', 'pine', 'pine', 'pine', 'bush', 'bush', 'rock', 'log'] as const)
      this.prop(type, x, z, rng.range(0, 6.28), type === 'log' ? 1 : rng.range(0.72, 1.56))
    }
  }
  private furnish() {
    // Extra searchable fixtures use their own random stream to keep exterior loot stable.
    for (const b of this.buildings) {
      const { id, type, dir, w } = b
      const add = (part: PropType, x: number, z: number, yaw = 0, tint = 0) =>
        this.prop(part, b.x + x * dir, b.z + z * dir, yaw + (dir === 1 ? 0 : Math.PI), 1, tint, 0, id)
      if (type === 'garage') {
        this.site(add('wreck', -2.39, -0.08, Math.PI / 2, 0x766549), '报废车辆', { metal: 2, cloth: 1 }, 3.22)
        this.site(add('cabinet', w / 2 - 0.68, -0.58, -Math.PI / 2), '工具柜', { metal: 2 })
      } else if (type === 'warehouse') {
        for (const side of [-1, 1])
          this.site(
            add('racks', side * 2.81, -0.26, Math.PI / 2),
            '仓库货架',
            side === -1 ? { can: 2, water: 2 } : { wood: 3, metal: 2 },
            2.25,
          )
      } else if (type === 'market' || type === 'station') {
        this.site(add('shelf', -2.32, -0.66, Math.PI / 2), '零食货架', { can: 1, water: 2 }, 2.16)
        this.site(
          add('shelf', type === 'market' ? 0.72 : 2.56, -0.24, Math.PI / 2),
          '日杂货架',
          { bandage: 1, cloth: 2 },
          2.16,
        )
      } else if (type === 'diner') {
        for (const x of [-2, 2]) add('counter', x, 0)
      } else if (type === 'clinic') {
        add('bed', -3.4, -2.71)
        this.site(add('cabinet', w / 2 - 0.69, -0.54, -Math.PI / 2), '医药柜', { bandage: 2, kit: 1 })
        this.site(add('table', 2.61, 0.3), '诊疗台', { cloth: 1, bandage: 2 })
      } else {
        add('table', -w / 2 + 2.12, 0.62)
        this.site(add('cabinet', w / 2 - 0.65, 0.16, -Math.PI / 2), '储藏柜', { cloth: 1, wood: 1 })
      }
    }
  }
  private infected() {
    const rng = new Random(731)
    const spawn = (x: number, z: number, skin: number) => {
      if (this.free({ x, z }, 0.5)) this.spawns.push({ id: this.spawns.length + 1, x, z, skin })
    }
    spawn(5.46, -1.82, 0)
    spawn(-5.83, 2.85, 1)
    spawn(10.71, 1.71, 2)
    spawn(-13.7, 1.35, 3)
    spawn(0.5, -16.4, 4)
    for (let i = 0; i < 700; i++) {
      const x = rng.range(-TOWN, TOWN),
        z = rng.range(-TOWN, TOWN)
      if (!dryLand(x, z) || Math.hypot(x, z) < 14 || dist2({ x, z }, { x: 30, z: -117 }) < 12) continue
      if (roadDist(x, z) > 10 && rng.chance(0.7)) continue
      spawn(x, z, Math.abs(seedAt(x, z)) % 6)
    }
  }
}
