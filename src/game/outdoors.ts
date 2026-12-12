import type { Bag } from './items'
import { clamp } from './math'
import type { World } from './world'

export type Outdoors = {
  ready: Record<string, number>
  fish: number
  longest: number
  greens: number
  cooked: number
  fedUntil: number
}
export const initialOutdoors = (): Outdoors => ({
  ready: {},
  fish: 0,
  longest: 0,
  greens: 0,
  cooked: 0,
  fedUntil: 0,
})
export function validOutdoors(s: Outdoors, world: World) {
  return (
    [s?.fish, s?.longest, s?.greens, s?.cooked].every((v) => Number.isSafeInteger(v) && v >= 0) &&
    Number.isFinite(s.fedUntil) &&
    s.fedUntil >= 0 &&
    !!s.ready &&
    typeof s.ready === 'object' &&
    !Array.isArray(s.ready) &&
    Object.entries(s.ready).every(([id, time]) => {
      const kind = world.sites.get(id)?.kind
      return (kind === 'fish' || kind === 'gather') && Number.isFinite(time) && time >= 0
    })
  )
}
export const dishes = ['roast', 'stew', 'soup'] as const
export type Dish = (typeof dishes)[number]
type Recipe = { cost: Bag; food: number; water: number; hp: number; hours: number }
export const meals: Record<Dish, Recipe> = {
  roast: { cost: { fish: 1 }, food: 55, water: 0, hp: 8, hours: 2 },
  stew: { cost: { can: 1, greens: 1 }, food: 60, water: 0, hp: 12, hours: 3 },
  soup: { cost: { fish: 1, greens: 1, water: 1 }, food: 65, water: 40, hp: 20, hours: 4 },
}
export const isDish = (id: string): id is Dish => Object.hasOwn(meals, id)
export const fishRenewal = 120
export const greensRenewal = 12 * 60

// Two separate strikes: hook the fish as the float dips, then land it on
// the return sweep. A miss costs a try, never items or real-time progress.
export class Cast {
  cursor = 0
  hits = 0
  misses = 0
  private accuracy = 0
  private direction = 1
  private centers: number[]
  constructor(
    readonly ownRod: boolean,
    readonly slow: boolean,
    seed: number,
  ) {
    this.centers = [0.6 + 0.15 * Math.sin(seed), 0.32 + 0.07 * Math.cos(seed * 0.685)]
  }
  get width() {
    return (this.ownRod ? 0.43 : 0.29) + (this.slow ? 0.05 : 0)
  }
  get target() {
    return this.centers[Math.min(1, this.hits)]
  }
  get inZone() {
    return Math.abs(this.cursor - this.target) <= this.width / 2
  }
  get landed() {
    return this.hits === 2
  }
  get over() {
    return this.landed || this.misses === 2
  }
  get length() {
    return this.landed ? Math.round(22 + this.accuracy * 19) : 0
  }
  update(dt: number) {
    if (this.over) return
    const speed = (this.hits === 0 ? 0.63 : 0.78) * (this.slow ? 0.48 : 1)
    const pos = (this.direction === 1 ? this.cursor : 2 - this.cursor) + dt * speed
    const phase = pos % 2
    this.cursor = 1 - Math.abs(1 - phase)
    this.direction = phase < 1 ? 1 : -1
  }
  reel() {
    if (this.over) return false
    if (!this.inZone) {
      this.misses++
      return false
    }
    this.accuracy += clamp(1 - (Math.abs(this.cursor - this.target) * 2) / this.width)
    this.hits++
    if (!this.landed) {
      this.direction = -1
      this.cursor = 1
    }
    return true
  }
}
