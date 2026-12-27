// SI for loads. Geometry in mm; public angles in degrees.
export const baseline = Object.freeze({
  gap: 5.4,
  diameter: 6,
  width: 16,
  length: 56,
  guard: 10,
  tolerance: 0.2,
  ballTol: 0.1,
  torque: 0.12,
  efficiency: 0.65,
  speed: 60,
  density: 1400,
})
export const variants = [{}, { guard: 15 }, { width: 20 }, { length: 64 }]
export const rad = Math.PI / 180
export function opening(p, degrees, z = 12 + p.length / 2) {
  let a = degrees * rad
  return 20 + (p.gap - 20) * Math.cos(a) + 2 * z * Math.sin(a)
}
export function evaluate(p, degrees) {
  const a = degrees * rad,
    z = 12 + p.length / 2
  const jac = (20 - p.gap) * Math.sin(a) + 2 * z * Math.cos(a) // mm/rad
  const margin = p.diameter - p.ballTol - p.gap - p.tolerance
  const volume = (p.width - 1.6) * 2 * (p.length - 3.2) * Math.min(p.guard, 16)
  const capacity = (volume * 0.55) / ((Math.PI * p.diameter ** 3) / 6)
  const material =
    2 *
    (1.2 * p.width * p.length +
      16 * 1.6 * p.length +
      2 * 1.6 * p.guard * (p.width - 4.6) +
      5 * 3 * 14 -
      2 * Math.PI * 1.1 ** 2 * 3)
  return {
    jac,
    margin,
    volume,
    capacity,
    material,
    load: (capacity * p.density * Math.PI * p.diameter ** 3) / 6e6,
    speed: jac * p.speed * rad,
    force: (p.efficiency * p.torque * 1000) / jac,
    required: jac / 1000 / p.efficiency,
    ratio: (10 * p.efficiency) / jac,
    rear: opening(p, degrees, 12),
    front: opening(p, degrees, 12 + p.length),
    mid: opening(p, degrees, z),
    travel: (opening(p, degrees, z) - p.gap) / 2,
  }
}
