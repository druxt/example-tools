// cspell:ignore Bmenu
import 'regenerator-runtime/runtime'
import Vue from 'vue'
import {
  askedFor,
  boxOf,
  KINDS,
  createInspector,
  describe as describePart,
  isSame,
  layout,
  partAround,
  treeOf,
} from '../../src/runtime/inspector'

const part = (name, data = {}, more = {}) =>
  describePart({ $options: { name }, ...data, ...more })

describe('describe', () => {
  test.each([
    ['DruxtRouter', { $route: { path: '/news' } }, 'router', '/news'],
    ['DruxtRouter', { path: '/en' }, 'router', '/en'],
    ['DruxtRouter', {}, 'router', ''],
    ['DruxtBlockRegion', { name: 'header' }, 'region', 'header'],
    ['DruxtMenu', { name: 'main' }, 'menu', 'main'],
    ['DruxtMenu', {}, 'menu', ''],
    [
      'DruxtView',
      { viewId: 'recipes', displayId: 'page_1' },
      'view',
      'recipes page_1',
    ],
    [
      'DruxtEntity',
      { type: 'node--page', mode: 'full' },
      'entity',
      'node--page full',
    ],
    ['DruxtEntityForm', { type: 'user--user' }, 'form', 'user--user'],
    [
      'DruxtField',
      { schema: { id: 'title', type: 'string' } },
      'field',
      'title string',
    ],
    ['DruxtField', {}, 'field', ''],
    [
      'DruxtBlock',
      {
        block: {
          attributes: { drupal_internal__id: 'umami_logo', plugin: 'logo' },
        },
      },
      'block',
      'umami_logo logo',
    ],
    ['DruxtBreadcrumb', {}, 'block', ''],
  ])('names what a %s shows of Drupal: %j', (name, data, kind, drupal) => {
    expect(part(name, data)).toMatchObject({ name, kind, drupal })
  })

  test('has the file that drew it, the names looked for, and what Drupal sent', () => {
    const drawn = { $options: { __exampleFile: 'components/Page.vue' } }
    const found = part(
      'DruxtEntity',
      { type: 'node--page', uuid: 'abc' },
      {
        component: {
          is: 'DruxtEntityNodePage',
          options: ['DruxtEntityNodePageFull', 'DruxtEntityNodePage'],
        },
        $refs: { component: drawn },
      }
    )
    expect(found).toMatchObject({
      drawn: 'DruxtEntityNodePage',
      options: ['DruxtEntityNodePageFull', 'DruxtEntityNodePage'],
      file: 'components/Page.vue',
      asks: [['/node/page/abc']],
      docs: 'entity',
      quiet: false,
    })
    // Druxt's own wrapper is not a component of the example.
    expect(
      part('DruxtMenu', {}, { component: { is: 'DruxtWrapper' } })
    ).toMatchObject({ drawn: '', options: [], file: '' })
  })

  test('has the file of the package whose component drew it', () => {
    const file = 'node_modules/@druxt-contrib/canvas/dist/components/Page.vue'
    const drawnWith = (is) =>
      part(
        'DruxtEntity',
        {},
        {
          component: { is, options: ['A', 'B'] },
          $refs: {
            component: {
              $options: { __packageFile: file, __packageCode: '/a.txt' },
            },
          },
        }
      )
    expect(drawnWith('B')).toMatchObject({
      drawn: 'B',
      file,
      codeAt: '/a.txt',
      wrapper: '',
    })
    // Druxt's own wrapper draws nothing of its own.
    expect(drawnWith('DruxtWrapper')).toMatchObject({ drawn: '', file: '' })
  })

  test('has a page of the documentation for each Druxt module', () => {
    for (const { docs } of Object.values(KINDS)) {
      expect(docs).toMatch(/^[a-z]+$/)
    }
  })

  test('is quiet about media, files and fields', () => {
    const quiet = (name, data) => part(name, data).quiet
    expect(quiet('DruxtEntity', { type: 'media--image' })).toBe(true)
    expect(quiet('DruxtEntity', { type: 'file--file' })).toBe(true)
    expect(quiet('DruxtField')).toBe(true)
    expect(quiet('DruxtMenu')).toBe(false)
  })

  test("has the example's own components by their files, and no other", () => {
    const own = { $options: { __exampleFile: 'components/uk/Card.vue' } }
    expect(describePart(own)).toEqual({
      kind: 'component',
      druxt: false,
      name: 'uk/Card',
      drupal: '',
      file: 'components/uk/Card.vue',
      quiet: true,
    })
    expect(describePart({ $options: { name: 'NuxtLink' } })).toBeNull()
  })

  test("says which are Druxt's: its modules, and what draws them", () => {
    const file = 'components/druxt/menu/Default.vue'
    const drawn = { $options: { __exampleFile: file } }
    expect(
      part('DruxtMenu', {}, { $refs: { component: drawn } })
    ).toMatchObject({ druxt: true, wrapper: 'druxt/menu/Default' })
    expect(part('DruxtMenu')).toMatchObject({ druxt: true, wrapper: '' })
    expect(describePart(drawn).druxt).toBe(true)
    const own = { $options: { __exampleFile: 'components/druxt-like/A.vue' } }
    expect(describePart(own).druxt).toBe(false)
  })
})

