import { language, languageButton, tr } from './language'
import './story.css'
import type { AudioEngine } from '../audio'
import { knock, sendPulse, type Pulse } from '../game/story'
import { icon } from './icons'

import { chapters, dialogue, isSet, replyChoices, type Scene } from '../game/screenplay'
import type { Chapter, Reply } from '../game/story'
import type { Run } from '../game/state'
import { Film } from '../render/cinema/film'

// A native modal keeps focus and pointer input out of the world underneath.
// Only the story clock advances while it is open. Replay leaves the previous
// game panel mounted and returns to it, even during a timed defence.
export class StoryPlayer {
  private screen = document.createElement('dialog')
  private reduced = matchMedia('(prefers-reduced-motion: reduce)')
  private step = 0
  private elapsed = 0
  private film?: Film
  private answer?: Reply
  private wait = 0
  private reducedFrame = false
  private automatic = true
  private progress?: HTMLElement
  private replay = false
  private chapter: Chapter = 'prologue'
  private sent = 0
  private get scene(): Scene {
    return chapters[this.chapter][this.step]
  }

  constructor(
    private audio: AudioEngine,
    private onClose: (chapter: Chapter, replay: boolean) => void,
    private onSound: () => void,
    private onLanguage: () => void,
    private run: () => Run,
    private onAnswer: (answer: Reply) => void,
  ) {
    const dialog = this.screen
    dialog.id = 'story'
    dialog.setAttribute('aria-label', tr('余烬 · 松溪镇序章'))
    document.body.append(dialog)
    document.addEventListener('visibilitychange', () => {
      if (!this.active) return
      if (document.hidden) this.audio.stopScore()
      else this.score()
    })
    dialog.addEventListener('cancel', (event) => {
      event.preventDefault()
      this.finish()
    })
    dialog.onclick = (event) => {
      const button = (event.target as Element).closest('button')
      if (!button) return
      if (event.detail) this.find('.story-body').focus({ preventScroll: true })
      switch (button.dataset.story) {
        case 'language':
          this.onLanguage()
          this.render()
          break
        case 'short':
        case 'long':
          this.pulse(button.dataset.story)
          break
        case 'sorry':
          this.choose('sorry')
          break
        case 'next':
          this.next()
          break
        case 'back':
          this.go(this.step - 1)
          break
        case 'skip':
          this.finish()
          break
        case 'sound':
          this.audio.stopScore()
          this.onSound()
          this.soundButton()
          this.score()
          break
        case 'auto':
          this.toggleAuto()
          break
      }
    }
    window.addEventListener(
      'keydown',
      (e) => {
        if (!this.active || e.altKey || e.ctrlKey || e.metaKey) return
        e.stopPropagation()
        if (e.code === 'Tab') return
        const focused =
          e.target instanceof HTMLButtonElement &&
          e.target.dataset.story !== 'next' &&
          e.target.matches(':focus-visible')
        if (!e.repeat && focused && (e.code === 'Enter' || e.code === 'Space')) return
        e.preventDefault()
        if (e.repeat) return
        this.audio.start()
        if (this.scene.image === 'key' && e.code !== 'Escape') {
          if (e.code === 'Digit1' || e.code === 'Numpad1') this.pulse('short')
          if (e.code === 'Digit2' || e.code === 'Numpad2') this.pulse('long')
          return
        }
        if (this.scene.image === 'reply') {
          if (e.code === 'Digit1' || e.code === 'Numpad1') return this.choose('door')
          if (e.code === 'Digit2' || e.code === 'Numpad2') return this.choose('sorry')
        }
        switch (e.code) {
          case 'Escape':
            this.finish()
            break
          case 'KeyP':
            if (this.scene.seconds) this.toggleAuto()
            break
          case 'ArrowLeft':
            this.go(this.step - 1)
            break
          case 'ArrowRight':
          case 'KeyE':
          case 'Space':
          case 'Enter':
            this.next()
            break
        }
      },
      true,
    )
  }
  get active() {
    return this.screen.open
  }
  private find(selector: string) {
    return this.screen.querySelector<HTMLElement>(selector)!
  }
  show(chapter: Chapter = 'prologue', replay = false) {
    if (this.active) return
    this.replay = replay
    this.chapter = chapter
    this.answer = undefined
    this.automatic = !this.reduced.matches
    this.render()
    this.screen.showModal()
    this.paint()
    this.find('.story-body').focus({ preventScroll: true })
  }
  private render() {
    const { chapter, replay } = this
    const finale = chapter === 'ending'
    const intro = chapter === 'prologue'
    this.screen.classList.toggle('finale', finale)
    this.screen.classList.toggle('interlude', !intro && !finale)
    this.screen.setAttribute(
      'aria-label',
      finale ? tr('终章 · 回音') : intro ? tr('序章 · 两短一长') : tr(chapters[chapter][0].place),
    )
    this.screen.innerHTML = `
      <div class="story-stills" aria-hidden="true">${chapters[chapter].map(({ image }) => `<div class="shot-${image}"></div>`).join('')}</div>
      <div class="story-film" aria-hidden="true">
        <canvas class="film-back"></canvas><canvas class="film-actor"></canvas><canvas class="film-air"></canvas>
      </div>
      <div class="story-shade"></div>
      <div class="story-tools">
        <button data-story="language">${languageButton()}</button>
        <button data-story="auto"></button>
        <button data-story="sound"></button>
        <button data-story="skip" class="story-exit">${replay ? tr('返回') : finale ? tr('跳过终章') : intro ? tr('跳过序章') : tr('跳过片段')}${icon('skip', 18)}</button>
      </div>
      <section class="story-body" tabindex="-1" autofocus>
        <div class="story-logo">
          ${language === 'en' ? '<h1>PINEFALL</h1><div>EMBERS</div>' : '<h1>余烬<span>松溪镇</span></h1><div aria-hidden="true">PINEFALL</div>'}
        </div>
        <div class="story-copy" aria-live="polite" aria-atomic="true"></div>
        ${
          finale
            ? `<div class="story-key">
          <div class="story-phrase">
            <span aria-hidden="true">${knock.map((p) => `<i class="${p}"></i>`).join('')}</span>
            <b role="status"></b>
          </div>
          <div class="pulse-controls">
            <button data-story="short"><kbd>1</kbd>${tr('短音')}</button>
            <button data-story="long"><kbd>2</kbd>${tr('长音')}</button>
          </div>
        </div>`
            : ''
        }
        <div class="story-controls">
          <button data-story="back" aria-label="${tr('上一幕')}" title="${tr('上一幕')}">${icon('arrow', 20)}</button>
          <button data-story="next"></button>
          <button data-story="sorry"><kbd>2</kbd>${tr(replyChoices.sorry)}</button>
          <button class="story-skip" data-story="skip">${replay ? tr('返回') : tr('跳过序章')}${icon('skip', 20)}</button>
        </div>
      </section>
      <div class="story-track" aria-hidden="true">${chapters[chapter]
        .filter((scene) => scene.seconds)
        .map(() => '<i><b></b></i>')
        .join('')}</div>`
    this.soundButton()
    this.go(0)
    if (this.active) this.find('.story-body').focus({ preventScroll: true })
  }
  private soundButton() {
    const button = this.find('[data-story="sound"]')
    button.innerHTML = icon(this.audio.muted ? 'mute' : 'sound', 21)
    button.ariaLabel = button.title = this.audio.muted ? tr('打开声音') : tr('关闭声音')
  }
  private toggleAuto() {
    this.automatic = !this.automatic
    this.reducedFrame = false
    this.autoButton()
    this.score()
    this.paint()
  }
  private autoButton() {
    this.screen.classList.toggle('paused', !this.automatic && !!this.scene.seconds)
    this.screen.classList.toggle('timed', !!this.scene.seconds)
    const button = this.find('[data-story="auto"]')
    button.innerHTML = icon(this.automatic ? 'pause' : 'play', 16)
    button.ariaLabel = button.title = this.automatic ? tr('暂停自动播放') : tr('自动播放')
  }
  private pulse(pulse: Pulse) {
    if (this.scene.image !== 'key' || this.sent === knock.length) return
    this.audio.transmission(pulse)
    this.film?.pulse(this.elapsed, pulse)
    this.sent = sendPulse(this.sent, pulse)
    this.wait = 0
    this.showPulses(!this.sent)
  }
  private showPulses(wrong = false) {
    const sent = this.sent === knock.length
    this.screen
      .querySelectorAll('.story-phrase i')
      .forEach((mark, i) => mark.classList.toggle('lit', i < this.sent))
    const status = this.find('.story-phrase b')
    status.classList.toggle('retry', wrong)
    status.textContent = wrong
      ? tr('再试一次，两短一长')
      : sent
        ? tr('已发出，等待回应…')
        : tr('发出暗号　两短一长')
    this.screen
      .querySelectorAll<HTMLButtonElement>('.pulse-controls button')
      .forEach((button) => (button.disabled = sent))
  }
  private next() {
    if (this.scene.image === 'reply') return this.choose('door')
    this.go(this.step + 1)
  }
  private choose(reply: Reply) {
    if (this.scene.image !== 'reply') return
    this.answer = reply
    if (!this.replay) this.onAnswer(reply)
    this.go(this.step + 1)
  }
  private score() {
    if (this.automatic || !this.scene.seconds || this.reducedFrame)
      this.audio.cue(this.scene.image, this.elapsed)
    else this.audio.stopScore()
  }
  private go(index: number) {
    if (index < 0) return
    if (index >= chapters[this.chapter].length) return this.finish()
    this.elapsed = 0
    this.step = index
    const { image, place } = this.scene
    const lines = dialogue(this.scene, image === 'letter' ? this.run().reply : this.answer)
    this.reducedFrame = this.reduced.matches && !this.automatic
    this.screen.classList.toggle('decision', image === 'reply')
    this.screen.classList.toggle('acted', isSet(image))
    this.screen.classList.toggle('first', index === 0)
    this.screen.classList.toggle('reading', !this.scene.beat || !this.automatic)
    const isTitle = image === 'valley'
    this.screen.classList.toggle('cover', isTitle)
    this.screen.classList.toggle('sending', image === 'key')
    this.sent = 0
    if (image === 'key') this.showPulses()
    this.screen
      .querySelectorAll('.story-stills div')
      .forEach((art, i) => art.classList.toggle('visible', index === i))
    this.screen.querySelectorAll<HTMLElement>('.story-track b').forEach((bar, i) => {
      const ordinal = chapters[this.chapter].slice(0, index).filter((scene) => scene.seconds).length
      bar.style.transform = `scaleX(${i < ordinal ? 1 : 0})`
      if (i === ordinal) this.progress = bar
    })
    const code = `<span class="story-code" aria-label="${tr('两短一长')}"><i></i><i></i><i></i></span>`
    const hasCode = image === 'radio' || image === 'home' || image === 'reply'
    this.find('.story-copy').innerHTML = `<div>
      ${!isTitle ? `<h2>${icon(image === 'home' ? 'home' : 'tower', 20)}${tr(place)}${hasCode ? code : ''}</h2>` : ''}
      <p>${tr(lines[0])}${language === 'en' ? ' ' : ''}<br><span>${tr(lines[1])}</span></p></div>`
    const next = this.find('[data-story="next"]')
    let label = tr('继续')
    if (isTitle) label = tr('开始旅程')
    if (image === 'arrival') label = this.replay ? tr('返回') : tr('进入松溪镇')
    if ((image === 'ridge' || this.screen.classList.contains('interlude')) && this.replay)
      label = tr('返回日志')
    next.innerHTML = image === 'reply' ? `<kbd>1</kbd>${tr(replyChoices.door)}` : label + icon('arrow', 22)
    this.autoButton()
    this.film?.dispose()
    const { player, keeper, dog } = this.run()
    this.film = new Film(image, this.screen, {
      jacket: player.jacket,
      bag: player.bag,
      dog: dog.mode !== 'stray',
      lamps: keeper.lit.length,
    })
    if (this.active) this.paint()
    this.score()
    if (
      this.active &&
      document.activeElement instanceof HTMLButtonElement &&
      !document.activeElement.offsetHeight
    )
      this.find('.story-body').focus({ preventScroll: true })
  }
  private paint() {
    const { image, seconds, beat } = this.scene
    // A reduced-motion viewer gets a representative still with both lines
    // visible immediately. They may still opt into motion with Play.
    const still = this.reducedFrame
    const clock = still && isSet(image) ? seconds * 0.573 : this.elapsed
    this.film?.draw(clock, still)
    this.screen.classList.toggle('reading', !this.automatic || this.elapsed >= beat)
  }
  update(dt: number) {
    if (!this.active || document.hidden) return
    const { seconds } = this.scene
    if (this.automatic || !seconds) this.elapsed += dt
    this.paint()
    if (this.sent === knock.length) {
      if ((this.wait += dt) >= 0.95) this.go(1)
      return
    }
    if (!seconds || !this.automatic) return
    const fraction = this.elapsed / seconds
    if (fraction >= 1) this.go(this.step + 1)
    else this.progress!.style.transform = `scaleX(${fraction})`
  }
  private finish() {
    if (!this.active) return
    this.audio.stopScore()
    this.film?.dispose()
    this.film = undefined
    this.screen.close()
    this.screen.replaceChildren()
    this.progress = undefined
    this.onClose(this.chapter, this.replay)
  }
}
