// The single-file build already has all assets. In Pages, request only the data needed now.
const pending = new Map()
export function loadAsset(key) {
  if (assets[key]) return Promise.resolve(assets[key])
  if (!pending.has(key)) {
    pending.set(
      key,
      new Promise((resolve, reject) => {
        const file = assets[key + 'File']
        const fail = () => reject(new Error('Asset unavailable: ' + key))
        if (!file) return fail()
        const script = document.createElement('script')
        script.src = file
        script.onload = () => (assets[key] ? resolve(assets[key]) : fail())
        script.onerror = fail
        document.head.appendChild(script)
      }),
    )
  }
  return pending.get(key).catch((error) => {
    // A failed optional download must be retryable without reloading bench notes.
    pending.delete(key)
    throw error
  })
}
