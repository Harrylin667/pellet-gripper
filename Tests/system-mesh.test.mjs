import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import {
  MAX_FILE_BYTES,
  MAX_TRIANGLES,
  parseMesh,
  bounds,
  transformMesh,
  mirrorMesh,
  splitPair,
} from '../Website/system/mesh.js'

const text = (source, name = 'finger.obj') =>
  parseMesh(new TextEncoder().encode(source).buffer, name)
const bad = (code, fn) => assert.throws(fn, { code, message: code })
const solid = [
  'solid right',
  '  facet normal 0 0 1',
  '    outer loop',
  '      vertex +1.0000 0 0',
  '      vertex 2e0 0 0',
  '      vertex 1 .1E+1 0',
  '    endloop',
  '  endfacet',
  'endsolid right',
].join('\r\n')
const triangle = new Float32Array([1, 0, 0, 2, 0, 0, 1, 1, 0])
const points = 'v 1 0 0\nv 2 0 0\nv 1 1 0\n'
const tetra = points + 'v 1 0 1\nf 1 3 2\nf 1 2 4\nf 1 4 3\nf 2 3 4\n'
const binary = (count = 1) => {
  const bytes = new Uint8Array(84 + count * 50)
  bytes.set(new TextEncoder().encode('solid is also a valid binary header'))
  const data = new DataView(bytes.buffer)
  data.setUint32(80, count, true)
  triangle.forEach((n, i) => data.setFloat32(96 + 4 * i, n, true))
  return bytes
}