const rect = (left, top, width, height) => ({ left, top, width, height })
const element = (box, children = []) => {
  const el = document.createElement('div')
  el.getBoundingClientRect = () => box
  children.forEach((child) => el.appendChild(child))
  return el
}

describe('boxOf', () => {
  test("is the element's own, or the one around its children", () => {
    const own = rect(1, 2, 3, 4)
    expect(boxOf(element(own))).toBe(own)
    const none = rect(0, 0, 0, 0)
    expect(boxOf(element(none))).toBe(none)
    expect(boxOf(element(none, [element(none)]))).toBe(none)
    expect(
      boxOf(
        element(none, [
          element(rect(10, 20, 30, 40)),
          element(none),
          element(rect(50, 10, 10, 10)),
        ])
      )
    ).toEqual(rect(10, 10, 50, 50))
  })
})

describe('a module drawn in a template of the example', () => {
  let App
  let inspector
  beforeEach(() => {
    App = Vue.extend()
    inspector = createInspector(App)
  })
  afterEach(() => {
    document.body.innerHTML = ''
  })

  // Druxt's module: it draws its slot, or looks for a component by name.
  const moduleOf = (options = [], drawn) =>
    App.extend({
      name: 'DruxtEntityForm',
      data: () => ({ component: { options } }),
      render(h) {
        const { default: slot } = this.$scopedSlots
        const own = drawn ? h(drawn, { ref: 'component' }) : null
        return h('form', [own || (slot && slot({}))])
      },
    })
  const page = (render, more) =>
    App.extend({
      __exampleFile: 'components/EntityForm.vue',
      data: () => ({ title: 'Edit' }),
      render,
      ...more,
    })
  const found = (component) => {
    const app = new App({ render: (h) => h('main', [h(component)]) })
    document.body.appendChild(app.$mount().$el)
    return inspector.parts().find(({ name }) => name === 'DruxtEntityForm')
  }
  const slot = (h) => ({ scopedSlots: { default: () => h('span', 'x') } })

  test.each([
    ['a slot', (h, Form) => h(Form, slot(h))],
    ['plain children', (h, Form) => h(Form, [h('span', 'x')])],
    ['an element around it', (h, Form) => h('div', [h(Form, slot(h))])],
  ])('names the component that fills it: %s', (_, render) => {
    const Form = moduleOf()
    const part = found(page((h) => render(h, Form)))
    expect(part.slotOf.file).toBe('components/EntityForm.vue')
    // It is that component's own part, so its values can be read.
    const { kinds, read } = inspector.values(part.slotOf)
    expect(kinds).toEqual([{ kind: 'data', names: ['title'] }])
    expect(read('data', 'title')).toBe('Edit')
  })

  test('goes to the module whose file the component is', () => {
    const Form = moduleOf()
    const Inner = page((h) => h('div', [h(Form, slot(h))]))
    const Entity = App.extend({
      name: 'DruxtEntity',
      render: (h) => h('section', [h(Inner, { ref: 'component' })]),
    })
    const { slotOf } = found(Entity)
    const entity = inspector.parts().find(({ kind }) => kind === 'entity')
    expect(isSame(slotOf, entity)).toBe(true)
    expect(inspector.values(slotOf).read('data', 'title')).toBe('Edit')
  })

  test('names none where Druxt looked for a component, or nothing fills it', () => {
    const none = (Form, data = slot) =>
      expect(found(page((h) => h(Form, data(h)))).slotOf).toBeUndefined()
    none(moduleOf(), () => ({}))
    document.body.innerHTML = ''
    // With `wrapper` set, Druxt looks for a component all the same.
    none(moduleOf(['A']))
    document.body.innerHTML = ''
    const file = 'components/A.vue'
    none(moduleOf([], { __exampleFile: file, render: (h) => h('i') }))
    document.body.innerHTML = ''
    // A component that is not the example's has no code to show.
    expect(
      found(page((h) => h(moduleOf(), slot(h)), { __exampleFile: '' })).slotOf
    ).toBeUndefined()
  })
})

