import type { Interlude, Reply } from './story'
import type { Farms } from './camp'
import { initialDog, type Dog } from './companion'
import { initialKeeper, type KeeperState } from './keeper'
import { initialOutdoors, type Outdoors } from './outdoors'
import { initialTraining, type Training } from './skills'
import { Random, type Point } from './math'
import type { Bag } from './items'
import type { EnemySpawn, Site, World } from './world'

export type Pawn = Point & {
  yaw: number
  hp: number
  cooldown: number
  hurt: number
  swing: number
  stride: number
  walk: number
}
export type Player = Pawn & {
  jacket: number
  energy: number
  food: number
  water: number
  durability: number
  bleed: number
  crouch: boolean
  running: boolean
  light: boolean
  armed: boolean
  bag: Bag
}
export type Enemy = Pawn &
  EnemySpawn & {
    chase: number
    target: Point
    think: number
    wander: number
    fading: number
    windup: number
  }
export type Controls = { x: number; z: number; sprint: boolean; swing: boolean; aim?: number; auto: boolean }
export const idle: Controls = { x: 0, z: 0, sprint: false, swing: false, auto: false }
export type Gesture = 'drink' | 'eat' | 'bandage'
export type FieldAction =
  'search' | 'drop' | 'gather' | 'pour' | 'cook' | 'build' | 'make' | 'hand' | 'lamp' | 'call' | 'wake'
export type Event =
  | { type: 'perform'; name: FieldAction; target?: Point }
  | { type: 'scene'; chapter: Interlude }
  | { type: 'consume'; name: Gesture }
  | { type: 'notice'; text: string; negative?: boolean; icon?: number }
  | { type: 'sound'; name: Sound; pan?: number }
  | { type: 'damage'; value: number; point: Point; hero: boolean }
  | { type: 'loot' | 'sleep' | 'radio' | 'gate' | 'fish' | 'keeper' | 'dog'; site: Site }
  | { type: 'dead' | 'success' | 'save' }
export type Sound =
  | 'hit'
  | 'step'
  | 'hurt'
  | 'swing'
  | 'alarm'
  | 'drink'
  | 'splash'
  | 'cook'
  | 'eat'
  | 'bandage'
  | 'loot'
  | 'bag'
  | 'click'
  | 'howl'
  | 'craft'
  | 'die'
  | 'good'
  | 'switch'
export type Objective = {
  title: string
  desc: string
  where?: Point
  target?: Site
  action?: 'craft' | 'place'
}
export type Run = {
  version: 1
  prologueSeen: boolean
  reply?: Reply
  player: Player
  training: Training
  outdoors: Outdoors
  farms: Farms
  keeper: KeeperState
  dog: Dog
  enemies: Enemy[]
  clock: number
  elapsed: number
  started: boolean
  kills: number
  looted: number
  stocks: Record<string, Bag>
  extra: Site[]
  next: number
  walls: Record<string, number>
  mark?: Point
  signal: number
  active: boolean
  won: boolean
  airdrop?: string
  lastDrop: number
  cause: string
  history: string[]
}
export const START = 16 * 60 + 20
export const MAX_AXE = 64
export const MINUTES_PER_SECOND = 2.25
// Different silhouettes correspond to different ways of approaching a group.
export const infectedTypes = [
  { health: 80, speed: 1.16, damage: 10, delay: 0.56 },
  { health: 76, speed: 1.3, damage: 11, delay: 0.51 },
  { health: 104, speed: 1.06, damage: 13, delay: 0.67 },
  { health: 58, speed: 2.34, damage: 8, delay: 0.38 },
  { health: 72, speed: 1.41, damage: 10, delay: 0.49 },
  { health: 138, speed: 0.94, damage: 16, delay: 0.74 },
]
export function makeEnemy({ id, x, z, skin }: EnemySpawn): Enemy {
  const rng = new Random(6135 + id)
  return {
    id,
    x,
    z,
    skin,
    hp: infectedTypes[skin].health,
    walk: 0,
    stride: rng.next() * 6,
    cooldown: 0,
    windup: 0,
    swing: 0,
    hurt: 0,
    fading: 0,
    yaw: id <= 4 ? (id % 2 ? -1.21 : 2.04) : rng.next() * 6,
    chase: 0,
    target: { x, z },
    wander: rng.range(5, 21),
    think: 0,
  }
}
export function newRun(world: World): Run {
  return {
    version: 1,
    prologueSeen: false,
    started: false,
    elapsed: 0,
    clock: START,
    kills: 0,
    looted: 0,
    stocks: {},
    extra: [],
    next: 1000,
    walls: {},
    signal: 0,
    active: false,
    won: false,
    lastDrop: 0,
    cause: '',
    history: [],
    training: initialTraining(),
    outdoors: initialOutdoors(),
    farms: {},
    keeper: initialKeeper(),
    dog: initialDog(world),
    player: {
      jacket: 0,
      x: 0,
      z: 0,
      yaw: 2.93,
      hp: 100,
      food: 83,
      water: 76,
      energy: 100,
      durability: MAX_AXE,
      bleed: 0,
      bag: { axe: 1, bandage: 2, water: 2, can: 2, light: 1 },
      crouch: false,
      running: false,
      light: false,
      armed: true,
      walk: 0,
      stride: 0,
      swing: 0,
      hurt: 0,
      cooldown: 0,
    },
    enemies: world.spawns.map(makeEnemy),
  }
}
export const clockText = (minutes: number) =>
  String(Math.floor(minutes / 60) % 24).padStart(2, '0') +
  ':' +
  String(Math.floor(minutes) % 60).padStart(2, '0')
export const timeText = (minutes: number) =>
  Math.floor(minutes / 60) + ' 小时 ' + Math.floor(minutes % 60) + ' 分钟'
