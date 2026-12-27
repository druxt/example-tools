import DruxtExampleModule from '../src'

const install = (site = {}, moduleOptions) => {
  DruxtExampleModule.call({ options: site }, moduleOptions)
  return site
}

const COLORS = [
  {
    hid: 'druxt-example-colors',
    cssText: 'html:root{--druxt-example-bar:#123}',
  },
]

describe('the Nuxt module', () => {
  test("gives the page the example's colours", () => {
    const { head } = install({ druxtExample: { colors: { bar: '#123' } } })
    expect(head.style).toEqual(COLORS)
    expect(head.__dangerouslyDisableSanitizersByTagID).toEqual({
      'druxt-example-colors': ['cssText'],
    })
  })

  test("keeps the site's own styles, and puts the module's options first", () => {
    const { head } = install(
      {
        druxtExample: { colors: { bar: 'red' } },
        head: {
          style: [{ cssText: 'body{margin:0}' }],
          __dangerouslyDisableSanitizersByTagID: { own: ['innerHTML'] },
        },
      },
      { colors: { bar: '#123' } }
    )
    expect(head.style).toEqual([{ cssText: 'body{margin:0}' }, ...COLORS])
    expect(head.__dangerouslyDisableSanitizersByTagID.own).toEqual([
      'innerHTML',
    ])
  })

  test('changes nothing without colours, or when it is turned off', () => {
    expect(install()).toEqual({})
    expect(
      install({ druxtExample: false }, { colors: { bar: '#123' } })
    ).toEqual({ druxtExample: false })
  })
})
