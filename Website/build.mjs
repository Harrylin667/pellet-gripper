import { build } from 'esbuild'
import {
  readFileSync as read,
  writeFileSync,
  mkdirSync,
  existsSync,
} from 'node:fs'
mkdirSync('dist', { recursive: true })
const photos = [
  'gripper-open',
  'gripper-closed',
  ...[2696, 1014, 2690, 2698, 2700].map((n) => 'Prototype/IMG_' + n),
  'Prototype/poster',
]
function data(file, mime) {
  return 'data:' + mime + ';base64,' + read(file).toString('base64')
}
function json(file, fallback) {
  return existsSync(file) ? JSON.parse(read(file)) : fallback
}
const assets = {
  packed: existsSync('Experiments/runs.json.gz')
    ? read('Experiments/runs.json.gz').toString('base64')
    : '',
  controls: read('Experiments/checks.csv', 'utf8'),
  csv: read('Experiments/trials.csv', 'utf8'),
  photos: photos.map((p) => data(p + '.jpg', 'image/jpeg')),
  movie: data('Prototype/cycle.mp4', 'video/mp4'),
  replay: json('Experiments/replay.json', null),
  summary: json('Experiments/summary.json', []),
}
let js = (
  await build({
    entryPoints: ['Website/src/index.js'],
    bundle: true,
    minify: true,
    write: false,
    legalComments: 'inline',
    target: 'es2020',
  })
).outputFiles[0].text
const licenses = ['three', 'lucide', 'inter']
  .map((n) => read('Documentation/Licenses/' + n + '.txt', 'utf8'))
  .join('\n')
let html =
  '<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Pellet Gripper · Lixun Lin</title><style>' +
  read('Website/src/style.css', 'utf8').replace(
    'FONTDATA',
    data(
      'node_modules/@fontsource-variable/inter/files/inter-latin-wght-normal.woff2',
      'font/woff2',
    ),
  ) +
  '</style><body><div id="app"></div><dialog id="media"></dialog><script>const assets=' +
  JSON.stringify(assets) +
  ';' +
  js.replaceAll('</script', '<\\/script') +
  '</script></body></html><!-- ' +
  licenses.replaceAll('--', '- -') +
  ' -->'
writeFileSync('dist/index.html', html)
console.log('Offline build:', Math.round(html.length / 1024), 'KB')
