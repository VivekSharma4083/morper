import { test } from 'node:test'
import assert from 'node:assert/strict'
import { redditRequest } from '../engine/reddit.mjs'
import { api } from '../sources.mjs'

const config = () => ({
  MORPER_REDDIT_CLIENT_ID: 'client_id',
  MORPER_REDDIT_CLIENT_SECRET: 'mock-client-secret',
  MORPER_REDDIT_AGENT: 'desktop:morper.test:v1 (by /u/test)',
})
test('app-only credentials exchange once, renew after rejection, never disclose app secret to resource servers', async (t) => {
  const env = config()
  let tokens = 0,
    calls = 0
  t.mock.method(globalThis, 'fetch', async (url, options) => {
    if (url === 'https://www.reddit.com/api/v1/access_token') {
      assert.equal(options.body.get('grant_type'), 'client_credentials')
      assert.equal(
        options.headers.Authorization,
        'Basic ' + Buffer.from('client_id:mock-client-secret').toString('base64'),
      )
      return Response.json({ access_token: 'key' + ++tokens, expires_in: 3600 })
    }
    assert.ok(url.startsWith('https://oauth.reddit.com/'))
    assert.equal(options.headers.Authorization, 'Bearer key' + tokens)
    calls++
    if (calls === 2) return new Response('', { status: 401 })
    return Response.json({ data: { children: [] } })
  })
  for (let n = 0; n < 3; n++) await redditRequest('search?q=test', env)
  assert.equal(tokens, 2)
  assert.equal(calls, 4)
})
test('Reddit retry-after pauses further requests', async (t) => {
  const env = config()
  let calls = 0
  t.mock.method(globalThis, 'fetch', async () => {
    calls++
    return new Response('', { status: 429, headers: { 'retry-after': '45' } })
  })
  for (let n = 0; n < 2; n++) await assert.rejects(redditRequest('search', env), { code: 'limited' })
  assert.equal(calls, 1)
})
test('connection management requires loopback and same-origin requests, status never returns secrets', async () => {
  const middleware = api(config())
  const run = async (method, address, origin) => {
    let output
    const res = {
      setHeader() {},
      end(body) {
        output = body
      },
    }
    await middleware(
      {
        url: '/connections',
        method,
        socket: { remoteAddress: address },
        headers: { host: 'localhost:5173', origin },
      },
      res,
    )
    assert.ok(!output.includes('mock-client-secret'))
    return res.statusCode
  }
  assert.equal(await run('GET', '127.0.0.1'), 200)
  assert.equal(await run('POST', '127.0.0.1', 'https://example.com'), 403)
  assert.equal(await run('GET', '192.168.1.2'), 403)
  assert.equal(await run('POST', '127.0.0.1'), 403)
})
