import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync, readdirSync } from 'node:fs'
import { english } from '../src/ui/english'
import { tr, initialLanguage, setLanguage, format, message } from '../src/ui/language'
import { World, district } from '../src/game/world'
import { Game } from '../src/game/simulation'
import { items } from '../src/game/items'
import { abilities } from '../src/game/skills'
import { clues, deliveries, mailCount } from '../src/game/story'

test('Language links take precedence over preferences and Chinese is the default', () => {
  assert.equal(initialLanguage(null, null), 'zh')
  assert.equal(initialLanguage(null, 'en'), 'en')
  assert.equal(initialLanguage('en', 'zh'), 'en')
  assert.equal(initialLanguage('zh', 'en'), 'zh')
  assert.equal(initialLanguage('unknown', 'en'), 'en')
  assert.equal(initialLanguage(null, 'unknown'), 'zh')
})

test('English has all literal UI labels and preserves each format slot', () => {
  const ui = new URL('../src/ui/', import.meta.url)
  for (const file of readdirSync(ui).filter((f) => f.endsWith('.ts'))) {
    const src = readFileSync(new URL(file, ui), 'utf8')
    for (const [, key] of src.matchAll(/\b(?:tr|format)\('([^']+)'/g)) {
      assert(Object.hasOwn(english, key), `${file} missing ${key}`)
    }
  }
  const slots = (text: string) => text.match(/\{\d+\}/g)?.sort() ?? []
  for (const [key, copy] of Object.entries(english)) {
    assert(copy.trim().length > 0, key)
    assert.doesNotMatch(copy, /\p{Script=Han}/u, key)
    assert.deepEqual(slots(copy), slots(key), key)
  }
})

test('Map, inventory, quest notes, skills and every air drop letter have English labels', () => {
  setLanguage('en')
  const world = new World()
  const game = new Game(world)
  const strings: string[] = []
  for (const site of world.sites.values()) strings.push(site.label, district(site))
  for (const l of world.landmarks) strings.push(l.name)
  for (const item of Object.values(items)) strings.push(item.name, item.desc)
  for (const skill of Object.values(abilities)) strings.push(skill.name, skill.effect)
  for (const clue of clues) strings.push(clue.place, clue.title, clue.text)
  game.state.won = true
  for (let i = 0; i < mailCount; i++) game.state.extra.push({ ...game.site('intro')!, id: 'supply' + i })
  const mail = deliveries(game.state)
  assert.equal(mail.length, mailCount)
  for (const letter of mail) strings.push(letter.title, letter.text)
  for (const text of new Set(strings)) assert.doesNotMatch(message(text), /\p{Script=Han}/u, text)
  setLanguage('zh')
})

test('Display language leaves saved history and progress intact, including old entries', () => {
  const game = new Game(new World())
  game.take(game.site('intro')!)
  game.train('packing')
  const before = JSON.stringify(game.state)
  setLanguage('en')
  assert.equal(format('第 {0} 天', 4), 'Day 4')
  assert.equal(tr('松溪镇'), 'Pinefall')
  assert.equal(message('第 2 天  06:04   点亮明镜湖东栈桥的引路灯'), 'Day 2  06:04   Lit the East Pier lamp')
  assert.equal(message('在明镜湖南栈桥钓到一条 34 厘米的鳟鱼'), 'Caught a 34 cm trout at South Pier')
  assert.equal(message('第 1 天  22:32   成功联络到其他幸存者'), 'Day 1  22:32   Reached other survivors')
  assert.equal(message('木材 +2　饮用水 +1'), 'Wood +2 · Water +1')
  assert.equal(message('守住控制台  ·  26 秒'), 'Hold the console · 26s')
  for (const line of game.state.history) assert.doesNotMatch(message(line), /\p{Script=Han}/u)
  for (const evt of game.events)
    if (evt.type === 'notice') assert.doesNotMatch(message(evt.text), /\p{Script=Han}/u)
  assert.equal(JSON.stringify(game.state), before)
  setLanguage('zh')
  assert.equal(tr('松溪镇'), '松溪镇')
  assert.equal(format('第 {0} 天', 4), '第 4 天')
  for (const line of game.state.history) assert.equal(message(line), line)
})
