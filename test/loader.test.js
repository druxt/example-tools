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

  test('gives a component of a package its place in node_modules', () => {
    const made = loader.call(
      {
        query: { packages: true },
        resourcePath: `/site/node_modules/a/node_modules/${PACKAGED}`,
        resourceQuery: '',
      },
      MADE
    )
    expect(made).toContain(
      `component.options.__packageFile = "node_modules/${PACKAGED}"\n`
    )
    expect(made).not.toContain('__exampleFile')
  })

  test("leaves a component's template, script and styles alone", () => {
    expect(run(MADE, '?vue&type=script')).toBe(MADE)
  })
})