describe('the values of a component with a ref of that name', () => {
  test('are its own', () => {
    const App = Vue.extend()
    const inspector = createInspector(App)
    const Inner = App.extend({
      props: { of: { type: String, default: 'inner' } },
      render: (h) => h('i'),
    })
    const draw = (what, more) =>
      new App({
        data: () => ({ title: 'own' }),
        render: (h) => h('div', [h(what, { ref: 'component' })]),
        ...more,
      }).$mount(document.body.appendChild(document.createElement('div')))
    const file = 'components/Form.vue'
    const all = [
      draw('form', { __exampleFile: file }),
      draw(Inner, { __exampleFile: file }),
      draw('form', { name: 'DruxtMenu' }),
    ]
    for (const [at, part] of inspector.parts().entries()) {
      const { kinds, read } = inspector.values(part)
      expect([at, kinds]).toEqual([at, [{ kind: 'data', names: ['title'] }]])
      expect(read('data', 'title')).toBe('own')
    }
    expect(inspector.parts()).toHaveLength(3)
    all.forEach((vm) => {
      vm.$destroy()
      vm.$el.remove()
    })
  })
})

describe('createInspector', () => {
  test('lists a component before the one that draws all of it', () => {
    const App = Vue.extend()
    const inspector = createInspector(App)
    const Inner = App.extend({
      __exampleFile: 'components/Inner.vue',
      render: (h) => h('p'),
    })
    const Outer = App.extend({
      __exampleFile: 'components/Outer.vue',
      render: (h) => h(Inner),
    })
    const app = new App({ render: (h) => h(Outer) })
    document.body.appendChild(app.$mount().$el)
    expect(inspector.parts().map(({ file }) => file)).toEqual([
      'components/Outer.vue',
      'components/Inner.vue',
    ])
    app.$destroy()
  })

  test('lists what is in the slots of a file, and not what it wrote', () => {
    const App = Vue.extend()
    const inspector = createInspector(App)
    const file = (name, render) =>
      App.extend({ __exampleFile: `components/${name}.vue`, render })
    const Word = file('Word', (h) => h('p'))
    const Card = file('Card', (h) => h('article', [h(Word)]))
    const Note = file('Note', (h) => h('aside'))
    // It has a note of its own, and its slot is in a frame of its own.
    const Frame = file('Frame', function (h) {
      return h('section', this.$slots.default)
    })
    const Page = file('druxt/Page', function (h) {
      return h('div', [h(Note), h(Frame, this.$slots.default)])
    })
    // Not a part itself, as one of a module's own that picks what to draw.
    const Picker = App.extend({ render: (h) => h(Card) })
    const Entity = App.extend({
      name: 'DruxtEntity',
      data: () => ({ type: 'node--page', uuid: 'a' }),
      render: (h) =>
        h('main', [
          h(Page, { attrs: { of: 'page' }, ref: 'component' }, [
            h(Picker),
            h(Frame, [h(Word)]),
          ]),
        ]),
    })
    const app = new App({ render: (h) => h(Entity) })
    document.body.appendChild(app.$mount().$el)
    const { getBoundingClientRect } = Element.prototype
    Element.prototype.getBoundingClientRect = () => ({ width: 9, height: 9 })
    const inside = (one) => inspector.inSlots(one).map(({ name }) => name)
    const parts = inspector.parts()
    const named = (name) => parts.find((one) => one.name === name)
    expect(inside(named('DruxtEntity'))).toEqual(['Card', 'Frame'])
    // The file alone, as a note has it.
    expect(inside({ file: 'components/druxt/Page.vue' })).toEqual([
      'Card',
      'Frame',
    ])
    // A file that the page's own one imports, which has the page's slot in it.
    const { depth, el } = named('DruxtEntity')
    expect(inside({ depth, el, file: 'components/Frame.vue' })).toEqual([
      'Card',
      'Frame',
    ])
    expect(inside({ depth, el, file: 'components/Gone.vue' })).toEqual([])
    expect(inside(named('Card'))).toEqual([])
    // What the component of a part's file has, and how many there are.
    const has = (one) => {
      const { count, kinds, read } = inspector.values(one) || {}
      const [{ kind, names: [name] = [] } = {}] = kinds || []
      return [count, name && read(kind, name)]
    }
    expect(has(named('DruxtEntity'))).toEqual([1, 'page'])
    expect(has({ file: 'components/Word.vue' })).toEqual([2, undefined])
    expect(has({ file: 'components/Gone.vue' })).toEqual([undefined, undefined])
    // One that has gone is not another of its file.
    const gone = { ...named('Word'), el: document.createElement('i') }
    expect(has(gone)).toEqual([undefined, undefined])
    expect(inside({ ...named('DruxtEntity'), el: gone.el })).toEqual([])
    expect(inside({ file: 'components/Gone.vue' })).toEqual([])
    Element.prototype.getBoundingClientRect = getBoundingClientRect
    app.$destroy()
  })

  test('knows which slot has a part, where it can be asked', () => {
    const App = Vue.extend()
    const inspector = createInspector(App)
    const Card = App.extend({
      __exampleFile: 'components/Card.vue',
      props: ['title'],
      render: (h) => h('article'),
    })
    const Section = App.extend({
      __exampleFile: 'components/Section.vue',
      render(h) {
        const { header, main, row } = this.$scopedSlots
        return h('section', [header(), main(), row({ item: { title: 'c' } })])
      },
    })
    const card = (h, title) => h(Card, { props: { title } })
    const app = new App({
      render: (h) =>
        h(Section, {
          scopedSlots: {
            a: () => [card(h, 'a')],
            header: () => [h('div', [card(h, 'a')])],
            main: () => [card(h, 'b')],
            row: ({ item }) => [card(h, item.title)],
          },
        }),
    })
    document.body.appendChild(app.$mount().$el)
    const { getBoundingClientRect } = Element.prototype
    Element.prototype.getBoundingClientRect = () => ({ width: 9, height: 9 })
    const parts = inspector.inSlots({ file: 'components/Section.vue' })
    expect(parts.map(({ slots }) => slots)).toEqual([
      ['a', 'header'],
      ['main'],
      [],
    ])
    Element.prototype.getBoundingClientRect = getBoundingClientRect
    app.$destroy()
  })

  test('knows a slot that puts nothing on the page from one that may', () => {
    const App = Vue.extend()
    const inspector = createInspector(App)
    const Nothing = App.extend({ render: (h) => h() })
    const Bare = App.extend({ render: (h) => h('div', [h('p')]) })
    const Word = App.extend({ render: (h) => h('div', 'Next') })
    // Two that have the same props, and not the same on the page.
    const Twin = App.extend({
      render(h) {
        return this.$attrs.shown ? h('p', 'Here') : h()
      },
    })
    const names =
      'comment unmet space bare word text tag picture data twin gone odd shown'
    const View = App.extend({
      __exampleFile: 'components/View.vue',
      render(h) {
        const slots = names
          .split(' ')
          .filter((name) => !/gone|odd|shown/.test(name))
          .map((name) => this.$scopedSlots[name]({}))
        return h('section', [h(Twin), ...slots])
      },
    })
    const app = new App({
      render: (h) =>
        h(View, {
          scopedSlots: {
            comment: () => [h(Nothing)],
            // Two parts, each with a condition that isn't met.
            unmet: () => [h(), h()],
            space: () => [' ', null],
            bare: () => [h(Bare, { props: { a: 1 }, key: 'bare' })],
            word: () => [h(Bare, { key: 'bare' }), h(Word)],
            text: () => ['Next'],
            tag: () => [h('a')],
            picture: () => [h('img')],
            data: () => [' ', h(Word, { key: 'data' })],
            twin: () => [h(Twin, { attrs: { shown: true } })],
            // It is not on the page, so nothing is known of it.
            gone: () => [h(Nothing, { key: 'gone' })],
            odd: ({ item }) => [item.title],
            shown: ({ shown }) => [shown ? 'Here' : h()],
          },
        }),
    })
    document.body.appendChild(app.$mount().$el)
    const isEmpty = (name, file = 'components/View.vue') =>
      inspector.isSlotEmpty({ file }, name)
    // jsdom gives each element no size, as an empty one has.
    expect([...names.split(' '), 'unfilled'].filter((n) => isEmpty(n))).toEqual(
      ['comment', 'unmet', 'space', 'bare', 'unfilled']
    )
    expect(isEmpty('unfilled', 'components/Gone.vue')).toBe(false)
    app.$destroy()
  })

  test('lists the parts on the page, and says when they change', async () => {
    const App = Vue.extend()
    const inspector = createInspector(App)
    const changed = jest.fn()
    const stop = inspector.onChange(changed)

    const Drawn = App.extend({
      __exampleFile: 'components/druxt/Menu.vue',
      render: (h) => h('ul'),
    })
    const Menu = App.extend({
      name: 'DruxtMenu',
      data: () => ({ name: 'main', n: 0 }),
      render(h) {
        return h('nav', { attrs: { n: this.n } }, [
          h(Drawn, { ref: 'component' }),
        ])
      },
    })
    const Card = App.extend({
      __exampleFile: 'components/Card.vue',
      render: (h) => h('article'),
    })
    // The tools' own part of the page, which is not the example's.
    const Own = App.extend({
      name: 'DruxtMenu',
      render: (h) => h('div', { attrs: { 'data-druxt-example': 'bar' } }),
    })
    const Empty = App.extend({ name: 'DruxtBlock', render: (h) => h() })
    const app = new App({
      data: () => ({ menu: true }),
      render(h) {
        return h('main', [
          h(Card),
          this.menu ? h(Menu, { ref: 'menu' }) : null,
          h(Own),
          h(Empty),
        ])
      },
    })
    const place = document.body.appendChild(document.createElement('div'))
    app.$mount(place)

    expect(
      inspector.parts().map(({ name, file, el }) => [name, file, el.tagName])
    ).toEqual([
      ['Card', 'components/Card.vue', 'ARTICLE'],
      // The file that draws the menu is the menu's, not another part.
      ['DruxtMenu', 'components/druxt/Menu.vue', 'NAV'],
    ])

    changed.mockClear()
    app.$refs.menu.n = 1
    await Vue.nextTick()
    expect(changed).toHaveBeenCalledTimes(1)
    app.menu = false
    await Vue.nextTick()
    expect(changed.mock.calls.length).toBeGreaterThan(1)
    expect(inspector.parts()).toHaveLength(1)

    changed.mockClear()
    stop()
    app.$destroy()
    expect(changed).not.toHaveBeenCalled()
    expect(inspector.parts()).toEqual([])
    app.$el.remove()
  })
})

