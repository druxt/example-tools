/**
 * @jest-environment node
 */
import { spawn } from 'child_process'
import { EventEmitter } from 'events'
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'fs'
import { tmpdir } from 'os'
import { join } from 'path'
import {
  backend,
  backendBeside,
  command,
  drupalOf,
  mockArgs,
  nuxtArgs,
  plan,
  ready,
  run,
  running,
  start,
  take,
  together,
} from '../../src/start/index.mjs'
import { listen } from './http'

const LEGACY = Number(process.versions.node.split('.')[0]) > 16
const last = (list) => list[list.length - 1]

describe('take', () => {
  test('takes an option by its long name', () => {
    expect(take(['dev', '--port', '4000', '--quiet'], '--port', '-p')).toEqual({
      value: '4000',
      rest: ['dev', '--quiet'],
    })
  })

  test('takes an option by its short name', () => {
    expect(take(['dev', '-p', '4000'], '--port', '-p')).toEqual({
      value: '4000',
      rest: ['dev'],
    })
  })

  test('takes an option written with its value after the short name', () => {
    expect(take(['dev', '-p4000'], '--port', '-p')).toEqual({
      value: '4000',
      rest: ['dev'],
    })
    expect(take(['-H0.0.0.0', '-o'], '--hostname', '-H')).toEqual({
      value: '0.0.0.0',
      rest: ['-o'],
    })
  })

  test('takes an option written with an equals sign', () => {
    expect(take(['--port=4000', 'dev'], '--port', '-p')).toEqual({
      value: '4000',
      rest: ['dev'],
    })
  })

  test('keeps the last value when the option is given twice', () => {
    expect(take(['-p', '4000', '--port', '5000'], '--port', '-p')).toEqual({
      value: '5000',
      rest: [],
    })
  })

  test('leaves the arguments alone when the option is not there', () => {
    expect(take(['dev', '--portable'], '--port', '-p')).toEqual({
      value: undefined,
      rest: ['dev', '--portable'],
    })
  })

  test('has no value when the option ends the arguments', () => {
    expect(take(['dev', '--port'], '--port', '-p')).toEqual({
      value: undefined,
      rest: ['dev'],
    })
  })
})

describe('plan', () => {
  test('is Nuxt dev on port 3000 of localhost when nothing is asked', () => {
    expect(plan([], {})).toEqual({
      given: ['dev'],
      rest: ['dev'],
      port: 3000,
      host: 'localhost',
      front: true,
    })
  })

  test('reads the port and the host Nuxt is given', () => {
    expect(
      plan(['dev', '-p', '4000', '--hostname', '0.0.0.0', '--quiet'], {})
    ).toEqual({
      given: ['dev', '-p', '4000', '--hostname', '0.0.0.0', '--quiet'],
      rest: ['dev', '--quiet'],
      port: 4000,
      host: '0.0.0.0',
      front: true,
    })
    expect(plan(['dev', '-H', 'example.test'], {}).host).toBe('example.test')
  })

  test("reads the host from Nuxt's variables, NUXT_HOST first", () => {
    expect(plan(['dev'], { HOST: 'a.test' }).host).toBe('a.test')
    expect(plan(['dev'], { HOST: 'a.test', NUXT_HOST: 'b.test' }).host).toBe(
      'b.test'
    )
    expect(
      plan(['dev', '-H', 'c.test'], { HOST: 'a.test', NUXT_HOST: 'b.test' })
        .host
    ).toBe('c.test')
  })

  test('takes arguments that begin with an option as the dev command', () => {
    expect(plan(['--port', '4000'], {})).toMatchObject({
      rest: [],
      port: 4000,
      front: true,
    })
  })

  test('has no loading page for another command', () => {
    expect(plan(['build'], {})).toMatchObject({
      given: ['build'],
      front: false,
    })
    expect(plan(['start', '--port', '4000'], {}).front).toBe(false)
  })

  test('has no loading page when the port is not a number', () => {
    expect(plan(['dev', '--port', 'auto'], {}).front).toBe(false)
    // Any free port, which the page would not know.
    expect(plan(['dev', '--port', '0'], {}).front).toBe(false)
    expect(plan(['dev', '--port'], {})).toMatchObject({
      port: 3000,
      front: true,
    })
  })
})

