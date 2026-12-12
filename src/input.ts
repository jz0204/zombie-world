import { angleTo, clamp, turn, type Point } from './game/math'
import type { Controls } from './game/state'
import { slots } from './game/items'
import { VIEW_ANGLE } from './game/world'
import { $ } from './ui/hud'
import type { View } from './render/view'
import type { Game } from './game/simulation'

interface InputActions {
  command: (a: string) => void
  gesture: () => void
  paused: () => boolean
  blur: () => void
}
const commands: Record<string, string> = {
  Tab: 'bag',
  KeyB: 'bag',
  KeyK: 'craft',
  KeyM: 'map',
  KeyJ: 'journal',
  KeyV: 'character',
  KeyG: 'dog',
  KeyH: 'help',
  Escape: 'escape',
  Enter: 'enter',
  KeyE: 'interact',
  KeyC: 'crouch',
  KeyF: 'use:light',
  KeyP: 'pause',
}
const movement = [
  'KeyW',
  'KeyA',
  'KeyS',
  'KeyD',
  'ArrowUp',
  'ArrowDown',
  'ArrowLeft',
  'ArrowRight',
  'Space',
  'ShiftLeft',
  'ShiftRight',
]
export class Input {
  private fingers = new Map<number, PointerEvent>()
  private held = new Set<string>()
  private mouse?: { x: number; y: number }
  private attack = false
  private tapped = false
  private autoTap = false
  private stick: Point = { x: 0, z: 0 }
  private isRunning = false
  private sprintTouch = false
  private lastClick = 0
  constructor(
    private view: View,
    private game: Game,
    actions: InputActions,
  ) {
    const { command, gesture, paused } = actions
    const canvas = $('#world')
    document.addEventListener('keydown', (e) => {
      if (e.ctrlKey || e.altKey || e.metaKey) return
      gesture()
      const hot = /^Digit[1-5]$/.test(e.code) ? 'use:' + slots[Number(e.code.slice(-1)) - 1] : null
      const cmd = hot || commands[e.code]
      if (!cmd && !movement.includes(e.code)) return
      if (paused() && e.code === 'Enter' && document.activeElement?.matches('button')) return
      e.preventDefault()
      if (e.repeat) return
      if (e.code === 'Space' && paused() && document.querySelector('.panel-fish')) command('reel')
      else if (cmd) command(cmd)
      else if (!paused()) {
        if (e.code === 'Space') this.autoTap = true
        this.held.add(e.code)
      }
    })
    document.addEventListener('keyup', (e) => {
      this.held.delete(e.code)
    })
    window.addEventListener('blur', () => {
      this.clear()
      actions.blur()
    })
    document.addEventListener('pointerdown', gesture, { capture: true })
    document.addEventListener('click', (e) => {
      const target = (e.target as HTMLElement).closest<HTMLElement>('button[data-action]')
      if (target && !target.hasAttribute('disabled')) {
        target.blur()
        command(target.dataset.action!)
      } else if (e.target === $('#overlay')) command('close')
    })
    canvas.oncontextmenu = (e) => e.preventDefault()
    const span = () => {
      const [a, b] = this.fingers.values()
      return Math.max(24, Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY))
    }
    canvas.onpointermove = (e) => {
      if (!paused() && this.fingers.has(e.pointerId)) {
        const before = this.fingers.size === 2 ? span() : 0
        this.fingers.set(e.pointerId, e)
        if (before) this.view.zoom(Math.log(before / span()) * 11)
      }
      if (!paused() && e.pointerType === 'mouse' && (e.movementX || e.movementY))
        this.mouse = { x: e.clientX, y: e.clientY }
    }
    canvas.onpointerdown = (e) => {
      if (paused()) return
      if (e.button === 2) {
        command('interact')
        return
      }
      if (e.pointerType === 'touch') {
        this.fingers.set(e.pointerId, e)
        canvas.setPointerCapture(e.pointerId)
        return
      }
      if (e.button !== 0) return
      this.mouse = { x: e.clientX, y: e.clientY }
      this.lastClick = performance.now()
      this.attack = true
      this.tapped = true
      canvas.setPointerCapture(e.pointerId)
    }
    canvas.onlostpointercapture =
      canvas.onpointercancel =
      canvas.onpointerup =
        (e) => {
          if (e.pointerType === 'touch') this.fingers.delete(e.pointerId)
          else this.attack = false
        }
    canvas.onwheel = (e) => {
      if (!paused()) {
        e.preventDefault()
        this.view.zoom(Math.sign(e.deltaY) * 1.32)
      }
    }
    this.touch()
  }
  private touch() {
    const joy = $('#joystick'),
      knob = $('#joystick div')
    let pointer = -1
    const steer = (e: PointerEvent) => {
      const b = joy.getBoundingClientRect()
      const x = e.clientX - b.left - b.width / 2,
        z = e.clientY - b.top - b.height / 2
      const len = Math.hypot(x, z),
        mag = len > 0.085 * b.width ? clamp(len / (b.width * 0.33)) : 0
      const f = mag / Math.max(len, 0.001)
      this.stick = { x: x * f, z: z * f }
      this.isRunning = len > b.width * 0.53
      knob.style.transform = `translate(${x * f * 31}px,${z * f * 31}px)`
    }
    joy.onpointerdown = (e) => {
      if (pointer >= 0) return
      pointer = e.pointerId
      joy.setPointerCapture(e.pointerId)
      steer(e)
    }
    joy.onpointermove = (e) => {
      if (e.pointerId === pointer) steer(e)
    }
    joy.onlostpointercapture = () => {
      pointer = -1
      this.stick = { x: 0, z: 0 }
      knob.style.transform = ''
      this.isRunning = false
    }
    const attack = $('#touch-attack')
    attack.onpointerdown = (e) => {
      attack.setPointerCapture(e.pointerId)
      this.held.add('Space')
      this.autoTap = true
    }
    attack.onlostpointercapture = () => this.held.delete('Space')
    const sprint = $('#touch-sprint')
    sprint.onpointerdown = () => {
      this.sprintTouch = !this.sprintTouch
      sprint.classList.toggle('active', this.sprintTouch)
      if (this.sprintTouch) this.game.p.crouch = false
    }
  }
  cancelSprint() {
    this.isRunning = false
    this.sprintTouch = false
    this.held.delete('ShiftLeft')
    this.held.delete('ShiftRight')
    $('#touch-sprint').classList.remove('active')
  }
  clear() {
    this.attack = false
    this.tapped = false
    this.autoTap = false
    this.mouse = undefined
    this.held.clear()
    this.fingers.clear()
    this.stick = { x: 0, z: 0 }
    this.cancelSprint()
    $('#joystick div').style.transform = ''
  }
  read(): Controls {
    const down = (a: string, b: string) => Number(this.held.has(a) || this.held.has(b))
    const right = down('KeyD', 'ArrowRight') - down('KeyA', 'ArrowLeft') + this.stick.x
    const along = down('KeyS', 'ArrowDown') - down('KeyW', 'ArrowUp') + this.stick.z
    const swing = this.attack || this.tapped,
      auto = this.held.has('Space') || this.autoTap
    this.tapped = false
    this.autoTap = false
    const aim =
      this.mouse && (swing || performance.now() - this.lastClick < 880 || (!right && !along))
        ? angleTo(this.game.p, this.view.scenePoint(this.mouse.x, this.mouse.y, 1))
        : undefined
    return {
      ...turn(right, along, VIEW_ANGLE),
      sprint:
        this.held.has('ShiftLeft') ||
        this.held.has('ShiftRight') ||
        this.sprintTouch ||
        (this.isRunning && !this.game.p.crouch),
      auto,
      aim,
      swing,
    }
  }
}
