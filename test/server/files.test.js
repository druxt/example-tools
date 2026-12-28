/**
 * @jest-environment node
 */
import { EventEmitter } from 'events'
import fs, {
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  symlinkSync,
  writeFileSync,
} from 'fs'
import { tmpdir } from 'os'
import { dirname, join } from 'path'
import { copyFiles, isShown, opener, reader } from '../../src/server/files'
import { get, listen } from '../start/http'

const FILE = 'components/druxt/menu/Default.vue'
const PACKAGED = 'node_modules/@druxt-contrib/canvas/dist/components/Page.vue'
let root

beforeAll(() => {
  root = mkdtempSync(join(tmpdir(), 'example-files-'))
  const write = (file) => {
    mkdirSync(dirname(join(root, file)), { recursive: true })
    writeFileSync(join(root, file), `the text of ${file}`)
  }
  ;[
    FILE,
    PACKAGED,
    'node_modules/@druxt-contrib/canvas/dist/index.js',
    'node_modules/druxt/node_modules/theirs/A.vue',
    'node_modules/vue-select/src/Select.vue',
    'pages/_slug.vue',
    'nuxt.config.js',
    'assets/theme.scss',
    'countries/uk.js',
    'lib/ours.js',
    'lib/node_modules/theirs.js',
    'test/a.js',
    'components/notes.txt',
    '.env',
    '.git/config.json',
    'node_modules/a/index.js',
    'package-lock.json',
  ].forEach(write)
})
afterAll(() => rmSync(root, { recursive: true, force: true }))

const OTHERS = [
  '.env',
  '.git/config.json',
  'components/notes.txt',
  'node_modules/a/index.js',
  'package-lock.json',
  'components',
  'components/Gone.vue',
  'Node_Modules/a/index.js',
  '../secrets.json',
  'components/../nuxt.config.js',
  '/etc/passwd',
  '',
  null,
]

describe('isShown', () => {
  test("shows the example's own code", () => {
    for (const file of [FILE, 'pages/_slug.vue', 'nuxt.config.js']) {
      expect(isShown(root, file)).toBe(true)
    }
  })

  test.each(OTHERS)('keeps %s to itself', (file) => {
    expect(isShown(root, file)).toBe(false)
  })

  test('follows a link only to more of its own code', () => {
    const outside = mkdtempSync(join(tmpdir(), 'example-outside-'))
    const from = mkdtempSync(join(tmpdir(), 'example-links-'))
    const link = (to, name) => symlinkSync(to, join(from, name))
    try {
      writeFileSync(join(outside, 'secrets.json'), '{}')
      writeFileSync(join(from, 'own.js'), '')
      writeFileSync(join(from, '.env'), '')
      link('own.js', 'again.js')
      link(join(outside, 'secrets.json'), 'theirs.json')
      link(outside, 'folder')
      link('.env', 'env.json')
      expect(isShown(from, 'again.js')).toBe(true)
      for (const file of ['theirs.json', 'folder/secrets.json', 'env.json']) {
        expect(isShown(from, file)).toBe(false)
      }
      // The example can itself be behind a link.
      link(from, 'site')
      expect(isShown(join(from, 'site'), 'own.js')).toBe(true)
    } finally {
      rmSync(from, { recursive: true, force: true })
      rmSync(outside, { recursive: true, force: true })
    }
  })
})

