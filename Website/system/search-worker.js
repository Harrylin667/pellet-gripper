import { search } from './search.js'
self.onmessage = async ({ data: { config, models, options } }) => {
  try {
    const result = await search(config, models, options, (progress) =>
      self.postMessage({ progress }),
    )
    self.postMessage({ result })
  } catch {
    self.postMessage({ error: true })
  }
}
