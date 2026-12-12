import { angleDelta, angleTo, clamp, distance, dist2, type Point } from './math'
import type { Bag, Item } from './items'
import type { Site, World } from './world'
import { route } from './path'

export const scents = {
  food: { name: '食物和水', items: ['can', 'water'] },
  aid: { name: '医疗用品', items: ['bandage', 'kit'] },
  parts: { name: '制作材料', items: ['wood', 'metal', 'cloth'] },
} satisfies Record<string, { name: string; items: Item[] }>
export type Scent = keyof typeof scents
export const categories = Object.keys(scents) as Scent[]
export const isScent = (name: string): name is Scent => Object.hasOwn(scents, name)
export type Dog = Point & {
  mode: 'stray' | 'follow' | 'stay' | 'seek'
  yaw: number
  walk: number
  stride: number
  finds: number
  goal?: { site: string; item: Item }
}
export const initialDog = (world: World): Dog => {
  const { x, z } = world.sites.get('dog')!
  return { x, z, mode: 'stray', yaw: 2.25, walk: 0, stride: 0, finds: 0 }
}
export const dogCadence = (walk: number) => 4.66 - 1.46 * walk
export const noseRange = (d: Dog) => 24 + Math.min(3, d.finds) * 8
export const scentItems: Item[] = categories.flatMap((k) => scents[k].items)
export function validDog(d: Dog, world: World, stocks: Record<string, Bag>) {
  if (!d || !['stray', 'stay', 'seek', 'follow'].includes(d.mode)) return false
  if (![d.x, d.z, d.yaw, d.stride, d.walk].every(Number.isFinite) || !world.walkable(d)) return false
  if (d.walk < 0 || d.walk > 1 || !Number.isSafeInteger(d.finds) || d.finds < 0) return false
  if (d.mode === 'stray' && (d.finds !== 0 || distance(d, world.sites.get('dog')!) > 0.01)) return false
  if (d.mode !== 'seek') return d.goal === undefined
  const site = world.sites.get(d.goal?.site ?? '')
  return !!(
    site &&
    site.kind === 'loot' &&
    d.goal &&
    scentItems.includes(d.goal.item) &&
    (stocks[site.id] ?? site.stock)[d.goal.item]
  )
}

type Blocked = (a: Point, b: Point) => boolean
function canReach(world: World, site: Site, p: Point) {
  return dist2(site, p) < site.radius ** 2 && world.room(p)?.id === site.room
}

// Waypoints are derived from the current state; no cached path is persisted.
// A lead is only offered after finding a route to the correct side of a wall.
export class DogGuide {
  private path: Point[] = []
  private refresh = 0
  private stuck = 0
  reset() {
    this.refresh = this.stuck = 0
    this.path = []
  }
  search(world: World, d: Dog, player: Point, stocks: Record<string, Bag>, blocked: Blocked, key: Scent) {
    const range = noseRange(d)
    const candidates = world.interact
      .nearby(player, range)
      .filter((s) => s.kind === 'loot' && dist2(s, player) <= range * range && distance(player, s) > s.radius)
      .sort((a, b) => dist2(a, player) - dist2(b, player))
    const ids: Item[] = scents[key].items
    for (const site of candidates) {
      const item = ids.find((id) => (stocks[site.id] ?? site.stock)[id])
      if (!item) continue
      const arrived = (p: Point) => canReach(world, site, p)
      const steps = route(world, d, site, { arrived, blocked })
      if (!arrived(steps.at(-1) ?? d)) continue
      this.reset()
      this.path = steps
      d.goal = { site: site.id, item }
      d.mode = 'seek'
      return site
    }
  }
  update(
    d: Dog,
    dt: number,
    player: Point,
    world: World,
    blocked: Blocked,
    move: (x: number, z: number) => void,
  ) {
    const dist = distance(player, d)
    if (d.mode === 'stray' && dist > 5) return
    const lead = d.goal && world.sites.get(d.goal.site)
    const arrived = lead
      ? (p: Point) => canReach(world, lead, p)
      : (p: Point) => distance(p, player) < 1.6 && !blocked(p, player) && world.pathClear(p, player, 0.284)
    const target = lead ?? player
    this.refresh -= dt
    while (this.path.length && distance(d, this.path[0]) < (this.path.length > 1 ? 0.14 : 0.018))
      this.path.shift()
    const active = d.mode === 'follow' || d.mode === 'seek'
    const clear = (p: Point) => !blocked(d, p) && world.pathClear(d, p, 0.284)
    const stop = lead ? arrived(d) : dist <= 1.6 && clear(player)
    let travel = 0
    let heading = dist < 4.4 && dist > 0.2 ? angleTo(d, player) : d.yaw
    if (active && !stop) {
      const direct = !lead && clear(player)
      if (direct) {
        this.path.length = 0
        this.refresh = 0
      } else if (
        (!this.path.length || (!lead && distance(this.path.at(-1)!, player) > 2.7)) &&
        this.refresh <= 0
      ) {
        this.path = route(world, d, target, { arrived, blocked })
        this.refresh = this.path.length ? 0.62 : 1.7
      }
      const point = direct ? player : this.path[0]
      if (point) {
        heading = angleTo(d, point)
        const speed = lead ? 4.14 : clamp((dist - 1.14) * 5.1, 1.17, 7.18)
        const step = Math.min(distance(d, point), speed * dt)
        const x = d.x,
          z = d.z
        move(step * Math.sin(heading), step * Math.cos(heading))
        travel = Math.hypot(d.x - x, d.z - z)
        this.stuck = travel < step * 0.14 ? this.stuck + dt : 0
        if (this.stuck > 0.27) {
          this.reset()
          this.refresh = 0.23
        }
      }
    } else if (active) {
      this.path.length = 0
      this.refresh = 0
      if (lead) heading = angleTo(d, lead)
      else if (dist < 0.97) {
        const yaw = angleTo(player, d)
        move(Math.sin(yaw) * dt * 1.65, Math.cos(yaw) * dt * 1.65)
      }
    }
    d.yaw += angleDelta(heading - d.yaw) * Math.min(1, dt * 11.8)
    d.walk += (clamp(travel / dt / 3.9) - d.walk) * Math.min(1, dt * 12)
    d.stride += travel * dogCadence(d.walk)
  }
}
