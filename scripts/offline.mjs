// The renderer's background worker is inlined by Vite. Bundle the remaining
// resources into one document so file:// does not need a server or CORS access.
import { readFileSync, writeFileSync } from 'node:fs'
import { basename, dirname, extname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = fileURLToPath(new URL('../dist/', import.meta.url))
const mime = {
  '.png': 'image/png',
  '.webp': 'image/webp',
  '.svg': 'image/svg+xml',
  '.woff2': 'font/woff2',
  '.woff': 'font/woff',
}
function asset(url, from = root) {
  const path = resolve(from, url)
  if (!path.startsWith(root)) throw Error('Expected a local asset in dist: ' + url)
  return path
}
const artwork = new Set()
function embed(path) {
  if (extname(path) === '.webp') artwork.add(basename(path).split('-')[0])
  const type = mime[extname(path)]
  if (!type) throw Error('Unrecognized asset type: ' + path)
  return 'data:' + type + ';base64,' + readFileSync(path).toString('base64')
}
const license = (name, dir) =>
  name + '\n\n' + readFileSync(new URL('../node_modules/' + dir + '/LICENSE', import.meta.url), 'utf8')
const credits = [
  license('Three.js', 'three'),
  license('Barlow Condensed', '@fontsource/barlow-condensed'),
  'Ma Shan Zheng\n\n' + readFileSync(new URL('../src/ui/story/OFL.txt', import.meta.url), 'utf8'),
].join('\n\n')
writeFileSync(asset('credits.txt'), credits)
const entry = readFileSync(asset('index.html'), 'utf8')
const html = entry
  .replace(/<link rel="icon" href="([^"]+)"/, (_, url) => '<link rel="icon" href="' + embed(asset(url)) + '"')
  .replace(/<link rel="stylesheet" [^>]*href="([^"]+)"[^>]*>/g, (_, url) => {
    const path = asset(url)
    const css = readFileSync(path, 'utf8').replace(/url\(["']?([^"')]+)["']?\)/g, (match, src) =>
      src.startsWith('data:') ? match : 'url(' + embed(asset(src, dirname(path))) + ')',
    )
    return '<style>' + css + '</style>'
  })
  .replace(/<script type="module" [^>]*src="([^"]+)"[^>]*><\/script>/g, (_, url) => {
    const js = readFileSync(asset(url), 'utf8').replace(/<\/script/gi, '<\\/script')
    return '<script type="module">' + js + '</script>'
  })
  .replace('</body>', () => '<script type="text/plain" id="licenses">' + credits + '</script>\n</body>')
if (
  /<(?:link|script)\b[^>]*\b(?:src|href)="(?!data:)/.test(html) ||
  !html.includes('<script type="module">') ||
  !['supplies', 'provisions', 'mirrorlake', 'valley', 'radio', 'home', 'market', 'key', 'reply'].every((name) =>
    artwork.has(name),
  )
)
  throw Error('Offline build still has external dependencies or is missing the game')
writeFileSync(asset('Pinefall.html'), html)
console.log('Ready: dist/Pinefall.html (' + (Buffer.byteLength(html) / 1024 / 1024).toFixed(2) + ' MiB)')
