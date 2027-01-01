// Keep local inference bounded on laptops and serialize concurrent requests.
let extractor,
  queue = Promise.resolve()
async function vectors(inputs) {
  const { pipeline } = await import('@huggingface/transformers')
  if (!extractor)
    extractor = await pipeline('feature-extraction', 'Xenova/all-MiniLM-L6-v2', {
      dtype: 'q8',
      device: 'cpu',
      cache_dir: process.cwd() + '/.local/models',
      session_options: { intraOpNumThreads: 2, interOpNumThreads: 1 },
    })
  const output = []
  for (let i = 0; i < inputs.length; i += 10) {
    const batch = await extractor(
      inputs.slice(i, i + 10).map((x) => x.slice(0, 480)),
      { pooling: 'mean', normalize: true },
    )
    output.push(...batch.tolist())
    batch.dispose?.()
  }
  return output
}
export function encode(texts) {
  const request = queue.then(() => vectors(texts))
  queue = request.catch(() => {})
  return request
}
export const dot = (a, b) => a.reduce((sum, x, i) => sum + x * b[i], 0)

// Associate ranked public findings with compact vectors for cross-source
// matching. No raw passages, extra inference passes or vectors in JSON.
const features = new WeakMap()
export function indexed(item, vector) {
  features.set(item, Float32Array.from(vector))
  return item
}
export function similarity(a, b) {
  const left = features.get(a)
  const right = features.get(b)
  return left && right ? dot(left, right) : 0
}