describe('drupalOf', () => {
  test('is the Drupal DRUXT_BASE_URL names, without spaces or a slash at its end', () => {
    expect(drupalOf({ DRUXT_BASE_URL: 'https://drupal.example' })).toBe(
      'https://drupal.example'
    )
    expect(drupalOf({ DRUXT_BASE_URL: ' https://drupal.example/ ' })).toBe(
      'https://drupal.example'
    )
  })

  test('is nothing when the variable is empty or missing', () => {
    expect(drupalOf({})).toBe('')
    expect(drupalOf({ DRUXT_BASE_URL: '//' })).toBe('')
    expect(drupalOf({ DRUXT_BASE_URL: '  ' })).toBe('')
  })
})

describe('backend', () => {
  test('is the Drupal that is named, with no mock', () => {
    expect(
      backend({
        DRUXT_BASE_URL: 'https://drupal.example',
        DRUXT_MOCK_PORT: '4100',
      })
    ).toEqual({
      mock: false,
      url: 'https://drupal.example',
    })
  })

  test('is the mock on its own port when no Drupal is named', () => {
    expect(backend({})).toEqual({
      mock: true,
      url: 'http://127.0.0.1:3005',
      port: 3005,
    })
  })

  test('is the mock on the port asked for', () => {
    expect(backend({ DRUXT_MOCK_PORT: '4100' })).toEqual({
      mock: true,
      url: 'http://127.0.0.1:4100',
      port: 4100,
    })
  })

  test("keeps the mock's own port when the one asked for is not a port", () => {
    for (const port of ['soon', '0', '-1', '4100.5']) {
      expect(backend({ DRUXT_MOCK_PORT: port }).port).toBe(3005)
    }
  })

  test('reads the environment of this process unless given another', () => {
    const before = process.env.DRUXT_BASE_URL
    process.env.DRUXT_BASE_URL = 'https://drupal.example'
    try {
      expect(backend()).toEqual({ mock: false, url: 'https://drupal.example' })
    } finally {
      if (before === undefined) delete process.env.DRUXT_BASE_URL
      else process.env.DRUXT_BASE_URL = before
    }
  })
})

describe('backendBeside', () => {
  const find = async (from) => from + 4

  test("gives the mock another port when the site has the mock's own", async () => {
    expect((await backendBeside({}, 3005, find)).port).toBe(3010)
    expect((await backendBeside({}, 3000, find)).port).toBe(3005)
    // None is free: the mock keeps its own, and says so itself.
    expect((await backendBeside({}, 3005, async () => null)).port).toBe(3005)
  })

  test('keeps a port that was asked for, and a Drupal that was named', async () => {
    const asked = { DRUXT_MOCK_PORT: '4100' }
    expect((await backendBeside(asked, 4100, find)).port).toBe(4100)
    const named = { DRUXT_BASE_URL: 'https://drupal.example' }
    expect((await backendBeside(named, 3005, find)).mock).toBe(false)
  })
})

describe('mockArgs', () => {
  test('serves the preset on the port, on this machine alone', () => {
    expect(mockArgs({ preset: 'umami' }, 4100)).toEqual([
      'serve',
      'umami',
      '--port',
      '4100',
      '--host',
      '127.0.0.1',
      '--quiet',
    ])
  })

  test("adds the example's own answers over the preset", () => {
    const args = mockArgs(
      {
        preset: 'umami',
        overlays: ['mock/a.json', 'mock/b.json'],
        extension: 'mock/extension.mjs',
      },
      4100
    )
    expect(args.slice(7)).toEqual([
      '--overlay',
      'mock/a.json',
      '--overlay',
      'mock/b.json',
      '--extension',
      'mock/extension.mjs',
    ])
  })
})

describe('nuxtArgs', () => {
  const asked = plan(['dev', '--port', '4000', '-H', '0.0.0.0', '--quiet'], {})

  test('puts Nuxt behind the loading page, on its own port and on this machine', () => {
    expect(nuxtArgs(asked, 4001)).toEqual([
      'dev',
      '--quiet',
      '--port',
      '4001',
      '--hostname',
      '127.0.0.1',
    ])
  })

  test('starts Nuxt as it was asked to when there is no loading page', () => {
    expect(nuxtArgs(asked, null)).toEqual([
      'dev',
      '--port',
      '4000',
      '-H',
      '0.0.0.0',
      '--quiet',
    ])
  })
})

