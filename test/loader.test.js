import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'fs'
import { tmpdir } from 'os'
import { dirname, join } from 'path'
import loader from '../loader'

const MADE = '\nvar component = normalizer()\nexport default component.exports'
const run = (source, resourceQuery = '') =>
  loader.call(
    {
      query: { root: '/site' },
      resourcePath: '/site/components/druxt/menu/Default.vue',
      resourceQuery,
    },
    source
  )

const PACKAGED = '@druxt-contrib/canvas/dist/components/Page.vue'

const NAMED =
  'component.options.__exampleFile = "components/druxt/menu/Default.vue"\nexport default component.exports'

describe('the loader', () => {
  test('gives a component the file it is in', () => {
    expect(run(MADE)).toContain(NAMED)
  })

  test("does so with the component's imports after it, as Nuxt adds them", () => {
    const made = run(`${MADE}\n\n/* nuxt-component-imports */\ninstall()`)
    expect(made).toContain(NAMED)
    expect(made).toMatch(/install\(\)$/)
  })

  describe('with a component of a package', () => {
    let site
    beforeEach(() => (site = mkdtempSync(join(tmpdir(), 'example-loader-'))))
    afterEach(() => rmSync(site, { recursive: true, force: true }))

    /** Runs it on a copy of the component, and has what the build is given. */
    const build = (folder, { code = true, target = 'web' } = {}) => {
      const resourcePath = join(site, folder, 'node_modules', PACKAGED)
      mkdirSync(dirname(resourcePath), { recursive: true })
      writeFileSync(resourcePath, `the one in ${folder}`)
      const emitted = []
      const emitFile = (name, text) => emitted.push([name, String(text)])
      const query = { packages: true, code }
      const context = { emitFile, query, resourcePath, target }
      return { emitted, made: loader.call(context, MADE) }
    }

    test('gives it its place, and the build the text of that very copy', () => {
      // Further up than the site, in another package, and behind a link.
      const folders = ['.', 'node_modules/a', 'node_modules/.pnpm/b']
      const names = folders.map((folder) => {
        const { emitted, made } = build(folder)
        expect(made).toContain(
          `component.options.__packageFile = "node_modules/${PACKAGED}"
`
        )
        expect(made).not.toContain('__exampleFile')
        const [[name, text]] = emitted
        expect(name).toMatch(/^druxt-example\/[0-9a-f]{12}\.txt$/)
        expect(text).toBe(`the one in ${folder}`)
        expect(made).toContain(
          `component.options.__packageCode = __webpack_public_path__ + "${name}"
export default`
        )
        return name
      })
      expect(new Set(names).size).toBe(3)
    })

    test("has the same address in the server's build, which gets no text", () => {
      const server = build('.', { target: 'node' })
      expect(server.emitted).toEqual([])
      expect(server.made).toBe(build('.').made)
    })

    test('gives no text with the code off', () => {
      const { emitted, made } = build('.', { code: false })
      expect(emitted).toEqual([])
      expect(made).toContain('__packageFile')
      expect(made).not.toContain('__packageCode')
    })
  })

  test("leaves a component's template, script and styles alone", () => {
    expect(run(MADE, '?vue&type=script')).toBe(MADE)
  })
})
