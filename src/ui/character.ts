import { format, tr } from './language'
import './character.css'
import { jackets, canWear } from '../game/appearance'
import type { Game } from '../game/simulation'
import { abilities, fields, MAX_LEVEL, rank, thresholds, type Ability } from '../game/skills'
import { Actor, rigFor } from '../render/actor'
import { Raster, layer } from '../render/raster'
import { icon, type Icon } from './icons'

const symbols: Record<Ability, Icon> = {
  endurance: 'sprint',
  packing: 'bag',
  stealth: 'stealth',
  medicine: 'heart',
}

function skills(game: Game) {
  const t = game.state.training
  const number = rank(t)
  const points = game.availablePoints
  const start = thresholds[number - 1],
    next = thresholds[number]
  const progress = next ? (t.xp - start) / (next - start) : 1
  const rows = fields
    .map((id) => {
      const { name, effect, step, unit } = abilities[id]
      const level = t.levels[id]
      const done = level === MAX_LEVEL
      const amount = (n: number) => (step > 0 ? '+' : '') + n * step + (unit === ' 点' ? ' ' + tr('点') : unit)
      const label = level ? amount(level) : amount(1)
      return `<button class="ability" data-action="train:${id}" ${!points || done ? 'disabled' : ''} aria-label="${format(done ? '{0}已满级' : '升级{0}，当前 {1} 级', tr(name), level)}">
      <span class="ability-symbol">${icon(symbols[id], 22)}</span>
      <span><b>${tr(name)}<span class="ticks" data-level="${level}"><i></i><i></i></span></b>
      <small>${tr(effect)} <strong>${label}</strong>${level && !done ? ' → ' + amount(level + 1) : ''}</small></span>
      <span class="upgrade">${done ? icon('check', 18) : '＋'}</span></button>`
    })
    .join('')
  return `<section class="training">
    <div class="line"><h2>${tr('生存专长')}</h2><span class="points ${points ? 'unspent' : ''}">${tr('可用点数')} <b>${points}</b></span></div>
    <div class="line xp"><b>${tr('等级')} ${number}</b><i><em style="width:${100 * progress}%"></em></i>
      <span>${next ? `${t.xp} / ${next} XP` : tr('已满级')}</span></div>
    <div class="abilities">${rows}</div>
    <small class="training-hint">${points ? tr('每次升级消耗 1 点，专长在本次生存中一直有效。') : next ? tr('探索新地点、收集线索和扎营都能获得经验。') : tr('你已精通全部生存专长。')}</small>
  </section>`
}

// Use the same mesh and skeleton as the world. This small, transparent viewport
// works with either renderer and never needs a second WebGL context.
export class Character {
  private yaw = -0.51
  private close = false
  private raster?: Raster
  private elapsed = 0
  private frame = 0
  private redraw?: () => void
  private model?: Actor
  html(g: Game) {
    const colors = jackets
      .filter((_, id) => canWear(id, g.state.keeper.returned))
      .map(
        ({ name, color }, id) =>
          `<button data-action="jacket:${id}" style="--dye:#${color.toString(16).padStart(6, '0')}" aria-label="${tr(name)}" title="${tr(name)}" aria-pressed="${id === g.p.jacket}">
        ${id === g.p.jacket ? icon('check', 17) : ''}</button>`,
      )
      .join('')
    return `<div class="character-sheet"><section class="profile">
      <div class="model-studio">
        <canvas aria-label="${tr('幸存者三维模型，左右拖动可旋转')}"></canvas>
        <button class="focus-model" aria-pressed="${this.close}">${icon('aim', 15)}<span>${this.close ? tr('全身') : tr('近看')}</span></button>
        <div class="rotate-model"><button aria-label="${tr('向左旋转')}">${icon('arrow', 17)}</button><span>${tr('拖动旋转')}</span><button aria-label="${tr('向右旋转')}">${icon('arrow', 17)}</button></div>
      </div>
      <div class="wardrobe"><b>${tr('外套')} <span>${tr(jackets[g.p.jacket].name)}</span></b>${colors}</div>
    </section>${skills(g)}</div>`
  }
  attach(g: Game, root: HTMLElement) {
    const canvas = root.querySelector('canvas')!
    const ctx = canvas.getContext('2d')!
    const studio = canvas.parentElement!
    const raster = (this.raster ??= new Raster())
    const actor = (this.model = new Actor(rigFor(-1, g.p.jacket), true))
    const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    let img: ImageData, pixels: ReturnType<typeof layer>
    let dirty = true
    const draw = (this.redraw = () => {
      const scale = Math.min(2, Math.max(window.devicePixelRatio, 1.45))
      const w = Math.round(canvas.clientWidth * scale),
        h = Math.round(canvas.clientHeight * scale)
      if (!w || !h) return
      if (!img || w !== img.width || h !== img.height) {
        canvas.width = w
        canvas.height = h
        img = ctx.createImageData(w, h)
        pixels = layer(w, h, new Uint32Array(img.data.buffer))
        dirty = true
      }
      if (!dirty && still) return
      dirty = false
      actor.pose({
        x: 0,
        z: 0,
        yaw: this.yaw,
        walk: 0,
        stride: 0,
        down: 0,
        swing: 0,
        hurt: 0,
        bag: g.bag,
        light: g.p.light,
        bleed: g.p.bleed,
        hp: g.p.hp,
        energy: g.p.energy,
        time: still ? 0 : this.elapsed,
      })
      const zoom = this.close ? Math.min(w / 0.82, h / 0.97) : Math.min(w / 1.37, h / 2.56)
      raster.portrait(actor.root, pixels, zoom, this.close ? 1.839 : 1.136)
      ctx.putImageData(img, 0, 0)
    })
    const rotate = (delta: number) => {
      this.yaw += delta
      dirty = true
      this.frame = 1
    }
    let x = 0
    canvas.onpointerdown = (e) => {
      if (!e.isPrimary) return
      canvas.setPointerCapture(e.pointerId)
      x = e.clientX
    }
    canvas.onpointermove = (e) => {
      if (!e.isPrimary || !canvas.hasPointerCapture(e.pointerId)) return
      rotate(((e.clientX - x) * Math.PI * 1.6) / canvas.clientWidth)
      x = e.clientX
    }
    studio.querySelectorAll<HTMLButtonElement>('.rotate-model button').forEach((button, i) => {
      button.onclick = () => rotate(((i ? 1 : -1) * Math.PI) / 4)
    })
    const focus = studio.querySelector<HTMLButtonElement>('.focus-model')!
    focus.onclick = () => {
      this.close = !this.close
      focus.setAttribute('aria-pressed', String(this.close))
      focus.querySelector('span')!.textContent = this.close ? tr('全身') : tr('近看')
      studio.classList.toggle('close-up', this.close)
      dirty = true
      draw()
    }
    studio.classList.toggle('close-up', this.close)
    draw()
  }
  update(dt: number) {
    this.elapsed += dt
    this.frame += dt
    if (this.frame < 0.05) return
    this.frame = 0
    this.redraw?.()
  }
  detach() {
    this.model?.dispose()
    this.model = undefined
    this.redraw = undefined
  }
}