const log = (...urls) => urls.map((url) => ({ method: 'GET', url }))
const asked = (name, data, urls = []) =>
  askedFor(part(name, data), log(...urls))

describe('askedFor', () => {
  test('is the latest request the page made for the part', () => {
    const page = '/jsonapi/node/page/abc'
    const entity = { type: 'node--page', uuid: 'abc' }
    const urls = [`${page}?include=uid`, `${page}?include=field_image`, '/x']
    expect(asked('DruxtEntity', entity, urls)).toBe(urls[1])
    // An entity always has an address of its own.
    expect(asked('DruxtEntity', entity)).toBe(page)
    expect(asked('DruxtEntity', { type: 'node--page' })).toBe('')
    expect(
      askedFor(part('DruxtEntity', entity), [{ method: 'POST', url: urls[0] }])
    ).toBe(page)
    // One to another address is not one to ask Drupal for.
    const elsewhere = { elsewhere: true, method: 'GET', url: urls[0] }
    expect(askedFor(part('DruxtEntity', entity), [elsewhere])).toBe(page)
    expect(askedFor(part('DruxtMenu', { name: 'main' }))).toBe('')
  })

  test.each([
    ['DruxtMenu', { name: 'main' }, '/jsonapi/menu_items/main'],
    [
      'DruxtMenu',
      { name: 'main' },
      '/jsonapi/menu_link_content/menu_link_content?filter%5Bmenu_name%5D=main',
    ],
    [
      'DruxtView',
      { viewId: 'recipes', displayId: 'page_1' },
      '/jsonapi/views/recipes/page_1?page=1',
    ],
    ['DruxtBlockRegion', { name: 'header' }, '/jsonapi/block/block?r=header'],
    ['DruxtBlock', { uuid: 'abc' }, '/jsonapi/block/block/abc'],
  ])('knows how a %s with %j asks', (name, data, url) => {
    expect(asked(name, data, [url, '/jsonapi/other/%E0%A4%A'])).toBe(url)
  })
})

