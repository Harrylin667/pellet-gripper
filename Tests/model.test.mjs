import test from 'node:test'
import assert from 'node:assert/strict'
import {
  baseline as p,
  evaluate as calc,
  variants,
  opening,
  rad,
} from '../Engineering/model.mjs'
const close = (a, b) => assert.ok(Math.abs(a - b) < 1e-6, `${a} vs ${b}`)
test('parallel at closure', () =>
  [12, 40, 68].forEach((z) => close(opening(p, 0, z), 5.4)))
test('minimum opening and separation across stop range', () => {
  for (const v of variants)
    for (let a = 0; a <= 35; a += 0.25) {
      let { rear, front, mid, jac } = calc({ ...p, ...v }, a)
      assert.ok(rear >= p.gap - 1e-8 && mid >= rear && front >= mid && jac > 0)
    }
})
test('Jacobian agrees with central differences', () => {
  for (let a = 0; a < 36; a++)
    close(
      calc(p, a).jac,
      (opening(p, a + 0.001) - opening(p, a - 0.001)) / (0.002 * rad),
    )
})
test('virtual work and reciprocal torque', () => {
  for (const angle of [0, 12, 35]) {
    let { speed, force, required } = calc(p, angle)
    close((force * speed) / 1000, p.efficiency * p.torque * p.speed * rad)
    close(force * required, p.torque)
  }
})
test('worst case size stack & invalid nominal gap', () => {
  close(calc(p, 0).margin, 0.3)
  assert.ok(calc({ ...p, gap: 6 }, 0).margin < 0)
})
test('volume excludes slot; each variant has a cost', () => {
  close(calc(p, 0).volume, 2 * 14.4 * 52.8 * 10)
  for (const v of variants.slice(1)) {
    let a = calc(p, 0),
      b = calc({ ...p, ...v }, 0)
    assert.ok(b.material > a.material && b.capacity > a.capacity)
  }
})
