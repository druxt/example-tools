/**
 * @jest-environment node
 */
import { request } from 'http'
import { connect } from 'net'
import {
  address,
  fetchPage,
  hold,
  image,
  spare,
  worthShowing,
} from '../../src/start/loading.mjs'
import { get, listen as serve } from './http'

/** Nuxt's loading screen as it is before the build has anything to report. */
const EMPTY =
  '<script>window.$STATE = {"error":null,"states":[],"hasErrors":false}</script><div class="nuxt_loading_screen"></div>'
/** The same screen once a bundle reports progress. */
const BUILDING = EMPTY.replace(
  '"states":[]',
  '"states":[{"name":"client","progress":40}]'
)
/** The same screen when the build failed. */
const FAILED = EMPTY.replace('"hasErrors":false', '"hasErrors":true')
/** A page the site rendered. */
const SITE =
  '<html><head><title>Home</title></head><body><script>window.__NUXT__={}</script></body></html>'

const last = (list) => list[list.length - 1]
const closing = []
afterEach(async () => {
  while (closing.length) await closing.pop()()
})

/** A server on this machine, on a port of its own, closed after the test. */
const listen = async (handler) => {
  const server = await serve(handler)
  closing.push(server.stop)
  return server
}

/** A port nothing is listening on, well away from the example's own. */
const freePort = async () => {
  const { port, stop } = await listen()
  await stop()
  return port
}

/** The loading page on a free port, in front of a stand-in for Nuxt. */
const front = async (nuxt, options = {}) => {
  const upstream = await listen(nuxt)
  const port = await freePort()
  const held = await hold({
    port,
    host: '127.0.0.1',
    inner: upstream.port,
    name: 'umami',
    ...options,
  })
  closing.push(async () => held.close())
  return {
    ...held,
    port,
    url: `http://127.0.0.1:${port}`,
    stopNuxt: upstream.stop,
  }
}

/** Waits until a check passes, for the watcher's quarter-second turns. */
const until = async (check, tries = 80) => {
  for (let attempt = 0; attempt < tries; attempt++) {
    if (await check()) return
    await new Promise((resolve) => setTimeout(resolve, 50))
  }
  throw new Error('The wait ran out.')
}

/** Silences and records console.log for one test. */
const logged = () => {
  const lines = []
  const log = console.log
  console.log = (line) => lines.push(line)
  closing.push(async () => {
    console.log = log
  })
  return lines
}

describe('image', () => {
  test('is the Druxt logo as a data address', () => {
    expect(image).toMatch(/^data:image\/svg\+xml;base64,[A-Za-z0-9+/]+=*$/)
    expect(Buffer.from(image.split(',')[1], 'base64').toString()).toContain(
      '<svg'
    )
  })
})

describe('worthShowing', () => {
  test('shows a page the site rendered', () => {
    expect(worthShowing(SITE)).toBe(true)
  })

  test('holds back the loading screen while it is empty', () => {
    expect(worthShowing(EMPTY)).toBe(false)
  })

  test('shows the loading screen once the build reports progress', () => {
    expect(worthShowing(BUILDING)).toBe(true)
  })

  test('shows the loading screen when the build has errors', () => {
    expect(worthShowing(FAILED)).toBe(true)
    expect(
      worthShowing(EMPTY.replace('"error":null', '"error":{"message":"No"}'))
    ).toBe(true)
  })

  test('holds back a page that is neither', () => {
    expect(worthShowing('')).toBe(false)
    expect(worthShowing('<html><body>Not found</body></html>')).toBe(false)
  })
})

describe('spare', () => {
  test('gives the first port when it is free', async () => {
    const port = await freePort()
    expect(await spare(port)).toBe(port)
  })

  test('passes over a port something is listening on', async () => {
    const server = await listen()
    const { port } = server
    const found = await spare(port)
    expect(found).toBeGreaterThan(port)
    expect(found).toBeLessThan(port + 20)
  })

  test('passes over a port that is spoken for', async () => {
    const port = await freePort()
    const found = await spare(port, [port])
    expect(found).toBeGreaterThan(port)
  })

  test('gives null when the next twenty are all taken', async () => {
    const taken = Array.from({ length: 20 }, (_, index) => 40000 + index)
    expect(await spare(40000, taken)).toBeNull()
  })

  test('stops at the last port there is', async () => {
    expect(await spare(65535, [65535])).toBeNull()
    expect(await spare(65536)).toBeNull()
  })
})

