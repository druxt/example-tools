/**
 * @jest-environment node
 */
import { mkdirSync, mkdtempSync, realpathSync, rmSync, writeFileSync } from 'fs'
import { tmpdir } from 'os'
import { dirname, join } from 'path'
import { badge, nuxtCli } from '../../src/server/badge'

const URL = 'http://localhost:3000/'

/** Hooks into a stand-in for Nuxt, and returns `fire(hook, ...args)`. */
const install = (options) => {
  const hooks = {}
  const nuxt = {
    hook: (name, handler) => (hooks[name] = handler),
    options: { rootDir: '/site' },
  }
  badge(nuxt, options)
  return { nuxt, hooks, fire: (name, ...args) => hooks[name](...args) }
}

describe("Nuxt's badge", () => {
  test('gives the address to open, not the one behind the loading page', () => {
    const { fire } = install({ url: URL, webcontainer: false })
    const listener = { url: 'http://localhost:3001/' }
    fire('listen', {}, listener)
    expect(listener.url).toBe(URL)
  })

  test('gives its own address when there is no loading page', () => {
    const { hooks } = install({ url: undefined, webcontainer: false })
    expect(hooks.listen).toBeUndefined()
  })

  test("answers with this launch's mark, when asked, and passes the request on", () => {
    const { fire } = install({ mark: 'one', webcontainer: false })
    const uses = []
    fire('render:setupMiddleware', { use: (handler) => uses.push(handler) })
    const ask = (headers) => {
      const response = { setHeader: jest.fn() }
      const next = jest.fn()
      uses[0]({ headers }, response, next)
      expect(next).toHaveBeenCalledTimes(1)
      return response.setHeader.mock.calls
    }
    expect(ask({ 'x-example-mark': 'ask' })).toEqual([
      ['X-Example-Mark', 'one'],
    ])
    expect(ask({})).toEqual([])
    expect(install({ webcontainer: false }).hooks).toEqual({})
  })

  test('has Nuxt on http behind the loading page, and says so', () => {
    const warn = jest.spyOn(console, 'warn').mockImplementation(() => {})
    const https = { key: 'a', cert: 'b' }
    const server = (options) => {
      const nuxt = { hook: () => {}, options: { server: { https } } }
      badge(nuxt, { webcontainer: false, ...options })
      return nuxt.options.server
    }
    expect(server({ mark: 'one' }).https).toBe(false)
    expect(warn).toHaveBeenCalledTimes(1)
    // With no page in front, Nuxt keeps what it was given.
    expect(server({ mark: '' }).https).toBe(https)
    expect(warn).toHaveBeenCalledTimes(1)
    warn.mockRestore()
  })

  test('is left to Nuxt where Nuxt shows it', () => {
    const { hooks } = install({ url: URL, webcontainer: false })
    expect(hooks['build:done']).toBeUndefined()
  })

  test('shows on StackBlitz, where Nuxt logs as it does in CI', () => {
    const env = { isMinimal: true }
    const shown = []
    const cli = () => ({
      env,
      showBanner: (...args) => shown.push([env.isMinimal, ...args]),
    })
    const { nuxt, fire } = install({ url: URL, webcontainer: true, cli })
    fire('build:done')
    expect(shown).toEqual([[false, nuxt, false]])
    // The rest of Nuxt's log stays plain.
    expect(env.isMinimal).toBe(true)
  })

  test('never stops the site from starting', () => {
    const env = { isMinimal: true }
    const showBanner = () => {
      throw new Error('changed')
    }
    install({ webcontainer: true, cli: () => ({ env, showBanner }) }).fire(
      'build:done'
    )
    expect(env.isMinimal).toBe(true)
    const missing = () => {
      throw new Error('not found')
    }
    expect(() =>
      install({ webcontainer: true, cli: missing }).fire('build:done')
    ).not.toThrow()
  })

  test("finds Nuxt's own badge and the check it makes", () => {
    // A stand-in install: the tests run without the site's own packages.
    const root = realpathSync(mkdtempSync(join(tmpdir(), 'badge-')))
    const write = (file, text) => {
      mkdirSync(dirname(join(root, file)), { recursive: true })
      writeFileSync(join(root, file), text)
    }
    write('node_modules/nuxt/package.json', '{}')
    write('node_modules/@nuxt/cli/package.json', '{}')
    write(
      'node_modules/@nuxt/cli/dist/cli-banner.js',
      "exports.showBanner = () => 'shown'"
    )
    // The copy Nuxt's command uses, where there is more than one.
    write(
      'node_modules/@nuxt/cli/node_modules/std-env/index.js',
      'exports.isMinimal = true'
    )
    write('node_modules/std-env/index.js', 'exports.isMinimal = false')
    try {
      const { env, showBanner } = nuxtCli(root)
      expect(showBanner()).toBe('shown')
      expect(env.isMinimal).toBe(true)
    } finally {
      rmSync(root, { recursive: true, force: true })
    }
  })
})
