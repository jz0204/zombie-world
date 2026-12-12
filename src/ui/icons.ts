const paths = {
  paw: '<g fill="currentColor" stroke="none"><ellipse cx="4.3" cy="10.4" rx="2.3" ry="3.3" transform="rotate(-21 4.3 10.4)"/><ellipse cx="9.1" cy="5.9" rx="2.4" ry="3.6"/><ellipse cx="15.3" cy="5.9" rx="2.4" ry="3.6"/><ellipse cx="20" cy="10.5" rx="2.3" ry="3.3" transform="rotate(21 20 10.5)"/><path d="M12 10c-3 0-7.1 5.3-7.1 8.2 0 4.7 5.3 2.4 7.1 2.4s7.4 2.3 7.4-2.4C19.4 15.3 15 10 12 10Z"/></g>',
  fish: '<path d="M2 12c3-4 6-6 10-6s7 4 10 10V8c-3 6-6 10-10 10S5 16 2 12Zm6-5 4-4 4 4M8 17l4 4 3-4M9 8q3 4 0 8"/><circle cx="6.5" cy="11.5" r=".8" fill="currentColor"/>',
  leaf: '<path d="M20 3C16 7 4 1 4 13a7 7 0 0 0 7 7C23 20 18 9 20 3ZM3 22l11-12"/>',
  pot: '<path d="M4 12h16v3a8 7 0 0 1-16 0zm-2 1h2m16 0h2M8 8C10 6 6 5 8 3m4 5c2-2-2-4 0-7m4 7c2-2-2-3 0-5"/>',
  lantern: '<path d="M7 7h10l2 12H5L7 7Zm-2 0h14m-9-3a2 2 0 0 1 4 0v3h-4ZM4 22h16M9 10l-1 6m7-6 1 6M12 11v4"/>',
  character: '<circle cx="12" cy="7" r="4.5"/><path d="M3 22v-2a6 6 0 0 1 6-6h6a6 6 0 0 1 6 6v2z"/>',
  heart:
    '<path fill="currentColor" stroke="none" d="M11.9 21.1C9.1 18.2 1.3 13.6 1.3 7.9 1.3 1.6 9 .2 12 5.7 15.1.2 22.7 1.6 22.7 7.9 22.7 13.6 15.3 18.7 11.9 21.1Z"/>',
  energy: '<path fill="currentColor" stroke="none" d="M13 1H21L14.3 9.7H20L6.9 23H5.5L10 13H4Z"/>',
  food: '<path fill="currentColor" stroke="none" fill-rule="evenodd" d="M7.4 15.1C3.5 11.9 7 4.9 10.1 3 14.3.4 19 1.4 21.1 5.4 24 11 19.6 16.2 12.1 16.6 10.2 16.7 9 16.6 7.4 15.1ZM10 6.3c4-4.7 9.4-1.9 9 1.1-2.8-2.3-5-2.8-9-1.1ZM6.7 16.5 8.2 17.8 6 20c.6 3.9-4.1 3.7-3.8.8-2.7-.5-1.5-4.4 2-3.1Z"/>',
  water:
    '<path fill="currentColor" stroke="none" fill-rule="evenodd" d="M12 1C10.1 4.1 4 10.4 4 14.4 4 18.7 7.5 22 12 22S20 18.7 20 14.4C20 10.2 14.3 4.6 12 1ZM7.5 13.1C7 17.4 9.4 20.3 14.2 19.3 11.7 18 9 17.3 7.5 13.1Z"/>',
  sun: '<circle cx="12" cy="12" r="5.5" fill="currentColor" stroke="none"/><path d="M12 1v2m0 18v2M1 12h2m18 0h2M4.2 4.2l1.5 1.5m12.6 12.6 1.5 1.5m0-15.6-1.5 1.5M5.7 18.3l-1.5 1.5"/>',
  moon: '<path d="M21 14A9 9 0 0 1 10 3a9.2 9.2 0 1 0 11 11Z" fill="currentColor"/>',
  rain: '<path d="M5 15a4.4 4.4 0 1 1 .3-8.8 6.2 6.2 0 0 1 11.8 1.2A4 4 0 1 1 19 15M7 18l-1 3m6-3-1 4m6-4-1 3"/>',
  pin: '<path d="M20 10c0 5-8 12-8 12S4 15 4 10a8 8 0 1 1 16 0Z"/><circle cx="12" cy="10" r="2.8"/>',
  task: '<path d="M12 1 23 12 12 23 1 12Z"/><path fill="currentColor" stroke="none" d="M12 6 18 12 12 18 6 12Z"/>',
  bag: '<path d="M5 10a7 7 0 0 1 14 0v9a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2ZM10 3V2h4v1M5 12H3v7h2m14-7h2v7h-2M9 9h6"/><rect x="8" y="13" width="8" height="5" rx="1"/>',
  craft:
    '<path d="m4 22-2-2 9.5-10 3 3ZM10 5l4-4 4 3 1.5-.5 3 3-4.5 4.5-2.5-2.5-1 .5Zm-4 1 2-2 2 1m10 15 1 1-1 1-7-6m-7-7L2 6V3h3l4 4m8 7 5 5-3 3-5-5"/>',
  map: '<path d="M2 5 8.5 2 15.5 5 22 2v17l-6.5 3-7-3L2 22ZM8.5 2v17m7-14v17"/>',
  journal: '<path d="M6 3h14v18H6a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2Zm2 0v18m3-13h6m-6 4h5"/>',
  pause:
    '<rect x="5" y="4" width="5" height="16" rx="1" fill="currentColor" stroke="none"/><rect x="14" y="4" width="5" height="16" rx="1" fill="currentColor" stroke="none"/>',
  play: '<path d="M6 3v18l14-9Z" fill="currentColor"/>',
  letter: '<rect x="2" y="4" width="20" height="16" rx="2"/><path d="M3 6l9 7 9-7"/>',
  skip: '<path d="m4 6 6 6-6 6m9-12 6 6-6 6" />',
  film: '<rect x="2" y="4" width="20" height="16" rx="2"/><path d="M6 4v16M18 4v16M2 9h4M2 15h4M18 9h4M18 15h4m-8-6 4 3-4 3z"/>',
  close: '<path d="m5 5 14 14M5 19 19 5"/>',
  arrow: '<path d="M3 12h18m-7-7 7 7-7 7"/>',
  check: '<path d="m3 12 6 6L21 5"/>',
  home: '<path d="m2 11 10-8 10 8M5 9v12h14V9m-9 12v-7h4v7"/>',
  hand: '<path d="M7 12V5a1.6 1.6 0 1 1 3.2 0v5-7a1.6 1.6 0 1 1 3.2 0v7-5a1.6 1.6 0 0 1 3.2 0v6-3a1.6 1.6 0 0 1 3.2 0v7a7 7 0 0 1-7 7h-1C8 22 6 18 2 12c-1-1.6 1-3.2 2.8-2Z"/>',
  mouse:
    '<rect x="5" y="2" width="14" height="20" rx="7"/><path d="M5 10h14m-7 0V2"/><path d="M6 10V7l3-4h3v7Z" fill="currentColor"/>',
  save: '<path d="M3 3h14l4 4v14H3Zm4 0v6h9V3m-9 18v-7h10v7"/>',
  reset: '<path d="M3 11a9 9 0 1 1 2 7M3 4v7h7"/>',
  sound: '<path d="M3 9h4l5-5v16l-5-5H3Zm13-2q5 5 0 10m3-13q8 8 0 16"/>',
  mute: '<path d="M3 9h4l5-5v16l-5-5H3Zm13 1 6 6m-6 0 6-6"/>',
  help: '<circle cx="12" cy="12" r="10"/><path d="M9 9a3 3 0 1 1 5.5 1.6C14 11.5 12 12 12 14m0 3v.5"/>',
  pack: '<path d="m2 7 10-5 10 5-10 5Zm0 0v10l10 5 10-5V7m-10 5v10m-5-12 10-5"/>',
  aim: '<circle cx="12" cy="12" r="7"/><path d="M12 1v5m0 12v5M1 12h5m12 0h5"/><circle cx="12" cy="12" r="1"/>',
  skull:
    '<path d="M8 21h8v-4C26 12 20 2 12 2S-2 12 8 17Zm3-3v3m3-3v3"/><circle cx="9" cy="11.5" r="1.2"/><circle cx="15" cy="11.5" r="1.2"/>',
  tower:
    '<circle cx="12" cy="10" r="2"/><path d="m12 12-4 10m4-10 4 10M6 4q-5 6 0 12M18 4q5 6 0 12M9 6q-4 4 0 8m6-8q4 4 0 8"/>',
  flame:
    '<path d="M11 1c3 10-8 9-5 16 1 3 3 4 6 5-2-2-2-5 1-8 0 4 4 4 2 8 9-4 5-13-4-21Z" fill="currentColor"/>',
  sprint: '<circle cx="16" cy="4" r="2"/><path d="m5 21 6-5-2-3 4-6 4 4 4-2m-8-2-6 1-3 4m5 1 7 2 2 7"/>',
  stealth: '<path d="M2 12S6 5 12 5s10 7 10 7-4 7-10 7S2 12 2 12ZM3 3l18 18"/><circle cx="12" cy="12" r="3"/>',
  attack: '<path d="m4 3 4 1 12 13-3 3L4 7Zm17 10-8 8m4-17 4-1-1 4-5 5m-6 3-5 5m-1-7 8 8"/>',
  hide: '<path d="m5 9 7 7 7-7"/>',
}
export type Icon = keyof typeof paths
export const icon = (key: Icon, size = 20) =>
  `<svg class="i-${key}" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${paths[key]}</svg>`
export const sprite = (n: number, cls = '') =>
  n >= 16
    ? `<span class="art provisions ${cls}" style="--ax:${((n - 16) % 3) * 50}%;--ay:${Math.floor((n - 16) / 3) * 100}%"></span>`
    : `<span class="art ${cls}" style="--ax:${((n % 4) * 100) / 3}%;--ay:${(Math.floor(n / 4) * 100) / 3}%"></span>`