describe('askedFor, with names that start alike', () => {
  test.each([
    ['DruxtMenu', { name: 'main' }, '/jsonapi/menu_items/main_extra'],
    [
      'DruxtMenu',
      { name: 'main' },
      '/jsonapi/menu_link_content/menu_link_content?filter[menu_name]=main-2',
    ],
    [
      'DruxtBlockRegion',
      { name: 'header' },
      '/jsonapi/block/block?r=header_top',
    ],
    [
      'DruxtBlockRegion',
      { name: 'header' },
      '/jsonapi/block/block?r=sub_header',
    ],
    [
      'DruxtView',
      { viewId: 'recipes', displayId: 'page_1' },
      '/jsonapi/views/recipes/page_10',
    ],
  ])('does not take another for %s with %j', (name, data, url) => {
    expect(asked(name, data, [url])).toBe('')
  })

  test('finds the whole name after one that starts with it', () => {
    const url = '/jsonapi/block/block?a=header_top&r=header'
    expect(asked('DruxtBlockRegion', { name: 'header' }, [url])).toBe(url)
  })
})

describe('treeOf', () => {
  const parts = (els) =>
    els.map(([el, more], depth) => ({ depth, el, kind: 'entity', ...more }))

  test('has each part after what it is in, and how deep that is', () => {
    const box = rect(0, 0, 9, 9)
    const deep = element(box)
    const inner = element(box, [deep])
    const nothing = element(rect(0, 0, 0, 0))
    const outer = element(box, [inner, nothing])
    const beside = element(box)
    const all = parts([[outer], [inner], [inner], [deep], [nothing], [beside]])
    expect(treeOf(all).map(({ level, part }) => [level, part.depth])).toEqual([
      [0, 0],
      [1, 1],
      // Two that draw the same element: the second is in the first.
      [2, 2],
      [3, 3],
      [0, 5],
    ])
  })

  test('leaves out a word of what another draws', () => {
    const word = document.createElement('a')
    word.getBoundingClientRect = () => rect(0, 0, 9, 9)
    const outer = element(rect(0, 0, 9, 9), [word])
    const own = { kind: 'component' }
    expect(treeOf(parts([[outer], [word, own]]))).toHaveLength(1)
    expect(treeOf(parts([[word, own]]))).toHaveLength(1)
  })
})