describe('reader', () => {
  test('answers with a file as text, and 404 for any other', async () => {
    const site = await listen(reader(root))
    try {
      const answer = await get(`${site.url}/${FILE}?a=1`)
      expect(answer.status).toBe(200)
      expect(answer.headers['content-type']).toBe('text/plain; charset=utf-8')
      expect(answer.headers['x-content-type-options']).toBe('nosniff')
      expect(answer.body).toBe(`the text of ${FILE}`)
      for (const path of ['/.env', '/%2e%2e/secrets.json', '/%', '/']) {
        expect((await get(site.url + path)).status).toBe(404)
      }
    } finally {
      await site.stop()
    }
  })

  test("answers with a Druxt package's component, and nothing else of a package", async () => {
    const site = await listen(reader(root))
    try {
      const { body, status } = await get(`${site.url}/${PACKAGED}`)
      expect(status).toBe(200)
      expect(body).toBe(`the text of ${PACKAGED}`)
      for (const file of [
        '@druxt-contrib/canvas/dist/index.js',
        '@druxt-contrib/canvas/../../../.env',
        'druxt/node_modules/theirs/A.vue',
        'druxt/Gone.vue',
        'vue-select/src/Select.vue',
      ]) {
        const { status } = await get(`${site.url}/node_modules/${file}`)
        expect(status).toBe(404)
      }
    } finally {
      await site.stop()
    }
  })

  test('answers 404 for a file it cannot read, and stays up', async () => {
    const real = fs.createReadStream
    const failing = jest
      .spyOn(fs, 'createReadStream')
      .mockImplementationOnce(() => real(join(root, 'components/Gone.vue')))
    const site = await listen(reader(root))
    try {
      expect((await get(`${site.url}/${FILE}`)).status).toBe(404)
      expect((await get(`${site.url}/${FILE}`)).status).toBe(200)
    } finally {
      failing.mockRestore()
      await site.stop()
    }
  })

  test('ends an answer that fails part of the way', () => {
    const text = Object.assign(new EventEmitter(), {
      pipe: jest.fn(),
      destroy: jest.fn(),
    })
    const reading = jest
      .spyOn(fs, 'createReadStream')
      .mockImplementationOnce(() => text)
    const res = Object.assign(new EventEmitter(), {
      headersSent: true,
      setHeader: () => {},
      destroy: jest.fn(),
    })
    reader(root)({ url: `/${FILE}` }, res)
    reading.mockRestore()
    text.emit('error', new Error('EIO'))
    expect(res.destroy).toHaveBeenCalledTimes(1)
    // The reader left.
    res.emit('close')
    expect(text.destroy).toHaveBeenCalledTimes(1)
  })
})

describe('copyFiles', () => {
  test('copies the code beside a generated site, and nothing else', () => {
    const to = join(root, 'dist/_example/source')
    // This example has no layouts.
    copyFiles(root, to)
    expect(readFileSync(join(to, FILE), 'utf8')).toBe(`the text of ${FILE}`)
    expect(existsSync(join(to, 'pages/_slug.vue'))).toBe(true)
    expect(existsSync(join(to, 'components/notes.txt'))).toBe(false)
    expect(existsSync(join(to, 'nuxt.config.js'))).toBe(true)
    expect(existsSync(join(to, 'assets/theme.scss'))).toBe(true)
    expect(existsSync(join(to, 'lib/ours.js'))).toBe(true)
    expect(existsSync(join(to, 'lib/node_modules'))).toBe(false)
    expect(existsSync(join(to, 'countries'))).toBe(false)
    // The components that Druxt's packages have, and no more of a package.
    expect(existsSync(join(to, PACKAGED))).toBe(true)
    expect(existsSync(join(to, 'node_modules/vue-select'))).toBe(false)
    expect(existsSync(join(to, 'node_modules/druxt/node_modules'))).toBe(false)
    // What the example adds, and what no example can.
    copyFiles(root, to, ['countries', 'test/a.js', '.env', '../secrets.json'])
    expect(existsSync(join(to, 'countries/uk.js'))).toBe(true)
    expect(existsSync(join(to, 'test/a.js'))).toBe(true)
    expect(existsSync(join(to, '.env'))).toBe(false)
  })

  test('takes a folder with a slash at its end, and not the whole site for no name', () => {
    const to = join(root, 'dist/again')
    copyFiles(root, to, ['countries/', '', '/'])
    expect(existsSync(join(to, 'countries/uk.js'))).toBe(true)
    expect(existsSync(join(to, 'test/a.js'))).toBe(false)
  })
})

