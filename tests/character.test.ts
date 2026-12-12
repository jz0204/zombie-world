import test from 'node:test'
import assert from 'node:assert/strict'
import { Box3, Mesh, Vector3 } from 'three'
import { Game } from '../src/game/simulation'
import { World } from '../src/game/world'
import { decodeRun } from '../src/game/save'
import { initialTraining, rank, fields, thresholds } from '../src/game/skills'
import { idle, makeEnemy } from '../src/game/state'
import { Actor, rigFor } from '../src/render/actor'
import { footHeight, footstep, hipLimit, shinLength, solveLeg, thighLength } from '../src/render/gait'
import { TAU } from '../src/game/math'

const world = new World()

test('Experience counts locations and story items separately without repeat or dropped-bag farming', () => {
  const g = new Game(world)
  const chest = g.site('intro')!
  g.take(chest, 'wood')
  assert.equal(g.state.training.xp, 4)
  g.take(chest, 'cloth')
  assert.equal(g.state.training.xp, 4)
  assert(!g.train('packing'))
  g.take(chest, 'radio')
  g.take(chest)
  assert.equal(g.state.training.xp, 12)
  assert.equal(g.availablePoints, 1)
  assert(!g.train('constructor'))
  assert(g.train('packing'))
  assert(!g.train('medicine'))
  assert.equal(g.limit, 19)
  g.drop('cloth')
  g.take(g.state.extra[0])
  assert.equal(g.state.training.xp, 12)
  g.craft('fire')
  assert(g.use('fire'))
  assert.equal(g.state.training.xp, 20)
  g.setJacket(3)
  g.setJacket(-1)
  const current = decodeRun(JSON.stringify(g.state), world)!
  assert.equal(current.player.jacket, 3)
  assert.deepEqual(current.training, g.state.training)
  g.restart()
  assert.equal(g.p.jacket, 0)
  assert.deepEqual(g.state.training, initialTraining())
})

test('Old saves earn retroactive progress for persistent sites and milestones, never for a dropped bag', () => {
  const g = new Game(world)
  const s = g.state
  g.take(g.site('intro')!)
  g.craft('fire')
  g.use('fire')
  g.drop('water')
  g.take(s.extra.at(-1)!)
  const raw = JSON.stringify({ ...s, training: undefined, player: { ...g.p, jacket: undefined } })
  const current = decodeRun(raw, world)!
  assert.deepEqual(current.training, initialTraining(20))
  assert.deepEqual(current.player, g.p)
  assert.deepEqual(decodeRun(JSON.stringify(current), world), current)
  for (const xp of [-1, 3.7, '3'])
    assert(!decodeRun(JSON.stringify({ ...s, training: { ...s.training, xp } }), world))
  for (const jacket of [4, -1, '2', 1.2])
    assert(!decodeRun(JSON.stringify({ ...s, player: { ...g.p, jacket } }), world))
  s.training.levels.endurance = 2 // not enough points
  assert(!decodeRun(JSON.stringify(s), world))
})

test('Training changes movement, healing and load capacity, with two ranks per ability', () => {
  const g = new Game(world)
  g.state.training.xp = thresholds.at(-1)!
  assert.equal(rank(g.state.training), 9)
  for (const field of fields) {
    assert(g.train(field))
    assert(g.train(field))
    assert(!g.train(field))
  }
  assert.equal(g.availablePoints, 0)
  g.bag.pack = 1
  assert.equal(g.limit, 36)
  g.p.hp = 10
  g.p.bleed = 4
  g.use('bandage')
  assert.equal(g.p.hp, 58)
  assert.equal(g.p.bleed, 0)
  g.tick(0.2, { ...idle, x: 1, sprint: true })
  assert(Math.abs(g.p.energy - (100 - 11.5 * 0.2 * 0.7)) < 0.001)
})

test('Stealth lowers detection while crouching but gives no standing advantage', () => {
  function spotted(crouch: boolean, level: number) {
    const g = new Game(world)
    g.state.training = initialTraining(32)
    for (let i = 0; i < level; i++) g.train('stealth')
    g.state.started = true
    g.p.crouch = crouch
    const enemy = makeEnemy({ id: 0, x: 1.96, z: 0, skin: 2 })
    g.state.enemies = [enemy]
    g.tick(0.04, idle)
    return enemy.chase > 0
  }
  assert(spotted(true, 0))
  assert(!spotted(true, 2))
  assert(spotted(false, 2))
})

test('Stance pins the shoe to the ground and leg joints reach both shoe targets', () => {
  for (const [speed, run, crouch, infected] of [
    [3.57, 0, 0, false],
    [2.82, 1, 0, false],
    [3.57, 0, 1, false],
    [4.26, 0, 0, true],
  ] as const) {
    for (const direction of [1, -1]) {
      const step = (phase: number, side: number) => footstep(phase, 1, run, crouch, infected, side, direction)
      const z = step(0, -1).z
      for (let i = 0; i <= 100; i++) {
        const phase = (TAU * i) / 100
        if (i < 38) assert(Math.abs(z - step(phase, -1).z - (direction * phase) / speed) < 1e-6)
        const feet = [step(phase, -1), step(phase, 1)]
        const y = Math.min(1.105 - 0.277 * crouch, ...feet.map(hipLimit))
        for (const f of feet) {
          const { upper, knee, ankle, roll } = solveLeg(y, f)
          assert(knee > 0 && knee < 2.7)
          const v = thighLength * Math.cos(upper) + shinLength * Math.cos(upper + knee)
          assert(Math.abs(v * Math.sin(roll) - f.x) < 0.0001)
          assert(Math.abs(y - v * Math.cos(roll) - footHeight - f.lift) < 0.0001)
          assert(Math.abs(thighLength * Math.sin(upper) + shinLength * Math.sin(upper + knee) + f.z) < 0.0001)
          assert(Math.abs(upper + knee + ankle - f.pitch) < 0.0001)
        }
      }
    }
  }
})

test('Meshes are shared but outfit, gear visibility, breathing and poses are independent', () => {
  const base = { x: 0, z: 0, yaw: 0, stride: 0, walk: 0, swing: 0, hurt: 0, down: 0, time: 0 }
  const hero = new Actor(rigFor(-1), true)
  assert.equal(hero.rig, rigFor(-1))
  assert.notEqual(hero.rig, rigFor(-1, 1))
  const visible = () => {
    let n = 0
    hero.root.traverseVisible((node) => {
      if (node instanceof Mesh) n++
    })
    return n
  }
  hero.pose(base)
  const without = visible()
  const size = new Box3().setFromObject(hero.root, true).getSize(new Vector3())
  assert(size.y > 2.17 && size.y < 2.38)
  hero.pose({ ...base, bag: { pack: 1, radio: 1 } })
  assert.equal(visible(), without + 2)
  hero.pose({ ...base, bag: { pack: 1, radio: 1, rod: 1 } })
  assert.equal(visible(), without + 3)
  hero.dispose()
  for (let i = -1; i < 6; i++) {
    const actor = new Actor(rigFor(i), i < 0)
    for (let j = 0; j < 12; j++) {
      actor.pose({
        ...base,
        stride: j * 0.6,
        time: j * 0.1,
        walk: 1,
        down: Math.max(0, (j - 8) / 3),
        running: j < 5,
        crouch: j >= 5,
      })
      actor.root.updateMatrixWorld()
      actor.root.traverse((m) => assert(m.matrixWorld.elements.every(Number.isFinite)))
    }
    actor.dispose()
  }
})
