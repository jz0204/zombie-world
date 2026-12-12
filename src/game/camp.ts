import { change, contents, count, items, kg, type Bag } from './items'
import { clamp, distance, dist2, offset, TAU, type Point } from './math'
import { collide, dryLand, VIEW_ANGLE, type Bounds, type Site, type World } from './world'
import type { Run } from './state'

// Time stays in world minutes. A capacity-limited catchment can be evaluated
// from its last withdrawal, even across sleep and many full weather cycles.
const cycle = 456,
  shower = 85,
  weatherOffset = 306
const rainPhase = (clock: number) => (clock + weatherOffset) % cycle
export const raining = (clock: number) => rainPhase(clock) < shower
export const nextRain = (clock: number) => (raining(clock) ? clock : clock + cycle - rainPhase(clock))
function rainfall(clock: number) {
  return Math.floor((clock + weatherOffset) / cycle) * shower + Math.min(shower, rainPhase(clock))
}
export const capacity = 4,
  rate = 40,
  growingTime = 360,
  yieldSize = 3
type Barrel = Point & { since: number; stored: number }
type Bed = Point & { waterAt?: number }
export type Farm = { barrel?: Barrel; bed?: Bed }
export type Farms = Record<string, Farm>
export const costs = { barrel: { metal: 2, cloth: 1 }, bed: { wood: 2, cloth: 1 } } satisfies Record<
  string,
  Bag
>
export const structures = ['barrel', 'bed'] as const
export type Structure = (typeof structures)[number]
const tasks = ['barrel', 'bed', 'bottle', 'plant', 'water', 'harvest'] as const
export type Chore = (typeof tasks)[number]
export const isChore = (name: string): name is Chore => tasks.some((key) => key === name)
export const barrelWater = (b: Barrel, clock: number) =>
  clamp(b.stored + (rainfall(clock) - rainfall(b.since)) / rate, 0, capacity)
export const bottles = (b: Barrel, clock: number) => Math.floor(barrelWater(b, clock) + 1e-9)
export function growth(b: Bed, clock: number) {
  return b.waterAt === undefined ? 0 : clamp((clock - b.waterAt) / growingTime)
}
export function stage(b: Bed, clock: number) {
  if (b.waterAt === undefined) return 0
  if (clock < b.waterAt) return 1
  return 2 + Math.floor(growth(b, clock) * 3)
}
export const hasHarvest = (f: Farm, clock: number) => f.bed && growth(f.bed, clock) === 1

export function validFarms(farms: Farms, extra: Site[], clock: number) {
  if (!farms || typeof farms !== 'object' || Array.isArray(farms)) return false
  const camps = new Map(extra.filter((v) => v.kind === 'camp').map((c) => [c.id, c]))
  return Object.entries(farms).every(([id, farm]) => {
    const site = camps.get(id)
    if (!site || !/^camp\d+$/.test(id) || !farm || (!farm.barrel && !farm.bed)) return false
    const valid = (p: Point) =>
      Number.isFinite(p.x) && Number.isFinite(p.z) && distance(p, site) >= 1.6 && distance(p, site) <= 2.31
    const { barrel: b, bed: d } = farm
    if (
      b !== undefined &&
      (!b ||
        !valid(b) ||
        !Number.isFinite(b.stored) ||
        b.stored < 0 ||
        b.stored > capacity ||
        !Number.isFinite(b.since) ||
        b.since < 0 ||
        b.since > clock)
    )
      return false
    if (
      d !== undefined &&
      (!d ||
        !valid(d) ||
        (d.waterAt !== undefined &&
          (!Number.isFinite(d.waterAt) || d.waterAt < 0 || d.waterAt > clock + cycle)))
    )
      return false
    return !b || !d || distance(b, d) > 1.49
  })
}

export function farmBounds(farms: Farms) {
  const bounds: Bounds[] = []
  for (const farm of Object.values(farms)) {
    for (const type of structures) {
      const p = farm[type]
      if (p)
        bounds.push({
          x: p.x,
          z: p.z,
          hw: type === 'bed' ? 0.655 : 0.36,
          hd: type === 'bed' ? 0.39 : 0.36,
          cos: 1,
          sin: 0,
          wall: false,
        })
    }
  }
  return bounds
}

export function blockedByFarm(bounds: Bounds[], a: Point, b: Point, r = 0.33) {
  if (!bounds.length) return false
  const n = Math.ceil(distance(a, b) / 0.23) || 1
  for (const box of bounds) {
    if (
      box.x < Math.min(a.x, b.x) - 1.1 ||
      box.x > Math.max(a.x, b.x) + 1.1 ||
      box.z < Math.min(a.z, b.z) - 1.1 ||
      box.z > Math.max(a.z, b.z) + 1.1
    )
      continue
    for (let j = 1; j <= n; j++) {
      if (collide({ x: a.x + ((b.x - a.x) * j) / n, z: a.z + ((b.z - a.z) * j) / n }, r, box)) return true
    }
  }
  return false
}

