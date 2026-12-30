import { spawn } from 'node:child_process'
import { randomBytes } from 'node:crypto'
import { existsSync } from 'node:fs'
import { createServer } from 'node:net'
import { resolve } from 'node:path'
import { setTimeout as sleep } from 'node:timers/promises'

const runtimeDir = resolve('.local/writer/runtime')
const exe = resolve(runtimeDir, process.platform === 'win32' ? 'llama-server.exe' : 'llama-server')
export function localRuntime({ file, projectorFile, alias, threads = 4 }) {
  const model = resolve('.local/writer', file)
  const projector = projectorFile && resolve('.local/writer', projectorFile)
  const installed = () => existsSync(model) && existsSync(exe) && (!projector || existsSync(projector))
  let server, idle
  let pending = Promise.resolve()

  async function portNumber() {
    const socket = createServer()
    return new Promise((resolve, reject) => {
      socket.once('error', reject)
      socket.listen(0, '127.0.0.1', () => {
        const { port } = socket.address()
        socket.close(() => resolve(port))
      })
    })
  }
  function stop() {
    clearTimeout(idle)
    server?.child.kill()
    server = undefined
  }

  async function start() {
    if (server) return server
    const port = await portNumber()
    const token = randomBytes(24).toString('hex')
    const url = 'http://127.0.0.1:' + port
    const child = spawn(
      exe,
      [
        '--model',
        model,
        '--host',
        '127.0.0.1',
        '--port',
        String(port),
        '--threads',
        String(threads),
        '--threads-batch',
        String(threads),
        '--parallel',
        '1',
        '--ctx-size',
        projector && process.env.MORPER_COMPACT_VISION === '1' ? '1024' : '4096',
        '--no-webui',
        '--no-slots',
        '--no-warmup',
        '--alias',
        alias,
        ...(projector
          ? ['--mmproj', projector, '--image-max-tokens', '92', '--image-min-tokens', '48']
          : []),
      ],
      {
        stdio: 'ignore',
        windowsHide: true,
        env: {
          SystemRoot: process.env.SystemRoot,
          TEMP: process.env.TEMP,
          TMP: process.env.TMP,
          ...(process.platform === 'linux' ? { LD_LIBRARY_PATH: runtimeDir } : {}),
          LLAMA_API_KEY: token,
        },
      },
    )
    const instance = { child, url, token }
    server = instance
    const kill = () => child.kill()
    process.once('exit', kill)
    const clear = () => {
      process.off('exit', kill)
      if (server === instance) server = undefined
    }
    child.once('exit', clear)
    child.once('error', clear)
    child.unref()
    // Allow for a cold disk after Windows wakes from sleep.
    const deadline = Date.now() + (projector ? 90000 : 36000)
    while (Date.now() < deadline && server === instance) {
      await sleep(200)
      const r = await fetch(url + '/health', { signal: AbortSignal.timeout(900) }).catch(() => null)
      if (r?.ok) return instance
    }
    if (server === instance) stop()
    throw new Error('Local model failed to load')
  }

  // Serialize requests for this single-slot server, then release its RAM.
  function run(task) {
    const next = pending.then(async () => {
      clearTimeout(idle)
      try {
        return await task()
      } finally {
        idle = setTimeout(stop, 90000)
        idle.unref()
      }
    })
    pending = next.catch(() => {})
    return next
  }
  return { run, start, installed, stop }
}
