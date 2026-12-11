export type Point = { x: number; z: number }
export const TAU = Math.PI * 2
export const clamp = (n: number, lo = 0, hi = 1) => Math.min(hi, Math.max(lo, n))
export const sq = (v: number) => v * v
export const dist2 = (a: Point, b: Point) => sq(b.x - a.x) + sq(b.z - a.z)
export const distance = (a: Point, b: Point) => Math.sqrt(dist2(a, b))
export const angleTo = (a: Point, b: Point) => Math.atan2(b.x - a.x, b.z - a.z)
export const angleDelta = (angle: number) => Math.atan2(Math.sin(angle), Math.cos(angle))
export const offset = (p: Point, yaw: number, length: number): Point => ({
  x: p.x + length * Math.sin(yaw),
  z: p.z + length * Math.cos(yaw),
})
export const turn = (x: number, z: number, yaw: number): Point => ({
  x: x * Math.cos(yaw) + z * Math.sin(yaw),
  z: z * Math.cos(yaw) - x * Math.sin(yaw),
})
export const seedAt = (x: number, z: number) =>
  Math.imul(Math.floor(x * 40 + 101), 2654435761) ^ Math.imul(Math.floor(z * 40 - 76), 1597334677)
export class Random {
  constructor(private seed: number) {}
  next() {
    let t = (this.seed += 0x6d2b79f5)
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
  range(low: number, high: number) {
    return low + this.next() * (high - low)
  }
  choice<T>(array: readonly T[]): T {
    return array[Math.floor(this.next() * array.length)]
  }
  chance(prob: number) {
    return this.next() < prob
  }
}

// Cell size stays larger than the interaction radius, small enough for local pathfinding.
export class Grid<T extends Point> {
  private cells = new Map<number, T[]>()
  private coord(v: number) {
    return Math.floor(v / 8)
  }
  add(item: T, radius = 0) {
    for (let x = this.coord(item.x - radius); x <= this.coord(item.x + radius); x++) {
      for (let z = this.coord(item.z - radius); z <= this.coord(item.z + radius); z++) {
        const key = x * 1024 + z
        if (!this.cells.has(key)) this.cells.set(key, [])
        this.cells.get(key)!.push(item)
      }
    }
  }
  at(x: number, z: number): readonly T[] {
    return this.cells.get(this.coord(x) * 1024 + this.coord(z)) ?? []
  }
  nearby(p: Point, r: number) {
    const items: T[] = []
    for (let x = this.coord(p.x - r); x <= this.coord(p.x + r); x++)
      for (let z = this.coord(p.z - r); z <= this.coord(p.z + r); z++) {
        const list = this.cells.get(x * 1024 + z)
        if (list) items.push(...list)
      }
    return items
  }
}
