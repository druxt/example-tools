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
  })
})

describe('plain, of an object with more than values', () => {
  test('runs no getter of its own', () => {
    const run = jest.fn(() => 1)
    const own = Object.freeze({
      // eslint-disable-next-line accessor-pairs
      set none(value) {},
      get it() {
        return run()
      },
    })
    expect(plain({ own })).toEqual({
      own: { it: new Word('…'), none: new Word('…') },
    })
    expect(run).not.toHaveBeenCalled()
    // Vue's own are how it follows a value.
    const followed = Vue.observable({ a: { b: [1] } })
    expect(plain(followed)).toEqual({ a: { b: [1] } })
    // One that Vue follows is run by Vue, and can fail.
    let isBroken = false
    const broken = Vue.observable({
      get it() {
        if (isBroken) throw new Error('No')
        return 1
      },
      set it(value) {},
    })
    isBroken = true
    expect(plain(broken)).toEqual({ it: new Word('…') })
  })

  test('keeps a field that has the name of the prototype', () => {
    const value = JSON.parse('{"__proto__":{"title":"One"}}')
    expect(Object.entries(plain(value))).toEqual([
      ['__proto__', { title: 'One' }],
    ])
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

  /** The names in one line of a template. */
  const inLine = (line, names = ['title', 'items']) =>
    found(`<template>\n${line}\n</template>`, names).map((one) => one.slice(2))

  test('leaves the names a function gives itself, and only in it', () => {
    const none = [
      'items.map(title => title)',
      'items.map((title, index) => { go(title); go(title) })',
      'items.map(({ id: title = 1 }) => title)',
      'items.map(function (title) { return title })',
      'items.map(function each([title]) { return title })',
    ]
    for (const code of none) {
      expect(inLine(`<p>{{ ${code} }}</p>`)).toEqual(['items'])
      expect(inLine(`<p :a="${code}" />`)).toEqual(['items'])
    }
    const all = ['items', 'title']
    expect(inLine('{{ items.map(title => title, title) }}')).toEqual(all)
    expect(inLine('{{ items.map((title) => title) + title }}')).toEqual(all)
    expect(inLine('{{ items.map((title) => { go() }, title) }}')).toEqual(all)
    expect(inLine('<p @click="title => title; title" />')).toEqual(['title'])
    // What a parameter has when nothing is given is the component's.
    expect(inLine('{{ items.map((a = title, [b] = [title]) => a) }}')).toEqual([
      ...all,
      'title',
    ])
    // Code that isn't whole ends too.
    expect(inLine('{{ => title }} {{ function }}')).toEqual(['title'])
    expect(inLine('{{ items.map((a) => }} {{ title }}')).toEqual(all)
  })

  test('leaves a name of an element’s only in that element', () => {
    const line = (text) => inLine(text).join(' ')
    expect(
      line('<p>{{ title }}</p><i v-for="title in items">{{ title }}</i>')
    ).toBe('title items')
    expect(
      line('<i :key="title" v-for="title of items" /><b :a="title" />')
    ).toBe('items title')
    // It has more of the names in it, and an element that is never closed.
    expect(
      line(
        '<i v-for="title in items"><br><p><b>{{ title }}</b></i>{{ title }}</u>'
      )
    ).toBe('items title')
    expect(line('<img v-for="title in items">{{ title }}')).toBe('items title')
  })

  test('takes from a slot’s names only those that it gives', () => {
    const line = (text) => inLine(text).join(' ')
    expect(
      line(
        '<Row #default="{ title: name = items }"><i :a="title">{{ name }}</i></Row>'
      )
    ).toBe('items title')
    // A key that is worked out reads the component's.
    expect(
      line(
        '<Row #default="{ [title]: { a: [items] } }">{{ title + items }}</Row>'
      )
    ).toBe('title title')
    // The element that has them is outside, except in the older way.
    expect(line('<Row v-slot="{ title }" :a="title">{{ title }}</Row>')).toBe(
      'title'
    )
    expect(line('<i slot-scope="{ title }" :a="title">{{ title }}</i>')).toBe(
      ''
    )
    expect(line('<Row v-slot><i>{{ title }}</i></Row>')).toBe('title')
  })

  test('finds data in the object that `data` returns, and no other', () => {
    const inData = (data) =>
      found(`<script>\nexport default {\n${data}\n}\n</script>`, [
        'title',
        'extra',
      ]).map((one) => one.slice(2))
    expect(
      inData(
        "data() { const extra = { title: 'local' }; return { title: 'page', extra } }"
      )
    ).toEqual(['title', 'extra'])
    // One it returns early has the data too, and what comes after has not.
    const early = (end) =>
      inData(
        `data() { if (a) return { title: 1 }${end} const extra = { title: 2 }${end} return { extra } }`
      )
    expect(early(';')).toEqual(['title', 'extra'])
    expect(early('\n')).toEqual(['title', 'extra'])
    expect(
      inData(
        'data() { if (a) return { title: 1 }\n set({ title: 2 })\n return a in b ? new A({ title: 3 }) : { extra } }'
      )
    ).toEqual(['title', 'title', 'extra'])
    expect(
      inData('data() { init(); return Object.assign({ title: 1 }) }')
    ).toEqual(['title'])
    expect(
      inData('data: () => { const a = () => { return { title } }; return a() }')
    ).toEqual([])
    expect(inData('data: () => ({ title: 1, a: { extra: 1 } })')).toEqual([
      'title',
    ])
    expect(inData('data: function () { return { ...{ title } } }')).toEqual([
      'title',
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
