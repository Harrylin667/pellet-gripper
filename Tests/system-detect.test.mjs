import test from 'node:test'
import assert from 'node:assert/strict'
import { detectParts } from '../Website/system/detect.js'

function raster(
  width,
  height,
  inside,
  { noise = false, bg = [160, 146, 112], fg = [10, 40, 70] } = {},
) {
  let seed = 7
  const random = () =>
    (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296
  const data = new Uint8ClampedArray(width * height * 4)
  for (let y = 0; y < height; y++)
    for (let x = 0; x < width; x++) {
      const at = 4 * (y * width + x)
      let color = inside(x + 0.5, y + 0.5) ? fg : bg
      if (noise && random() < 0.002)
        color = random() < 0.5 ? [255, 255, 255] : [0, 0, 0]
      for (let k = 0; k < 3; k++)
        data[at + k] =
          color[k] +
          (noise
            ? (x / width - 0.5) * 70 +
              (y / height - 0.5) * 36 +
              random() * 10 -
              5
            : 0)
      data[at + 3] = 255
    }
  return { width, height, data }
}
const near = (a, b, t = 0.65) => assert.ok(Math.abs(a - b) < t, a + ' vs ' + b)
const rotate = (x, y, d) => {
  const angle = (d * Math.PI) / 180
  const c = Math.cos(angle),
    s = Math.sin(angle)
  return [c * x - s * y, s * x + c * y]
}
const valid = (q) => {
  assert.equal(q.issue, null)
  assert.ok(q.fit > 0.96 && q.fit <= 1)
}
test('Distinguish a circular part with a bore, rotated rectangle and regular hexagon under gradient and speckle', () => {
  const image = raster(
    560,
    240,
    (x, y) => {
      const r = Math.hypot(x - 90, y - 120)
      const [u, v] = rotate(x - 275, y - 110, 32)
      const [a, b] = rotate(x - 455, y - 140, -21)
      return (
        (r <= 56 && r >= 22) ||
        (Math.abs(u) <= 64 && Math.abs(v) <= 35) ||
        (Math.abs(a) <= 42 && Math.abs(b) <= (84 - Math.abs(a)) / Math.sqrt(3))
      )
    },
    { noise: true },
  )
  const parts = detectParts(image).sort((a, b) => a.cx - b.cx)
  assert.equal(parts.length, 3)
  assert.deepEqual(
    parts.map((x) => x.shape),
    ['cylinder', 'box', 'hex'],
  )
  parts.forEach(valid)
  const [circle, box, hex] = parts
  near(circle.cx, 90)
  near(circle.cy, 120)
  near(circle.width, 112)
  near(box.cx, 275)
  near(box.cy, 110)
  near(box.width, 128)
  near(box.depth, 70)
  near(box.yaw, 32)
  near(hex.cx, 455)
  near(hex.cy, 140)
  near(hex.width, 84)
  near(hex.yaw, -21)
})
test('Width is the long side and yaw follows positive rotation toward negative image Y', () => {
  for (const d of [-88, -45, -5, 0, 18, 64, 85]) {
    const image = raster(180, 180, (x, y) => {
      const [a, b] = rotate(x - 90, y - 90, d)
      return Math.abs(a) <= 65 && Math.abs(b) <= 18
    })
    const [q] = detectParts(image)
    valid(q)
    assert.equal(q.shape, 'box')
    near(q.width, 130)
    near(q.depth, 36)
    near(q.yaw, d)
  }
})
test('Threshold is the maximum RGB channel difference, including equal-brightness colours', () => {
  const image = raster(120, 120, (x, y) => Math.hypot(x - 60, y - 60) < 35, {
    fg: [155, 135, 115],
    bg: [115, 135, 155],
  })
  assert.equal(detectParts(image, { threshold: 36 }).length, 1)
  assert.deepEqual(detectParts(image, { threshold: 45 }), [])
  image.data.fill(0)
  assert.deepEqual(detectParts(image), [])
})
test('Clipped, undersampled and non-primitive silhouettes cannot pass automatically', () => {
  const parts = detectParts(
    raster(
      400,
      180,
      (x, y) =>
        Math.hypot(x - 10, y - 80) < 52 ||
        Math.hypot(x - 148, y - 85) < 7 ||
        (Math.abs(y - 83) < 60 &&
          Math.abs(x - 285) < 60 &&
          (x < 258 || y > 110)),
    ),
  )
  assert.deepEqual(
    parts.sort((a, b) => a.cx - b.cx).map((x) => x.issue),
    ['border', 'small', 'irregular'],
  )
})
test('No result on a blank scene, output bounded with many objects and invalid input rejected', () => {
  const blank = raster(320, 200, () => false, { noise: true })
  assert.deepEqual(detectParts(blank), [])
  const parts = detectParts(
    raster(480, 200, (x, y) => Math.hypot((x % 40) - 20, (y % 40) - 20) < 14),
  )
  assert.equal(parts.length, 20)
  assert.throws(() => detectParts({ ...blank, width: 1601 }), /resolution/)
  assert.throws(() => detectParts({ ...blank, width: 42 }), /pixels/)
  for (const threshold of [NaN, -1, 256])
    assert.throws(() => detectParts(blank, { threshold }), /threshold/)
})

// Independent dimension sweep. Fractions of a pixel at the image centre
// change the rasterisation, especially when sides nearly align with a grid.
test('Synthetic 360-frame sweep across subpixel centres, dimensions and yaw', () => {
  for (const shape of ['box', 'hex', 'cylinder']) {
    for (let i = 0; i < 120; i++) {
      const cx = 63 + Math.sin(i * 4),
        cy = 64 + Math.cos(i * 5)
      const r = 15 + (i % 30),
        d = ((17 * i) % 180) - 90
      const image = raster(128, 128, (u, v) => {
        const [x, y] = rotate(u - cx, v - cy, d)
        if (shape === 'box') return Math.abs(x) <= r && Math.abs(y) <= 0.8 * r
        if (shape === 'hex')
          return (
            Math.abs(x) <= r &&
            Math.abs(x) + Math.sqrt(3) * Math.abs(y) <= 2 * r
          )
        return (u - cx) ** 2 + (v - cy) ** 2 <= r * r
      })
      const [part] = detectParts(image)
      assert.equal(part.shape, shape)
      assert.equal(part.issue, null)
      near(part.width, 2 * r, 1)
      near(part.cx, cx, 1)
      near(part.cy, cy, 1)
      if (shape !== 'cylinder') {
        const period = shape === 'box' ? 180 : 60
        near((part.yaw - d + 2.5 * period) % period, period / 2, 1)
      }
    }
  }
})
