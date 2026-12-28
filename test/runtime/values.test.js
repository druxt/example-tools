import Vue from 'vue'
import { highlightLines } from '../../src/runtime/highlight'
import {
  kindsOf,
  namedLines,
  plain,
  valueOf,
  Word,
} from '../../src/runtime/values'

/** The names found in a file's code, each with its line. */
const found = (text, names) =>
  namedLines(highlightLines(text, 'Card.vue'), names).flatMap((line, index) =>
    line.filter(({ name }) => name).map(({ name }) => `${index + 1} ${name}`)
  )

describe('plain', () => {
  test('copies what JSON can write', () => {
    const value = { a: [1, 'two', null, true], b: { c: 3 } }
    expect(plain(value)).toEqual(value)
    expect(plain(value).b).not.toBe(value.b)
  })

  test('has words for the rest', () => {
    class Shop {}
    const day = new Date(0)
    const has = (value, text) => expect(plain(value)).toEqual(new Word(text))
    has(undefined, 'undefined')
    has(NaN, 'NaN')
    has(function add() {}, 'add()')
    has((() => () => {})(), '()')
    has(new Shop(), 'Shop')
    has(Object.create(Object.create({ constructor: undefined })), 'Object')
    has(day, String(day))
  })

  test('ends, for what has itself in it or goes on and on', () => {
    const loop = { name: 'a' }
    loop.self = loop
    expect(plain(loop)).toEqual({ name: 'a', self: new Word('…') })
    let deep = {}
    for (let level = 0; level < 20; level++) deep = { deep }
    expect(JSON.stringify(plain(deep)).length).toBeLessThan(150)
    const long = plain(Array.from({ length: 9000 }, () => ({})))
    expect(long.length).toBeLessThan(9000)
    const broken = {
      get it() {
        throw new Error('No')
      },
    }
    expect(plain(broken)).toEqual({ it: new Word('…') })
  })
})

describe('what a component has', () => {
  const vm = new Vue({
    props: { title: { type: String, default: 'One' } },
    // eslint-disable-next-line vue/no-reserved-keys
    data: () => ({ count: 2, _own: 1 }),
    computed: {
      twice: ({ count }) => count * 2,
      broken: ({ none }) => none.at,
    },
  })

  test('is by kind, without what is not its own', () => {
    expect(kindsOf(vm)).toEqual([
      { kind: 'props', names: ['title'] },
      { kind: 'data', names: ['count'] },
      { kind: 'computed', names: ['twice', 'broken'] },
    ])
  })

  test('is read as it is now', () => {
    expect(valueOf(vm, 'computed', 'twice')).toBe(4)
    vm.count = 3
    expect(valueOf(vm, 'computed', 'twice')).toBe(6)
    expect(valueOf(vm, 'computed', 'broken')).toEqual(new Word('…'))
    expect(valueOf({ $attrs: { id: 'a' } }, 'attrs', 'id')).toBe('a')
  })
})

describe('namedLines', () => {
  test('finds a template’s names, and no words that look like one', () => {
    const file = [
      '<template>',
      '  <!-- title -->',
      '  <h1 :id="title" title="title" @click="open(count)">',
      '    title {{ title }} {{ item.title }} {{ { title: count } }}',
      '    {{ "title" }} { title } {{ [...items] }}',
      '  </h1>',
      '</template>',
      '<style>',
      'title { color: red }',
      '</style>',
    ].join('\n')
    expect(found(file, ['title', 'count', 'items'])).toEqual([
      '3 title',
      '3 count',
      '4 title',
      '4 count',
      '5 items',
    ])
  })

  test('goes on over the lines of an attribute', () => {
    const file = '<p\n  :class="{\n    title: count,\n  }"\n/>'
    expect(found(file, ['title', 'count'])).toEqual(['3 count'])
  })

  test('leaves the names a template gives itself', () => {
    const file = [
      '<template>',
      '  <ul>',
      '    <li v-for="(item, index) in items">{{ item }}</li>',
      '    <Row #default="{ row }">{{ row }}{{ items }}</Row>',
      '  </ul>',
      '</template>',
    ].join('\n')
    expect(found(file, ['item', 'items', 'row', 'index'])).toEqual([
      '3 items',
      '4 items',
    ])
  })

  test('finds a script’s own, and not another thing of that name', () => {
    const file = [
      '<script>',
      'const title = { title: 1 }',
      'export default {',
      '  props: {',
      '    title: { type: String, default: () => ({ count: 1 }) },',
      '  },',
      '  data() {',
      '    return { count: 1 }',
      '  },',
      '  computed: {',
      '    // title',
      '    twice: ({ count }) => count * 2,',
      '    both() {',
      '      return this.count + this.other + title.count',
      '    },',
      '  },',
      '  methods: { title() {} },',
      '}',
      '</script>',
    ].join('\n')
    expect(found(file, ['title', 'count', 'twice', 'both', 'type'])).toEqual([
      '5 title',
      '8 count',
      '12 twice',
      '12 count',
      '13 both',
      '14 count',
    ])
    const list = [
      '<script>',
      "export default Vue.extend({ props: ['title'], mixins: ['title'] })",
      '</script>',
    ].join('\n')
    expect(found(list, ['title'])).toEqual(['2 title'])
  })

  test('keeps the text as it was', () => {
    const file = '<p :a="b.c" v-if=\'d\'>{{ b }}</p>'
    const lines = highlightLines(file, 'Card.vue')
    const text = (names) =>
      namedLines(lines, names)
        .flat()
        .map(({ token }) => token[1])
        .join('')
    expect(text(['b', 'd'])).toBe(file)
    expect(text([])).toBe(file)
  })
})
