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
