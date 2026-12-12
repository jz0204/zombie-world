import './ui/hud.css'
import { initLanguage, switchLanguage } from './ui/language'
import './ui/panels.css'
import { World } from './game/world'
import { Game } from './game/simulation'
import { loadRun, storeRun } from './game/save'
import { AudioEngine } from './audio'
import { Input } from './input'
import { View } from './render/view'
import { Hud, $ } from './ui/hud'
import { Panels, type Page } from './ui/panels'
import { Effects } from './ui/effects'
import { unlocked } from './game/story'
import { StoryPlayer } from './ui/story'

initLanguage()
const world = new World()
const game = new Game(world, loadRun(world))
// Leave a restored survivor safe until the first movement, attack, or interaction.
let resuming = game.state.started && !game.dead
if (resuming) game.state.started = false
const view = new View($('#world'), world)
const hud = new Hud(game, view)
const effects = new Effects(game, view)
const panels = new Panels(game, hud)
const audio = new AudioEngine()
const story = new StoryPlayer(
  audio,
  (chapter, replay) => {
    input.clear()
    if (!replay && chapter === 'prologue') {
      game.state.prologueSeen = true
      save()
      if (!matchMedia('(prefers-reduced-motion: reduce)').matches) {
        document.body.animate([{ opacity: 0.14 }, { opacity: 1 }], { duration: 550, easing: 'ease-out' })
      }
    }
    requested = true
  },
  toggleSound,
  toggleLanguage,
  () => game.state,
  (answer) => {
    if (!game.state.won) return
    game.state.reply = answer
    save()
  },
)
const input = new Input(view, game, {
  gesture: () => audio.start(),
  command,
  paused: () => story.active || !!panels.page || !view.ready,
  blur: () => {
    if (!story.active && !panels.page && game.state.started) {
      panels.show('pause')
      save()
    }
  },
})
let time = 0,
  ambient = 0,
  last = 0,
  waiting = true,
  requested = false,
  saveError = false
