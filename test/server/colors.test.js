import { readFileSync } from 'fs'
import { join } from 'path'
import {
  COLORS,
  colorStyles,
  contrast,
  DEFAULTS,
  faintColors,
} from '../../src/server/colors'

const css = readFileSync(
  join(__dirname, '../../src/assets/example-tools.css'),
  'utf8'
)

describe('colorStyles', () => {
  test('sets the custom property of each colour, over the defaults', () => {
    expect(colorStyles({ bar: '#123', mutedInk: 'rgb(1, 2, 3)' })).toBe(
      'html:root{--druxt-example-bar:#123;--druxt-example-ink-2:rgb(1, 2, 3);' +
        '--druxt-example-bar-mark:var(--druxt-example-bar-text)}'
    )
    expect(colorStyles()).toBe('')
  })

  test('names a colour there is not, with the ones there are', () => {
    expect(() => colorStyles({ background: 'red' })).toThrow(
      /no "background".*bar, barText/
    )
    expect(() => colorStyles({ constructor: 'red' })).toThrow(
      'no "constructor"'
    )
  })

  test('takes one value for each', () => {
    expect(() => colorStyles({ bar: 'red}body{display:none' })).toThrow(
      'druxtExample.colors.bar is not one value'
    )
  })

  test('every colour has its default in the styles', () => {
    for (const name of Object.values(COLORS)) {
      expect(css).toContain(`\n  --druxt-example-${name}: `)
    }
  })
})

describe('faintColors', () => {
  test('has the contrast of two colours, as WCAG counts it', () => {
    expect(contrast([0, 0, 0], [1, 1, 1])).toBeCloseTo(21)
    expect(contrast([1, 1, 1], [1, 1, 1])).toBeCloseTo(1)
  })

  test("finds none in the defaults, or in the examples' own", () => {
    expect(faintColors()).toEqual([])
    const umami = { bar: '#2f495e', button: '#7cc5f1' }
    const commerce = { bar: '#101214', button: '#7fd4c1' }
    expect([umami, commerce].flatMap(faintColors)).toEqual([])
  })

  test('names each pair that is hard to read', () => {
    const faint = faintColors({ bar: '#999', accent: 'teal' })
    expect(faint).toContainEqual(expect.stringMatching(/^barText on bar: 2/))
    expect(faint.join()).toContain('quiet text on bar')
    expect(faint.join()).not.toContain('accent')
    expect(faintColors({ bar: 'navy' })).toEqual([])
    // The quiet text has nothing of the button's in it.
    expect(
      faintColors({ bar: '#666', barText: '#fff', button: 'lime' })
    ).toEqual([expect.stringMatching(/^quiet text on bar: 4\.\d\d to 1$/)])
  })

  test('has the same defaults as the styles', () => {
    for (const [name, value] of Object.entries(DEFAULTS)) {
      expect(css).toContain(`\n  --druxt-example-${COLORS[name]}: ${value};`)
    }
  })
})