describe('command', () => {
  let root
  const install = (name, manifest) => {
    mkdirSync(join(root, 'node_modules', name), { recursive: true })
    writeFileSync(join(root, 'node_modules', name, 'package.json'), manifest)
  }
  beforeEach(() => {
    root = mkdtempSync(join(tmpdir(), 'example-command-'))
  })
  afterEach(() => rmSync(root, { recursive: true, force: true }))

  test("runs the command's own file with this Node", () => {
    install('one', JSON.stringify({ bin: 'dist/cli.js' }))
    expect(
      command('one', ['serve', '--port', '1'], { root, webcontainer: false })
    ).toEqual([
      process.execPath,
      [
        join(root, 'node_modules', 'one', 'dist/cli.js'),
        'serve',
        '--port',
        '1',
      ],
    ])
  })

  test('finds the command among several by the name of the package', () => {
    install(
      'two',
      JSON.stringify({ bin: { other: 'bin/other.js', two: 'bin/two.js' } })
    )
    expect(command('two', [], { root, webcontainer: false })).toEqual([
      process.execPath,
      [join(root, 'node_modules', 'two', 'bin/two.js')],
    ])
  })

  test('falls back to npx when the package is not installed', () => {
    expect(command('three', ['dev'], { root, webcontainer: false })).toEqual([
      'npx',
      ['three', 'dev'],
    ])
  })

  test('falls back to npx when the package has no command of its name', () => {
    install('four', JSON.stringify({ bin: { other: 'bin/other.js' } }))
    install('five', JSON.stringify({}))
    install('six', 'not json')
    for (const name of ['four', 'five', 'six']) {
      expect(command(name, [], { root, webcontainer: false })).toEqual([
        'npx',
        [name],
      ])
    }
  })

  test('keeps npx in a WebContainer', () => {
    install('one', JSON.stringify({ bin: 'dist/cli.js' }))
    expect(command('one', ['serve'], { root, webcontainer: true })).toEqual([
      'npx',
      ['one', 'serve'],
    ])
  })

  test("looks in the example's own packages unless told otherwise", () => {
    expect(command('a-package-that-is-not-installed', [])).toEqual([
      'npx',
      ['a-package-that-is-not-installed'],
    ])
  })
})

describe('run', () => {
  test('starts a program with variables added to the environment', async () => {
    const child = run(
      process.execPath,
      [
        '-e',
        'process.exit(process.env.RUN_TEST === "yes" && process.env.PATH ? 7 : 1)',
      ],
      { RUN_TEST: 'yes' }
    )
    expect(await new Promise((resolve) => child.on('exit', resolve))).toBe(7)
  })
})