describe('opener', () => {
  /** Calls the handler and resolves with the reply's status and what was run. */
  const call = ({
    method = 'POST',
    file = FILE,
    line,
    fails,
    throws,
    exits = 0,
    runs,
    headers,
    editor = 'code',
    platform = 'linux',
  } = {}) =>
    new Promise((resolve) => {
      const ran = []
      const run = (command, args, options) => {
        ran.push({ command, args, options })
        if (throws) throw new Error('EINVAL')
        const child = Object.assign(new EventEmitter(), { unref: () => {} })
        setImmediate(() => {
          if (fails) return child.emit('error', new Error('ENOENT'))
          child.emit('spawn')
          if (!runs) child.emit('exit', exits)
        })
        return child
      }
      const res = { end: () => resolve({ status: res.statusCode, ran }) }
      const query = new URLSearchParams({
        ...(file === null ? {} : { file }),
        ...(line ? { line } : {}),
      })
      const url = `/?${query}`
      opener(root, { run, editor, platform, wait: 20 })(
        { method, url, headers },
        res
      )
    })

  test("opens a file, from the site's directory", async () => {
    const { status, ran } = await call()
    expect(status).toBe(204)
    expect(ran).toEqual([
      {
        command: 'code',
        args: [FILE],
        options: expect.objectContaining({ cwd: root, detached: true }),
      },
    ])
  })

  test.each([
    ['code --wait', ['code', '--wait']],
    ['"/opt/My Editor/bin/edit" -n', ['/opt/My Editor/bin/edit', '-n']],
    [
      'code --user-data-dir="/tmp/My Profile"',
      ['code', '--user-data-dir=/tmp/My Profile'],
    ],
  ])("passes on the editor's own arguments: %s", async (editor, words) => {
    const [{ command, args }] = (await call({ editor })).ran
    expect([command, ...args]).toEqual([...words, FILE])
  })

  test.each([
    ['code', 'the text', ['-g', `${FILE}:1`]],
    ['Code.exe', 'the text', ['-g', `${FILE}:1`]],
    ['/usr/bin/cursor -n', 'the text', ['-n', '-g', `${FILE}:1`]],
    // The file has no such line, or the editor has another way to say it.
    ['code', 'gone', [FILE]],
    ['vim', 'the text', [FILE]],
  ])('goes to a line, in %s: %s', async (editor, line, expected) => {
    expect((await call({ editor, line })).ran[0].args).toEqual(expected)
    if (editor !== 'code') return
    const [{ command }] = (await call({ line, platform: 'win32' })).ran
    const [last, ...rest] = [...expected].reverse()
    expect(command).toBe(['code', ...rest, `"${last}"`].join(' '))
  })

  test('runs the editor through cmd on Windows, which finds code.cmd', async () => {
    const { status, ran } = await call({ platform: 'win32' })
    expect(status).toBe(204)
    expect(ran[0]).toMatchObject({
      command: `code "${FILE}"`,
      args: [],
      options: { cwd: root, shell: true },
    })
  })

  test.each(OTHERS)('refuses %s, and starts nothing', async (file) => {
    expect(await call({ file })).toEqual({ status: 404, ran: [] })
  })

  test('answers only a POST', async () => {
    expect((await call({ method: 'GET' })).status).toBe(405)
  })

  test('says so when the editor does not start, or ends with an error', async () => {
    expect((await call({ fails: true })).status).toBe(501)
    expect((await call({ throws: true })).status).toBe(501)
    expect((await call({ editor: '', throws: true })).status).toBe(501)
    expect((await call({ exits: 1 })).status).toBe(501)
    expect((await call({ exits: null })).status).toBe(501)
    expect((await call({ runs: true })).status).toBe(204)
  })

  test.each([
    [{ 'sec-fetch-site': 'same-origin' }, 204],
    [{ 'sec-fetch-site': 'cross-site' }, 403],
    [{ 'sec-fetch-site': 'same-site' }, 403],
    [{ origin: 'http://localhost:3000', host: 'localhost:3000' }, 204],
    [{ origin: 'https://elsewhere.example', host: 'localhost:3000' }, 403],
    [{ origin: 'null', host: 'localhost:3000' }, 403],
    [{}, 204],
  ])('opens a file for its own pages only: %j', async (headers, status) => {
    const reply = await call({ headers })
    expect(reply.status).toBe(status)
    expect(reply.ran).toHaveLength(status === 204 ? 1 : 0)
  })
})
