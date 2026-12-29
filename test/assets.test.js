import { readFileSync } from 'fs'
import { join } from 'path'

const css = readFileSync(
  join(__dirname, '../src/assets/example-tools.css'),
  'utf8'
)

describe('the start of a panel', () => {
  test('is 12 pixels under the bar, at no weight, so a rule on html wins', () => {
    const rules = css.match(/[^{}]+\{[^{}]*--druxt-example-panel-top:[^{}]*\}/g)
    expect(rules).toHaveLength(1)
    expect(rules[0]).toContain(':where(html) {')
    expect(rules[0]).toContain('--druxt-example-panel-top: 12px;')
  })
})

// The tools' reset for a plain span outweighs one class, so a label with only
// that would lose its colour, its size and its gap.
test('the label of a slot outweighs the reset', () => {
  const selectors = [...css.matchAll(/([^{}]+)\{([^{}]*)\}/g)]
    .filter(([, , rules]) => /(^|\s)(color|font|margin-left):/.test(rules))
    .flatMap(([, names]) => names.split(',').map((name) => name.trim()))
    .filter((name) => /source__(empty|slot)$/.test(name))
  expect(selectors).toHaveLength(4)
  for (const name of selectors)
    expect(name).toContain("[data-druxt-example='layer'] ")
})
