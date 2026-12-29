import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from 'fs'
import { tmpdir } from 'os'
import { dirname, join, resolve } from 'path'
import NuxtModule from '../src/index.js'

/** Runs the module in a stand-in for Nuxt that records what it adds. */
const install = (options = {}, moduleOptions) => {
  const hooks = {}
  const added = { plugins: [], middleware: [], rules: [] }
  const site = {
    build: { transpile: [] },
    css: [],
    srcDir: '/site',
    ...options,
  }
  const container = {
    options: site,
    nuxt: {
      options: site,
      hook: (name, fn) => (hooks[name] = fn),
      resolver: { resolvePath: (p) => resolve('/site', p.replace('~/', '')) },
    },
    addPlugin: (plugin) => added.plugins.push(plugin),
    addServerMiddleware: (one) => added.middleware.push(one),
    extendBuild: (fn) => fn({ module: added }),
  }
  NuxtModule.call(container, moduleOptions)
  return { ...added, container, hooks, site: container.options }
}

const paths = ({ middleware }) => middleware.map(({ path }) => path)

describe('@druxt/example-tools module', () => {
  test('gives the plugin its options, and the site the components and styles', () => {
    const { hooks, plugins, site } = install({
      druxtExample: {
        name: 'Umami',
        source: 'https://example.com/repo',
        steps: '~/guide.json',
        control: '~/components/Languages.vue',
        reset: '~/example/reset.js',
        status: '~/components/Status.vue',
        text: '~/example/text.json',
        language: '~/example/language.js',
        links: [{ title: 'Explorer', to: '/explorer' }],
      },
      head: { htmlAttrs: { lang: 'es' } },
    })
    expect(plugins).toHaveLength(1)
    const [{ fileName, mode, options }] = plugins
    expect(mode).toBe('all')
    expect(fileName).toBe('druxt-example/plugin.js')
    expect(options).toMatchObject({
      steps: '/site/guide.json',
      control: '/site/components/Languages.vue',
      reset: '/site/example/reset.js',
      status: '/site/components/Status.vue',
      text: '/site/example/text.json',
      language: '/site/example/language.js',
      tools: {
        lang: 'es',
        links: [{ title: 'Explorer', to: '/explorer' }],
        enabled: true,
        name: 'Umami',
        source: 'https://example.com/repo',
        branch: 'HEAD',
        docs: 'https://druxtjs.org',
        notes: true,
        code: true,
        canOpen: false,
      },
    })
    expect(options.runtime).toMatch(/src[\\/]runtime$/)
    const dirs = []
    hooks['components:dirs'](dirs)
    expect(dirs[0].path).toMatch(/components$/)
    expect(site.css[0]).toMatch(/example-tools\.css$/)
    expect(site.build.transpile).toEqual([
      '@druxt/example-tools',
      expect.stringMatching(/src$/),
    ])
  })

  test('has a file for each part an example does not name', () => {
    const [{ options }] = install({ build: {}, css: undefined }).plugins
    expect(options.steps).toMatch(/runtime[\\/]no-steps\.js$/)
    expect(options.control).toMatch(/runtime[\\/]no-control\.js$/)
    for (const name of ['language', 'reset', 'status', 'text']) {
      expect(options[name]).toContain(`no-${name}.js`)
    }
  })

  test('hides the notes before the page draws, for a visitor who hid them', () => {
    const { site } = install({ head: { script: [{ src: '/own.js' }] } })
    const [own, { hid, innerHTML }] = site.head.script
    expect(own).toEqual({ src: '/own.js' })
    expect(site.head.__dangerouslyDisableSanitizersByTagID[hid]).toEqual([
      'innerHTML',
    ])
    const hidden = (kept, script = innerHTML) => {
      document.documentElement.className = ''
      window.localStorage.clear()
      if (kept) window.localStorage.setItem('druxt-example', kept)
      // eslint-disable-next-line no-new-func
      new Function(script)()
      return document.documentElement.className
    }
    expect(hidden('{"notes":false}')).toBe('druxt-example-no-notes')
    expect(hidden('{"notes":true}')).toBe('')
    expect(hidden('not json')).toBe('')
    expect(hidden()).toBe('')
    // An example can start with them hidden.
    const quiet = install({}, { notes: false }).site.head.script[0].innerHTML
    expect(hidden('', quiet)).toBe('druxt-example-no-notes')
    expect(hidden('{"notes":true}', quiet)).toBe('')
  })

  test("sets the example's colours, and can leave the styles out", () => {
    const { site } = install({
      druxtExample: { colors: { bar: '#5b1a6b' }, css: false },
      head: { style: [{ cssText: 'a{}' }] },
    })
    expect(site.head.style[1]).toEqual({
      hid: 'druxt-example-colors',
      cssText:
        'html:root{--druxt-example-bar:#5b1a6b;--druxt-example-bar-mark:var(--druxt-example-bar-text)}',
    })
    expect(site.css).toEqual([])
    expect(install().site.head.style).toBeUndefined()
  })

  test('sticks to the top, or scrolls away with no room kept for it', () => {
    expect(install().plugins[0].options.tools.sticky).toBe(true)
    const { plugins, site } = install({ druxtExample: { sticky: false } })
    expect(plugins[0].options.tools.sticky).toBe(false)
    const [{ cssText, hid }] = site.head.style
    expect(cssText).toContain('--druxt-example-bar-height:0px')
    expect(site.head.__dangerouslyDisableSanitizersByTagID[hid]).toEqual([
      'cssText',
    ])
  })

  test('says which colours are hard to read', () => {
    const warn = jest.spyOn(console, 'warn').mockImplementation(() => {})
    install({ druxtExample: { colors: { button: '#0a5c3c' } } })
    expect(warn.mock.calls).toEqual([
      [expect.stringMatching(/buttonText on button: \d\.\d\d to 1, not 4\.5/)],
    ])
    warn.mockRestore()
  })

  test('writes its imports for any path', () => {
    const source = readFileSync(
      resolve(__dirname, '../templates/plugin.js'),
      'utf8'
    )
    const [{ options }] = install().plugins
    const steps = "C:\\new\\O'Neil\\steps.js"
    // As Nuxt fills it in.
    const plugin = source.replace(/<%=(.+?)%>/g, (all, code) =>
      // eslint-disable-next-line no-new-func
      new Function('options', `return ${code}`)({ ...options, steps })
    )
    expect(plugin).toContain(`import steps from ${JSON.stringify(steps)}`)
    expect(plugin).toContain(`${JSON.stringify(options.runtime).slice(0, -1)}/`)
  })

  test("names the file of each of the example's own components", () => {
    const [rule] = install().rules
    expect(rule).toMatchObject({
      include: '/site',
      enforce: 'post',
      options: { root: '/site' },
    })
    expect(rule.loader).toBe(require.resolve('../loader'))
  })

  test('names the file of each component that a Druxt package has', () => {
    const [, { include, loader, options }] = install().rules
    expect(options).toEqual({ packages: true, code: true })
    expect(loader).toBe(require.resolve('../loader'))
    const at = (path) => include(`/site/node_modules/${path}`)
    expect(at('druxt-menu/dist/components/DruxtMenu.vue')).toBe(true)
    expect(at('@druxt-contrib/canvas/dist/components/Page.vue')).toBe(true)
    expect(at('@druxt/example-tools/dist/components/Bar.vue')).toBe(false)
    expect(at('vue-select/src/Select.vue')).toBe(false)
    expect(include('/site/components/Card.vue')).toBe(false)
  })

  test('serves the code, and copies it beside a generated site', () => {
    const { hooks, ...rest } = install()
    expect(paths(rest)).toEqual(['/_example/source'])
    const distPath = mkdtempSync(join(tmpdir(), 'example-dist-'))
    try {
      expect(() => hooks['generate:done']({ distPath })).not.toThrow()
    } finally {
      rmSync(distPath, { recursive: true, force: true })
    }
    // With the folders the example names, and the files of its steps.
    const site = mkdtempSync(join(tmpdir(), 'example-site-'))
    const write = (file, text = '') => {
      mkdirSync(dirname(join(site, file)), { recursive: true })
      writeFileSync(join(site, file), text)
    }
    try {
      write('guide.json', '[{ "file": "own/step.js" }, { "title": "None" }]')
      ;['own/step.js', 'own/other.js', 'countries/uk.js'].forEach((file) =>
        write(file)
      )
      const more = install({
        srcDir: site,
        druxtExample: { code: ['countries'], steps: join(site, 'guide.json') },
      })
      expect(more.plugins[0].options.tools.code).toBe(true)
      more.hooks['generate:done']({ distPath: join(site, 'dist') })
      const has = (file) => existsSync(join(site, 'dist/_example/source', file))
      expect(
        ['own/step.js', 'own/other.js', 'countries/uk.js'].map(has)
      ).toEqual([true, false, true])
    } finally {
      rmSync(site, { recursive: true, force: true })
    }
    const without = install({ druxtExample: { code: false } })
    expect(paths(without)).toEqual([])
    expect(without.hooks['generate:done']).toBeUndefined()
  })

  test('opens files in the editor while the site runs for editing', () => {
    const dev = install({ dev: true })
    expect(paths(dev)).toEqual(['/_example/source', '/_example/open'])
    expect(dev.plugins[0].options.tools.canOpen).toBe(true)
  })

  test('answers the loading page, also when it is off', () => {
    process.env.DRUXT_EXAMPLE_MARK = 'one'
    try {
      for (const druxtExample of [{}, false]) {
        const { hooks } = install({ dev: true, druxtExample })
        expect(hooks['render:setupMiddleware']).toBeInstanceOf(Function)
      }
    } finally {
      delete process.env.DRUXT_EXAMPLE_MARK
    }
  })

  test('leaves the site alone when it is off, with components that draw nothing', () => {
    const reset = '~/example/reset.js'
    const off = install({ dev: true, druxtExample: false }, { reset })
    // The site's own file is not loaded, as it could be one that is not there.
    expect(off.plugins[0].options.reset).toContain('no-reset.js')
    expect(off.plugins[0].options.tools.enabled).toBe(false)
    expect(off.hooks).toHaveProperty(['components:dirs'])
    expect(off.site.head).toBeUndefined()
    expect(off.site.css).toEqual([])
    expect(off.rules).toEqual([])
    expect(off.middleware).toEqual([])
  })
})