function placement(s: Run, site: Site, world: World, type: Structure) {
  const occupied = farmBounds(s.farms)
  const base = VIEW_ANGLE + Math.PI + (type === 'barrel' ? 1 : -1) * 0.93
  const r = type === 'barrel' ? 0.72 : 0.84
  const people = [s.player, s.dog, ...s.enemies.filter((e) => e.hp > 0 && dist2(e, site) < 16)]
  const places = [
    ...world.interact.nearby(site, 5),
    ...s.extra.filter((c) => c !== site && dist2(c, site) < 25),
  ]
  for (const radius of [1.86, 2.27]) {
    for (let k = 0; k < 24; k++) {
      const angle = base + (Math.ceil(k / 2) * (k % 2 ? -1 : 1) * TAU) / 24
      const pos = offset(site, angle, radius)
      if (!world.free(pos, r + 0.21) || world.room(pos, r) || !world.pathClear(site, pos, 0.4)) continue
      if (
        places.some((p) => distance(pos, p) < (p.kind === 'camp' ? 1.95 : 1.54)) ||
        occupied.some((o) => distance(o, pos) < 1.72)
      )
        continue
      if (people.some((p) => distance(pos, p) < r + 0.39)) continue
      if (
        ![0, 1, 2, 3].every((i) => {
          const q = offset(pos, Math.PI * (0.25 + 0.5 * i), r)
          return dryLand(q.x, q.z)
        })
      )
        continue
      return pos
    }
  }
}

type Work = { error: string; commit?: never } | { error: ''; commit: () => void; xp?: number; notice: string }
// The plan used to render a button is also checked immediately before a
// mutation. Full bags leave the crop, or excess rainwater, in place.
export function plan(s: Run, world: World, site: Site, task: Chore, limit: number): Work {
  const {
    clock,
    player: { bag },
  } = s
  const farm = s.farms[site.id] ?? {}
  const { barrel, bed } = farm
  const space = limit - kg(bag) + 0.0001
  switch (task) {
    case 'barrel':
    case 'bed': {
      if (farm[task]) return { error: '已建成' }
      const cost: Bag = costs[task]
      if (contents(cost).some((id) => count(bag, id) < cost[id]!)) return { error: '缺材料' }
      const spot = placement(s, site, world, task)
      if (!spot) return { error: '周围拥挤，换个站位再试' }
      return {
        error: '',
        xp: 6,
        notice: task === 'barrel' ? '建成集雨桶' : '建成菜圃',
        commit() {
          for (const id of contents(cost)) change(bag, id, -cost[id]!)
          if (task === 'barrel') farm.barrel = { ...spot, stored: 0, since: clock }
          else farm.bed = spot
          s.farms[site.id] = farm
        },
      }
    }
    case 'bottle': {
      if (!barrel || !bottles(barrel, clock)) return { error: '等待积水' }
      const n = Math.min(bottles(barrel, clock), Math.floor(space / items.water.weight))
      if (n < 1) return { error: '背包已满' }
      return {
        error: '',
        notice: '饮用水 +' + n,
        commit() {
          barrel.stored = Math.max(0, barrelWater(barrel, clock) - n)
          barrel.since = clock
          change(bag, 'water', n)
        },
      }
    }
    case 'plant':
      if (!bed || bed.waterAt !== undefined) return { error: '无法播种' }
      if (!bag.greens) return { error: '需要野菜' }
      return {
        error: '',
        notice: raining(clock) ? '播下野菜，雨水已浇灌' : '已播种，可浇水或等雨',
        commit() {
          change(bag, 'greens', -1)
          bed.waterAt = nextRain(clock)
        },
      }
    case 'water':
      if (bed?.waterAt === undefined || bed.waterAt <= clock) return { error: '无需浇水' }
      if (!bag.water) return { error: '需要饮用水' }
      return {
        error: '',
        notice: '浇灌完成，6 小时后成熟',
        commit() {
          change(bag, 'water', -1)
          bed.waterAt = clock
        },
      }
    case 'harvest':
      if (!bed || !hasHarvest(farm, clock)) return { error: '尚未成熟' }
      if (space < yieldSize * items.greens.weight) return { error: '背包已满' }
      return {
        error: '',
        xp: 3,
        notice: '收获野菜 +' + yieldSize,
        commit() {
          delete bed.waterAt
          change(bag, 'greens', yieldSize)
        },
      }
  }
}