function save(manual = false) {
  if (!storeRun(game.state)) {
    if (!saveError || manual) hud.notice('浏览器无法保存进度，请允许本地存储', true)
    saveError = true
  } else if (manual) hud.saved()
}
function toggleLanguage() {
  switchLanguage()
  hud.refreshLanguage()
  hud.soundIcon(!audio.muted)
  panels.render()
  requested = true
}
function toggleSound() {
  audio.toggle()
  panels.muted = audio.muted
  hud.soundIcon(!audio.muted)
  panels.render()
}
function command(raw: string) {
  if (story.active) return
  const [id, arg] = raw.split(':')
  const prev = panels.page
  if (game.dead && !['close', 'escape', 'restart', 'confirm', 'language', 'memory'].includes(id)) return
  if (prev === 'restart' && !['close', 'escape', 'confirm'].includes(id)) return
  switch (id) {
    case 'confirm':
      if (prev !== 'restart') return
      game.restart()
      resuming = false
      panels.reset()
      effects.reset()
      input.clear()
      view.reset()
      time = ambient = 0
      save()
      story.show()
      break
    case 'escape':
    case 'pause':
      if (prev) panels.hide()
      else panels.show('pause')
      break
    case 'close':
      panels.hide()
      break
    case 'enter':
      if (prev === 'fish') panels.do('reel')
      else if (prev === 'loot') panels.do('take', arg)
      else if (prev === 'pause') panels.hide()
      break
    case 'interact':
      if (prev === 'fish') panels.do('reel')
      else if (prev === 'loot') panels.do('take', arg)
      else if (!prev) game.interact()
      break
    case 'save':
      save(true)
      break
    case 'language':
      toggleLanguage()
      break
    case 'sound':
      toggleSound()
      break
    case 'memory': {
      const chapter = unlocked(game.state).find((name) => name === arg)
      if (chapter && (prev === 'journal' || prev === 'dead')) story.show(chapter, true)
      break
    }
    case 'prologue':
      story.show('prologue', true)
      break
    case 'ending':
      if (game.state.won) story.show('ending', true)
      break
    case 'crouch':
      if (!prev) {
        input.cancelSprint()
        game.toggleCrouch()
      }
      break
    case 'use':
      if (!prev || prev === 'bag') panels.do(id, arg)
      break
    case 'dog':
    case 'character':
    case 'bag':
    case 'craft':
    case 'map':
    case 'journal':
    case 'help':
    case 'restart':
      panels.switch(id as Page)
      break
    default:
      panels.do(id, arg)
  }
  if (panels.page) input.clear()
  if (prev !== panels.page) audio.play('click')
  events()
  requested = true
}
function events() {
  for (const e of game.events.splice(0)) {
    switch (e.type) {
      case 'scene':
        input.clear()
        story.show(e.chapter)
        break
      case 'notice':
        hud.notice(e.text, e.negative, e.icon)
        break
      case 'perform':
        view.perform(e.name, time, game.p, e.target)
        break
      case 'consume':
        view.gesture(e.name, time)
        audio.play(e.name)
        break
      case 'sound':
        audio.play(e.name, e.pan)
        break
      case 'damage':
        effects.hit(e.point, e.value, e.hero)
        break
      case 'dog':
      case 'keeper':
      case 'fish':
      case 'sleep':
      case 'loot':
      case 'gate':
      case 'radio':
        panels.show(e.type, e.site)
        input.clear()
        break
      case 'dead':
      case 'success':
        if (e.type === 'dead') panels.farewell()
        else panels.show(e.type)
        input.clear()
        save()
        if (e.type === 'success' && !game.dead) story.show('ending')
        break
      case 'save':
        save()
        break
    }
  }
}
function frame(now: number) {
  const elapsed = last ? Math.max(0.001, (now - last) / 1000) : 0.016
  const dt = Math.min(0.12, elapsed)
  story.update(Math.min(0.25, elapsed))
  if (!story.active) panels.update(dt)
  const playing = !story.active && !panels.page
  if (resuming && !waiting && !story.active) {
    resuming = false
    hud.notice('进度已恢复，移动或攻击继续生存')
  }
  if (playing || requested || waiting || !view.ready) {
    if (playing && view.ready) {
      time += dt
      game.tick(dt, input.read())
      events()
    }
    if (!story.active && (ambient -= dt) < 0) {
      audio.weather(game.rain, game.night, time)
      ambient = 1
    }
    view.update(game, dt, time)
    if (waiting && view.ready) {
      waiting = false
      document.getElementById('loading')?.remove()
    }
    effects.draw(dt)
    hud.update(dt)
    requested = false
  }
  last = now
  requestAnimationFrame(frame)
}
window.addEventListener('resize', () => {
  view.resize()
  effects.resize()
  hud.map.draw()
  requested = true
})
window.addEventListener('pagehide', () => save())
document.addEventListener('visibilitychange', () => {
  if (document.hidden) {
    input.clear()
    if (!story.active && !panels.page && game.state.started) panels.show('pause')
    save()
  }
  audio.suspend(document.hidden)
  last = 0
})
panels.muted = audio.muted
hud.soundIcon(!audio.muted)
if (game.dead) panels.show('dead')
// A shared link can play the opening over an existing save. Consume the
// request once so an ordinary refresh still resumes the same survivor.
const url = new URL(location.href)
const watch = url.searchParams.get('story') === 'prologue'
if (watch && url.protocol !== 'file:') {
  url.searchParams.delete('story')
  history.replaceState(history.state, '', url)
}
if (!game.dead && !game.state.prologueSeen) story.show()
else if (watch) story.show('prologue', true)
if (import.meta.env.DEV && location.search.includes('inspect'))
  Object.assign(window, { game, view, hud, panels, input, command, story })
requested = true
frame(performance.now())
