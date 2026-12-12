import { format, language, tr, message } from './language'
import { clamp, distance, type Point } from '../game/math'
import { count, items, slots } from '../game/items'
import { MAX_AXE, clockText } from '../game/state'
import { type Game, SIGNAL_TIME } from '../game/simulation'
import { district } from '../game/world'
import type { View } from '../render/view'
import { icon, sprite, type Icon } from './icons'
import { GameMap } from './map'

export const $ = <T extends HTMLElement = HTMLElement>(s: string) => document.querySelector<T>(s)!
export const keycap = (key: string) => `<kbd>${key}</kbd>`
const vitalData = [
  ['hp', 'heart', '生命', '#ed5347'],
  ['energy', 'energy', '体力', '#8fcb69'],
  ['food', 'food', '饱食度', '#ffac40'],
  ['water', 'water', '水分', '#65c5ee'],
] as const
export const tabs = [
  ['bag', '背包', 'B'],
  ['craft', '制作', 'K'],
  ['map', '地图', 'M'],
  ['journal', '日志', 'J'],
  ['character', '人物', 'V'],
] as const
const statusHtml = vitalData
  .map(
    ([key, symbol, name, color]) =>
      `<div class="vital" style="--stat:${color}" aria-label="${name}" title="${name}">${icon(symbol)}<span class="bar"><i id="${key}"></i></span><b id="n-${key}"></b></div>`,
  )
  .join('')
const hotbar = slots
  .map(
    (
      id,
      i,
    ) => `<button data-action="use:${id}" aria-label="${items[id].name}" data-tip="${items[id].name}" class="slot" id="slot-${id}">
  ${sprite(items[id].icon)}<span class="slot-num">${i + 1}</span><b></b>${i === 0 ? '<i id="durability"></i>' : ''}</button>`,
  )
  .join('')
const actions = tabs
  .slice(0, 3)
  .map(
    ([symbol, name, key]) =>
      `<button class="command" data-action="${symbol}" data-tip="${name}" aria-label="${name}">${icon(symbol, 28)}${keycap(key)}</button>`,
  )
  .join('')
