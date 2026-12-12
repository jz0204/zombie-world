import { english } from './english'

export type Language = 'zh' | 'en'
export let language: Language = 'zh'
const storageKey = 'pinefall.language'

export function initialLanguage(query: string | null, saved: string | null): Language {
  if (query === 'zh' || query === 'en') return query
  return saved === 'en' ? 'en' : 'zh'
}

export function initLanguage() {
  let saved = null
  try {
    saved = localStorage.getItem(storageKey)
  } catch {
    /* Local storage is optional. */
  }
  setLanguage(initialLanguage(new URL(location.href).searchParams.get('lang'), saved))
}

export function setLanguage(value: Language) {
  language = value
  if (typeof document === 'undefined') return
  document.documentElement.lang = value === 'en' ? 'en' : 'zh-CN'
  document.title = tr('余烬 · 松溪镇')
  document.querySelector('#world')!.setAttribute('aria-label', tr('松溪镇 3D 开放世界'))
  const loading = document.querySelector('#loading')
  if (loading) {
    loading.querySelector('b')!.textContent = document.title
    loading.querySelector('span')!.textContent = tr('正在进入小镇')
  }
  try {
    localStorage.setItem(storageKey, value)
  } catch {
    /* Keep the selected language in memory even if saving is blocked. */
  }
}

export function switchLanguage() {
  setLanguage(language === 'zh' ? 'en' : 'zh')
  const url = new URL(location.href)
  if (url.searchParams.has('lang') && url.protocol !== 'file:') {
    url.searchParams.set('lang', language)
    history.replaceState(history.state, '', url)
  }
}

export const languageButton = () =>
  language === 'zh' ? '<span lang="en">English</span>' : '<span lang="zh-CN">中文</span>'

// Numbered slots let each locale put values in the order it needs.
export function format(template: string, ...values: (string | number)[]) {
  return tr(template).replace(/\{(\d+)\}/g, (_, index) => String(values[Number(index)]))
}

export function tr(source: string) {
  return language === 'en' && Object.hasOwn(english, source) ? english[source] : source
}

// Game messages and journal entries in v1 saves are Chinese. Translate them
// only for display, so the same save can switch languages in either direction.
const formats: [RegExp, (...args: string[]) => string][] = [
  [/^第 (\d+) 天  (\d\d:\d\d)   (.+)$/, (day, time, event) => `Day ${day}  ${time}   ${message(event)}`],
  [/^(\d+) 小时 (\d+) 分钟$/, (h, m) => `${h}h ${m}m`],
  [/^随箱来信 · 第 (\d+) 封$/, (n) => `Letter ${n}`],
  [/^生存等级 (\d+)  ·  点击头像分配专长点$/, (n) => `Level ${n} · Tap your portrait to spend points`],
  [/^生存等级提升至 (\d+) 级$/, (n) => `Reached survival level ${n}`],
  [/^(.+)提升至 (\d+) 级$/, (name, n) => `${tr(name)} reached rank ${n}`],
  [/^守住控制台  ·  (\d+) 秒$/, (n) => `Hold the console · ${n}s`],
  [/^补足水分  ·  饮用水 \+(\d+)$/, (n) => `Hydration restored · Water +${n}`],
  [/^找到了(.+)$/, (name) => `Found ${tr(name)}`],
  [/^麦穗找到了！嗅探范围提升至 (\d+) m$/, (n) => `Barley found it! Scent range now ${n} m`],
  [/^已放下 (.+)$/, (name) => `Dropped ${tr(name)}`],
  [/^已制作 (.+)$/, (name) => `Crafted ${tr(name)}`],
  [/^(.+)已用完$/, (name) => `Out of ${tr(name)}`],
  [/^(.+)  ·  饱腹至 (\d\d:\d\d)$/, (name, time) => `${tr(name)} · Fed until ${time}`],
  [/^跟上麦穗，搜寻(.+)$/, (name) => `Follow Barley · ${tr(name)}`],
  [/^把(.+)交给林岚，解锁物资交换$/, (name) => `Gave ${tr(name)} to Lin Lan and unlocked trading`],
  [/^(.+)的引路灯亮了$/, (name) => `${tr(name)} lamp is lit`],
  [/^点亮(.+)的引路灯$/, (name) => `Lit the ${tr(name)} lamp`],
  [/^野菜还在生长，(\d\d:\d\d) 后可采集$/, (time) => `Greens regrowing. Harvest after ${time}.`],
  [/^鱼群已经散开，(\d\d:\d\d) 后再来$/, (time) => `The fish scattered. Return after ${time}.`],
  [/^在(.+)钓到一条 (\d+) 厘米的鳟鱼$/, (name, n) => `Caught a ${n} cm trout at ${tr(name)}`],
  [/^在营火旁做了(.+)$/, (name) => `Cooked ${tr(name)}`],
  [/^(.+) \+1  ·  已放入背包$/, (name) => `${tr(name)} +1 · Packed`],
  [/^休息了 8 小时  ·  (\d\d:\d\d)$/, (time) => `Rested 8 hours · ${time}`],
  [/^已标记(.+)  ·  跟随蓝色路标$/, (name) => `${tr(name)} marked · Follow the blue pin`],
  [/^收获野菜 \+(\d+)$/, (n) => `Greens harvested +${n}`],
  [/^(.+) \+(\d+)$/, (name, n) => `${tr(name)} +${n}`],
]
export function message(text: string): string {
  if (language === 'zh' || !text) return text
  if (Object.hasOwn(english, text)) return english[text]
  if (text.includes('　')) return text.split('　').map(message).join(' · ')
  for (const [pattern, format] of formats) {
    const match = pattern.exec(text)
    if (match) return format(...match.slice(1))
  }
  return text
}