describe('together', () => {
  /** A stand-in for the process: records the code it was told to exit with. */
  const host = () => {
    const fake = new EventEmitter()
    fake.codes = []
    fake.exit = (code) => fake.codes.push(code)
    return fake
  }
  /** A stand-in for a child process: records that it was told to stop. */
  const child = () => {
    const fake = new EventEmitter()
    fake.killed = 0
    fake.kill = () => fake.killed++
    return fake
  }

  test('gives back the process it takes in', () => {
    const one = child()
    expect(together({ process: host() }).add(one)).toBe(one)
  })

  test('stops the others, and exits with its code, when one exits', () => {
    const fake = host()
    const group = together({ process: fake })
    const [mock, nuxt] = [group.add(child()), group.add(child())]
    nuxt.emit('exit', 3, null)
    expect(mock.killed).toBe(1)
    expect(fake.codes).toEqual([3])
  })

  test('fails when a signal ends one before anything asked it to stop', () => {
    const fake = host()
    const group = together({ process: fake })
    const [mock, nuxt] = [group.add(child()), group.add(child())]
    mock.emit('exit', null, 'SIGKILL')
    expect(nuxt.killed).toBe(1)
    expect(fake.codes).toEqual([1])
  })

  test('keeps its first exit code when stopping ends the others by signal', () => {
    const fake = host()
    const group = together({ process: fake })
    const [mock, nuxt] = [group.add(child()), group.add(child())]
    nuxt.emit('exit', 0, null)
    mock.emit('exit', null, 'SIGTERM')
    expect(fake.codes).toEqual([0])
  })

  test.each([
    ['SIGHUP', 129],
    ['SIGINT', 130],
    ['SIGTERM', 143],
  ])('stops them all on %s, and exits with %i', (signal, code) => {
    const fake = host()
    const group = together({ process: fake })
    const children = [group.add(child()), group.add(child())]
    fake.emit(signal)
    expect(children.map(({ killed }) => killed)).toEqual([1, 1])
    expect(fake.codes).toEqual([code])
  })

  test('stops them all however the process ends', () => {
    const fake = host()
    const group = together({ process: fake })
    const children = [group.add(child()), group.add(child())]
    fake.emit('exit', 1)
    expect(children.map(({ killed }) => killed)).toEqual([1, 1])
    expect(fake.codes).toEqual([])
  })

  test('stops when asked, with 0 unless given a code', () => {
    const fake = host()
    const group = together({ process: fake })
    const one = group.add(child())
    group.stop()
    one.emit('exit', null, 'SIGTERM')
    expect(one.killed).toBe(1)
    expect(fake.codes).toEqual([0])
    const other = host()
    together({ process: other }).stop(2)
    expect(other.codes).toEqual([2])
  })

  test('acts for this process unless given another', () => {
    const before = process.listenerCount('SIGTERM')
    together()
    expect(process.listenerCount('SIGTERM')).toBe(before + 1)
    for (const event of ['SIGHUP', 'SIGINT', 'SIGTERM', 'exit']) {
      process.removeListener(event, last(process.listeners(event)))
    }
  })
})

describe('the processes of a real group', () => {
  const fixture = join(__dirname, 'fixtures/group.mjs')
  const alive = (pid) => {
    try {
      process.kill(pid, 0)
      return true
    } catch (e) {
      return false
    }
  }
  const gone = async (pids) => {
    for (let attempt = 0; attempt < 100; attempt++) {
      if (!pids.some(alive)) return true
      await new Promise((resolve) => setTimeout(resolve, 50))
    }
    return false
  }
  /** Starts the fixture and waits for the ids of the two it keeps together. */
  const start = () =>
    new Promise((resolve) => {
      const parent = spawn(process.execPath, [fixture], {
        stdio: ['ignore', 'pipe', 'inherit'],
      })
      const exited = new Promise((done) =>
        parent.on('exit', (code, signal) => done({ code, signal }))
      )
      parent.stdout.once('data', (data) =>
        resolve({ parent, exited, pids: JSON.parse(String(data)) })
      )
    })
  const started = []
  afterEach(() => {
    for (const pid of started.splice(0))
      if (alive(pid)) process.kill(pid, 'SIGKILL')
  })

  test.each([
    ['SIGTERM', 143],
    ['SIGINT', 130],
  ])('none outlives the group when it is sent %s', async (signal, code) => {
    const { parent, exited, pids } = await start()
    started.push(parent.pid, ...pids)
    expect(pids.every(alive)).toBe(true)
    parent.kill(signal)
    expect(await exited).toEqual({ code, signal: null })
    expect(await gone(pids)).toBe(true)
  })

  test('none outlives one of them', async () => {
    const { parent, exited, pids } = await start()
    started.push(parent.pid, ...pids)
    process.kill(pids[1], 'SIGTERM')
    // One of them ended by a signal nobody here sent: the example failed.
    expect(await exited).toEqual({ code: 1, signal: null })
    expect(await gone(pids)).toBe(true)
  })
})

