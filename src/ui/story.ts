import { language, languageButton, tr } from './language'
import './story.css'
import type { AudioEngine } from '../audio'
import { knock, sendPulse, type Pulse } from '../game/story'
import { icon } from './icons'

const prologue = [
  {
    image: 'valley',
    place: '松溪镇',
    lines: ['松溪镇失联的第三十天，我回到了镇口。', '沉默了一路的收音机，忽然响了。'],
    seconds: 0,
  },
  {
    image: 'radio',
    place: '车载电台　·　88.6 MHz',
    lines: ['两短，一长。', '隔了几秒，又是两短一长。'],
    seconds: 6.4,
  },
  {
    image: 'home',
    place: '二十年前　·　家门口',
    lines: ['小时候，我放学回来总这样敲门。', '妹妹小满非得在门里也敲一遍，才肯放我进去。'],
    seconds: 7.5,
  },
  {
    image: 'market',
    place: '小满　·　循环广播',
    lines: ['“哥，我在咱家便利店门口给你留了部对讲机。', '还是那个绿箱子。你要是回来了，叫我一声。”'],
    seconds: 8.5,
  },
] as const

const ending = [
  {
    image: 'key',
    place: '北岭广播站　·　信道接通',
    lines: ['电台那头只有风声。', '我把手放上电键。该敲门了。'],
    seconds: 0,
  },
  {
    image: 'reply',
    place: '小满　·　海峡对岸',
    lines: ['听筒里也响起两短一长。然后，她笑了。', '“哥，你怎么又忘带钥匙了？”'],
    seconds: 0,
  },
] as const
const chapters = { prologue, ending }
type Chapter = keyof typeof chapters

// A native modal keeps focus and pointer input out of the world underneath.
// Only the story clock advances while it is open. Replay leaves the previous
// game panel mounted and returns to it, even during a timed defence.
export class StoryPlayer {
  private screen = document.createElement('dialog')
  private reduced = matchMedia('(prefers-reduced-motion: reduce)')
  private step = 0
  private elapsed = 0
  private automatic = true
  private progress?: HTMLElement
  private replay = false
  private chapter: Chapter = 'prologue'
  private sent = 0
  private get scene() {
    return chapters[this.chapter][this.step]
  }

  constructor(
    private audio: AudioEngine,
    private onClose: (chapter: Chapter, replay: boolean) => void,
    private onSound: () => void,
    private onLanguage: () => void,
  ) {
    const dialog = this.screen
    dialog.id = 'story'
    dialog.setAttribute('aria-label', tr('余烬 · 松溪镇序章'))
    document.body.append(dialog)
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
        case 'next':
          this.go(this.step + 1)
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
          this.audio.cue(this.scene.image)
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
            this.go(this.step + 1)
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
    this.automatic = !this.reduced.matches
    this.render()
    this.screen.showModal()
    this.find('.story-body').focus({ preventScroll: true })
  }
  private render() {
    const { chapter, replay } = this
    const finale = chapter === 'ending'
    this.screen.classList.toggle('finale', finale)
    this.screen.setAttribute('aria-label', finale ? tr('终章 · 回音') : tr('序章 · 两短一长'))
    this.screen.innerHTML = `
      <div class="story-stills" aria-hidden="true">${chapters[chapter].map(({ image }) => `<div class="shot-${image}"></div>`).join('')}</div>
      <div class="story-shade"></div>
      <div class="story-dust" aria-hidden="true">${Array.from(
        { length: 30 },
        () =>
          `<i style="left:${Math.random() * 100}%;top:${Math.random() * 100}%;animation-delay:-${Math.random() * 15}s;animation-duration:${7 + Math.random() * 8}s"></i>`,
      ).join('')}</div>
      <div class="story-tools">
        <button data-story="language">${languageButton()}</button>
        <button data-story="auto"></button>
        <button data-story="sound"></button>
        <button data-story="skip" class="story-exit">${replay ? tr('返回') : finale ? tr('跳过终章') : tr('跳过序章')}${icon('skip', 18)}</button>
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
          <button class="story-skip" data-story="skip">${replay ? tr('返回') : tr('跳过序章')}${icon('skip', 20)}</button>
        </div>
      </section>
      <div class="story-track" aria-hidden="true">${prologue
        .slice(1)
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
    this.autoButton()
  }
  private autoButton() {
    const button = this.find('[data-story="auto"]')
    button.innerHTML = icon(this.automatic ? 'pause' : 'play', 16)
    button.ariaLabel = button.title = this.automatic ? tr('暂停自动播放') : tr('自动播放')
  }
  private pulse(pulse: Pulse) {
    if (this.scene.image !== 'key' || this.sent === knock.length) return
    this.audio.transmission(pulse)
    this.sent = sendPulse(this.sent, pulse)
    this.elapsed = 0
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
  private go(index: number) {
    if (index < 0) return
    if (index >= chapters[this.chapter].length) return this.finish()
    this.elapsed = 0
    this.step = index
    const { image, place, lines } = this.scene
    const isTitle = image === 'valley'
    this.screen.classList.toggle('cover', isTitle)
    this.screen.classList.toggle('sending', image === 'key')
    this.sent = 0
    if (image === 'key') this.showPulses()
    this.screen
      .querySelectorAll('.story-stills div')
      .forEach((art, i) => art.classList.toggle('visible', index === i))
    this.screen.querySelectorAll<HTMLElement>('.story-track b').forEach((bar, i) => {
      bar.style.transform = `scaleX(${i < index - 1 ? 1 : 0})`
      if (i === index - 1) this.progress = bar
    })
    const code = `<span class="story-code" aria-label="${tr('两短一长')}"><i></i><i></i><i></i></span>`
    const hasCode = image === 'radio' || image === 'home' || image === 'reply'
    this.find('.story-copy').innerHTML = `<div>
      ${!isTitle ? `<h2>${icon(image === 'home' ? 'home' : 'tower', 20)}${tr(place)}${hasCode ? code : ''}</h2>` : ''}
      <p>${lines.map(tr).join(language === 'en' ? ' <br>' : '<br>')}</p></div>`
    const next = this.find('[data-story="next"]')
    let label = tr('继续')
    if (isTitle) label = tr('开始旅程')
    if (image === 'market') label = this.replay ? tr('返回') : tr('进入松溪镇')
    if (image === 'reply' && this.replay) label = tr('返回日志')
    next.innerHTML = label + icon('arrow', 22)
    this.autoButton()
    this.audio.cue(image)
    if (
      this.active &&
      document.activeElement instanceof HTMLButtonElement &&
      !document.activeElement.offsetHeight
    )
      this.find('.story-body').focus({ preventScroll: true })
  }
  update(dt: number) {
    if (!this.active || document.hidden) return
    if (this.sent === knock.length) {
      // Let the last long pulse ring before the answering station comes in.
      if ((this.elapsed += dt) >= 0.95) this.go(1)
      return
    }
    if (!this.scene.seconds || !this.automatic) return
    this.elapsed += dt
    const fraction = this.elapsed / this.scene.seconds
    if (fraction >= 1) this.go(this.step + 1)
    else this.progress!.style.transform = `scaleX(${fraction})`
  }
  private finish() {
    if (!this.active) return
    this.audio.stopScore()
    this.screen.close()
    this.screen.replaceChildren()
    this.progress = undefined
    this.onClose(this.chapter, this.replay)
  }
}
