import assert from 'node:assert/strict'
import test from 'node:test'
import { Vector3 } from 'three'
import { World } from '../src/game/world'
import { Game } from '../src/game/simulation'
import { idle, type FieldAction } from '../src/game/state'
import { Actor, rigFor } from '../src/render/actor'
import { actionTime, fieldPose } from '../src/render/fieldwork'
import { castPose } from '../src/render/angling'
import { idleMotion } from '../src/render/motion'

const world = new World()
const atRest = { x: 0, z: 0, yaw: 0, time: 0, walk: 0, stride: 0, hurt: 0, down: 0, swing: 0 }
const actions = (g: Game) =>
  g.events
    .splice(0)
    .filter((e) => e.type === 'perform')
    .map((e) => e.name)
test('Field gestures are success-only and preserve one-time inventory and XP awards', () => {
  const g = new Game(world)
  g.drop('greens')
  g.craft('fire')
  assert.deepEqual(actions(g), [])
  g.take(g.site('intro')!, 'wood')
  g.take(g.site('intro')!, 'wood')
  assert.deepEqual(actions(g), ['search'])
  g.take(g.site('intro')!, 'radio')
  assert.deepEqual(actions(g), [], 'a clue film replaces the short pickup')
  g.drop('wood')
  assert.deepEqual(actions(g), ['drop'])
  const plant = world.patches[0]
  Object.assign(g.p, { x: plant.x, z: plant.z })
  g.interact(plant)
  const after = JSON.stringify(g.state)
  g.interact(plant)
  assert.deepEqual(actions(g), ['gather'])
  assert.equal(JSON.stringify(g.state), after)
})

test('Field props follow the grip in world coordinates, then clear on interruption', () => {
  const actor = new Actor(rigFor(-1), true)
  const other = new Actor(rigFor(-1), true)
  other.pose(atRest)
  for (const name of Object.keys(actionTime) as FieldAction[]) {
    assert(actionTime[name] > 1 && actionTime[name] < 2.2)
    let shown = false
    for (let i = 0; i <= 32; i++) {
      const t = i / 32
      const motion = fieldPose(name, t)
      const x = t * 6,
        z = t * 12
      actor.pose({
        ...atRest,
        motion,
        x,
        z,
        time: t * actionTime[name],
        yaw: t * 6.28,
        bag: { pack: 1 },
        armed: true,
      })
      actor.root.updateMatrixWorld()
      actor.root.traverseVisible((node) => assert(node.matrixWorld.elements.every(Number.isFinite), name))
      const grip = actor.heldPoint(0, 0, 0)
      if (grip) {
        shown = true
        assert(grip.distanceTo(new Vector3(x, 1, z)) < 1.84, name)
        assert(grip.y > 0.049 && grip.y < 2.34, name)
        assert(i !== 0 && i !== 32, 'no prop at rest')
      }
      assert.equal(other.heldPoint(0, 0, 0), undefined)
    }
    assert.equal(shown, !['wake', 'call', 'build'].includes(name), name)
    actor.pose({ ...atRest, swing: 1 })
    assert(!actor.heldPoint(0, 0, 0))
  }
  actor.dispose()
  other.dispose()
})

test('Shoes strike on half strides and do not make sounds against a solid surface', () => {
  const g = new Game(world)
  g.state.enemies = g.nearby = []
  g.tick(0.85, { ...idle, x: 1 })
  const steps = g.events.filter((e) => e.type === 'sound' && e.name === 'step')
  assert.equal(steps.length, Math.floor(g.p.stride / Math.PI))
  assert(steps.length >= 2)
  const before = g.p.stride
  const original = world.move
  try {
    world.move = () => {}
    g.events = []
    g.tick(0.43, { ...idle, x: 1 })
    assert.equal(g.p.stride, before)
    assert(g.p.walk < 0.02)
    assert(!g.events.some((e) => e.type === 'sound' && e.name === 'step'))
  } finally {
    world.move = original
  }
})

test('An attentive idle changes with rain and gear and fades out while running', () => {
  const rain = idleMotion(11.9, 1, true, true)
  const pack = idleMotion(11.9, 1, false, true)
  assert(rain.left!.at[1] > pack.left!.at[1])
  assert((rain.blink ?? 0) > 0.25)
  assert((idleMotion(3.25, 1, false, false).look ?? 0) > 0.5)
  assert.equal(idleMotion(11.9, 0, true, false).left?.weight, 0)
})

test('Casting, strike, landing and a loose line drive different, bounded joint poses', () => {
  const actor = new Actor(rigFor(-1), true)
  for (const event of ['ready', 'cast', 'hook', 'miss', 'land', 'escape'] as const) {
    for (let i = 0; i < 36; i++) {
      const t = i / 24
      const { motion, angle, bend } = castPose(event, t, i % 3 === 0, t)
      assert(angle > 0 && angle < 1.38)
      assert(Math.abs(bend) < 0.61)
      actor.pose({ ...atRest, motion, time: t })
      actor.root.updateMatrixWorld()
      actor.root.traverseVisible((node) => assert(node.matrixWorld.elements.every(Number.isFinite)))
    }
  }
  const line = (bite: boolean) => castPose('cast', 1.5, bite, 0)
  assert(line(true).bend > line(false).bend)
  assert(castPose('hook', 0.35, true, 0).bend > line(true).bend)
  assert(castPose('land', 1, false, 0).angle > line(false).angle + 0.49)
  actor.dispose()
})