describe('fetchPage', () => {
  test('gives the answer, and rejects when there is none in time', async () => {
    const { url } = await listen((request, response) => {
      if (request.url === '/slow') return
      response.writeHead(302, { Location: '/other' })
      response.end(request.headers['x-asked'])
    })
    const answer = await fetchPage(url, { headers: { 'X-Asked': 'yes' } })
    expect(answer).toMatchObject({ status: 302, body: 'yes' })
    await expect(fetchPage(`${url}/slow`, { timeout: 50 })).rejects.toThrow()
  })
})

describe('hold', () => {
  test('answers every path with the loading page until Nuxt has something to show', async () => {
    const site = await front((request, response) => response.end(SITE))
    for (const path of ['/', '/recipes', '/_nuxt/app.js']) {
      const response = await get(`${site.url}${path}`)
      const html = response.body
      expect(response.status).toBe(200)
      expect(response.headers['content-type']).toBe('text/html; charset=utf-8')
      expect(response.headers['cache-control']).toBe('no-store')
      expect(response.headers['x-holding']).toBe(
        encodeURIComponent('Starting the mock Drupal...')
      )
      expect(html).toContain('<title>Starting the example</title>')
      expect(html).toContain('<p>Starting the mock Drupal...</p>')
      expect(html).toContain(image)
    }
  })

  test('answers its own page, so that a wait never has Nuxt render the site again', async () => {
    let rendered = 0
    const site = await front((request, response) => {
      rendered++
      response.end(SITE)
    })
    logged()
    const question = () => get(site.url, { headers: { 'X-Holding': 'ask' } })
    site.say('Starting Nuxt...')
    const waiting = await question()
    expect(waiting.status).toBe(204)
    expect(waiting.headers['x-example']).toBe('umami')
    expect(decodeURIComponent(waiting.headers['x-holding'])).toBe(
      'Starting Nuxt...'
    )
    site.watch()
    await until(async () => !(await question()).headers['x-holding'])
    for (let time = 0; time < 5; time++)
      expect((await question()).status).toBe(204)
    expect(rendered).toBe(1)
  })

  test('asks Nuxt for one page at a time, however long it takes', async () => {
    let asked = 0
    const site = await front((request, response) => {
      asked++
      setTimeout(() => response.end(SITE), 900)
    })
    logged()
    site.watch()
    await until(
      async () =>
        !(await get(site.url, { headers: { 'X-Holding': 'ask' } })).headers[
          'x-holding'
        ]
    )
    expect(asked).toBe(1)
  })

  test('says the line it is given, in the page and in the header', async () => {
    const site = await front((request, response) => response.end(SITE))
    site.say('Starting Nuxt...')
    const response = await get(site.url)
    expect(decodeURIComponent(response.headers['x-holding'])).toBe(
      'Starting Nuxt...'
    )
    expect(response.body).toContain('<p>Starting Nuxt...</p>')
  })

  test('keeps the loading page while Nuxt answers with an empty loading screen', async () => {
    let asked = 0
    const site = await front((request, response) => {
      asked++
      response.end(EMPTY)
    })
    site.watch()
    await until(() => asked >= 2)
    const response = await get(site.url)
    expect(response.headers).toHaveProperty('x-holding')
    expect(response.body).toContain('<title>Starting the example</title>')
  })

  test('keeps the loading page while Nuxt is not listening', async () => {
    const port = await freePort()
    const inner = await freePort()
    const held = await hold({ port, host: '127.0.0.1', inner })
    closing.push(async () => held.close())
    held.watch()
    await new Promise((resolve) => setTimeout(resolve, 600))
    const response = await get(`http://127.0.0.1:${port}/`)
    expect(response.headers).toHaveProperty('x-holding')
  })

  test('passes requests to Nuxt once it has a page worth showing', async () => {
    const lines = logged()
    const seen = []
    const site = await front((request, response) => {
      let body = ''
      request.on('data', (chunk) => (body += chunk))
      request.on('end', () => {
        seen.push({
          method: request.method,
          url: request.url,
          headers: request.headers,
          body,
        })
        if (request.url === '/missing') {
          response.writeHead(404, {
            'Content-Type': 'text/plain',
            'X-From': 'nuxt',
          })
          return response.end('Not here')
        }
        response.writeHead(200, { 'Content-Type': 'text/html' })
        response.end(SITE)
      })
    })
    site.watch()
    await until(
      async () => (await get(site.url)).headers['x-holding'] === undefined
    )

    const home = await get(`${site.url}/components?page=2`)
    expect(home.body).toBe(SITE)
    expect(last(seen)).toMatchObject({
      method: 'GET',
      url: '/components?page=2',
    })

    const missing = await get(`${site.url}/missing`)
    expect(missing.status).toBe(404)
    expect(missing.headers['x-from']).toBe('nuxt')
    expect(missing.body).toBe('Not here')

    const posted = await get(`${site.url}/jsonapi`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-Asked': 'yes' },
      body: '{"a":1}',
    })
    expect(posted.status).toBe(200)
    expect(last(seen)).toMatchObject({
      method: 'POST',
      url: '/jsonapi',
      body: '{"a":1}',
    })
    expect(last(seen).headers['x-asked']).toBe('yes')

    expect(lines).toEqual([`The example is at http://127.0.0.1:${site.port}/`])
  })

  test('hands over to the loading screen of a build that failed', async () => {
    logged()
    const site = await front((request, response) => response.end(FAILED))
    site.watch()
    await until(
      async () => (await get(site.url)).headers['x-holding'] === undefined
    )
    expect((await get(site.url)).body).toBe(FAILED)
  })

  test('names localhost when it listens on every address', async () => {
    const lines = logged()
    const upstream = await listen((request, response) => response.end(SITE))
    const port = await freePort()
    const held = await hold({ port, host: '0.0.0.0', inner: upstream.port })
    closing.push(async () => held.close())
    held.watch()
    await until(() => lines.length > 0)
    expect(lines).toEqual([`The example is at http://localhost:${port}/`])
  })

  test('puts an IPv6 host in brackets, so its address opens', () => {
    expect(address({ host: '::1', port: 3000 })).toBe('http://[::1]:3000/')
    expect(address({ host: '::', port: 3000 })).toBe('http://localhost:3000/')
  })

  test('answers 502 when Nuxt has gone', async () => {
    logged()
    const site = await front((request, response) => response.end(SITE))
    site.watch()
    await until(
      async () => (await get(site.url)).headers['x-holding'] === undefined
    )
    await site.stopNuxt()
    const response = await get(site.url)
    expect(response.status).toBe(502)
    expect(response.body).toBe('')
  })

  test('fails the request when Nuxt cuts its answer short', async () => {
    logged()
    let live = false
    const site = await front((request, response) => {
      if (!live) return response.end(SITE)
      response.writeHead(200, { 'Content-Length': '1000' })
      response.write('part')
      setTimeout(() => response.destroy(), 20)
    })
    site.watch()
    await until(
      async () => (await get(site.url)).headers['x-holding'] === undefined
    )
    live = true
    await expect(get(site.url)).rejects.toThrow()
  })

  /** Opens a connection that asks to change protocol, as a WebSocket does. */
  const upgrade = (port) =>
    new Promise((resolve) => {
      const asked = request({
        host: '127.0.0.1',
        port,
        path: '/_loading/ws',
        headers: { Connection: 'Upgrade', Upgrade: 'websocket' },
      })
      asked.on('upgrade', (response, socket) => resolve({ response, socket }))
      asked.on('error', (error) => resolve({ error }))
      asked.end()
    })

  test('refuses a connection that changes protocol while it holds the port', async () => {
    const site = await front((request, response) => response.end(SITE))
    const { error } = await upgrade(site.port)
    expect(error).toBeDefined()
  })

  test('passes a connection that changes protocol to Nuxt, byte for byte', async () => {
    logged()
    const upstream = await listen((request, response) => response.end(SITE))
    upstream.server.on('upgrade', (request, socket) => {
      socket.write(
        `HTTP/1.1 101 Switching Protocols\r\nConnection: Upgrade\r\nUpgrade: websocket\r\nX-Path: ${request.url}\r\n\r\n`
      )
      socket.on('data', (data) => socket.write(`echo:${data}`))
    })
    const port = await freePort()
    const held = await hold({ port, host: '127.0.0.1', inner: upstream.port })
    closing.push(async () => held.close())
    held.watch()
    await until(
      async () =>
        (await get(`http://127.0.0.1:${port}/`)).headers['x-holding'] ===
        undefined
    )

    const { response, socket } = await upgrade(port)
    expect(response.statusCode).toBe(101)
    expect(response.headers['x-path']).toBe('/_loading/ws')
    const answer = new Promise((resolve) =>
      socket.once('data', (data) => resolve(String(data)))
    )
    socket.write('ping')
    expect(await answer).toBe('echo:ping')
    socket.destroy()
  })

  test('ends the connection to Nuxt when the browser drops its own', async () => {
    logged()
    const upstream = await listen((request, response) => response.end(SITE))
    let ended = false
    upstream.server.on('upgrade', (request, socket) => {
      socket.on('error', () => {})
      // Read, or it never says that the other side ended.
      socket.on('end', () => (ended = true)).resume()
      socket.write(
        'HTTP/1.1 101 Switching Protocols\r\nConnection: Upgrade\r\nUpgrade: websocket\r\n\r\n'
      )
    })
    const port = await freePort()
    const held = await hold({ port, host: '127.0.0.1', inner: upstream.port })
    closing.push(async () => held.close())
    held.watch()
    await until(
      async () =>
        (await get(`http://127.0.0.1:${port}/`)).headers['x-holding'] ===
        undefined
    )
    const { socket } = await upgrade(port)
    socket.resetAndDestroy()
    await until(() => ended)
  })

  test('drops a connection that changes protocol when Nuxt has gone', async () => {
    logged()
    const site = await front((request, response) => response.end(SITE))
    site.watch()
    await until(
      async () => (await get(site.url)).headers['x-holding'] === undefined
    )
    await site.stopNuxt()
    const { error } = await upgrade(site.port)
    expect(error).toBeDefined()
  })

  test('says so in the terminal, once, when Nuxt never answers', async () => {
    const { warn } = console
    const said = []
    console.warn = (line) => said.push(line)
    closing.push(async () => (console.warn = warn))
    const inner = await freePort()
    const held = await hold({
      port: await freePort(),
      host: '127.0.0.1',
      inner,
      patience: 50,
    })
    closing.push(async () => held.close())
    held.watch()
    await new Promise((resolve) => setTimeout(resolve, 200))
    expect(said).toEqual([expect.stringContaining(`port ${inner}`)])
  })

  test("shows a Nuxt with this launch's mark, and never another one", async () => {
    logged()
    const handler = (own) => (request, response) => {
      if (request.headers['x-example-mark'] === 'ask') {
        response.setHeader('X-Example-Mark', own)
      }
      response.end(SITE)
    }
    const waiting = async ({ url }) => 'x-holding' in (await get(url)).headers
    const mine = await front(handler('one'), { mark: 'one' })
    mine.watch()
    await until(async () => !(await waiting(mine)))
    const another = await front(handler('two'), { mark: 'one' })
    another.watch()
    await new Promise((resolve) => setTimeout(resolve, 700))
    expect(await waiting(another)).toBe(true)
  })

  test('says so when another server has the port Nuxt was to take', async () => {
    const { warn } = console
    const said = []
    console.warn = (line) => said.push(line)
    closing.push(async () => (console.warn = warn))
    const other = await listen((request, response) =>
      response.end('<h1>Something else</h1>')
    )
    const inner = other.port
    const held = await hold({
      port: await freePort(),
      host: '127.0.0.1',
      inner,
      patience: 400,
    })
    closing.push(async () => held.close())
    held.watch()
    await until(() => said.length)
    expect(said).toEqual([expect.stringContaining(`port ${inner}`)])
  })

  test('rejects when the port is taken', async () => {
    const server = await listen()
    await expect(
      hold({ port: server.port, host: '127.0.0.1', inner: 1 })
    ).rejects.toThrow(/EADDRINUSE/)
  })

  test('closes before it was asked to watch', async () => {
    const port = await freePort()
    const held = await hold({ port, host: '127.0.0.1', inner: 1 })
    held.close()
    await until(async () => {
      try {
        await new Promise((resolve, reject) => {
          const socket = connect(port, '127.0.0.1', () => {
            socket.destroy()
            resolve()
          })
          socket.on('error', reject)
        })
        return false
      } catch (e) {
        return true
      }
    })
  })
})
