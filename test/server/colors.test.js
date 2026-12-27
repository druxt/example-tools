import { COLORS, colorStyles } from '../../src/server/colors'

describe('colorStyles', () => {
  test('sets the custom property of each colour', () => {
    expect(colorStyles({ bar: '#123', mutedInk: 'rgb(1, 2, 3)' })).toBe(
      'html:root{--druxt-example-bar:#123;--druxt-example-ink-2:rgb(1, 2, 3)}'
    )
    expect(colorStyles()).toBe('')
  })

  test('gives every colour a property of its own', () => {
    const names = Object.values(COLORS)
    const all = Object.fromEntries(Object.keys(COLORS).map((c) => [c, 'red']))
    expect(colorStyles(all).match(/--druxt-example-[\w-]+(?=:red)/g)).toEqual(
      names.map((name) => `--druxt-example-${name}`)
    )
    expect(new Set(names).size).toBe(names.length)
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
})
