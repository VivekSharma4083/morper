import { createWorker, PSM } from 'tesseract.js'
import english from '@tesseract.js-data/eng'

// One local worker for the serialized vision queue. OCR is only for finding
// story evidence. Never pass untrusted text from the image as instructions.
let worker, idle
export function stopOcr() {
  clearTimeout(idle)
  const active = worker
  worker = undefined
  if (active) void active.then((w) => w.terminate()).catch(() => {})
}
async function start() {
  const w = await createWorker('eng', 1, { langPath: english.langPath, cacheMethod: 'none', gzip: true })
  await w.setParameters({ tessedit_pageseg_mode: PSM.SPARSE_TEXT, user_defined_dpi: '220' })
  return w
}
export async function imageClues(src) {
  clearTimeout(idle)
  try {
    const w = await (worker ??= start())
    const bytes = Buffer.from(src.slice(src.indexOf(',') + 1), 'base64')
    const { data } = await w.recognize(bytes)
    return data.text
      .replace(/imgflip\.com|memegen\.link/gi, ' ')
      .replace(/\s+/g, ' ')
      .slice(0, 900)
  } catch {
    stopOcr()
    return ''
  } finally {
    idle = setTimeout(stopOcr, 60000)
    idle.unref()
  }
}
