import type { Sound } from './game/state'
import { knock, type Pulse } from './game/story'
import { soundPref } from './game/save'

// All loops and one-shots are synthesized locally after the first user gesture.
export class AudioEngine {
  private ctx?: AudioContext
  private bus?: GainNode
  private noise?: AudioBuffer
  private rain?: GainNode
  private wind?: GainNode
  private score?: GainNode
  muted = soundPref()
  start() {
    if (this.muted || typeof AudioContext === 'undefined') return
    if (this.ctx) {
      if (this.ctx.state === 'suspended') void this.ctx.resume()
      return
    }
    const c = (this.ctx = new AudioContext())
    this.bus = c.createGain()
    this.bus.gain.value = 0.62
    this.bus.connect(c.destination)
    this.noise = c.createBuffer(1, c.sampleRate * 3, c.sampleRate)
    const data = this.noise.getChannelData(0)
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1
    const loop = (freq: number, amount: number) => {
      const src = c.createBufferSource(),
        flt = c.createBiquadFilter(),
        gain = c.createGain()
      src.buffer = this.noise!
      src.loop = true
      flt.frequency.value = freq
      gain.gain.value = amount
      src.connect(flt)
      flt.connect(gain)
      gain.connect(this.bus!)
      src.start()
      return gain
    }
    this.rain = loop(2600, 0)
    this.wind = loop(360, 0.046)
  }
  toggle() {
    this.muted = !this.muted
    soundPref(this.muted)
    if (!this.muted) this.start()
    this.suspend(false)
    this.play('switch')
  }
  suspend(away: boolean) {
    if (this.bus) this.bus.gain.setTargetAtTime(this.muted || away ? 0 : 0.62, this.ctx!.currentTime, 0.034)
  }
  weather(rain: boolean, night: boolean, seconds: number) {
    if (!this.ctx || this.muted) return
    const t = this.ctx.currentTime
    this.rain!.gain.setTargetAtTime(rain ? 0.104 : 0, t, 1.5)
    this.wind!.gain.setTargetAtTime(0.05 + 0.013 * Math.sin(seconds * 0.64) + (night ? 0.039 : 0), t, 1.6)
    if (night && Math.random() < 0.12) this.tone(1330, 1460, 0.29, 0.018, 'sine')
  }
  private tone(
    freq: number,
    end: number,
    dur: number,
    level: number,
    type: OscillatorType | 'noise',
    delay = 0,
    pan = 0,
    output = this.bus!,
    sustain = false,
  ) {
    const c = this.ctx!,
      t = c.currentTime + delay,
      env = c.createGain(),
      panner = c.createStereoPanner()
    panner.pan.value = pan
    env.gain.setValueAtTime(0.0001, t)
    env.gain.exponentialRampToValueAtTime(level, t + Math.min(0.035, dur * 0.18))
    if (sustain) env.gain.setValueAtTime(level, t + dur - 0.042)
    env.gain.exponentialRampToValueAtTime(0.0001, t + dur)
    env.connect(panner)
    panner.connect(output)
    if (type === 'noise') {
      const src = c.createBufferSource(),
        filter = c.createBiquadFilter()
      src.buffer = this.noise!
      filter.type = 'lowpass'
      filter.frequency.setValueAtTime(freq, t)
      filter.frequency.exponentialRampToValueAtTime(end, t + dur * 0.85)
      src.connect(filter)
      filter.connect(env)
      src.start(t, Math.random())
      src.stop(t + dur)
    } else {
      const osc = c.createOscillator()
      osc.type = type
      osc.frequency.setValueAtTime(freq, t)
      osc.frequency.exponentialRampToValueAtTime(end, t + dur * 0.82)
      osc.connect(env)
      osc.start(t)
      osc.stop(t + dur)
    }
  }
  // Each shot has its own gain so a skip, rewind or mute also silences
  // all the notes scheduled later in that shot, without cutting off game SFX.
  stopScore() {
    if (this.score) {
      this.score.gain.setTargetAtTime(0, this.ctx!.currentTime, 0.025)
      this.score = undefined
    }
  }
  transmission(pulse: Pulse, delay = 0, incoming = false) {
    if (!this.ctx || this.muted || !this.score) return
    const length = pulse === 'short' ? 0.14 : 0.48
    const hz = incoming ? 733 : 587
    this.tone(hz, hz, length, 0.085, 'sine', delay, 0, this.score, true)
    this.tone(3300, 170, 0.08, 0.093, 'noise', delay, -0.12, this.score)
  }
  cue(scene: 'valley' | 'radio' | 'home' | 'market' | 'key' | 'reply') {
    this.stopScore()
    if (!this.ctx || this.muted) return
    const out = (this.score = this.ctx.createGain())
    out.connect(this.bus!)
    const note = (hz: number, at: number, duration: number, level: number, pan: number) => {
      this.tone(hz, hz, duration, level, 'sine', at, pan, out)
      this.tone(hz * 2.004, hz * 2, duration * 0.62, level * 0.26, 'sine', at, pan, out)
      this.tone(hz, hz, duration, level * 0.21, 'sine', at + 0.26, -pan, out)
    }
    const staticBurst = (delay: number, volume: number) =>
      this.tone(3800, 350, 0.85, volume, 'noise', delay, -0.15, out)
    if (scene === 'radio' || scene === 'market' || scene === 'reply') staticBurst(0.02, 0.14)
    if (scene === 'radio' || scene === 'home' || scene === 'reply') {
      // Two short pulses, one long. The same rhythm comes back as
      // the sound of knuckles against the door in the flashback.
      for (const [i, pulse] of knock.entries()) {
        const at = [0.36, 0.66, 1.08][i]
        if (scene !== 'home') {
          this.transmission(pulse, at, true)
        } else {
          const length = pulse === 'short' ? 0.14 : 0.57
          this.tone(191, 128, length + 0.1, 0.21, 'triangle', at, 0.23, out)
          this.tone(1800, 520, 0.09, 0.24, 'noise', at, 0.2, out)
        }
      }
    }
    const notes = {
      valley: [98, 147, 196, 220, 294],
      radio: [73.42, 220, 261.63, 329.63, 293.66],
      home: [87.31, 220, 349.23, 440, 392],
      market: [65.41, 196, 293.66, 329.63, 220],
      key: [73.42, 110, 220, 164.81, 146.83],
      reply: [98, 196, 293.66, 392, 493.88],
    }[scene]
    for (const [i, hz] of notes.entries()) {
      note(hz, [0, 1.58, 2.15, 3.73, 4.52][i], i ? 3.8 : 7.5, i ? 0.068 : 0.108, i % 2 ? 0.32 : -0.32)
    }
  }
  play(sound: Sound, pan = 0) {
    if (!this.ctx || this.muted) return
    const n = (start: number, end: number, time: number, loud: number, delay = 0) =>
      this.tone(start, end, time, loud, 'noise', delay, pan)
    const t = (start: number, end: number, time: number, loud: number, delay = 0) =>
      this.tone(start, end, time, loud, 'triangle', delay, pan)
    switch (sound) {
      case 'step':
        n(650 + Math.random() * 260, 120, 0.183, 0.236)
        t(85, 39, 0.12, 0.074)
        break
      case 'hurt':
        t(177, 39, 0.4, 0.32)
        n(1800, 310, 0.568, 0.43)
        break
      case 'hit':
        n(623, 2994, 0.118, 0.54)
        n(3200, 134, 0.24, 0.69, 0.04)
        t(159, 44, 0.27, 0.48, 0.044)
        break
      case 'swing':
        n(320, 1608, 0.37, 0.45)
        break
      case 'howl':
        this.tone(100, 63, 1.05, 0.079, 'sawtooth', 0, pan)
        n(352, 172, 1.3, 0.193)
        t(153, 91, 0.96, 0.115)
        break
      case 'switch':
      case 'click':
        n(2400, 1164, 0.091, 0.129)
        t(625, 476, 0.067, 0.08)
        break
      case 'loot':
        n(489, 1197, 0.25, 0.28)
        t(155, 79, 0.26, 0.14)
        break
      case 'bag':
        n(2512, 291, 0.257, 0.28)
        t(419, 527, 0.14, 0.117)
        break
      case 'craft':
        t(322, 220, 0.227, 0.131)
        n(2784, 121, 0.272, 0.27, 0.226)
        t(622, 518, 0.231, 0.101, 0.21)
        break
      case 'splash':
        n(370, 2160, 0.21, 0.23)
        n(2905, 237, 0.32, 0.19, 0.08)
        for (let i = 0; i < 5; i++) t(293 + i * 65, 873 + i * 70, 0.118, 0.067, 0.05 * i)
        break
      case 'cook':
        n(620, 2945, 0.23, 0.12)
        n(3500, 1503, 0.84, 0.21, 0.07)
        for (let i = 0; i < 8; i++) n(2900, 284, 0.07, 0.1, 0.08 * i)
        break
      case 'drink':
        for (let i = 0; i < 3; i++) t(263 + i * 72, 521, 0.121, 0.108, 0.119 * i)
        break
      case 'eat':
      case 'bandage':
        n(3991, 290, 0.295, 0.223)
        n(771, 2409, 0.329, 0.129, 0.206)
        break
      case 'alarm':
        for (let i = 0; i < 3; i++) t(623, 584, 0.423, 0.238, 0.44 * i)
        break
      case 'good':
        for (const [i, f] of [330, 440, 554, 659].entries()) t(f, f, 1.5, 0.14, 0.165 * i)
        break
      case 'die':
        for (const [i, f] of [246, 185, 146, 92].entries()) t(f, f * 0.8, 2, 0.2, 0.244 * i)
    }
  }
}
