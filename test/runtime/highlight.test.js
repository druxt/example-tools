import { readdirSync, readFileSync } from 'fs'
import { join, resolve } from 'path'
import {
  foldsOf,
  highlight,
  highlightLines,
  lineOf,
} from '../../src/runtime/highlight'

/** The tokens with a kind, as `kind:text`. */
const kinds = (text, file) =>
  highlight(text, file)
    .filter(([kind, found]) => kind && kind !== 'mark' && found.trim())
    .map(([kind, found]) => `${kind}:${found}`)

const joined = (text, file) =>
  highlight(text, file)
    .map(([, found]) => found)
    .join('')

describe('highlight', () => {
  test('knows a Vue file: its template, its script and its styles', () => {
    const file = [
      '<!-- A <b>card</b>. -->',
      '<template>',
      '  <UiCard v-if="title" :to=\'to\' open>{{ title + 1 }} { here < there</UiCard>',
      '</template>',
      '<script>',
      "export default { name: 'Card' }",
      '</script>',
      '<style>.a { color: red }</style>',
    ].join('\n')
    expect(kinds(file, 'Card.vue')).toEqual([
      'comment:<!-- A <b>card</b>. -->',
      'tag:template',
      'tag:UiCard',
      'attribute:v-if',
      'string:"title"',
      'attribute::to',
      "string:'to'",
      'attribute:open',
      'number:1',
      'tag:UiCard',
      'tag:template',
      'tag:script',
      'keyword:export',
      'keyword:default',
      'tag:name',
      "string:'Card'",
      'tag:script',
      'tag:style',
      'tag:.a',
      'attribute:color',
      'tag:style',
    ])
    expect(joined(file, 'Card.vue')).toBe(file)
  })

  test('knows script: comments, strings, keys and expressions', () => {
    const file = [
      '// one: two',
      '/* a */',
      "const re = /^https?:\\/\\/[/']/i",
      'const half = total / 2 / n',
      'const it = ok ? a : `b ${c}`',
      'return /x/.test("//no")',
    ].join('\n')
    expect(kinds(file, 'a.js')).toEqual([
      'comment:// one: two',
      'comment:/* a */',
      'keyword:const',
      "string:/^https?:\\/\\/[/']/i",
      'keyword:const',
      'number:2',
      'keyword:const',
      'string:`b ${c}`',
      'keyword:return',
      'string:/x/',
      'string:"//no"',
    ])
  })

  test('tells a key from a value in JSON', () => {
    expect(kinds('{ "a": "b", "c": [1, true] }', 'a.json')).toEqual([
      'tag:"a"',
      'string:"b"',
      'tag:"c"',
      'number:1',
      'keyword:true',
    ])
  })

  test('knows styles', () => {
    expect(
      kinds(
        "/* x */ @media (min-width: 5px) { #b a:hover { --x: #fff; margin: 0 1.5rem; content: 'x' } }",
        'a.css'
      )
    ).toEqual([
      'comment:/* x */',
      'keyword:@media',
      'tag:min-width',
      'tag:5px',
      'attribute:a',
      'attribute:--x',
      'number:#fff',
      'attribute:margin',
      'number:0',
      'number:1.5rem',
      'attribute:content',
      "string:'x'",
    ])
  })

  test('knows a comment of one line in Sass, and not in CSS', () => {
    const text = '// a\n@use "b";'
    expect(kinds(text, 'a.scss')).toEqual([
      'comment:// a',
      'keyword:@use',
      'string:"b"',
    ])
    expect(kinds(text, 'a.css')[0]).toBe('tag:a')
  })

  test('knows one line of a Vue file, by how it starts', () => {
    expect(kinds('<h3 class="a">', 'Card.vue')).toEqual([
      'tag:h3',
      'attribute:class',
      'string:"a"',
    ])
    expect(kinds(':theme="dark" / x', 'Card.vue')).toEqual([
      'attribute::theme',
      'string:"dark"',
      'attribute:x',
    ])
    expect(kinds("const FIRST = 'uk'", 'Card.vue')).toEqual([
      'keyword:const',
      "string:'uk'",
    ])
  })

  test('has all of a text that ends too soon', () => {
    for (const text of [
      '<!-- a',
      '<script>let a',
      '<a b="c',
      "<a b='c",
      '{{ a',
      "<p>'a",
      '<',
      'a < b',
      '<constructor>a</constructor>',
      '<toString>a',
    ]) {
      expect(joined(text, 'a.vue')).toBe(text)
    }
    expect(joined("a { b: 'c")).toBe("a { b: 'c")
    expect(joined('a { /* b', 'a.css')).toBe('a { /* b')
    expect(joined("'a\nb`c")).toBe("'a\nb`c")
  })

  test("gives back every one of this package's own files as it was", () => {
    const src = resolve(__dirname, '../../src')
    const folders = [
      'components',
      'runtime',
      'runtime/layer',
      'server',
      'assets',
    ]
    const files = folders.flatMap((folder) =>
      readdirSync(join(src, folder))
        .filter((name) => /\.(?:css|js|vue)$/.test(name))
        .map((name) => join(src, folder, name))
    )
    expect(files.length).toBeGreaterThan(30)
    for (const file of files) {
      const text = readFileSync(file, 'utf8')
      expect(joined(text, file) === text).toBe(true)
    }
  })
})

test('highlightLines has a list of tokens for each line', () => {
  expect(highlightLines('/* a\n\nb */\nc', 'a.js')).toEqual([
    [['comment', '/* a']],
    [],
    [['comment', 'b */']],
    [['', 'c']],
  ])
})

describe('lineOf', () => {
  const at = (text, find) => lineOf(highlightLines(text, 'a.vue'), find)

  test('finds a line of the code before one of a comment', () => {
    const text = `<!--
  Swap this: <h3>{{ text }}</h3>
-->
<template>
  <h3>{{ text }}</h3> <!-- <b> -->
</template>`
    expect(at(text, '<h3>{{ text }}</h3>')).toBe(4)
    expect(at(text, '<b>')).toBe(4)
    expect(at(text, 'Swap')).toBe(1)
    // In a comment beside code, and then in the code.
    expect(at('<p>a</p> <!-- <h3> -->\n<h3>b</h3>', '<h3>')).toBe(1)
    expect(at(text, 'gone')).toBe(-1)
    expect(at(text, '')).toBe(-1)
  })
})

describe('foldsOf', () => {
  const folds = (text, file = 'a.vue') => [
    ...foldsOf(highlightLines(text, file)),
  ]

  test('has the lines each element starts and ends on', () => {
    const text = `<template>
  <div
    v-if="a > b"
  >
    <img src="a.png">
    <Card />
    <p>One line</p>
    <ul><li>
      1
    </li></ul>
  </div>
</template>

<script>
export default { name: a < b ? '<p>' : '</p>' }
</script>`
    expect(folds(text)).toEqual([
      [7, 9],
      [1, 10],
      [0, 11],
      [13, 15],
    ])
  })

  test('reads on past what was never opened, or never closed', () => {
    expect(folds('<div>\n</p>\n<b>\n</div>\n<i>')).toEqual([[0, 3]])
    expect(folds('const a = 1 < 2\n/>/.test(a)', 'a.js')).toEqual([])
  })
})