test('isSame knows a part from one answer in the next', () => {
  const el = element(rect(0, 0, 1, 1))
  expect(isSame({ el, depth: 1 }, { el, depth: 1, around: {} })).toBe(true)
  expect(isSame({ el, depth: 1 }, { el, depth: 2 })).toBe(false)
  expect(isSame(null, { el, depth: 1 })).toBe(false)
  expect(isSame({ el, depth: 1 }, null)).toBe(false)
})

describe('partAround', () => {
  test('is the nearest part that has the other in it', () => {
    const inner = element(rect(0, 0, 1, 1))
    const middle = element(rect(0, 0, 2, 2), [inner])
    const beside = element(rect(0, 0, 2, 2))
    const outer = element(rect(0, 0, 3, 3), [beside, middle])
    const parts = [outer, beside, middle, inner].map((el, depth) => ({
      depth,
      el,
    }))
    expect(partAround(parts[3], parts)).toBe(parts[2])
    expect(partAround(parts[2], parts)).toBe(parts[0])
    expect(partAround(parts[0], parts)).toBeNull()
    expect(partAround({ el: inner, depth: 9 }, parts)).toBeNull()
  })
})

describe('layout', () => {
  const at = (box, more = {}, children) => ({
    depth: 0,
    kind: 'entity',
    quiet: false,
    ...more,
    el: element(box, children),
  })
  const labels = (boxes, view) =>
    layout(
      boxes.map((box) => at(box)),
      view
    ).map(({ label }) => label)

  test('puts a label above its part, where that can be seen', () => {
    expect(labels([rect(40, 300, 100, 100)], { bar: 52 })).toEqual([
      { left: 40, loose: false, place: 'above', top: 274 },
    ])
  })

  test('puts it below a short part under the bar, and in a tall one', () => {
    const boxes = [rect(-5, 60, 100, 40), rect(0, 60, 100, 400)]
    expect(labels(boxes, { bar: 52 })).toEqual([
      { left: 0, loose: false, place: 'below', top: 100 },
      { left: 0, loose: false, place: 'inside', top: 60 },
    ])
    // It stays with what shows of the part as the page scrolls.
    expect(labels([rect(0, -200, 100, 900)], { bar: 52, y: 500 })).toEqual([
      { left: 0, loose: false, place: 'inside', top: 552 },
    ])
  })

  test('stands a label wider than its part beside it', () => {
    const label = (box, view) =>
      layout([at(box, { name: 'paragraphs/Navigation' })], view)[0].label
    const names = 21 * 8 + 19
    const view = { bar: 52 }
    // As wide as its name, it is a tab still.
    expect(label(rect(40, 300, names, 30), view)).toMatchObject({
      loose: false,
      top: 274,
    })
    expect(label(rect(40, 300, names - 1, 30), view)).toMatchObject({
      loose: true,
      place: 'above',
      top: 270,
    })
    expect(label(rect(40, 60, 100, 30), view)).toMatchObject({
      loose: true,
      place: 'below',
      top: 94,
    })
    // With no room for the gap under the bar, it goes below too.
    expect(label(rect(40, 80, 100, 30), view).place).toBe('below')
    expect(label(rect(40, 60, 100, 400), view)).toMatchObject({
      loose: true,
      place: 'inside',
      top: 64,
    })
  })

  test('keeps a label in the page', () => {
    const name = 'paragraphs/Navigation'
    const side = (box, width) => {
      const [{ label }] = layout([at(box, { name })], { width })
      return [label.left, label.right]
    }
    expect(side(rect(1100, 300, 100, 30), 1300)).toEqual([1100, undefined])
    // To the part's right side, where the page ends too soon.
    expect(side(rect(1200, 300, 80, 30), 1300)).toEqual([undefined, 20])
    // The name is 187 wide, and neither side of the part has that.
    expect(side(rect(150, 300, 20, 30), 320)).toEqual([133, undefined])
    expect(side(rect(20, 300, 20, 30), 160)).toEqual([0, undefined])
  })

  test('keeps a label in the window of a page scrolled across', () => {
    const name = 'paragraphs/Navigation'
    const side = (box) => {
      const [{ label }] = layout([at(box, { name })], { width: 1300, x: 500 })
      return [label.left, label.right]
    }
    // `layout` is given the box in the window, and answers for the page.
    expect(side(rect(100, 300, 100, 30))).toEqual([600, undefined])
    expect(side(rect(-50, 300, 100, 30))).toEqual([500, undefined])
    expect(side(rect(1200, 300, 80, 30))).toEqual([undefined, -480])
  })

  test('leaves out a part with no size', () => {
    expect(layout([at(rect(0, 0, 0, 0))])).toEqual([])
  })

  test('leaves out a component that is a word of another', () => {
    const link = document.createElement('a')
    link.getBoundingClientRect = () => rect(5, 205, 30, 10)
    const card = at(
      rect(0, 200, 100, 100),
      { kind: 'component', quiet: true },
      [link]
    )
    const inner = { depth: 1, el: link, kind: 'component', quiet: true }
    const [group, ...rest] = layout([card, inner], { over: link })
    expect(rest).toEqual([])
    expect(group).toMatchObject({ active: true, main: card })
    // One on its own, or of Drupal's, is a part like any other.
    expect(layout([inner])).toHaveLength(1)
    expect(layout([card, { ...inner, kind: 'field' }])).toHaveLength(2)
  })

  test('has parts with the same box as one, with the one to name', () => {
    const inner = at(rect(0, 201, 100, 100))
    const outer = at(
      rect(0, 200, 100, 100),
      { kind: 'component', quiet: true },
      [inner.el]
    )
    const corner = at(rect(1, 201, 50, 50))
    const groups = layout([outer, inner, corner])
    expect(groups.map(({ main, parts }) => [main, parts.length])).toEqual([
      [inner, 2],
      [corner, 1],
    ])
  })

  test("keeps each box inside the page's width, where a row scrolls", () => {
    const row = [0, 300, 600].map((left) => at(rect(left, 200, 280, 100)))
    const wide = at(rect(-20, 400, 900, 100))
    expect(
      layout([...row, wide], { width: 390 }).map(({ box }) => box)
    ).toEqual([
      { left: 0, top: 200, width: 280, height: 100 },
      { left: 300, top: 200, width: 90, height: 100 },
      { left: 0, top: 400, width: 390, height: 100 },
    ])
    // The row scrolls: the second is still the second.
    const later = [-300, 0, 300].map((left) => at(rect(left, 200, 280, 100)))
    const keys = (parts) => layout(parts, { width: 390 }).map(({ key }) => key)
    expect([keys(row), keys(later)]).toEqual([
      [0, 1],
      [1, 2],
    ])
    // The page itself is scrolled across, by its own content.
    const [{ box }] = layout([wide], { width: 390, x: 100 })
    expect(box).toMatchObject({ left: 100, width: 390 })
  })

  test("names the page's entity before the router that drew it", () => {
    const inner = at(rect(0, 200, 100, 100))
    const outer = at(rect(0, 200, 100, 100), { kind: 'router' }, [inner.el])
    expect(layout([outer, inner])[0].main).toBe(inner)
    expect(layout([outer])[0].main).toBe(outer)
  })

  test('marks the innermost part under the pointer, and the chosen one', () => {
    const inner = at(rect(10, 220, 20, 20), { kind: 'field', quiet: true })
    const outer = at(rect(0, 200, 100, 100), {}, [inner.el])
    const active = (over) =>
      layout([outer, inner], { over }).map((group) => group.active)
    expect(active(inner.el)).toEqual([false, true])
    expect(active(outer.el)).toEqual([true, false])
    expect(active(document.body)).toEqual([false, false])
    const chosen = { ...outer }
    expect(
      layout([outer, inner], { chosen }).map((group) => group.chosen)
    ).toEqual([true, false])
  })
})