describe('ready', () => {
  let server
  let url
  let answers
  beforeEach(async () => {
    answers = []
    server = await listen((request, response) => {
      response.writeHead(answers.shift() || 200)
      response.end()
    })
    url = `${server.url}/jsonapi`
  })
  afterEach(() => server.stop())

  test('resolves once the mock answers', async () => {
    await expect(ready({ url, attempts: 1, wait: 1 })).resolves.toBeUndefined()
  })

  test('asks again while the answer is an error', async () => {
    answers.push(503, 503)
    await expect(ready({ url, attempts: 3, wait: 1 })).resolves.toBeUndefined()
    expect(answers).toEqual([])
  })

  test('rejects when the mock never answers', async () => {
    answers.push(503, 503)
    await expect(ready({ url, attempts: 2, wait: 1 })).rejects.toThrow(
      `The mock did not answer at ${url}.`
    )
  })

  test('rejects when nothing is listening', async () => {
    await server.stop()
    await expect(ready({ url, attempts: 2, wait: 1 })).rejects.toThrow(
      'The mock did not answer'
    )
  })
})

// A codespace runs `npm run dev` each time the reader reconnects, while the
// example from the last time may still be running.
describe('running', () => {
  const servers = []
  const serve = async (handler) => {
    const server = await listen(handler)
    servers.push(server)
    return server.url
  }
  const closed = async () => {
    const { stop, url } = await listen()
    await stop()
    return url
  }
  afterEach(() => Promise.all(servers.splice(0).map(({ stop }) => stop())))

  test("says so when the mock answers, and the example's own server", async () => {
    const url = await serve((request, response) => response.end())
    const site = await serve((request, response) =>
      response.writeHead(204, { 'X-Example': 'umami' }).end()
    )
    await expect(running({ url, site, name: 'umami' })).resolves.toBe('running')
  })

  test('says when the loading page still answers for the site', async () => {
    const url = await serve((request, response) => response.end())
    const site = await serve((request, response) =>
      response
        .writeHead(204, { 'X-Example': 'umami', 'X-Holding': 'Starting' })
        .end()
    )
    await expect(running({ url, site, name: 'umami' })).resolves.toBe(
      'starting'
    )
  })

  test.each([
    ['another example', { 'X-Example': 'another' }, ''],
    ['another Nuxt site', {}, '<script>window.__NUXT__={}</script>'],
    ['another server', {}, '<h1>Something else</h1>'],
  ])("is nothing when %s has the site's port", async (who, headers, body) => {
    const url = await serve((request, response) => response.end())
    const site = await serve((request, response) =>
      response.writeHead(200, headers).end(body)
    )
    await expect(running({ url, site, name: 'umami' })).resolves.toBe('')
  })

  test('is nothing when one of the two is not listening', async () => {
    const url = await serve((request, response) => response.end())
    await expect(
      running({ url, site: await closed(), name: 'umami' })
    ).resolves.toBe('')
  })

  test('gives up quickly on a port that never answers', async () => {
    const url = await serve()
    const site = await serve((request, response) => response.end())
    const began = Date.now()
    await expect(running({ url, site, timeout: 100 })).resolves.toBe('')
    expect(Date.now() - began).toBeLessThan(2000)
  })
})

