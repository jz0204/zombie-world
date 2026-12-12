import type { Run } from './state'
import type { World } from './world'

export const abilities = {
  endurance: { name: '长途奔跑', effect: '奔跑体力消耗', step: -15, unit: '%' },
  packing: { name: '背包整理', effect: '负重上限', step: 3, unit: ' kg' },
  stealth: { name: '轻声潜行', effect: '蹲行感知距离', step: -20, unit: '%' },
  medicine: { name: '野外急救', effect: '绷带恢复生命', step: 10, unit: ' 点' },
} as const
export type Ability = keyof typeof abilities
export const fields = Object.keys(abilities) as Ability[]
export type Training = { xp: number; levels: Record<Ability, number> }
export const MAX_LEVEL = 2
export const thresholds = [0, 12, 32, 56, 88, 126, 172, 224, 284] as const
export const initialTraining = (xp = 0): Training => ({
  xp,
  levels: { endurance: 0, packing: 0, stealth: 0, medicine: 0 },
})
export const rank = ({ xp }: Training) => thresholds.filter((cost) => xp >= cost).length
export function points(training: Training) {
  return rank(training) - 1 - fields.reduce((sum, id) => sum + training.levels[id], 0)
}
export const canTrain = (t: Training, id: string): id is Ability =>
  Object.hasOwn(abilities, id) && t.levels[id as Ability] < MAX_LEVEL && points(t) > 0
export function validTraining(t: Training) {
  return (
    Number.isSafeInteger(t?.xp) &&
    t.xp >= 0 &&
    fields.every((k) => Number.isInteger(t.levels?.[k]) && t.levels[k] >= 0 && t.levels[k] <= MAX_LEVEL) &&
    points(t) >= 0
  )
}
export const xpAwards = { search: 4, clue: 8, camp: 8, signal: 20 }
// Only permanent world containers qualify. Dropping and picking up a bag cannot create experience.
export function legacyTraining(s: Run, world: World) {
  const searched = Object.keys(s.stocks).filter((id) => world.sites.get(id)?.kind === 'loot').length
  const clues = [s.player.bag.radio, s.player.bag.fuse, s.player.bag.battery].filter(Boolean).length
  return initialTraining(
    searched * xpAwards.search +
      clues * xpAwards.clue +
      (s.extra.some((site) => site.kind === 'camp') ? xpAwards.camp : 0) +
      (s.won ? xpAwards.signal : 0),
  )
}
