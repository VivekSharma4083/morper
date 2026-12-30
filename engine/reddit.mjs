import { readFileSync } from 'node:fs'
import { mkdir, writeFile, rm } from 'node:fs/promises'
import { homedir } from 'node:os'
import { join } from 'node:path'

const folder = join(process.env.LOCALAPPDATA || homedir(), 'Morper')
const settingsFile = join(folder, 'reddit.json')
const sessions = new WeakMap()
const enabled = (env) =>
  Boolean(env.MORPER_REDDIT_AGENT && (env.MORPER_REDDIT_TOKEN || confidential(env)))
function confidential(env) {
  return !!(env.MORPER_REDDIT_CLIENT_ID && env.MORPER_REDDIT_CLIENT_SECRET)
}
function error(code) {
  return Object.assign(new Error('Reddit ' + code), { code })
}

function session(env) {
  if (!sessions.has(env)) sessions.set(env, { until: 0, retry: 0 })
  return sessions.get(env)
}

async function credentials(env, state) {
  if (!confidential(env)) return env.MORPER_REDDIT_TOKEN
  if (state.until > Date.now()) return state.token
  if (!state.pending) {
    state.pending = (async () => {
      const login = Buffer.from(
        env.MORPER_REDDIT_CLIENT_ID + ':' + env.MORPER_REDDIT_CLIENT_SECRET,
      ).toString('base64')
      const r = await fetch('https://www.reddit.com/api/v1/access_token', {
        method: 'POST',
        redirect: 'error',
        signal: AbortSignal.timeout(10000),
        headers: {
          Authorization: 'Basic ' + login,
          'User-Agent': env.MORPER_REDDIT_AGENT,
          'Content-Type': 'application/x-www-form-urlencoded',
        },
        body: new URLSearchParams({ grant_type: 'client_credentials' }),
      })
      checkResponse(r, state)
      const data = await r.json()
      if (!data.access_token || typeof data.access_token !== 'string') throw error('invalid')
      state.token = data.access_token
      state.until = Date.now() + Math.max(0, Number(data.expires_in || 3600) - 90) * 1000
      return state.token
    })().finally(() => {
      state.pending = undefined
    })
  }
  return state.pending
}
function checkResponse(r, state) {
  if (r.status === 429) {
    state.retry = Date.now() + (Number(r.headers.get('retry-after')) || 60) * 1000
    throw error('limited')
  }
  if (r.status === 403) throw error('denied')
  if ([400, 401].includes(r.status)) throw error('invalid')
  if (!r.ok) throw error('offline')
}
export async function redditRequest(path, env) {
  if (!enabled(env)) throw error('missing')
  const state = session(env)
  if (Date.now() < state.retry) throw error('limited')
  for (let i = 0; i < 2; i++) {
    const token = await credentials(env, state)
    const r = await fetch('https://oauth.reddit.com/' + path, {
      headers: { Authorization: 'Bearer ' + token, 'User-Agent': env.MORPER_REDDIT_AGENT },
      signal: AbortSignal.timeout(8000),
      redirect: 'error',
    })
    if (r.status === 401 && i === 0 && confidential(env)) {
      state.until = 0
      continue
    }
    checkResponse(r, state)
    if (r.headers.get('x-ratelimit-remaining') === '0')
      state.retry = Date.now() + 1000 * (Number(r.headers.get('x-ratelimit-reset')) || 60)
    return r.json()
  }
}

function fromForm(data) {
  const id = String(data.id || '').trim(),
    secret = String(data.secret || '').trim()
  const user = String(data.user || '')
    .trim()
    .replace(/^\/?u\//, '')
  if (
    !/^[a-zA-Z0-9_-]{3,30}$/.test(user) ||
    !/^[\w-]{5,128}$/.test(id) ||
    !/^[\w.-]{8,256}$/.test(secret) ||
    data.approved !== true
  )
    throw error('form')
  return {
    MORPER_REDDIT_CLIENT_ID: id,
    MORPER_REDDIT_CLIENT_SECRET: secret,
    MORPER_REDDIT_AGENT: 'desktop:morper.movieguide:v1.0 (by /u/' + user + ')',
  }
}
function readConfig() {
  try {
    const data = JSON.parse(readFileSync(settingsFile, 'utf8'))
    return enabled(data) ? data : null
  } catch {
    return null
  }
}
export function redditConnection(env) {
  let stored = readConfig()
  let config = stored || env
  const status = () => ({
    configured: enabled(config),
    stored: !!stored,
    automatic: confidential(config),
  })
  return {
    status,
    current: () => config,
    async update(data) {
      if (data.action === 'disconnect' && stored) {
        await rm(settingsFile, { force: true })
        stored = null
        config = env
        return status()
      }
      const candidate = data.action === 'connect' ? fromForm(data) : config
      if (!['test', 'connect'].includes(data.action)) throw error('form')
      const test = await redditRequest(
        'r/movies/search?q=official%20discussion&restrict_sr=1&limit=1&raw_json=1',
        candidate,
      )
      if (!Array.isArray(test?.data?.children)) throw error('offline')
      if (data.action === 'connect') {
        await mkdir(folder, { recursive: true, mode: 0o700 })
        await writeFile(settingsFile, JSON.stringify(candidate), { mode: 0o600 })
        stored = candidate
        config = candidate
      }
      return { ...status(), verified: true }
    },
  }
}
export const redditEnabled = enabled
