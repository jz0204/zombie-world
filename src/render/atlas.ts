import * as T from 'three'
import { paintFoliage } from './foliage'
import { Random } from '../game/math'
export const labels = {
  market: [0, 0, 1024, 192],
  clinic: [0, 192, 1024, 192],
  garage: [0, 384, 1024, 192],
  diner: [0, 576, 1024, 192],
  station: [0, 768, 1024, 192],
  warehouse: [0, 960, 1024, 192],
  stop: [1024, 0, 256, 256],
  sale: [1280, 0, 256, 320],
  cola: [1536, 0, 256, 512],
  poster: [1792, 0, 243, 320],
  hazard: [1024, 320, 512, 128],
  brick: [0, 1152, 1024, 768],
  wood: [1024, 1024, 960, 960],
  roof: [1024, 512, 1024, 512],
  sign: [1024, 448, 512, 64],
} as const
export type Canvas = CanvasRenderingContext2D
export function board(w: number, h = w) {
  // Both contexts provide the same 2D painting methods used by the atlas.
  if (typeof document === 'undefined')
    return new OffscreenCanvas(w, h).getContext('2d', { willReadFrequently: true }) as unknown as Canvas
  const c = document.createElement('canvas')
  c.width = w
  c.height = h
  return c.getContext('2d')!
}
export function texture(c: Canvas) {
  const t = new T.CanvasTexture(c.canvas)
  t.colorSpace = T.SRGBColorSpace
  t.anisotropy = 4
  return t
}
export function makeAtlas() {
  const c = board(2048)
  const rng = new Random(74251)
  c.fillStyle = 'white'
  c.fillRect(0, 0, 2048, 2048)
  function label(key: keyof typeof labels, bg: string, fn: (w: number, h: number) => void) {
    const [x, y, w, h] = labels[key]
    c.save()
    c.translate(x, y)
    c.beginPath()
    c.rect(0, 0, w, h)
    c.clip()
    c.fillStyle = bg
    c.fillRect(0, 0, w, h)
    c.textAlign = 'center'
    c.textBaseline = 'middle'
    fn(w, h)
    for (let i = 0; i < w * h * 0.012; i++) {
      c.fillStyle = rng.choice(['#21171838', '#fff4d928', '#37271666', '#5c432624'])
      c.fillRect(rng.next() * w, rng.next() * h, rng.range(0.4, 5), rng.range(0.4, 4))
    }
    c.restore()
  }
  const signs = [
    ['market', 'M A R K E T', '#a5271c', '#ffeabe'],
    ['clinic', '+  CLINIC', '#e2e2c9', '#ae261d'],
    ['garage', 'A U T O   R E P A I R', '#285555', '#fce5ab'],
    ['diner', 'D I N E R', '#347580', '#faf4d8'],
    ['station', 'G A S   •   O I L', '#bc4520', '#ffde87'],
    ['warehouse', 'S T O R A G E', '#d2b57a', '#32332c'],
  ] as const
  for (const [key, word, bg, fg] of signs)
    label(key, bg, (w, h) => {
      c.strokeStyle = fg
      c.lineWidth = 6
      c.strokeRect(10, 10, w - 20, h - 20)
      c.font = '1000 155px "DejaVu Sans", sans-serif'
      c.fillStyle = '#29171188'
      c.fillText(word, w / 2 + 3, h * 0.58, w - 85)
      c.fillStyle = fg
      c.fillText(word, w / 2, h * 0.54, w - 85)
      for (let i = 0; i < 22; i++) {
        c.fillStyle = '#341a1244'
        c.fillRect(rng.range(0, w), 0, rng.range(0.5, 4), rng.range(8, h))
      }
    })
  label('stop', '#b61d12', (w, h) => {
    c.fillStyle = '#fff3da'
    c.font = '900 90px sans-serif'
    c.fillText('STOP', w / 2, h / 2, w * 0.91)
  })
  label('sale', '#e4b546', (w, h) => {
    c.fillStyle = '#b92214'
    c.fillRect(0, 12, w, 80)
    c.fillStyle = '#fff1ba'
    c.font = '900 68px sans-serif'
    c.fillText('SALE', w / 2, 56)
    c.fillStyle = '#952619'
    c.font = '900 122px sans-serif'
    c.fillText('50%', w / 2, 183, w - 20)
    c.font = 'bold 29px sans-serif'
    c.fillText('ALL ITEMS', w / 2, h - 42)
  })
  label('poster', '#ecd7af', (w) => {
    c.fillStyle = '#261d19'
    c.font = '900 58px sans-serif'
    c.fillText('MISSING', w / 2, 46, w - 24)
    c.fillRect(50, 87, 143, 151)
    c.fillStyle = '#9d815a'
    c.beginPath()
    c.arc(121, 156, 39, 0, Math.PI * 2)
    c.fill()
    c.beginPath()
    c.arc(121, 240, 54, Math.PI, 2 * Math.PI)
    c.fill()
    c.fillStyle = '#261d19'
    c.fillRect(25, 256, 190, 8)
    c.fillRect(32, 274, 175, 7)
  })
  label('cola', '#af251c', (w, h) => {
    c.fillStyle = '#8f1c13'
    c.beginPath()
    c.arc(125, 350, 176, 0, Math.PI * 2)
    c.fill()
    c.fillStyle = '#f7edd1'
    c.font = 'italic 900 120px serif'
    c.translate(w / 2, h / 2)
    c.rotate(-1.35)
    c.fillText('Soda', 0, 0, 420)
  })
  label('hazard', '#e5a436', (w, h) => {
    c.fillStyle = '#282622'
    for (let i = -w; i < w; i += 110) {
      c.beginPath()
      c.moveTo(i, h)
      c.lineTo(i + 90, 0)
      c.lineTo(i + 150, 0)
      c.lineTo(i + 60, h)
      c.fill()
    }
  })
  label('sign', '#255443', (w, h) => {
    c.fillStyle = '#f5ebca'
    c.font = '900 50px sans-serif'
    c.fillText('P I N E   S T', w / 2, h / 2)
  })
  label('brick', '#826d56', (w, h) => {
    for (let i = 0; i < h / 34; i++)
      for (let j = -1; j < w / 88; j++) {
        const x = j * 88 + (i % 2) * 44,
          y = i * 34
        c.fillStyle = rng.choice(['#faf3e9', '#ead6c4', '#eae0d3', '#f2ebdb', '#f4ece1', '#e1d7c7'])
        c.fillRect(x + 1, y + 1, 86, 32)
        c.fillStyle = '#25140728'
        c.fillRect(x + 1, y + 31, 86, 2)
      }
    const g = c.createLinearGradient(0, 0, 0, h)
    g.addColorStop(0, '#402e1960')
    g.addColorStop(0.23, '#29181100')
    g.addColorStop(0.8, '#35231400')
    g.addColorStop(1, '#35241388')
    c.fillStyle = g
    c.fillRect(0, 0, w, h)
  })
  label('wood', '#67402d', (w) => {
    for (let i = 0; i < 20; i++) {
      c.fillStyle = rng.choice(['#97704c', '#96663c', '#a07a56', '#a4734c'])
      c.fillRect(0, 48 * i + 2, w, 46)
      c.fillStyle = '#42251065'
      c.fillRect(rng.next() * w, 48 * i, 4, 48)
      for (let j = 0; j < 50; j++) {
        c.fillStyle = rng.choice(['#41221135', '#e7bc942e'])
        c.fillRect(rng.next() * w, rng.next() * 46 + i * 48, rng.range(12, 145), 1.7)
      }
    }
  })
  label('roof', '#302c28', () => {
    for (let i = 0; i < 14; i++)
      for (let j = -1; j < 15; j++) {
        c.fillStyle = rng.choice(['#947062', '#865547', '#7e5044', '#875544', '#744938'])
        c.fillRect(j * 76 + (i % 2) * 38, 40 * i, 74, 36)
        c.fillStyle = '#240c0459'
        c.fillRect(j * 76 + (i % 2) * 38, 40 * i, 74, 6)
      }
  })
  paintFoliage(c)
  return texture(c)
}
