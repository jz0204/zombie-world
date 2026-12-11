import { type Point, distance } from '../src/game/math'
import { type World, type Site } from '../src/game/world'
import { type Game } from '../src/game/simulation'
import { idle } from '../src/game/state'

// Test navigation against the actual player collision radius. No teleport or noclip.
const half = 345
const width = 2 * half + 1
const n = width * width
const pos = (k: number) => ({ x: ((k % width) - half) * 0.5, z: (Math.floor(k / width) - half) * 0.5 })
const coord = (x: number, z: number) => (Math.round(z * 2) + half) * width + Math.round(x * 2) + half

export class Routes {
  private available = new Uint8Array(n)
  private previous = new Int32Array(n)
  constructor(private world: World) {
    for (let k = 0; k < n; k++) if (this.world.free(pos(k), 0.379)) this.available[k] = 1
  }
  flood(from: Point) {
    const queue = new Int32Array(n)
    const start = coord(from.x, from.z)
    this.previous.fill(-1)
    this.previous[start] = start
    queue[0] = start
    let next = 1
    for (let i = 0; i < next; i++) {
      const k = queue[i]
      for (const direction of [1, -1, width, -width]) {
        const j = k + direction
        if (!this.available[j] || this.previous[j] !== -1) continue
        this.previous[j] = k
        queue[next++] = j
      }
    }
  }
  reached(x: number, z: number) {
    return this.previous[coord(x, z)] !== -1
  }
  approach(site: Site) {
    for (let r = 1; r < site.radius; r += 0.13) {
      for (let j = 0; j < 32; j++) {
        const a = (j * Math.PI) / 16,
          k = coord(site.x + r * Math.sin(a), site.z + r * Math.cos(a))
        const pt = pos(k)
        if (this.previous[k] === -1 || distance(site, pt) >= site.radius - 0.06) continue
        if (site.room && this.world.room(pt)?.id !== site.room) continue
        if (this.world.room(pt)?.id === site.room || this.world.pathClear(pt, site, 0.03, true)) return pt
      }
    }
  }
  path(from: Point, site: Site) {
    this.flood(from)
    const end = this.approach(site)
    if (!end) throw Error('Unreachable ' + site.id)
    const points: Point[] = []
    for (let k = coord(end.x, end.z); this.previous[k] !== k; k = this.previous[k]) points.push(pos(k))
    let p = from
    const path: Point[] = []
    for (let k = points.length - 1; k >= 0;) {
      let i = k
      while (i > 0 && this.world.pathClear(p, points[i - 1], 0.4) && distance(p, points[i - 1]) < 8) i--
      p = points[i]
      path.push(p)
      k = i - 1
    }
    return path
  }
}

export function survivor(g: Game, x = 0, z = 0) {
  const fight = g.nearby.some((e) => e.hp > 0 && distance(e, g.p) < 2.3 && g.world.pathClear(g.p, e, 0.1))
  if (g.p.hp < 63 || g.p.bleed > 0) {
    if (g.bag.bandage) g.use('bandage')
    else if (g.bag.kit) g.use('kit')
  }
  if (g.p.water < 40 && g.bag.water) g.use('water')
  if (g.p.food < 41 && g.bag.can) g.use('can')
  if (g.p.durability < 15 && !g.craftError('repair')) g.craft('repair')
  g.tick(0.05, { ...idle, x, z, auto: fight })
}
export function walk(g: Game, nav: Routes, site: Site) {
  const path = nav.path(g.p, site)
  for (const p of path) {
    for (let i = 0; distance(g.p, p) > 0.086; i++) {
      if (g.dead || i > 360)
        throw Error('Stuck at ' + JSON.stringify(g.p) + ' to ' + JSON.stringify(p) + ' on way to ' + site.id)
      const dt = distance(g.p, p)
      survivor(g, (p.x - g.p.x) / Math.max(dt, 0.23), (p.z - g.p.z) / Math.max(dt, 0.23))
    }
  }
}
