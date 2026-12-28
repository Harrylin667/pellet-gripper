import { modularArchive, payloadArchives } from './modular-data.mjs'
import { build } from 'esbuild'
import {
  readFileSync as read,
  copyFileSync,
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
const drawings = {
  'workshop.zip': 'CAD/Modular/bench/workshop.zip',
  'alignment.pdf': 'CAD/Modular/bench/alignment.pdf',
  'mini.step': 'CAD/Modular/mini/pair.step',
  'mini.pdf': 'CAD/Modular/mini/mini.pdf',
  'flat.step': 'CAD/Modular/flat/pair.step',
  'groove.step': 'CAD/Modular/groove/pair.step',
  'modules.pdf': 'CAD/Modular/modules.pdf',
}
const modular = modularArchive()
const { packs, summary, csv } = payloadArchives(modular)
modular.summary = summary
modular.payloadCSV = csv
const assets = {
  ...packs,
  drawings: Object.fromEntries(
    Object.entries(drawings).map(([name, file]) => [
      name,
      data(
        file,
        name.endsWith('.zip')
          ? 'application/zip'
          : name.endsWith('.pdf')
            ? 'application/pdf'
            : 'model/step',
      ),
    ]),
  ),
  modular,
  preview: json('Website/preview.json', null),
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
function html(assets) {
  return (
    '<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="description" content="Lixun Lin’s servo-driven pellet gripper. Inspect the mechanism, watch the prototype and compare recorded physics trials."><meta name="theme-color" content="#f5f5f7"><title>Pellet Gripper · Lixun Lin</title><style>' +
    read('Website/src/style.css', 'utf8').replace(
      'FONTDATA',
      data(
        'node_modules/@fontsource-variable/inter/files/inter-latin-wght-normal.woff2',
        'font/woff2',
      ),
    ) +
    read('Website/src/modular.css', 'utf8') +
    read('Website/src/payload.css', 'utf8') +
    read('Website/src/bench-log.css', 'utf8') +
    read('Website/src/fit-check.css', 'utf8') +
    '</style><body><div id="app"></div><dialog id="media"></dialog><script>const assets=' +
    JSON.stringify(assets) +
    ';' +
    js.replaceAll('</script', '<\\/script') +
    '</script></body></html><!-- ' +
    licenses.replaceAll('--', '- -') +
    ' -->'
  )
}
function emit(path, text) {
  writeFileSync(path, text)
  console.log(path, Buffer.byteLength(text), 'bytes')
}
// Keep the original self-contained download and also produce a lean site.
// Classic deferred scripts work when an extracted Pages ZIP is opened via file://.
emit('dist/index.html', html(assets))
const dir = 'dist/site/'
mkdirSync(dir, { recursive: true })
function copy(src) {
  const file = src.split('/').pop()
  copyFileSync(src, dir + file)
  return file
}
// Also publish direct workshop links for visitors who only need the print files.
copy(drawings['workshop.zip'])
copy(drawings['alignment.pdf'])
emit(dir + 'payload.csv', csv)
const site = {
  ...assets,
  drawings: null,
  modular: null,
  movie: copy('Prototype/cycle.mp4'),
  photos: photos.map((p) => copy(p + '.jpg')),
  preview: null,
  packed: '',
  firstFrame: assets.preview?.[32],
}
for (const key of [
  'packed',
  'preview',
  'drawings',
  'modular',
  ...Object.keys(packs),
]) {
  if (!assets[key]) continue
  const file =
    key +
    (key === 'drawings'
      ? '-v21'
      : key === 'modular' || key.startsWith('payload')
        ? '-v22'
        : '') +
    '.js'
  site[key] = null
  site[key + 'File'] = file
  emit(dir + file, 'assets.' + key + '=' + JSON.stringify(assets[key]) + ';\n')
}
emit(dir + 'index.html', html(site))