test('Mesh import reads ASCII and binary STL, even with a solid prefix or subarray offset', () => {
  assert.deepEqual(text(solid, 'TEST.StL'), triangle)
  assert.deepEqual(
    text(solid + '\n' + solid, 'test.stl'),
    new Float32Array([...triangle, ...triangle]),
  )
  const bytes = binary()
  const view = new Uint8Array(7 + bytes.length + 5)
  view.set(bytes, 7)
  assert.deepEqual(
    parseMesh(view.subarray(7, 7 + bytes.length), 'a.stl'),
    triangle,
  )
  assert.deepEqual(parseMesh(bytes.buffer, 'b.stl'), triangle)
  assert.equal(bounds(triangle).closed, false)
})
test('Mesh import treats OBJ materials as inert metadata and resolves relative vertex indices', () => {
  const source = [
    'mtllib ignored.mtl',
    'o jaw',
    'g gripper',
    '# comment',
    'usemtl anything',
    points + 'vt .3 .5',
    'vn 0 0 1',
    'f -3/1/1 -2//1 -1/1 # triangle',
  ].join('\n')
  assert.deepEqual(text(source, 'model.OBJ'), triangle)
  const quad = text(points + 'v 2 1 0\nf 1 2 4 3')
  assert.equal(bounds(quad).triangles, 2)
  assert.deepEqual(
    [...quad],
    [1, 0, 0, 2, 0, 0, 2, 1, 0, 1, 0, 0, 2, 1, 0, 1, 1, 0],
  )
})
test('Mesh bounds report missing, doubled and inconsistently wound faces', () => {
  const good = text(tetra)
  assert.deepEqual(bounds(good), {
    min: [1, 0, 0],
    max: [2, 1, 1],
    size: [1, 1, 1],
    triangles: 4,
    closed: true,
  })
  assert.equal(bounds(good.subarray(9)).closed, false)
  assert.equal(bounds(text(tetra + 'f 1 3 2')).closed, false)
  assert.equal(bounds(text(tetra.replace('f 1 3 2', 'f 1 2 3'))).closed, false)
  // Repeating an isolated face with its reverse is not a closed solid.
  assert.equal(bounds(text(points + 'v 1 0 1\nf 1 3 4\nf 1 4 3')).closed, false)
})
test('Mesh transforms preserve source coordinates and handedness and apply translation last', () => {
  const xyz = new Float32Array([1, 2, 3, 2, 2, 3, 1, 3, 3])
  const original = xyz.slice()
  assert.deepEqual(transformMesh(xyz), original)
  assert.deepEqual([...transformMesh(xyz, { up: 'X' }).slice(0, 3)], [-2, 1, 3])
  assert.deepEqual([...transformMesh(xyz, { up: 'Z' }).slice(0, 3)], [1, 3, -2])
  assert.deepEqual(
    [
      ...transformMesh(xyz, {
        up: 'Z',
        yaw: 90,
        flip: true,
        scale: 2,
        dx: 5,
        dy: 8,
        dz: 11,
      }).slice(0, 3),
    ],
    [9, 2, 9],
  )
  const mirror = mirrorMesh(xyz)
  assert.deepEqual([...mirror], [-1, 2, 3, -1, 3, 3, -2, 2, 3])
  assert.deepEqual(mirrorMesh(mirror), original)
  assert.deepEqual(xyz, original)
  for (const options of [
    { up: 'x' },
    { scale: 0 },
    { scale: -1 },
    { dx: NaN },
    { yaw: Infinity },
    { flip: 'false' },
  ])
    bad('transform', () => transformMesh(xyz, options))
  bad('coordinates', () => transformMesh(xyz, { scale: 1e7 }))
  bad('degenerate', () =>
    transformMesh(xyz, { scale: 1e-10, dx: 10, dy: 10, dz: 10 }),
  )
})
test('Splitting a pair uses actual triangles and rejects crossing or ambiguous geometry', () => {
  const right = text(tetra)
  const left = mirrorMesh(right)
  const pair = new Float32Array([
    ...right.slice(0, 9),
    ...left,
    ...right.slice(9),
  ])
  assert.deepEqual(splitPair(pair), { left, right })
  for (const m of [
    right,
    left,
    new Float32Array([-1, 1, 0, 2, 1, 0, 3, 0, 2]),
    new Float32Array([0, 1, 0, 0, 2, 0, 0, 0, 1]),
  ])
    bad('pair', () => splitPair(m))
})
test('All six CAD finger STLs preserve the closed assembly and match the CAD reports', () => {
  const file = (name) =>
    readFileSync(new URL('../CAD/Modular/' + name, import.meta.url))
  const refs = {
    ...JSON.parse(file('verification.json')),
    ...JSON.parse(file('mini/verification.json')),
  }
  for (const m of ['mini', 'flat', 'groove']) {
    const cad = refs[m]
    const readSide = (side) =>
      parseMesh(file(m + '/' + side + '.stl'), side + '.stl')
    const right = readSide('right'),
      left = readSide('left')
    const b = bounds(right)
    assert(b.closed && bounds(left).closed)
    assert.equal(b.triangles, cad.stl_triangles.right)
    assert.equal(bounds(left).triangles, cad.stl_triangles.left)
    assert.ok(Math.abs(2 * b.min[0] - cad.nearest_gap_mm_by_deg['0']) < 1e-5)
    assert.equal(b.min[1], cad.parameters_mm_deg.floor)
    assert.equal(b.max[2], cad.parameters_mm_deg.reach)
    assert.deepEqual(bounds(mirrorMesh(right)), bounds(left))
    assert.deepEqual(splitPair(new Float32Array([...left, ...right])), {
      left,
      right,
    })
  }
})
test('Malformed files, nonfinite values, zero-area triangles and unsupported face shapes are rejected', () => {
  bad('format', () => text('', 'part.step'))
  bad('format', () => text('', 'part.stl.html'))
  bad('invalid', () => parseMesh(new Uint8Array([255, 255]), 'part.obj'))
  bad('invalid', () => parseMesh(binary().subarray(1), 'part.stl'))
  bad('invalid', () => text(solid.replace('endloop', ''), 'part.stl'))
  bad('invalid', () => text(solid + '\nextra', 'part.stl'))
  bad('invalid', () => text('facet normal 0 0 1', 'part.stl'))
  bad('degenerate', () => text(points))
  bad('degenerate', () => text(points + 'f 1 2 2'))
  bad('degenerate', () => text(points + 'v 3 0 0\nf 1 2 4'))
  for (const ref of ['3.1', '3/', '-4', '0', '4', '3///1', '<script>', 'NaN'])
    bad('invalid', () => text(points + 'f 1 2 ' + ref))
  for (const v of ['1e999', 'Infinity', 'NaN', '-1000001', '0xff', '2a'])
    bad('coordinates', () => text(points + 'v ' + v + ' 0 1\nf 1 2 4'))
  const bytes = binary()
  new DataView(bytes.buffer).setFloat32(96, NaN, true)
  bad('coordinates', () => parseMesh(bytes, 'part.stl'))
  bad('invalid', () => text(points + 'v 2 1 0\nf 1 2 3 4')) // self-intersection
  bad('invalid', () => text(points + 'v 2 1 1\nf 1 2 4 3')) // nonplanar
  bad('invalid', () => text(points + 'v 1.2 .2 0\nf 1 2 4 3')) // concave
  bad('invalid', () => text(points + 'f 1 2 3 2 3'))
  bad('invalid', () => text(points + 'f 1 2 3\ncall other.obj'))
})
test('File, input record, vertex and expanded triangle limits are enforced before unbounded expansion', () => {
  bad('size', () => parseMesh(new ArrayBuffer(MAX_FILE_BYTES + 1), 'part.stl'))
  bad('triangles', () => parseMesh(binary(MAX_TRIANGLES + 1), 'part.stl'))
  bad('triangles', () => text('v 0 0 0\n'.repeat(100001)))
  bad('triangles', () =>
    text(points + 'v 2 1 0\n' + 'f 1 2 4 3\n'.repeat(MAX_TRIANGLES / 2 + 1)),
  )
  bad('triangles', () => text('f ' + '1 '.repeat(5000)))
})
