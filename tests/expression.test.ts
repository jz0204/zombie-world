import test from 'node:test'
import assert from 'node:assert/strict'
import { Mesh, Vector3, type BufferGeometry } from 'three'
import { Actor, rigFor } from '../src/render/actor'
import { expression, eyelids, irises } from '../src/render/expression'
import { KEEPER } from '../src/render/keeper'

test('The two survivors blink independently and eye movement stays inside the eyelids', () => {
  assert.equal(expression(2.65, false).closed, 8)
  assert.equal(expression(2.65, true).closed, 0)
  assert.equal(expression(1.51, true).closed, 8)
  assert.equal(expression(0, false, 1).closed, 8)
  for (const keeper of [true, false]) {
    const states = new Set<number>()
    for (let i = 0; i < 1500; i++) {
      const { closed, gaze } = expression(i / 100, keeper)
      assert(Math.abs(gaze) < 1)
      assert(Number.isInteger(closed) && closed >= 0 && closed <= 8)
      states.add(closed)
    }
    assert.equal(states.size, 9)
    for (const state of states) {
      const model = eyelids(keeper, state)
      assert.equal(model, eyelids(keeper, state))
      assert.notEqual(model, eyelids(!keeper, state))
      assert(model.getAttribute('position').array.every(Number.isFinite))
    }
  }
})

const base = { x: 5, z: -6, yaw: 0.44, stride: 0, walk: 0, swing: 0, hurt: 0, down: 0, time: 0 }
function visiblePart(actor: Actor, geometry: BufferGeometry) {
  const parts: Mesh[] = []
  actor.root.traverseVisible((node) => {
    if (node instanceof Mesh && node.geometry === geometry) parts.push(node)
  })
  return parts[0]
}

test('A blink hides the irises until the lids reopen, including when another actor shares the mesh', () => {
  for (const keeper of [true, false]) {
    const rig = rigFor(keeper ? KEEPER : -1)
    const first = new Actor(rig, true)
    const second = new Actor(rig, true)
    const eyes = irises(keeper)
    second.pose(base)
    first.pose({ ...base, time: keeper ? 1.51 : 2.65 })
    assert(!visiblePart(first, eyes))
    assert(visiblePart(first, eyelids(keeper, 8)))
    assert(visiblePart(second, eyes))
    first.pose({ ...base, time: 3 })
    assert(visiblePart(first, eyes))
    assert(visiblePart(first, eyelids(keeper, 0)))
    first.dispose()
    second.dispose()
  }
})

test('A nod tilts the keeper’s face without shifting her boots', () => {
  const actor = new Actor(rigFor(KEEPER), true)
  const at = (geo: BufferGeometry) => visiblePart(actor, geo).getWorldPosition(new Vector3())
  actor.pose(base)
  const eyes = () => visiblePart(actor, irises(true)).localToWorld(new Vector3(0, 0.146, 0.125))
  const eye = eyes()
  const boots = actor.rig.limbs.map((leg) => at(leg.boot))
  actor.pose({ ...base, nod: 1 })
  const lowered = eyes()
  assert(lowered.y < eye.y - 0.01)
  actor.rig.limbs.forEach((leg, i) => assert(boots[i].distanceTo(at(leg.boot)) < 0.00001))
  actor.dispose()
})
