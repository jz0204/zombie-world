import type { World, Site } from './world'
import { distance, type Point } from './math'
import { isDish, type Dish } from './outdoors'
import { count, kg, type Bag } from './items'

export const trades = {
  parts: { cost: { fish: 1 }, receive: { metal: 2 } },
  cloth: { cost: { greens: 2 }, receive: { cloth: 3 } },
  aid: { cost: { roast: 1 }, receive: { kit: 1 } },
} as const
export type Trade = keyof typeof trades
export const tradeIds = Object.keys(trades) as Trade[]
export const isTrade = (key: string): key is Trade => Object.hasOwn(trades, key)

export const lampsNeeded = 2
export type KeeperState = {
  accepted: boolean
  gift?: Dish
  lit: string[]
  returned: boolean
  lastTrade: Record<Trade, number>
}
export const initialKeeper = (): KeeperState => ({
  accepted: false,
  lit: [],
  returned: false,
  lastTrade: { parts: 0, cloth: 0, aid: 0 },
})
export const hasLamp = (site: Site) => site.kind === 'fish' && site.id !== 'bayPier'
export function validKeeper(k: KeeperState, world: World) {
  if (typeof k?.accepted !== 'boolean' || typeof k.returned !== 'boolean') return false
  if (k.gift !== undefined && (!k.accepted || typeof k.gift !== 'string' || !isDish(k.gift))) return false
  if (
    !Array.isArray(k.lit) ||
    k.lit.length !== new Set(k.lit).size ||
    k.lit.some((id) => !world.piers.some((p) => p.site?.id === id && hasLamp(p.site)))
  )
    return false
  if ((k.lit.length && !k.gift) || (k.returned && k.lit.length < lampsNeeded)) return false
  return tradeIds.every((id) => Number.isSafeInteger(k.lastTrade?.[id]) && k.lastTrade[id] >= 0)
}
export function tradeError(k: KeeperState, bag: Bag, limit: number, day: number, id: Trade) {
  if (!k.gift) return '先送热饭'
  if (k.lastTrade[id] === day) return '今日已换'
  const { cost, receive } = trades[id]
  if (Object.entries(cost).some(([name, n]) => count(bag, name as keyof Bag) < n)) return '物资不足'
  if (kg(bag) - kg(cost) + kg(receive) > limit + 0.001) return '负重不足'
  return ''
}
export function nextLamp(world: World, k: KeeperState, p: Point) {
  return world.piers
    .map((o) => o.site!)
    .filter((s) => hasLamp(s) && !k.lit.includes(s.id))
    .sort((a, b) => distance(a, p) - distance(b, p))[0] as Site | undefined
}
export function lakeTask(world: World, k: KeeperState, p: Point) {
  const lodge = world.sites.get('keeper')!
  if (!k.accepted) return { target: lodge, desc: '拜访明镜湖南边小屋前的守湖人。' }
  if (!k.gift) return { target: lodge, desc: '在营火旁做一份熟食，送给林岚。' }
  if (k.lit.length < lampsNeeded)
    return { target: nextLamp(world, k, p)!, desc: '点亮明镜湖任意两座栈桥的引路灯。' }
  if (!k.returned) return { target: lodge, desc: '回小屋找林岚，领取巡湖外套。' }
  return { target: lodge, desc: '引路灯已亮。可以用食材和林岚交换物资。' }
}
export const illuminated = (k: KeeperState, s: Site) => k.lit.includes(s.id)