test("layout names the Druxt part that a component of the theme's is in", () => {
  const card = element(rect(10, 60, 50, 20))
  const menu = element(rect(10, 50, 200, 100), [card])
  const region = element(rect(0, 0, 400, 300), [menu])
  const alone = element(rect(0, 400, 50, 50))
  const theme = { kind: 'component', name: 'Card', druxt: false, quiet: true }
  const druxt = { kind: 'menu', name: 'DruxtMenu', druxt: true, quiet: false }
  const groups = layout(
    [
      { ...druxt, depth: 0, el: region },
      { ...druxt, depth: 1, el: menu },
      { ...theme, depth: 2, el: card },
      { ...theme, depth: 3, el: alone },
    ],
    { width: 1000, height: 800 }
  )
  const [outer, inner, own, other] = [region, menu, card, alone].map((el) =>
    groups.find(({ parts }) => parts[0].el === el)
  )
  expect(groups.map((one) => one.druxt)).toEqual(
    groups.map(({ parts }) => parts[0].druxt)
  )
  expect(own.within).toBe(inner.key)
  expect(other.within).toBeNull()
  expect([outer.within, inner.within]).toEqual([null, null])
  // The corners go outside a part, as far as the page does.
  expect([outer.room, inner.room]).toEqual([0, 5])
})
