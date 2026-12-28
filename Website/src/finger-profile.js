// Local coordinates of a closed right finger, in millimetres.
// The contact head spans Z 40..64. The stem stays on the V1 bolt axis.
export function fingerProfile(module) {
  const [inner, flank, stem] = {
    flat: [9.6, 0, 5],
    groove: [11.807746, 35, 5],
    mini: [8.8, 30, 6.6],
  }[module]
  const lip = inner - 12 * Math.tan((flank * Math.PI) / 180)
  return { inner, flank, stem, lip }
}

// Centered cases retain the original four-field URLs.
export function trialKey(r) {
  const parts = [r.module, r.object, r.width, r.mu]
  if (Number(r.offset)) parts.push(r.offset)
  return parts.join('/')
}