function toggle(el: HTMLElement, on: boolean) {
  if (el.hidden === on) el.hidden = !on
}
function label(el: HTMLElement, text: string) {
  if (el.textContent !== text) el.textContent = text
}
function button(action: string, symbol: Icon, name: string) {
  return `<button data-action="${action}" aria-label="${name}" data-tip="${name}">${icon(symbol, 23)}</button>`
}
export class Hud {
  map: GameMap
  private status: string = ''
  private beat = 0
  private portraitTouch = matchMedia('(pointer: coarse) and (max-width: 630px) and (min-height: 581px)')
  private clock = ''
  private title = ''
  private root: HTMLElement
  private labels: (() => void)[] = []
  constructor(
    private game: Game,
    private view: View,
  ) {
    this.root = $('#ui')
    this.root.innerHTML = `

    <div id="corners"></div>
    <canvas id="effects"></canvas>
    <div id="hurt"></div>
    <main id="hud">
      <div id="topLeft">
        <button class="health-box" aria-label="人物与生存专长" title="人物与生存专长 (V)" data-action="character">
          <span class="portrait">${sprite(0)}</span><b id="unspent" hidden></b><span class="vitals">${statusHtml}</span>
        </button>
        <button class="objective" data-action="journal" aria-label="查看生存目标">
          <span>${icon('task', 18)}<b id="taskTitle"></b></span><span id="taskDesc"></span>
          <span id="signal" hidden><i></i></span>
        </button>
        <div id="conditions"></div>
      </div>
      <div class="clock">
        <i id="weather"></i><b id="time"></b><i class="rule"></i><span id="day"></span>
      </div>
      <div id="topRight">
        <div class="system">${button('sound', 'sound', '声音')}${button('pause', 'pause', '暂停')}<button id="dog-toggle" data-action="dog" data-tip="麦穗 (G)" aria-label="生存同伴麦穗" hidden>${icon('paw', 23)}</button></div>
        <button class="radar" data-action="map" aria-label="打开区域地图">
          <canvas id="minimap" width="360" height="360"></canvas><b class="north">N</b>
          <span class="place">${icon('pin', 15)}<b id="location"></b></span>
        </button>
      </div>
      <div id="questPin" class="beacon"><i></i><span></span></div>
      <div id="dogPin" class="beacon" hidden>${icon('paw', 18)}<span></span></div>
      <div id="manualPin" class="beacon"><i></i><span></span></div>
      <button id="interact" data-action="interact" hidden></button>
      <button class="keys" data-action="help" aria-label="操作指南">
        <span>${keycap('W A S D')}移动</span>
        <span>${keycap('Shift')}奔跑</span>
        <span>${keycap('E')}互动</span>
        <span>${icon('mouse', 19)}攻击</span>
        <span>${keycap('H')}指南</span>
      </button>
      <div class="belt">${hotbar}</div><div class="commands">${actions}</div>
      <div class="touch" id="joystick"><div></div></div>
      <div class="touch touchBtns">
        <button id="touch-sprint" aria-label="奔跑">${icon('sprint', 26)}</button>
        <button data-action="crouch" aria-label="潜行">${icon('stealth', 23)}</button>
        <button id="touch-attack" aria-label="攻击">${icon('attack', 37)}</button>
        <button data-action="interact" aria-label="互动">${icon('hand', 28)}</button>
      </div>
    </main>
    <div id="overlay" hidden></div>
    <div id="notices" aria-live="polite"></div>
    <div id="saved" hidden>${icon('save', 16)} 已存档</div>`
    // Bind the static labels once. Preserve the canvas elements and their
    // pointer handlers during a language change.
    for (const el of this.root.querySelectorAll('[aria-label], [title], [data-tip]')) {
      for (const attr of ['aria-label', 'title', 'data-tip']) {
        const original = el.getAttribute(attr)
        if (original) this.labels.push(() => el.setAttribute(attr, tr(original)))
      }
    }
    for (const el of this.root.querySelectorAll('.keys span, #saved')) {
      const text = el.lastChild!
      const original = text.textContent!.trim()
      this.labels.push(() => (text.textContent = tr(original)))
    }
    this.map = new GameMap(game, $('#minimap'))
    this.refreshLanguage()
  }
  refreshLanguage() {
    for (const set of this.labels) set()
    this.clock = this.title = this.status = ''
    $('#conditions').replaceChildren()
    $('#notices').replaceChildren()
    this.update(0)
  }
  notice(text: string, negative = false, n?: number) {
    const list = $('#notices')
    const el = document.createElement('div')
    el.className = negative ? 'negative' : ''
    if (n) el.innerHTML = sprite(n)
    el.append(message(text))
    list.append(el)
    if (list.children.length > 4) list.firstElementChild?.remove()
    setTimeout(() => el.remove(), 2850)
  }
  private saveTimer = 0
  saved() {
    const tag = $('#saved')
    tag.hidden = false
    clearTimeout(this.saveTimer)
    this.saveTimer = window.setTimeout(() => (tag.hidden = true), 1550)
  }
  soundIcon(on: boolean) {
    const el = $('.system button')
    el.innerHTML = icon(on ? 'sound' : 'mute', 22)
    el.dataset.tip = on ? tr('静音') : tr('开启声音')
  }
  private marker(el: HTMLElement, p: Point | undefined, height: number) {
    const has = !!p
    toggle(el, has)
    if (!p) return
    const d = distance(this.game.p, p)
    const raw = this.view.screen(p, height)
    const w = innerWidth / 2,
      h = innerHeight / 2,
      dx = raw.x - w,
      dy = raw.y - h
    // Use the visible central ellipse for distant waypoints, leaving the corners to the HUD.
    // On phones the clock and action buttons sit underneath the vitals,
    // leaving a narrower band for the beacon *and* its distance label.
    const touch = this.portraitTouch.matches
    const rx = w - Math.min(57, w * 0.15),
      ry = h - (touch ? Math.min(dy < 0 ? 225 : 233, h * 0.7) : Math.min(dy < 0 ? 118 : 141, h * 0.48))
    const t = 1 / Math.max(1, Math.hypot(dx / rx, dy / ry))
    el.style.transform = `translate3d(${w + dx * t}px,${h + dy * t}px,0)`
    const edge = t < 0.999
    el.classList.toggle('offscreen', edge)
    el.style.setProperty('--dir', Math.atan2(dy, dx) + 'rad')
    label(el.lastElementChild as HTMLElement, edge || d > 12 ? Math.round(d) + ' m' : '')
  }
  update(dt: number) {
    const { p, state: s, objective: q, closest: site } = this.game
    this.beat -= dt
    if (this.beat <= 0) {
      this.map.radar()
      const points = this.game.availablePoints
      toggle($('#unspent'), points > 0)
      label($('#unspent'), '+' + points)
      this.beat = 0.094
    }
    for (const [key] of vitalData) {
      const n = clamp(Math.ceil(p[key]), 0, 100)
      const bar = $('#' + key)
      if (bar.dataset.n !== String(n)) {
        bar.dataset.n = String(n)
        bar.style.width = n + '%'
        bar.parentElement!.classList.toggle('low', n < 19)
        label($('#n-' + key), String(n))
      }
    }
    const weather = this.game.rain ? 'rain' : this.game.night ? 'moon' : 'sun'
    const t = clockText(s.clock)
    if (this.clock !== t + weather) {
      this.clock = t + weather
      $('#weather').innerHTML = icon(weather, 25)
      label($('#time'), t)
      label($('#day'), format('第 {0} 天', this.game.day))
    }
    label($('#location'), tr(district(p)))
    label($('#taskTitle'), tr(q.title))
    label($('#taskDesc'), message(q.desc))
    const signal = $('#signal')
    toggle(signal, s.active)
    if (s.active) {
      signal.classList.toggle('outside', !this.game.inRange)
      signal.style.setProperty('--progress', (100 * s.signal) / SIGNAL_TIME + '%')
    }
    const overlap = q.target && q.target.id === s.dog.goal?.site
    this.marker($('#questPin'), q.target?.id === site?.id || overlap ? undefined : q.where, 2.04)
    this.marker($('#manualPin'), s.mark, 1.16)
    toggle($('#dog-toggle'), s.dog.mode !== 'stray')
    const dogGoal = s.dog.goal && this.game.site(s.dog.goal.site)
    const dogNear =
      s.dog.mode === 'stray' &&
      distance(s.dog, p) < 10.8 &&
      site?.kind !== 'dog' &&
      (!s.mark || distance(s.mark, s.dog) > 1.6)
    const dogTarget = dogGoal && dogGoal.id !== site?.id ? dogGoal : dogNear ? s.dog : undefined
    this.marker($('#dogPin'), dogTarget, dogGoal?.height ?? 1.74)
    const action = $('#interact')
    toggle(action, !!site)
    const growing = site?.kind === 'gather' && !!this.game.renewIn(site)
    const current = (site?.id || '') + (growing ? '-wait' : '')
    if (site && this.title !== current) {
      const verb = {
        loot: '搜寻',
        bed: '休息 · ',
        camp: '烹饪、建设或休息 · ',
        fish: '垂钓 · ',
        keeper: '交谈 · ',
        dog: '结伴 · ',
        gate: '查看',
        well: '使用',
        tower: '使用',
        gather: growing ? '生长中 · ' : '采集',
      }[site.kind]
      action.innerHTML =
        keycap('E') + (language === 'en' ? tr(verb.trim()) + ' ' + tr(site.label) : verb + site.label)
    }
    this.title = current
    const status = [
      p.crouch ? '潜行' : '',
      this.game.fedMinutes ? tr('饱腹') + ' ' + this.game.fedMinutes + ' ' + tr('分') : '',
      p.bleed ? '流血' : '',
      p.food < 20 ? '饥饿' : '',
      p.water < 20 ? '口渴' : '',
      p.light ? '手电筒' : '',
      p.energy < 9 ? '疲惫' : '',
    ]
      .filter(Boolean)
      .join('|')
    if (this.status !== status) {
      this.status = status
      $('#conditions').innerHTML = status
        .split('|')
        .filter(Boolean)
        .map(
          (i) =>
            `<span class="${['潜行', '手电筒'].includes(i) || i.startsWith(tr('饱腹')) ? 'active' : ''}">${tr(i)}</span>`,
        )
        .join('')
    }
    for (const id of slots) {
      const slot = $('#slot-' + id),
        num = count(p.bag, id)
      slot.classList.toggle('selected', id === 'axe' ? p.armed : id === 'light' ? p.light : false)
      slot.classList.toggle('empty', !num)
      if (id === 'axe') $('#durability').style.width = (p.durability / MAX_AXE) * 89 + '%'
      else if (id !== 'light') label(slot.querySelector('b')!, String(num))
    }
    $('#hurt').style.opacity = String(p.hurt * 0.69 + (p.hp <= 25 ? 0.32 : 0))
  }
}
