/** @jest-environment node */
import { highlightLines } from '../../src/runtime/highlight'
import { filesFor, importsOf } from '../../src/runtime/imports'

describe('importsOf', () => {
  const names = (text, file) =>
    [...importsOf(highlightLines(text, file))].map(([, found]) => found)

  test('has what a script imports, however it is written', () => {
    const text = `<script>
import Teaser from './Teaser.vue'
import './setup'
import {
  pathOf, // from 'here'
} from "~/utils/paths"
export { a } from /* the */ '../a'
const later = () => import('./Later.vue')
const old = require('./old')
const not = { from: './no', to: read('./no') }
const text = "import x from './no'"
</script>`
    expect(names(text, 'a.vue')).toEqual([
      "'./Teaser.vue'",
      "'./setup'",
      '"~/utils/paths"',
      "'../a'",
      "'./Later.vue'",
      "'./old'",
    ])
  })

  test('has what a stylesheet imports', () => {
    expect(names("@import './base.css';\na { b: './no' }", 'a.css')).toEqual([
      "'./base.css'",
    ])
  })
})

describe('filesFor', () => {
  const from = 'components/druxt/entity/CardCommonAlt.vue'

  test.each([
    ["'./Teaser.vue'", 'components/druxt/entity/Teaser.vue'],
    ["'../menu/Default.vue'", 'components/druxt/menu/Default.vue'],
    ['"~/lib/dates.js"', 'lib/dates.js'],
    ["'@/lib/dates.js'", 'lib/dates.js'],
    ["'~~/guide.json'", 'guide.json'],
  ])('finds %s', (text, file) => {
    expect(filesFor(text, from)).toEqual([file])
  })

  test('tries the endings that webpack does, then a folder', () => {
    expect(filesFor("'~/lib/dates'", from)).toEqual([
      'lib/dates.mjs',
      'lib/dates.js',
      'lib/dates.json',
      'lib/dates.vue',
      'lib/dates.ts',
      'lib/dates/index.js',
      'lib/dates/index.vue',
    ])
    expect(filesFor("'.'", 'plugins/a.js')).toContain('plugins/index.js')
    expect(filesFor("'./'", 'a.js')).toEqual(['index.js', 'index.vue'])
  })

  test('has none for a package, or outside the example', () => {
    expect(filesFor("'druxt'", from)).toEqual([])
    expect(filesFor("'@nuxt/content'", from)).toEqual([])
    expect(filesFor("'../../secret.js'", 'pages/index.vue')).toEqual([])
  })
})