describe('start', () => {
  const main = (argv, use) => start({ preset: 'umami' }, argv, use)
  const mark = expect.stringMatching(/^[\da-f-]{36}$/)

  // The host comes from the environment when no argument names one, so the
  // shell running the tests must not choose it.
  const saved = {}
  beforeEach(() => {
    for (const name of ['HOST', 'NUXT_HOST']) {
      saved[name] = process.env[name]
      delete process.env[name]
    }
  })
  afterEach(() => {
    for (const [name, value] of Object.entries(saved)) {
      if (value === undefined) delete process.env[name]
      else process.env[name] = value
    }
  })

  /** The pieces main works with, each recording what it was asked. */
  const parts = ({ sparePort = 3001, holds = true, already = '' } = {}) => {
    const calls = []
    const front = {
      say: (line) => calls.push(['say', line]),
      watch: () => calls.push(['watch']),
    }
    return {
      calls,
      env: {},
      running: async (where) => (calls.push(['running', where]), already),
      log: (line) => calls.push(['log', line]),
      spare: async (...args) => (calls.push(['spare', ...args]), sparePort),
      hold: async (site) => {
        calls.push(['hold', site])
        if (!holds) throw new Error('EADDRINUSE')
        return front
      },
      together: () => ({ add: (child) => (calls.push(['add', child]), child) }),
      command: (name, args) => [name, args],
      run: (program, args, env) => ({ program, args, env }),
      ready: async (where) => calls.push(['ready', where]),
    }
  }
  const mock = {
    program: 'decoupled-drupal-mock',
    args: [
      'serve',
      'umami',
      '--port',
      '3005',
      '--host',
      '127.0.0.1',
      '--quiet',
    ],
    env: undefined,
  }
  const api = 'http://127.0.0.1:3005/jsonapi'
  const ready = ['ready', { url: api }]
  const nuxt = (args, url, drupal = 'http://127.0.0.1:3005') => ({
    program: 'nuxt',
    args,
    env: {
      // Node 16 has no such option, and does not start when given it.
      NODE_OPTIONS: LEGACY
        ? expect.stringMatching(/(^| )--openssl-legacy-provider$/)
        : expect.not.stringContaining('openssl'),
      DRUXT_EXAMPLE_URL: url || '',
      DRUXT_EXAMPLE_MARK: url ? mark : '',
      DRUXT_BASE_URL: drupal,
    },
  })

  test('holds the port, starts the mock, waits for it, then starts Nuxt behind the page', async () => {
    const use = parts()
    await main([], use)
    expect(use.calls).toEqual([
      ['running', { url: api, site: 'http://localhost:3000/', name: 'umami' }],
      ['spare', 3001, [3005]],
      [
        'hold',
        { port: 3000, host: 'localhost', inner: 3001, name: 'umami', mark },
      ],
      ['add', mock],
      ready,
      ['say', 'Starting Nuxt...'],
      [
        'add',
        nuxt(
          ['dev', '--port', '3001', '--hostname', '127.0.0.1'],
          'http://localhost:3000/'
        ),
      ],
      ['watch'],
    ])
  })

  test('holds the port and the host Nuxt was given', async () => {
    const use = parts({ sparePort: 4003 })
    await main(['dev', '-p', '4000', '-H', '0.0.0.0'], use)
    expect(use.calls.slice(1, 3)).toEqual([
      ['spare', 4001, [3005]],
      [
        'hold',
        { port: 4000, host: '0.0.0.0', inner: 4003, name: 'umami', mark },
      ],
    ])
    expect(use.calls).toContainEqual([
      'add',
      nuxt(
        ['dev', '--port', '4003', '--hostname', '127.0.0.1'],
        'http://localhost:4000/'
      ),
    ])
  })

  test('starts Nuxt as asked when no port is free for it', async () => {
    const use = parts({ sparePort: null })
    await main(['dev', '--port', '4000'], use)
    expect(use.calls).toEqual([
      ['running', { url: api, site: 'http://localhost:4000/', name: 'umami' }],
      ['spare', 4001, [3005]],
      ['add', mock],
      ready,
      ['add', nuxt(['dev', '--port', '4000'])],
    ])
  })

  test('starts Nuxt as asked when the port cannot be held', async () => {
    const use = parts({ holds: false })
    await main(['dev', '--port', '4000'], use)
    expect(use.calls.map(([name]) => name)).toEqual([
      'running',
      'spare',
      'hold',
      'add',
      'ready',
      'add',
    ])
    expect(last(use.calls)).toEqual(['add', nuxt(['dev', '--port', '4000'])])
  })

  test('leaves a example that is already running alone, and says where it is', async () => {
    const use = parts({ already: 'running' })
    await main([], use)
    expect(use.calls).toEqual([
      ['running', { url: api, site: 'http://localhost:3000/', name: 'umami' }],
      ['log', 'The example is already running: open http://localhost:3000/'],
    ])
  })

  test('says when that example is still starting', async () => {
    const use = parts({ already: 'starting' })
    await main([], use)
    expect(last(use.calls)).toEqual([
      'log',
      'The example is already starting: open http://localhost:3000/',
    ])
  })

  test('says when the mock is asked to have the port of the site', async () => {
    const env = { DRUXT_MOCK_PORT: '3000' }
    const use = { ...parts(), env }
    await expect(main([], use)).rejects.toThrow('DRUXT_MOCK_PORT is 3000')
    expect(use.calls).toHaveLength(1)
    // Nuxt's build listens on no port.
    await main(['build'], { ...parts(), env })
  })

  test('finds a example already running on an IPv6 host', async () => {
    const use = parts({ already: 'running' })
    await main(['dev', '-H', '::1'], use)
    expect(use.calls[0]).toEqual([
      'running',
      { url: api, site: 'http://[::1]:3000/', name: 'umami' },
    ])
  })

  test('has no loading page for a build', async () => {
    const use = parts()
    await main(['build'], use)
    expect(use.calls).toEqual([['add', mock], ready, ['add', nuxt(['build'])]])
  })

  test('starts the mock on the port asked for, and points Nuxt at it', async () => {
    const use = { ...parts(), env: { DRUXT_MOCK_PORT: '4100' } }
    await main(['build'], use)
    expect(use.calls).toEqual([
      [
        'add',
        {
          ...mock,
          args: [
            'serve',
            'umami',
            '--port',
            '4100',
            '--host',
            '127.0.0.1',
            '--quiet',
          ],
        },
      ],
      ['ready', { url: 'http://127.0.0.1:4100/jsonapi' }],
      ['add', nuxt(['build'], '', 'http://127.0.0.1:4100')],
    ])
  })

  test("passes the example's own name, answers and variables on", async () => {
    const use = parts()
    await start(
      {
        preset: 'commerce',
        name: 'shop',
        host: '0.0.0.0',
        overlays: ['mock/shop.json'],
        env: ({ mock: recorded }) => ({ RECORDED: String(recorded) }),
      },
      [],
      use
    )
    expect(use.calls[0][1].name).toBe('shop')
    expect(use.calls[2][1].host).toBe('0.0.0.0')
    expect(use.calls[3][1].args).toEqual(
      mockArgs({ preset: 'commerce', overlays: ['mock/shop.json'] }, 3005)
    )
    expect(use.calls[6][1].env.RECORDED).toBe('true')
  })

  test("moves the mock when the site is on the mock's port", async () => {
    const use = parts({ sparePort: 3006 })
    await main(['dev', '--port', '3005'], use)
    // The site alone answers for the example then.
    expect(use.calls[0][1]).toMatchObject({ url: 'http://localhost:3005/' })
    expect(use.calls).toContainEqual(['spare', 3006, [3006]])
    expect(use.calls).toContainEqual([
      'ready',
      { url: 'http://127.0.0.1:3006/jsonapi' },
    ])
  })

  test('starts no mock when DRUXT_BASE_URL names a Drupal, and says so', async () => {
    const use = {
      ...parts(),
      env: { DRUXT_BASE_URL: 'https://drupal.example/' },
    }
    await main([], use)
    expect(use.calls).toEqual([
      ['spare', 3001, []],
      [
        'hold',
        {
          port: 3000,
          host: 'localhost',
          inner: 3001,
          name: 'umami on Drupal',
          mark,
        },
      ],
      ['log', 'Reading Drupal at https://drupal.example: no mock starts.'],
      ['say', 'Starting Nuxt...'],
      [
        'add',
        nuxt(
          ['dev', '--port', '3001', '--hostname', '127.0.0.1'],
          'http://localhost:3000/',
          'https://drupal.example'
        ),
      ],
      ['watch'],
    ])
  })

  test('builds against a named Drupal with no mock', async () => {
    const use = {
      ...parts(),
      env: { DRUXT_BASE_URL: 'https://drupal.example' },
    }
    await main(['build'], use)
    expect(use.calls).toEqual([
      ['log', 'Reading Drupal at https://drupal.example: no mock starts.'],
      ['add', nuxt(['build'], '', 'https://drupal.example')],
    ])
  })

  test("adds the legacy OpenSSL provider to Node's options", async () => {
    const before = process.env.NODE_OPTIONS
    process.env.NODE_OPTIONS = '--max-old-space-size=2048'
    try {
      const use = parts()
      await main(['build'], use)
      expect(last(use.calls)[1].env.NODE_OPTIONS).toBe(
        '--max-old-space-size=2048' +
          (LEGACY ? ' --openssl-legacy-provider' : '')
      )
    } finally {
      if (before === undefined) delete process.env.NODE_OPTIONS
      else process.env.NODE_OPTIONS = before
    }
  })
})
