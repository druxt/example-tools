import 'regenerator-runtime/runtime'
import { openFile, readFile } from '../../src/runtime/files'

const answer = (body, { ok = true, type = 'text/plain' } = {}) => ({
  ok,
  headers: { get: () => type },
  text: async () => body,
})

afterEach(() => delete global.fetch)

describe('readFile', () => {
  test("reads a file from the site's own server, wherever the site is", async () => {
    global.fetch = jest.fn(async () => answer('<template />'))
    const file = 'pages/index.vue'
    expect(await readFile({ base: '/', code: true }, file)).toBe('<template />')
    await readFile({ base: '/umami', code: true }, file)
    expect(global.fetch.mock.calls).toEqual([
      ['/_example/source/pages/index.vue'],
      ['/umami/_example/source/pages/index.vue'],
    ])
  })

  test('reads a file of a package from the address the build gave it', async () => {
    global.fetch = jest.fn(async () => answer('<template />'))
    const file = 'node_modules/druxt-menu/dist/DruxtMenu.vue'
    const at = '/_nuxt/druxt-example/abc.txt'
    const tools = { base: '/umami', code: true }
    expect(await readFile(tools, file, at)).toBe('<template />')
    expect(global.fetch.mock.calls).toEqual([[at]])
  })

  test('rejects when the site has no copy, or shows no code', async () => {
    const read = (code = true) => readFile({ base: '/', code }, 'a.vue')
    global.fetch = jest.fn(async () => answer('', { ok: false }))
    await expect(read()).rejects.toThrow('There is no a.vue here.')
    // A static host's page for an address it does not have.
    global.fetch = jest.fn(async () => answer('', { type: 'text/html' }))
    await expect(read()).rejects.toThrow('There is no a.vue here.')
    global.fetch = jest.fn(async () => answer('text', { type: null }))
    expect(await read()).toBe('text')
    await expect(read(false)).rejects.toThrow('does not show its code')
  })
})

describe('openFile', () => {
  test('names the line to go to', async () => {
    global.fetch = jest.fn(async () => ({ ok: true }))
    await openFile({ base: '/' }, 'a.vue', '<b>&</b>')
    expect(global.fetch.mock.calls[0][0]).toBe(
      '/_example/open?file=a.vue&line=%3Cb%3E%26%3C%2Fb%3E'
    )
  })

  test('asks for the editor, and says whether it opened', async () => {
    global.fetch = jest.fn(async () => ({ ok: true }))
    expect(await openFile({ base: '/' }, 'pages/_slug.vue')).toBe(true)
    expect(global.fetch).toHaveBeenCalledWith(
      '/_example/open?file=pages%2F_slug.vue',
      { method: 'POST' }
    )
    global.fetch = jest.fn(async () => ({ ok: false }))
    expect(await openFile({ base: '/' }, 'a.vue')).toBe(false)
    global.fetch = jest.fn(async () => {
      throw new Error('offline')
    })
    expect(await openFile({ base: '/' }, 'a.vue')).toBe(false)
  })
})
