import { isReply } from './story'
import { validFarms } from './camp'
import { initialOutdoors, validOutdoors } from './outdoors'
import { legacyTraining, validTraining } from './skills'
import { canWear } from './appearance'
import { initialDog, validDog } from './companion'
import { initialKeeper, validKeeper } from './keeper'
import { infectedTypes, type Run } from './state'
import type { Point } from './math'
import type { World } from './world'
import { items, type Bag } from './items'
const KEY = 'pinefall.save.v1'
const AUDIO = 'pinefall.mute'
const point = (p: Point) => Number.isFinite(p?.x) && Number.isFinite(p?.z)
const text = (s: string) => typeof s === 'string' && !/[<>]/.test(s)
const bag = (b: Bag) =>
  !!b &&
  typeof b === 'object' &&
  !Array.isArray(b) &&
  Object.entries(b).every(([id, n]) => Object.hasOwn(items, id) && Number.isSafeInteger(n) && n > 0)

// Saves are read before the first frame. Ignore partial or incompatible records
// instead of leaving a broken scene on the loading screen.
export function decodeRun(raw: string, world: World): Run | undefined {
  try {
    const s: Run = JSON.parse(raw)
    const p = s.player
    if (s.version !== 1 || !point(p) || !bag(p.bag) || !p.bag.axe || !p.bag.light) return
    if (
      ![
        p.hp,
        p.energy,
        p.food,
        p.water,
        p.durability,
        p.yaw,
        p.bleed,
        p.hurt,
        p.cooldown,
        p.swing,
        p.stride,
        p.walk,
        s.clock,
        s.elapsed,
        s.kills,
        s.signal,
        s.next,
        s.looted,
        s.lastDrop,
      ].every(Number.isFinite)
    )
      return
    if (s.mark && !point(s.mark)) return
    if (!Array.isArray(s.history) || !s.history.every(text) || !text(s.cause)) return
    if (!s.stocks || !Object.values(s.stocks).every(bag)) return
    if (
      !Array.isArray(s.extra) ||
      !s.extra.every((site) => point(site) && text(site.label) && text(site.id) && bag(site.stock))
    )
      return
    if (
      !Array.isArray(s.enemies) ||
      !s.enemies.every(
        (e) =>
          point(e) &&
          point(e.target) &&
          Number.isInteger(e.skin) &&
          infectedTypes[e.skin] &&
          Number.isFinite(e.hp),
      )
    )
      return
    for (const [id, hp] of Object.entries(s.walls ?? {})) {
      if (world.sites.get(id)?.kind !== 'gate' || !Number.isFinite(hp) || hp <= 0) return
    }
    if (s.outdoors === undefined) s.outdoors = initialOutdoors()
    if (!validOutdoors(s.outdoors, world)) return
    if (s.farms === undefined) s.farms = {}
    if (!validFarms(s.farms, s.extra, s.clock)) return
    if (s.keeper === undefined) s.keeper = initialKeeper()
    if (!validKeeper(s.keeper, world)) return
    if (s.dog === undefined) s.dog = initialDog(world)
    if (!validDog(s.dog, world, s.stocks)) return
    if (s.training === undefined) s.training = legacyTraining(s, world)
    if (!validTraining(s.training)) return
    if (p.jacket === undefined) p.jacket = 0
    if (!canWear(p.jacket, s.keeper.returned)) return
    // A save made before the prologue existed can safely resume mid-quest.
    // An untouched old save at the spawn point still gets the new opening.
    if (typeof s.prologueSeen !== 'boolean')
      s.prologueSeen = !!s.started || s.elapsed > 0 || p.hp <= 0 || !!s.won || s.looted > 0
    if (!s.won || !isReply(s.reply)) delete s.reply
    return s
  } catch {
    return undefined
  }
}
export function loadRun(world: World): Run | undefined {
  try {
    const raw = localStorage.getItem(KEY)
    return raw ? decodeRun(raw, world) : undefined
  } catch {
    return undefined
  }
}
export function storeRun(data: Run) {
  try {
    localStorage.setItem(KEY, JSON.stringify(data))
    return true
  } catch {
    return false
  }
}
export function soundPref(muted?: boolean) {
  try {
    if (muted !== undefined) localStorage.setItem(AUDIO, muted ? '1' : '0')
    return localStorage.getItem(AUDIO) === '1'
  } catch {
    return !!muted
  }
}
