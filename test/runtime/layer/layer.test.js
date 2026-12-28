import { TextEncoder } from 'util'
import 'regenerator-runtime/runtime'
import { mount } from '@vue/test-utils'
import Vue from 'vue'
import { PICKING } from '../../../src/runtime/keys'
import Code from '../../../src/runtime/layer/Code.vue'
import Guide from '../../../src/runtime/layer/Guide.vue'
import Layer from '../../../src/runtime/layer/Layer.vue'
import Overlay from '../../../src/runtime/layer/Overlay.vue'
import Raw from '../../../src/runtime/layer/Raw.vue'
import Source from '../../../src/runtime/layer/Source.vue'
import { createTools } from '../../../src/runtime/tools'
import { kindsOf, valueOf } from '../../../src/runtime/values'

const FILE = 'components/druxt/menu/Default.vue'
const settle = async () => {
  for (let turn = 0; turn < 3; turn++) {
    await new Promise((resolve) => setTimeout(resolve, 0))
  }
}

const NuxtLink = {
  props: { to: { type: [Object, String], default: '' } },
  render(h) {
    return h('a', { attrs: { href: this.to } }, this.$slots.default)
  },
}

// What Drupal answers.
let get
const mounted = []
const draw = (component, tools, options = {}) => {
  const wrapper = mount(component, {
    attachTo: document.body,
    mocks: { $druxt: { axios: { get } }, $druxtExample: tools },
    stubs: { NuxtLink },
    ...options,
  })
  mounted.push(wrapper)
  return wrapper
}

/** A button by its text, or by the name a screen reader has for it. */
const button = (wrapper, text) =>
  wrapper
    .findAll('button')
    .wrappers.find(
      (one) => (one.attributes('aria-label') || one.text()) === text
    )

const seen = (el) => {
  el.getClientRects = () => [{}]
  el.scrollIntoView = jest.fn()
  return el
}
/** A button of the bar's, for the keyboard to come back to. */
const inBar = (name) => {
  const el = document.body.appendChild(document.createElement('button'))
  el.className = `druxt-example-bar__${name}`
  return seen(el)
}

/** What the site's own server answers, for a file and for the editor. */
const serve = ({ opens = true, text = '<template />' } = {}) => {
  global.fetch = jest.fn(async (url) => ({
    ok: /open/.test(url) ? opens : text !== null,
    headers: { get: () => 'text/plain' },
    text: async () => text,
  }))
}

const box = { left: 10, top: 100, width: 200, height: 50 }
const place = (at = box) => {
  const el = document.body.appendChild(document.createElement('section'))
  el.getBoundingClientRect = () => ({
    ...at,
    right: at.left + at.width,
    bottom: at.top + at.height,
  })
  return seen(el)
}

const partAt = (el, more = {}) => ({
  depth: 1,
  el,
  kind: 'menu',
  name: 'DruxtMenu',
  drupal: 'main',
  file: FILE,
  quiet: false,
  ...more,
})

const inspect = (parts) => {
  const inspector = {
    parts: () => parts,
    inSlots: () => [],
    isSlotEmpty: () => false,
    values: () => null,
    stopped: jest.fn(),
    onChange: (fn) => {
      inspector.change = fn
      return inspector.stopped
    },
  }
  return inspector
}

beforeAll(() => (global.TextEncoder = TextEncoder))
afterAll(() => delete global.TextEncoder)
beforeEach(() => {
  window.innerWidth = 1280
  // Which jsdom has as nothing, and the outlines stay inside it.
  Object.defineProperty(document.documentElement, 'clientWidth', {
    configurable: true,
    value: 1280,
  })
  get = jest.fn(async () => ({
    data: { data: { id: 'abc' } },
    status: 200,
    statusText: 'OK',
  }))
  window.localStorage.clear()
  serve()
})
afterEach(() => {
  mounted.splice(0).forEach((wrapper) => wrapper.destroy())
  document.body.innerHTML = ''
  jest.useRealTimers()
  delete global.fetch
})

describe('Layer', () => {
  test('has what is switched on, and the guide out of the way of the code', async () => {
    const tools = createTools({ steps: [{ title: 'One', body: 'Try it.' }] })
    const inner = place()
    const outer = place({ left: 0, top: 90, width: 400, height: 300 })
    outer.appendChild(inner)
    const parts = [
      partAt(outer, { depth: 0, name: 'DruxtBlockRegion' }),
      partAt(inner),
    ]
    const wrapper = draw(Layer, tools, {
      propsData: { inspector: inspect(parts) },
    })
    const all = () =>
      ['nav', '.druxt-example-panel--code', '.druxt-example-panel--guide'].map(
        (selector) => {
          const found = wrapper.find(selector)
          return found.exists() && found.isVisible()
        }
      )
    // What gives the end of a phone's page room to come out from under one.
    const hasPanel = () => wrapper.classes('druxt-example-has-panel')
    expect(all()).toEqual([false, false, false])
    tools.toggleOverlay()
    await settle()
    expect(hasPanel()).toBe(false)
    tools.toggleGuide()
    await settle()
    expect(all()).toEqual([true, false, true])
    expect(hasPanel()).toBe(true)
    // It was asked for, so it has the keyboard.
    expect(document.activeElement.getAttribute('aria-label')).toBe('Close')
    await button(wrapper, 'Show the code of DruxtMenu').trigger('click')
    await settle()
    expect(tools.selected.name).toBe('DruxtMenu')
    expect(tools.selected.around.name).toBe('DruxtBlockRegion')
    expect(all()).toEqual([true, true, false])
    await button(wrapper, 'Inside DruxtBlockRegion').trigger('click')
    expect(tools.selected).toMatchObject({
      name: 'DruxtBlockRegion',
      around: null,
    })
    tools.away()
    await Vue.nextTick()
    expect(wrapper.isVisible()).toBe(false)
    expect(wrapper.find('nav').exists()).toBe(false)
    expect(hasPanel()).toBe(false)
    tools.away(false)
    tools.close()
    await Vue.nextTick()
    expect(all()).toEqual([true, false, true])
    tools.toggleGuide()
    await Vue.nextTick()
    expect(all()).toEqual([true, false, false])
  })

  test('has a guide that was left open, without the keyboard in it', async () => {
    const tools = createTools({ steps: [{ title: 'One' }] })
    tools.guide = true
    const wrapper = draw(Layer, tools, {
      propsData: { inspector: inspect([]) },
    })
    await settle()
    expect(wrapper.findComponent(Guide).isVisible()).toBe(true)
    expect(document.activeElement).toBe(document.body)
    const none = draw(Layer, createTools({}), {
      propsData: { inspector: inspect([]) },
    })
    expect(none.findComponent(Guide).exists()).toBe(false)
  })
})

describe('a bar that scrolls away', () => {
  const HEIGHT = '--druxt-example-bar-height'
  const drawn = (options) =>
    draw(Layer, createTools(options), {
      propsData: { inspector: inspect([]) },
    })

  test('leaves the panels the room it has now', () => {
    const at = { ...box, top: 0, height: 52 }
    const bar = place(at)
    bar.className = 'druxt-example-bar'
    const wrapper = drawn({ sticky: false })
    const room = () => wrapper.element.style.getPropertyValue(HEIGHT)
    expect(room()).toBe('52px')
    bar.getBoundingClientRect = () => ({ bottom: -300 })
    window.dispatchEvent(new Event('scroll'))
    expect(room()).toBe('0px')
    wrapper.destroy()
    bar.remove()
    expect(
      drawn({ sticky: false }).element.style.getPropertyValue(HEIGHT)
    ).toBe('0px')
  })
})

describe('Overlay', () => {
  const boxes = (wrapper) => wrapper.findAll('.druxt-example-part__box').length
  const names = (wrapper) =>
    wrapper.findAll('.druxt-example-part__name').wrappers.map((n) => n.text())
  const two = () => {
    const el = place()
    const card = place({ left: 10, top: 300, width: 99, height: 50 })
    const more = { kind: 'component', name: 'uk/Card', drupal: '', quiet: true }
    return { card, el, inspector: inspect([partAt(el), partAt(card, more)]) }
  }

  test('names the part under the pointer alone, once it stays there', async () => {
    jest.useFakeTimers('modern')
    const { card, el, inspector } = two()
    const own = document.body.appendChild(document.createElement('div'))
    own.setAttribute('data-druxt-example', 'bar')
    const wrapper = draw(Overlay, createTools({}), { propsData: { inspector } })
    await Vue.nextTick()
    expect(boxes(wrapper)).toBe(2)
    expect(names(wrapper)).toEqual([])
    const over = async (target, wait = 200) => {
      target.dispatchEvent(new MouseEvent('mouseover', { bubbles: true }))
      jest.advanceTimersByTime(wait)
      await Vue.nextTick()
    }
    await over(el, 50)
    expect(names(wrapper)).toEqual([])
    await over(el)
    expect(names(wrapper)).toEqual(['DruxtMenu'])
    // On its way to the label the pointer is over the tools themselves.
    await over(own)
    expect(names(wrapper)).toEqual(['DruxtMenu'])
    await over(card)
    expect(names(wrapper)).toEqual(['uk/Card'])
    // The part has gone from the page.
    card.remove()
    window.dispatchEvent(new Event('scroll'))
    window.dispatchEvent(new Event('resize'))
    jest.advanceTimersByTime(50)
    await Vue.nextTick()
    expect(names(wrapper)).toEqual([])
    document.dispatchEvent(new MouseEvent('mouseover'))
  })

  test('names the part the keyboard is on, and the chosen one', async () => {
    const { el, inspector } = two()
    const bar = place({ left: 0, top: 0, width: 1280, height: 52 })
    bar.className = 'druxt-example-bar'
    const wrapper = draw(Overlay, createTools({}), { propsData: { inspector } })
    await Vue.nextTick()
    const box = wrapper.find('.druxt-example-part__box')
    await box.trigger('focusin')
    expect(names(wrapper)).toEqual(['DruxtMenu'])
    await box.trigger('focusout')
    expect(names(wrapper)).toEqual([])
    await box.trigger('click')
    expect(wrapper.emitted('show')[0][0].name).toBe('DruxtMenu')
    await wrapper.setProps({ chosen: partAt(el) })
    expect(names(wrapper)).toEqual(['DruxtMenu'])
    expect(wrapper.find('.is-chosen').exists()).toBe(true)
    await wrapper.find('.druxt-example-part__name').trigger('click')
    expect(wrapper.emitted('show')).toHaveLength(2)
  })

  test("marks what Druxt drew, and names it around one of the theme's", async () => {
    const at = { left: 0, width: 600 }
    const el = place({ ...at, top: 200, height: 400 })
    const near = el.appendChild(place({ ...at, top: 210, height: 90 }))
    const far = el.appendChild(place({ ...at, top: 400, height: 90 }))
    const theme = { kind: 'component', druxt: false, quiet: true, drupal: '' }
    const parts = [
      partAt(el, { druxt: true, wrapper: 'druxt/menu/Default' }),
      partAt(near, { ...theme, depth: 2, name: 'Near' }),
      partAt(far, { ...theme, depth: 3, name: 'Far' }),
    ]
    const wrapper = draw(Overlay, createTools({}), {
      propsData: { inspector: inspect(parts) },
    })
    await Vue.nextTick()
    expect(wrapper.findAll('.is-druxt')).toHaveLength(1)
    const button = (index) =>
      wrapper.findAll('.druxt-example-part__box').at(index)
    await button(2).trigger('focusin')
    expect(names(wrapper)).toHaveLength(2)
    expect(names(wrapper)[0]).toMatch(/^DruxtMenu\s+druxt\/menu\/Default$/)
    expect(wrapper.find('.is-around').classes('is-druxt')).toBe(true)
    // There is no room for both names here.
    await button(1).trigger('focusin')
    expect(names(wrapper)).toEqual(['Near'])
  })

  test('forgets the focus of a part that has scrolled out of the page', async () => {
    const { card, inspector } = two()
    const wrapper = draw(Overlay, createTools({}), { propsData: { inspector } })
    await Vue.nextTick()
    await wrapper.findAll('.druxt-example-part__box').at(1).trigger('focusin')
    expect(names(wrapper)).toEqual(['uk/Card'])
    card.getBoundingClientRect = () => ({
      left: 1300,
      top: 300,
      width: 99,
      height: 50,
    })
    wrapper.vm.measure()
    await Vue.nextTick()
    expect(boxes(wrapper)).toBe(1)
    expect(wrapper.vm.focused).toBeNull()
  })

  test('chooses what is clicked on the page, and leaves other clicks alone', async () => {
    const { el, inspector } = two()
    const link = el.appendChild(document.createElement('a'))
    const followed = jest.fn((event) => event.preventDefault())
    link.addEventListener('click', followed)
    const wrapper = draw(Overlay, createTools({}), { propsData: { inspector } })
    const click = (target, more) =>
      target.dispatchEvent(
        new MouseEvent('click', {
          bubbles: true,
          cancelable: true,
          detail: 1,
          ...more,
        })
      )
    // By keyboard, to a new tab, on the tools, and on no part.
    click(link, { detail: 0 })
    click(link, { ctrlKey: true })
    expect(followed).toHaveBeenCalledTimes(2)
    click(document.body)
    expect(wrapper.emitted('show')).toBeUndefined()
    expect(click(link)).toBe(false)
    expect(followed).toHaveBeenCalledTimes(2)
    expect(wrapper.emitted('show')[0][0].name).toBe('DruxtMenu')
  })

  test('is off with Escape, when nothing else is open', async () => {
    const tools = createTools({})
    tools.toggleOverlay(true)
    const wrapper = draw(Overlay, tools, {
      propsData: { inspector: inspect([]), chosen: partAt(place()) },
    })
    const press = (key) =>
      document.dispatchEvent(new KeyboardEvent('keydown', { key }))
    press('Escape')
    expect(tools.overlay).toBe(true)
    await wrapper.setProps({ chosen: null })
    press('a')
    expect(tools.overlay).toBe(true)
    press('Escape')
    expect(tools.overlay).toBe(false)
  })

  test('stops watching the page when it is switched off', () => {
    const inspector = inspect([])
    const wrapper = draw(Overlay, createTools({}), { propsData: { inspector } })
    const { classList } = document.documentElement
    expect(classList.contains(PICKING)).toBe(true)
    wrapper.destroy()
    expect(inspector.stopped).toHaveBeenCalledTimes(1)
    expect(classList.contains(PICKING)).toBe(false)
  })
})

describe('Code', () => {
  const show = async (part, options = {}) => {
    const tools = createTools({ source: 'https://example.com/r', ...options })
    tools.show(part)
    const wrapper = draw(Code, tools)
    await settle()
    return { tools, wrapper }
  }
  const links = (wrapper) =>
    wrapper.findAll('a').wrappers.map((a) => [a.text(), a.attributes('href')])
  const tabs = (wrapper) =>
    wrapper.findAll('[role="tab"]').wrappers.map((one) => one.text())

  test('has the file, its text, and what the part shows of Drupal', async () => {
    const { wrapper } = await show(
      partAt(place(), {
        docs: 'menu',
        asks: [['/menu_items/main']],
        drawn: 'DruxtMenuDefault',
        options: ['DruxtMenuMain', 'DruxtMenuDefault'],
      }),
      { requests: [{ method: 'GET', url: '/jsonapi/menu_items/main' }] }
    )
    expect(wrapper.find('h2').text()).toBe('DruxtMenu')
    expect(wrapper.text()).toContain('Shows the main menu')
    expect(wrapper.find('.druxt-example-path').text()).toBe(FILE)
    expect(wrapper.find('.druxt-example-source').text()).toBe('<template />')
    expect(links(wrapper)).toEqual([
      ['Open on GitHub', `https://example.com/r/blob/HEAD/${FILE}`],
      ['DruxtMenu docs', 'https://druxtjs.org/modules/menu'],
    ])
    expect(tabs(wrapper)).toEqual(['Code', 'Raw JSON:API', 'Names tried'])
    expect(get).not.toHaveBeenCalled()
    const list = wrapper.find('[role="tablist"]')
    await list.trigger('keydown.right')
    await settle()
    expect(document.activeElement.textContent.trim()).toBe('Raw JSON:API')
    expect(get.mock.calls[0][0]).toBe('/jsonapi/menu_items/main')
    await list.trigger('keydown.left')
    await list.trigger('keydown.left')
    expect(wrapper.find('.is-used').text()).toContain('DruxtMenuDefault')
    expect(wrapper.find('[aria-selected="true"]').text()).toBe('Names tried')
    await wrapper.find('[role="tab"]').trigger('click')
    expect(wrapper.find('.druxt-example-source').exists()).toBe(true)
  })

  test('says so when Druxt drew the part itself, or the text is not there', async () => {
    const own = await show(partAt(place(), { file: '', options: ['A'] }))
    expect(own.wrapper.text()).toContain('Druxt drew this itself')
    expect(own.wrapper.text()).toContain('one of the names it tried')
    expect(own.wrapper.find('.druxt-example-names').text()).toBe('A')
    expect(global.fetch).not.toHaveBeenCalled()
    serve({ text: null })
    const { wrapper } = await show(FILE)
    expect(wrapper.find('h2').text()).toBe('Default.vue')
    expect(wrapper.text()).toContain("does not have the file's code")
    global.fetch = jest.fn(async () => {
      throw new Error('offline')
    })
    const offline = await show(FILE)
    expect(offline.wrapper.text()).toContain("does not have the file's code")
  })

  test('goes to the names that Druxt tried, and suggests none without them', async () => {
    const own = { asks: [['/menu_items/main']], file: '' }
    const requests = [{ method: 'GET', url: '/jsonapi/menu_items/main' }]
    const { wrapper } = await show(
      partAt(place(), { ...own, options: ['A', 'B'] }),
      { requests }
    )
    expect(wrapper.find('.druxt-example-names').exists()).toBe(false)
    await button(
      wrapper.find('.druxt-example-panel__note'),
      'Names tried'
    ).trigger('click')
    expect(wrapper.find('.druxt-example-names').text()).toMatch(/^A\s*B$/)
    expect(document.activeElement.textContent.trim()).toBe('Names tried')
    expect(wrapper.find('.druxt-example-panel__note button').exists()).toBe(
      false
    )
    const none = await show(partAt(place(), { ...own, options: [] }))
    expect(none.wrapper.find('.druxt-example-panel__note').text()).toBe(
      'Druxt drew this itself.'
    )
  })

  test('shows the component of a package that drew the part, and whose it is', async () => {
    const file = 'node_modules/@druxt-contrib/canvas/dist/components/Page.vue'
    const codeAt = '/_nuxt/druxt-example/abc.txt'
    const own = { codeAt, drawn: 'B', file, options: ['A', 'B'] }
    serve({ text: "<script>\nimport A from './A.vue'\n</script>" })
    const { wrapper } = await show(partAt(place(), own), { canOpen: true })
    expect(global.fetch.mock.calls).toEqual([[codeAt]])
    // What it imports is not a file the site can show.
    expect(wrapper.find('.druxt-example-source').text()).toContain('./A.vue')
    expect(wrapper.find('.druxt-example-source__link').exists()).toBe(false)
    expect(wrapper.find('.druxt-example-source').exists()).toBe(true)
    const note = wrapper.find('.druxt-example-panel__note')
    expect(note.text()).toContain('B is from the @druxt-contrib/canvas package')
    expect(wrapper.text()).not.toContain('Druxt drew this itself')
    // It is not a file of the example's to change, so it is drawn over.
    expect(wrapper.text()).not.toContain('Open in the editor')
    await button(note, 'Names tried').trigger('click')
    expect(wrapper.find('.is-used').text()).toContain('B')
    // Nothing is above the first name.
    const first = await show(partAt(place(), { ...own, options: ['B'] }))
    expect(first.wrapper.text()).not.toContain('higher up the list, add')
    expect(first.wrapper.find('.druxt-example-panel__note').text()).toBe(
      'B is from the @druxt-contrib/canvas package.'
    )
  })

  test('names the component that drew the part where its file is not known', async () => {
    const own = { drawn: 'B', file: '', options: ['A', 'B'] }
    const { wrapper } = await show(partAt(place(), own))
    const note = wrapper.find('.druxt-example-panel__note').text()
    expect(note).toContain('B drew this.')
    expect(note).not.toContain('itself')
  })

  test('goes to the file whose own template draws the part', async () => {
    const slotOf = {
      depth: 2,
      el: place(),
      file: 'components/EntityForm.vue',
    }
    const part = partAt(place(), {
      file: '',
      name: 'DruxtEntityForm',
      options: [],
      slotOf,
    })
    const { wrapper } = await show(part)
    const note = wrapper.find('.druxt-example-panel__note')
    expect(note.text()).toContain('EntityForm.vue draws this in its own')
    expect(note.text()).not.toContain('names it tried')
    await button(note, 'Show the code').trigger('click')
    expect(wrapper.emitted('show')).toEqual([[{ ...slotOf, from: part }]])
  })

  test('is on the side away from its part, and leaves it to be seen on a phone', async () => {
    const isLeft = async (at) => {
      const { wrapper } = await show(partAt(place(at)))
      return wrapper.classes('is-left')
    }
    const small = { top: 100, width: 200, height: 50 }
    expect(await isLeft({ ...small, left: 900 })).toBe(true)
    expect(await isLeft({ ...small, left: 10 })).toBe(false)
    expect(await isLeft({ ...small, left: 0, width: 1280 })).toBe(false)
    // A wide one can't be clear of it, so it goes where it covers less.
    expect(await isLeft({ ...small, left: 480, width: 800 })).toBe(true)
    window.innerWidth = 390
    const el = place()
    await show(partAt(el))
    expect(el.scrollIntoView).toHaveBeenCalledWith({ block: 'start' })
  })

  test('follows a part chosen while it is open, not one before it', async () => {
    const answers = {}
    global.fetch = jest.fn(
      (url) =>
        new Promise((resolve) => {
          answers[url.split('/').pop()] = (text) =>
            resolve({
              ok: true,
              headers: { get: () => 'text/plain' },
              text: async () => text,
            })
        })
    )
    const { tools, wrapper } = await show('components/A.vue')
    tools.show('components/B.vue')
    await settle()
    answers['B.vue']('const b = 1')
    answers['A.vue']('const a = 1')
    await settle()
    expect(wrapper.find('h2').text()).toBe('B.vue')
    expect(wrapper.find('.druxt-example-source').text()).toBe('const b = 1')
  })

  test('keeps the last answer for a file that was chosen twice', async () => {
    const answers = []
    global.fetch = jest.fn(
      () =>
        new Promise((resolve) => {
          answers.push((text) =>
            resolve({
              ok: true,
              headers: { get: () => 'text/plain' },
              text: async () => text,
            })
          )
        })
    )
    const { tools, wrapper } = await show('components/A.vue')
    tools.show('components/B.vue')
    await settle()
    tools.show('components/A.vue')
    await settle()
    answers[2]('const a = 2')
    await settle()
    answers[0]('const a = 1')
    await settle()
    expect(wrapper.find('.druxt-example-source').text()).toBe('const a = 2')
  })

  test('goes from part to part of the page in its list', async () => {
    const outer = place()
    const inner = outer.appendChild(place())
    const parts = [
      partAt(outer, { depth: 0, druxt: true, wrapper: 'druxt/menu/Default' }),
      partAt(inner, { depth: 1, kind: 'component', name: 'Card', drupal: '' }),
    ]
    const inspector = inspect(parts)
    const tools = createTools({})
    tools.show(parts[0])
    const wrapper = draw(Code, tools, { propsData: { inspector } })
    await settle()
    expect(tabs(wrapper)).toEqual(['Code', 'Page'])
    inspector.change()
    window.HTMLElement.prototype.scrollIntoView = jest.fn()
    await wrapper.find('#druxt-example-tab-tree').trigger('click')
    await settle()
    const rows = () => wrapper.findAll('.druxt-example-tree button')
    const here = () => wrapper.find('[aria-current="true"]').text()
    expect(rows()).toHaveLength(2)
    expect(rows().at(0).text()).toMatch(/^DruxtMenu\s*druxt\/menu\/Default$/)
    expect(rows().at(0).classes('is-druxt')).toBe(true)
    expect(here()).toContain('DruxtMenu')

    rows().at(1).element.focus()
    await rows().at(1).trigger('click')
    expect(wrapper.emitted('show')[0][0]).toBe(parts[1])
    tools.show(parts[1])
    await settle()
    expect(here()).toBe('Card')
    expect(inner.scrollIntoView).toHaveBeenCalledWith({ block: 'center' })
    expect(document.activeElement).toBe(rows().at(1).element)

    parts.push(partAt(place(), { depth: 2 }))
    inspector.change()
    await settle()
    expect(rows()).toHaveLength(3)
    wrapper.destroy()
    expect(inspector.stopped).toHaveBeenCalled()
  })

  test('goes to a file that the code imports, and back', async () => {
    const site = {
      'components/Card.vue':
        "<script>\nimport { a } from 'druxt'\nimport T from './Teaser'\n</script>",
      'components/Teaser.vue': '<template />',
    }
    global.fetch = jest.fn(async (url) => {
      const text = site[url.replace('/_example/source/', '')]
      return {
        ok: !!text,
        headers: { get: () => 'text/plain' },
        text: async () => text,
      }
    })
    const part = partAt(place(), { file: 'components/Card.vue' })
    const { tools, wrapper } = await show(part)
    const imports = () => wrapper.findAll('.druxt-example-source__link')
    // A package is not one of the example's files.
    expect(imports().wrappers.map((one) => one.text())).toEqual(["'./Teaser'"])
    await imports().at(0).trigger('click')
    await settle()
    expect(wrapper.find('h2').text()).toBe('Teaser.vue')
    expect(wrapper.find('.druxt-example-path').text()).toBe(
      'components/Teaser.vue'
    )
    // It is still about the same part of the page.
    expect(tools.selected).toMatchObject({ el: part.el, depth: part.depth })
    const back = wrapper.find('.druxt-example-link')
    expect(back.text()).toBe('Back to DruxtMenu')
    await back.trigger('click')
    await settle()
    expect(wrapper.find('.druxt-example-path').text()).toBe(
      'components/Card.vue'
    )
    // The site has no copy of it.
    delete site['components/Teaser.vue']
    await imports().at(0).trigger('click')
    await settle()
    expect(wrapper.find('h2').text()).toBe('DruxtMenu')
    expect(wrapper.text()).toContain('does not have the file')
    // Another part was chosen while it looked.
    site['components/Teaser.vue'] = '<template />'
    imports().at(0).trigger('click')
    tools.show('components/Card.vue')
    await settle()
    expect(wrapper.find('h2').text()).toBe('Card.vue')
  })

  test('opens a slot to what it renders, and goes there', async () => {
    serve({ text: '<div>\n  <slot />\n  <slot-machine />\n</div>\n' })
    const slots = ['default']
    const card = partAt(place(), { file: 'components/druxt/Card.vue', slots })
    card.el.textContent = `  Six months
      without a car: what I found out about the city`
    const menu = partAt(place(), { file: '', slots })
    menu.el.textContent = 'Home'
    const inspector = inspect([])
    inspector.inSlots = () => [card, menu]
    const tools = createTools({})
    const part = partAt(place())
    tools.show(part)
    const wrapper = draw(Code, tools, { propsData: { inspector } })
    await settle()
    const slot = () => button(wrapper, 'Shows 2 components')
    expect(slot().attributes('aria-expanded')).toBe('false')
    await slot().trigger('click')
    expect(slot().attributes('aria-expanded')).toBe('true')
    const rows = wrapper.findAll('.is-rendered')
    // As an element that opens, whose lines are not the file's.
    expect(
      wrapper.findAll('li').wrappers.map((one) => one.element.textContent)
    ).toEqual([
      '<div>',
      '  <slot>',
      '    <Card>Six months without a car: what I found o…</Card>',
      '    <DruxtMenu>Home</DruxtMenu>',
      '  </slot>',
      '  <slot-machine />',
      '</div>',
    ])
    expect(rows.at(0).attributes('data-line')).toBeUndefined()
    await rows.at(1).find('button').trigger('click')
    expect(wrapper.emitted('show')[0][0]).toMatchObject({
      el: menu.el,
      from: { el: part.el },
    })
    await slot().trigger('click')
    expect(wrapper.find('.is-rendered').exists()).toBe(false)
    expect(wrapper.findAll('li').at(1).text()).toBe('<slot />')
    // A pointer opens it by its name, or by the arrow beside its number.
    await wrapper.find('.druxt-example-source__link').trigger('click')
    expect(slot().attributes('aria-expanded')).toBe('true')
    await wrapper.findAll('.druxt-example-source__fold').at(1).trigger('click')
    expect(slot().attributes('aria-expanded')).toBe('false')
  })

  test('opens a slot by its name, where its own text folds', async () => {
    serve({ text: '<slot /> <Card />\n<slot>\n  Nothing here\n</slot>\n' })
    const inspector = inspect([])
    inspector.inSlots = () => [
      partAt(place(), { file: 'components/A.vue', slots: ['default'] }),
    ]
    const tools = createTools({})
    tools.show(partAt(place()))
    const wrapper = draw(Code, tools, { propsData: { inspector } })
    await settle()
    const lines = () =>
      wrapper.findAll('li').wrappers.map((one) => one.element.textContent)
    const [first, second] = wrapper.findAll(
      '.druxt-example-source__slot'
    ).wrappers
    expect(first.attributes('aria-label')).toBe('Shows 1 component')
    await second.trigger('click')
    expect(second.attributes('aria-expanded')).toBe('true')
    expect(lines()).toEqual([
      '<slot /> <Card />',
      '<slot>',
      '  <A></A>',
      '  Nothing here',
      '</slot>',
    ])
    // Its own tag opens, and not the one after it.
    await first.trigger('click')
    expect(lines()[0]).toBe('<slot> <Card />')
  })

  test('follows the page as it changes, and stops as it closes', async () => {
    serve({ text: '<slot />' })
    const parts = [partAt(place())]
    const inspector = inspect(parts)
    const card = partAt(place(), {
      file: 'components/Card.vue',
      slots: ['default'],
    })
    inspector.inSlots = jest.fn(() => parts.slice(1))
    const tools = createTools({})
    tools.show(parts[0])
    const wrapper = draw(Code, tools, { propsData: { inspector } })
    await settle()
    expect(tabs(wrapper)).not.toContain('Page')
    expect(button(wrapper, 'Shows 1 component')).toBeUndefined()
    parts.push(card)
    inspector.change()
    inspector.change()
    await settle()
    expect(inspector.inSlots).toHaveBeenCalledTimes(2)
    expect(tabs(wrapper)).toContain('Page')
    expect(button(wrapper, 'Shows 1 component')).toBeDefined()
    inspector.change()
    wrapper.destroy()
    await settle()
    expect(inspector.inSlots).toHaveBeenCalledTimes(2)
  })

  test('goes to an import that is empty, and to none once closed', async () => {
    let isReady
    const site = { 'a.js': "import './b'", 'b.js': '', 'b.vue': '<p />' }
    global.fetch = jest.fn(async (url) => {
      const text = site[url.replace('/_example/source/', '')]
      if (text === '') await new Promise((resolve) => (isReady = resolve))
      return {
        ok: text !== undefined,
        headers: { get: () => 'text/plain' },
        text: async () => text,
      }
    })
    const { tools, wrapper } = await show('a.js')
    const follow = async (then) => {
      await wrapper.find('.druxt-example-source__link').trigger('click')
      await settle()
      then()
      isReady()
      await settle()
    }
    await follow(() => {})
    isReady()
    await settle()
    expect(tools.selected.file).toBe('b.js')
    expect(wrapper.text()).not.toContain('does not have the file')
    tools.show('a.js')
    await settle()
    await follow(() => {
      tools.close()
      wrapper.destroy()
    })
    expect(tools.selected).toBeNull()
  })

  describe('with the values of its component', () => {
    let has
    const open = async ({ code, ...more } = {}) => {
      has = Vue.observable({ title: 'One', items: ['a'], twice: 4, id: 'x' })
      serve({
        text: '<template>\n  <h1 :id="title">{{ items }}</h1>\n</template>',
      })
      const inspector = inspect([])
      const values = {
        count: 1,
        kinds: [
          { kind: 'props', names: ['title', 'items'] },
          { kind: 'attrs', names: ['id'] },
          { kind: 'computed', names: ['twice'] },
        ],
        read: jest.fn((kind, name) => has[name]),
        ...more,
      }
      inspector.values = jest.fn(() => ({ ...values }))
      const tools = createTools({ code })
      tools.show(partAt(place()))
      const wrapper = draw(Code, tools, { propsData: { inspector } })
      await settle()
      const text = (find) => wrapper.find(find).text().replace(/\s+/g, ' ')
      return { inspector, text, tools, wrapper }
    }
    const names = (wrapper) => wrapper.findAll('.druxt-example-source__value')
    const card = (wrapper) => wrapper.find('.druxt-example-value')

    test('shows one by its name in the code', async () => {
      const { text, wrapper } = await open()
      expect(names(wrapper).wrappers.map((one) => one.text())).toEqual([
        'title',
        'items',
      ])
      jest.useFakeTimers('modern')
      const [title, items] = names(wrapper).wrappers
      await title.trigger('mouseenter')
      expect(text('.druxt-example-value')).toBe('titleProps"One"')
      expect(card(wrapper).element.style.top).toBe('8px')
      // The pointer can go on to it, and from one name to the next.
      await title.trigger('mouseleave')
      await card(wrapper).trigger('mouseenter')
      jest.advanceTimersByTime(900)
      await Vue.nextTick()
      expect(card(wrapper).exists()).toBe(true)
      await card(wrapper).trigger('mouseleave')
      await items.trigger('mouseenter')
      jest.advanceTimersByTime(900)
      await Vue.nextTick()
      expect(text('.druxt-example-value')).toBe('itemsProps["a"]')
      await items.trigger('mouseleave')
      jest.advanceTimersByTime(900)
      await Vue.nextTick()
      expect(card(wrapper).exists()).toBe(false)
      jest.useRealTimers()
      // Near the end of the window it goes above, and a tap shows it too.
      title.element.getBoundingClientRect = () => ({
        bottom: innerHeight - 20,
        left: 5000,
        top: innerHeight - 40,
      })
      await title.trigger('click')
      expect(card(wrapper).element.style).toMatchObject({
        bottom: '44px',
        left: `${innerWidth - 348}px`,
        top: '',
      })
    })

    test('puts it away with Escape, and then the panel', async () => {
      const { tools, wrapper } = await open()
      const source = wrapper.find('.druxt-example-source')
      await names(wrapper).at(0).trigger('click')
      await source.trigger('keydown', { key: 'a' })
      expect(card(wrapper).exists()).toBe(true)
      await source.trigger('keydown', { key: 'Escape' })
      expect(card(wrapper).exists()).toBe(false)
      expect(tools.selected).not.toBeNull()
      await names(wrapper).at(0).trigger('click')
      await source.trigger('scroll')
      expect(card(wrapper).exists()).toBe(false)
      await source.trigger('keydown', { key: 'Escape' })
      expect(tools.selected).toBeNull()
    })

    test('follows the value that shows, until its component is gone', async () => {
      const { inspector, text, wrapper } = await open()
      names(wrapper)
        .at(0)
        .element.dispatchEvent(new MouseEvent('click', { detail: 1 }))
      await settle()
      // A pointer leaves the keyboard where it is.
      expect(document.activeElement.getAttribute('aria-label')).toBe('Close')
      has.title = 'Two'
      await settle()
      expect(text('.druxt-example-value')).toBe('titleProps"Two"')
      inspector.change()
      await settle()
      expect(card(wrapper).exists()).toBe(true)
      inspector.values.mockReturnValue(null)
      inspector.change()
      await settle()
      expect(card(wrapper).exists()).toBe(false)
    })

    test('keeps a value inside the window', async () => {
      const { wrapper } = await open()
      const at = async (top, height) => {
        window.innerHeight = height
        const name = names(wrapper).at(0)
        name.element.getBoundingClientRect = () => ({
          bottom: top + 20,
          left: 0,
          top,
        })
        await name.trigger('mouseenter')
        const { bottom, maxHeight, top: from } = card(wrapper).element.style
        return { bottom, maxHeight, top: from }
      }
      const { innerHeight } = window
      expect([
        await at(100, 800),
        await at(180, 400),
        await at(250, 400),
        // The keyboard can be on one that has scrolled away.
        await at(500, 400),
        await at(-60, 400),
      ]).toEqual([
        { bottom: '', maxHeight: '668px', top: '124px' },
        { bottom: '', maxHeight: '188px', top: '204px' },
        { bottom: '154px', maxHeight: '238px', top: '' },
        { bottom: '8px', maxHeight: '384px', top: '' },
        { bottom: '', maxHeight: '384px', top: '8px' },
      ])
      window.innerHeight = innerHeight
    })

    test('has the names for the keyboard, as one stop', async () => {
      const { tools, wrapper } = await open()
      const [title, items] = names(wrapper).wrappers
      const stops = () =>
        names(wrapper).wrappers.map((one) => one.attributes('tabindex'))
      const { activeElement: close } = document
      expect(title.attributes('role')).toBe('button')
      expect(stops()).toEqual(['0', '-1'])
      title.element.focus()
      await title.trigger('keydown', { key: 'a' })
      await title.trigger('keydown', { key: 'ArrowRight', altKey: true })
      await title.trigger('keydown', { key: 'ArrowLeft' })
      expect(document.activeElement).toBe(title.element)
      await title.trigger('keydown', { key: 'ArrowRight' })
      expect(document.activeElement).toBe(items.element)
      expect(stops()).toEqual(['-1', '0'])
      expect(card(wrapper).exists()).toBe(false)

      // The keyboard goes to the value, to open what is in it, and back.
      await items.trigger('keydown', { key: 'Enter' })
      await settle()
      const { activeElement: value } = document
      expect(value.getAttribute('aria-label')).toBe('items')
      expect(card(wrapper).element.contains(value)).toBe(true)
      await wrapper.find('.druxt-example-value summary').trigger('focusin')
      wrapper.find('.druxt-example-value summary').element.focus()
      await settle()
      expect(card(wrapper).exists()).toBe(true)
      await card(wrapper).trigger('keydown', { key: 'Escape' })
      expect(card(wrapper).exists()).toBe(false)
      expect(document.activeElement).toBe(items.element)
      expect(tools.selected).not.toBeNull()

      // Going on from it puts it away.
      await items.trigger('keydown', { key: ' ' })
      await settle()
      close.focus()
      await settle()
      expect(card(wrapper).exists()).toBe(false)
      expect(document.activeElement).toBe(close)
    })

    test('has Escape close a value that the pointer shows', async () => {
      const { tools, wrapper } = await open()
      const { activeElement: close } = document
      expect(close.getAttribute('aria-label')).toBe('Close')
      const press = () =>
        close.dispatchEvent(
          new KeyboardEvent('keydown', {
            bubbles: true,
            key: 'Escape',
            keyCode: 27,
          })
        )
      await names(wrapper).at(0).trigger('mouseenter')
      press()
      await settle()
      expect(card(wrapper).exists()).toBe(false)
      expect(tools.selected).not.toBeNull()
      press()
      expect(tools.selected).toBeNull()
    })

    test('follows data that its component does not draw', async () => {
      const vm = new Vue({
        data: () => ({ unused: 'One' }),
        render: (h) => h('p'),
      }).$mount()
      const updated = jest.fn()
      vm.$on('hook:updated', updated)
      const { text, wrapper } = await open({
        kinds: kindsOf(vm),
        read: (kind, name) => valueOf(vm, kind, name),
      })
      await button(wrapper, 'Values').trigger('click')
      expect(text('.druxt-example-values')).toContain('"unused": "One"')
      vm.unused = 'Two'
      await settle()
      expect(updated).not.toHaveBeenCalled()
      expect(text('.druxt-example-values')).toContain('"unused": "Two"')
      vm.$destroy()
    })

    test('goes back to the code as the component goes', async () => {
      const { inspector, wrapper } = await open()
      await button(wrapper, 'Values').trigger('click')
      button(wrapper, 'Values').element.focus()
      inspector.values.mockReturnValue(null)
      inspector.change()
      await settle()
      expect(wrapper.find('.druxt-example-values').exists()).toBe(false)
      expect(wrapper.find('.druxt-example-source').exists()).toBe(true)
      expect(names(wrapper).length).toBe(0)
      // The keyboard is still in the panel.
      expect(document.activeElement.getAttribute('aria-label')).toBe('Close')
    })

    test('has none for a site that does not show its code', async () => {
      const { wrapper } = await open({ code: false })
      expect(tabs(wrapper)).toEqual([])
      expect(names(wrapper).length).toBe(0)
    })

    test('lists them all, as they are now', async () => {
      const { inspector, text, tools, wrapper } = await open({ count: 3 })
      expect(tabs(wrapper)).toEqual(['Code', 'Values'])
      await button(wrapper, 'Values').trigger('click')
      expect(text('.druxt-example-values')).toBe(
        'The first of 3 on this page Props "title": "One""items": [ 1 item' +
          'Attributes "id": "x"Computed "twice": 4'
      )
      // Nothing that the page draws has it, so only Vue knows.
      has.twice = 6
      await settle()
      expect(text('.druxt-example-values')).toContain('"twice": 6')
      // Whoever goes from part to part to compare them stays in it.
      tools.show(partAt(place()))
      await settle()
      expect(wrapper.find('[aria-selected="true"]').text()).toBe('Values')
      inspector.values.mockReturnValue(null)
      tools.show(partAt(place()))
      await settle()
      expect(tabs(wrapper)).toEqual([])
      expect(wrapper.find('.druxt-example-source').exists()).toBe(true)
    })
  })

  test('has in a named slot what is known to be in it', async () => {
    serve({
      text: `<div>
  <slot name="header" />
  <slot
    name="main"
  />
  <slot name="footer" />
  <slot :name="other" />
  <slot />
</div>`,
    })
    const inSlot = (slot) =>
      partAt(place(), { file: `components/${slot}.vue`, slots: [slot] })
    const inspector = inspect([])
    inspector.inSlots = () => [inSlot('header'), inSlot('main')]
    const tools = createTools({})
    tools.show(partAt(place()))
    const wrapper = draw(Code, tools, { propsData: { inspector } })
    await settle()
    const slots = wrapper.findAll('.druxt-example-source__slot')
    expect(slots).toHaveLength(3)
    const labels = slots.wrappers.map((one) => one.attributes('aria-label'))
    expect(labels).toEqual([
      'Shows 1 component',
      'Shows 1 component',
      'May show 2 components',
    ])
    const opened = []
    for (const slot of slots.wrappers) {
      await slot.trigger('click')
      const rows = wrapper.findAll('.is-rendered').wrappers
      opened.push(rows.map((one) => one.element.textContent.trim()))
      await slot.trigger('click')
    }
    const [header, main] = ['<header></header>', '<main></main>']
    // The last says its name in code, so it can be any of them.
    expect(opened).toEqual([
      [header, '</slot>'],
      [main, '</slot>'],
      [header, main, '</slot>'],
    ])
    // After the whole of a tag of more than one line.
    await slots.at(1).trigger('click')
    const lines = wrapper.findAll('li').wrappers
    expect(lines.slice(2, 7).map((one) => one.element.textContent)).toEqual([
      '  <slot',
      '    name="main"',
      '  >',
      '    <main></main>',
      '  </slot>',
    ])
  })

  test('says which slots are empty, and only where that is known', async () => {
    serve({
      text: `<slot name="pager" />
<slot name="text" />
<slot :name="other" />
<slot name="pager">None</slot>
<slot
  name="pager"
/>
<slot />
<slot name="pager"></slot>
<slot name='single'>
  <!-- Nothing yet -->
</slot>
<slot name="pager"><b /></slot>
<slot name="pager">`,
    })
    const inspector = inspect([])
    inspector.isSlotEmpty = jest.fn((part, name) =>
      ['pager', 'single'].includes(name)
    )
    const tools = createTools({})
    tools.show(partAt(place()))
    const wrapper = draw(Code, tools, { propsData: { inspector } })
    await settle()
    const empty = wrapper.findAll('.druxt-example-source__empty').wrappers
    expect(empty.map((one) => one.attributes('aria-label'))).toEqual([
      'Empty on this page',
      'Empty on this page',
      'Empty on this page',
      'Empty on this page',
      'Empty on this page',
    ])
    // Beside its tag, or where a tag of more than one line ends.
    const lines = wrapper.findAll('li').wrappers
    expect(
      lines.flatMap((one, at) =>
        one.find('.druxt-example-source__empty').exists() ? [at + 1] : []
      )
    ).toEqual([1, 7, 9, 10, 14])
    expect(wrapper.find('.druxt-example-source__slot').exists()).toBe(false)
  })

  test('folds an element of the code, and opens it again', async () => {
    serve({ text: '<div>\n  <p>\n    a\n  </p>\n</div>\n' })
    const { tools, wrapper } = await show(FILE)
    const numbers = () =>
      wrapper
        .findAll('.druxt-example-source li')
        .wrappers.map((one) => one.attributes('data-line'))
    const folds = () => wrapper.findAll('.druxt-example-source__fold')
    expect(numbers()).toEqual(['1', '2', '3', '4', '5'])
    expect(folds()).toHaveLength(2)
    expect(folds().at(1).attributes('aria-label')).toBe('Lines 2 to 4')
    await folds().at(1).trigger('click')
    expect(numbers()).toEqual(['1', '2', '5'])
    expect(folds().at(1).attributes('aria-expanded')).toBe('false')
    expect(wrapper.find('.druxt-example-source').text()).toContain('<p> … </p>')
    await folds().at(1).trigger('click')
    expect(numbers()).toHaveLength(5)
    await folds().at(0).trigger('click')
    expect(numbers()).toEqual(['1'])
    // The next file starts open.
    serve({ text: '<b>\n</b>\n' })
    tools.show('components/Other.vue')
    await settle()
    expect(numbers()).toEqual(['1', '2'])
  })

  test('copies the path of its file', async () => {
    const writeText = jest.fn(async () => {})
    Object.defineProperty(navigator, 'clipboard', {
      configurable: true,
      value: { writeText },
    })
    try {
      const { wrapper } = await show(FILE, { directory: 'nuxt' })
      await button(wrapper, 'Copy the path').trigger('click')
      await settle()
      expect(writeText).toHaveBeenCalledWith(`nuxt/${FILE}`)
      const status = wrapper.findAll('[role="status"]').wrappers.pop()
      expect(status.text()).toBe('Copied')
    } finally {
      delete navigator.clipboard
    }
  })

  test('opens the file in the editor, where there is one', async () => {
    const { tools, wrapper } = await show(FILE, { canOpen: true })
    await button(wrapper, 'Open in the editor').trigger('click')
    await settle()
    expect(wrapper.text()).not.toContain('did not open')
    expect(wrapper.text()).toContain('Open in the editor now.')
    // Out of the way of the page, until it is asked for or another part is.
    expect(wrapper.classes('is-folded')).toBe(true)
    await button(wrapper, 'Show the code').trigger('click')
    expect(wrapper.classes('is-folded')).toBe(false)
    await button(wrapper, 'Hide the code').trigger('click')
    expect(wrapper.classes('is-folded')).toBe(true)
    tools.show('components/B.vue')
    await settle()
    expect(wrapper.classes('is-folded')).toBe(false)
    serve({ opens: false })
    await button(wrapper, 'Open in the editor').trigger('click')
    await settle()
    expect(wrapper.text()).toContain('The editor did not open')
    expect(wrapper.text()).not.toContain('Open in the editor now.')
    expect(wrapper.classes('is-folded')).toBe(false)
  })

  test('slides as it folds, unless less motion is asked for', async () => {
    const { wrapper } = await show(FILE)
    const slide = (wrapper.element.animate = jest.fn())
    const heights = [600, 120, 120]
    Object.defineProperty(wrapper.element, 'offsetHeight', {
      get: () => heights.shift(),
    })
    let still = false
    window.matchMedia = () => ({ matches: still })
    await button(wrapper, 'Hide the code').trigger('click')
    await settle()
    expect(slide.mock.calls[0][0].map((one) => one.height)).toEqual([
      '600px',
      '120px',
    ])
    still = true
    await button(wrapper, 'Show the code').trigger('click')
    await settle()
    expect(slide).toHaveBeenCalledTimes(1)
    delete window.matchMedia
  })

  test('says nothing of an editor that was for another part', async () => {
    const { tools, wrapper } = await show(FILE, { canOpen: true })
    let answer
    global.fetch = jest.fn(
      () => new Promise((resolve) => (answer = () => resolve({ ok: false })))
    )
    await button(wrapper, 'Open in the editor').trigger('click')
    const late = answer
    tools.show('components/B.vue')
    await settle()
    late()
    await settle()
    expect(wrapper.text()).not.toContain('did not open')
  })

  test('takes the keyboard, and gives it back where it can', async () => {
    const opener = document.body.appendChild(document.createElement('button'))
    opener.focus()
    const { tools, wrapper } = await show(FILE)
    expect(document.activeElement).toBe(button(wrapper, 'Close').element)
    await button(wrapper, 'Close').trigger('click')
    expect(tools.selected).toBeNull()
    wrapper.destroy()
    expect(document.activeElement).toBe(opener)
    // What opened it has gone, so to the bar.
    const again = await show(FILE)
    opener.remove()
    const switched = inBar('components')
    await again.wrapper.trigger('keydown.esc')
    expect(again.tools.selected).toBeNull()
    again.wrapper.destroy()
    expect(document.activeElement).toBe(switched)
    switched.remove()
    const last = await show(FILE)
    expect(() => last.wrapper.destroy()).not.toThrow()
  })
})

describe('Source', () => {
  test('is laid out by the width it has', async () => {
    let sized
    const [disconnect, observe] = [jest.fn(), jest.fn()]
    global.ResizeObserver = jest.fn((fn) => {
      sized = (width) => fn([{ contentRect: { width } }])
      return { disconnect, observe }
    })
    try {
      const raw = draw(Raw, createTools({}), {
        propsData: { path: '/jsonapi' },
      })
      expect(observe).toHaveBeenCalledWith(raw.element)
      expect(raw.classes('is-wide')).toBe(false)
      sized(560)
      await settle()
      expect(raw.classes('is-wide')).toBe(true)
      sized(559)
      await settle()
      expect(raw.classes('is-wide')).toBe(false)
      raw.destroy()
      expect(disconnect).toHaveBeenCalled()
    } finally {
      delete global.ResizeObserver
    }
  })

  test('numbers its lines, and goes to the one it is asked for', async () => {
    const propsData = {
      source: 'a\n\n<h3>\n',
      file: 'A.vue',
      label: 'Code',
      t: () => '',
    }
    const wrapper = draw(Source, createTools({}), { propsData })
    expect(wrapper.findAll('li')).toHaveLength(3)
    expect(wrapper.find('.is-marked').exists()).toBe(false)
    await wrapper.setProps({ line: '<h3>' })
    expect(wrapper.find('.is-marked').text()).toBe('<h3>')
    expect(wrapper.attributes()).toMatchObject({
      tabindex: '0',
      role: 'region',
    })
  })
})

describe('Raw', () => {
  const raw = async (path, tools = createTools({})) => {
    const wrapper = draw(Raw, tools, { propsData: { path } })
    await settle()
    return wrapper
  }

  test('says what it asked and how it went, with the answer as a tree', async () => {
    const attributes = {
      empty: '',
      title: 'x'.repeat(99),
      count: 3,
      sticky: true,
      body: null,
    }
    const answer = {
      jsonapi: { version: '1.0' },
      data: [{ id: 'abc', attributes }, { id: 'def' }],
      included: [],
      meta: {},
    }
    get.mockResolvedValue({ data: answer, status: 200, statusText: 'OK' })
    const wrapper = await raw('/jsonapi/node/page?include=uid&access_token=abc')
    const text = () => wrapper.text().replace(/\s+/g, ' ')
    expect(text()).toMatch(/GET ?\/jsonapi\/node\/page ?include ?uid/)
    expect(text()).toContain('200 OK')
    expect(wrapper.html()).not.toContain('access_token')
    expect(wrapper.find('a').attributes('href')).toBe(
      'http://localhost/jsonapi/node/page?include=uid'
    )
    expect(text()).toContain(`"${'x'.repeat(88)}…" 99 characters`)
    expect(text()).toContain('"empty": ""')
    expect(text()).toContain('"sticky": true')
    expect(text()).toContain('"included": []')
    expect(text()).toContain('"meta": {}')
    // The first is open, and the second is folded until it is asked for.
    expect(text()).not.toContain('"def"')
    const folded = wrapper
      .findAll('details')
      .wrappers.filter((one) => one.element.open === false)
    expect(folded.map((one) => one.text())).toEqual([
      expect.stringContaining('1 field'),
      expect.stringContaining('1 field'),
    ])
    folded[1].element.open = true
    await folded[1].trigger('toggle')
    expect(text()).toContain('"def"')
  })

  test('runs again, and forgets an answer that comes too late', async () => {
    const wrapper = await raw('/jsonapi/a')
    const waiting = []
    get.mockImplementation(
      () => new Promise((resolve) => waiting.push(resolve))
    )
    await button(wrapper, 'Run again').trigger('click')
    expect(wrapper.text()).toContain('Asking Drupal')
    expect(wrapper.find('a').exists()).toBe(false)
    await wrapper.setProps({ path: '/jsonapi/b' })
    waiting[1]({ data: { data: { id: 'new' } }, status: 200 })
    waiting[0]({ data: { data: { id: 'old' } }, status: 200 })
    await settle()
    expect(wrapper.text()).toContain('"new"')
    expect(wrapper.text()).not.toContain('"old"')
  })

  test('says why there is nothing to see', async () => {
    get.mockRejectedValue(
      Object.assign(new Error('x'), {
        response: {
          data: { errors: [{ detail: "The 'edit' permission is required." }] },
          status: 403,
          statusText: 'Forbidden',
        },
      })
    )
    const denied = await raw('/jsonapi/node/page')
    expect(denied.find('.is-bad').text()).toBe('403 Forbidden')
    const message = denied.find('.druxt-example-raw__message')
    expect(message.text()).toContain('does not let this visitor see it')
    expect(message.text()).toContain("The 'edit' permission is required.")
    get.mockClear()
    const elsewhere = await raw('https://elsewhere.example.com/jsonapi')
    expect(elsewhere.text()).toContain("isn't asked")
    expect(get).not.toHaveBeenCalled()
  })

  test('copies the answer, without a credential in it', async () => {
    const writeText = jest.fn(async () => {})
    Object.defineProperty(navigator, 'clipboard', {
      configurable: true,
      value: { writeText },
    })
    try {
      const self = '/jsonapi?access_token=abc123'
      get.mockResolvedValue({ data: { links: { self } }, status: 200 })
      const wrapper = await raw('/jsonapi')
      const copy = button(wrapper, 'Copy the answer')
      await copy.trigger('click')
      await settle()
      expect(writeText.mock.calls[0][0]).toContain('"self"')
      expect(writeText.mock.calls[0][0]).not.toContain('abc123')
      expect(copy.text()).toBe('Copied')
      writeText.mockRejectedValue(new Error('denied'))
      jest.useFakeTimers('modern')
      await copy.trigger('click')
      for (let turn = 0; turn < 8; turn++) await Promise.resolve()
      await Vue.nextTick()
      expect(copy.text()).toBe('Not copied')
      jest.advanceTimersByTime(2000)
      await Vue.nextTick()
      expect(copy.text()).toBe('Copy')
      jest.useRealTimers()
      // There is nothing to copy of no answer.
      get.mockRejectedValue(new Error('offline'))
      await button(wrapper, 'Run again').trigger('click')
      await settle()
      expect(wrapper.text()).toContain('Is it running?')
      await copy.trigger('click')
      // The last answer is not the one to the address it now asks for.
      get.mockResolvedValue({ data: { data: { id: 'a' } }, status: 200 })
      await button(wrapper, 'Run again').trigger('click')
      await settle()
      get.mockReturnValue(new Promise(() => {}))
      await wrapper.setProps({ path: '/jsonapi/b' })
      expect(copy.attributes('aria-disabled')).toBe('true')
      await copy.trigger('click')
      expect(writeText).toHaveBeenCalledTimes(2)
    } finally {
      delete navigator.clipboard
    }
  })

  test('works on a site with no tools and no Druxt client', async () => {
    const wrapper = mount(Raw, { propsData: { path: '/jsonapi' } })
    await settle()
    expect(wrapper.text()).toContain('Is it running?')
  })
})

describe('Guide', () => {
  const STEPS = [
    {
      title: 'Change a card',
      body: 'Swap the line.',
      file: 'components/Card.vue',
      find: '<h3>',
      change: '<h2>',
      to: '/recipes',
      go: 'Go to the recipes',
      spotlight: '.card',
    },
    {
      title: 'See what Drupal sends',
      body: 'As JSON.',
      find: 'baseUrl',
      href: '/jsonapi',
      go: 'Open it',
    },
    {
      title: 'Take a line out',
      body: 'Remove it.',
      find: '<hr>',
      remove: true,
      copy: 'components/My.vue',
      pane: { props: ['step'], render: (h) => h('em', 'My own pane') },
    },
  ]

  test('has its steps one at a time, and an edit as a diff', async () => {
    const tools = createTools({ name: 'Umami', steps: STEPS })
    const wrapper = draw(Guide, tools)
    expect(wrapper.text()).toContain('Try it')
    expect(wrapper.text()).toContain('Small changes, in your own copy')
    const lines = () =>
      wrapper
        .findAll('.druxt-example-diff > div')
        .wrappers.map((one) => one.text().replace(/\s+/g, ' '))
    expect(lines()).toEqual(['- Take out: <h3>', '+ Put in: <h2>'])
    expect(wrapper.find('a[href="/recipes"]').text()).toBe('Go to the recipes')
    const steps = wrapper.findAll('.druxt-example-steps__title')
    await steps.at(1).trigger('click')
    expect(steps.at(1).attributes('aria-expanded')).toBe('true')
    expect(wrapper.find('a[href="/jsonapi"]').text()).toBe('Open it')
    expect(lines()).toEqual(['Find: baseUrl'])
    await steps.at(2).trigger('click')
    expect(lines()).toEqual(['- Take out: <hr>'])
    expect(wrapper.text()).toContain('components/My.vue')
    expect(wrapper.text()).toContain('My own pane')
    // An open step closes.
    await steps.at(2).trigger('click')
    expect(steps.at(2).attributes('aria-expanded')).toBe('false')
  })

  test("has a page for each language, a route, and the example's own lines", async () => {
    const to = { en: '/en/recipes', es: '/es/recipes' }
    const tools = createTools({
      intro: { en: 'One', es: 'Dos' },
      lang: 'es',
      notice: 'Resets daily',
      stackblitz: 'https://example.com/edit',
      steps: [
        { title: 'One', to, go: 'Go' },
        { title: 'Two', to: { path: '/a' }, go: 'Go' },
      ],
    })
    const wrapper = draw(Guide, tools)
    expect(wrapper.text()).toContain('Dos')
    expect(wrapper.text()).toContain('Resets daily')
    expect(wrapper.find('a').attributes('href')).toBe(
      'https://example.com/edit'
    )
    const link = () => wrapper.findComponent(NuxtLink)
    expect(link().props('to')).toBe('/es/recipes')
    tools.choose(1)
    await Vue.nextTick()
    expect(link().props('to')).toEqual({ path: '/a' })
    // It stays beside the page, and goes where it would be over it.
    tools.toggleGuide(true)
    await link().trigger('click')
    expect(tools.guide).toBe(true)
    window.innerWidth = 390
    await link().trigger('click')
    expect(tools.guide).toBe(false)
  })

  test('shows and opens the file of a step', async () => {
    const tools = createTools({ steps: STEPS, canOpen: true })
    const wrapper = draw(Guide, tools)
    expect(wrapper.text()).toContain('Change a file, save it')
    await button(wrapper, 'Show the code').trigger('click')
    expect(tools.selected.file).toBe('components/Card.vue')
    await button(wrapper, 'Open in the editor').trigger('click')
    await settle()
    expect(button(wrapper, 'Open in the editor')).toBeDefined()
    serve({ opens: false })
    await button(wrapper, 'Open in the editor').trigger('click')
    await settle()
    expect(wrapper.text()).toContain('The editor did not open')
  })

  test('copies the lines and the file, and says whether it did', async () => {
    const writeText = jest.fn(async () => {})
    Object.defineProperty(navigator, 'clipboard', {
      configurable: true,
      value: { writeText },
    })
    try {
      const wrapper = draw(Guide, createTools({ steps: STEPS }))
      const status = () => wrapper.findAll('[role="status"]').wrappers.pop()
      const icons = '.druxt-example-steps__body .druxt-example-icon-button'
      const copies = () => wrapper.findAll(icons).wrappers
      for (const one of copies()) {
        await one.trigger('click')
        await settle()
        expect(status().text()).toBe('Copied')
      }
      expect(writeText.mock.calls).toEqual([
        ['components/Card.vue'],
        ['<h3>'],
        ['<h2>'],
      ])
      await wrapper
        .findAll('.druxt-example-steps__title')
        .at(2)
        .trigger('click')
      writeText.mockRejectedValue(new Error('denied'))
      jest.useFakeTimers('modern')
      const last = copies().pop()
      expect(last.attributes('aria-label')).toBe('Copy components/My.vue')
      await last.trigger('click')
      for (let turn = 0; turn < 8; turn++) await Promise.resolve()
      await Vue.nextTick()
      expect(status().text()).toContain('Select the text')
      jest.advanceTimersByTime(2000)
      await Vue.nextTick()
      expect(status().text()).toBe('')
    } finally {
      delete navigator.clipboard
    }
  })

  test('lights up the part of the page a step is about', async () => {
    jest.useFakeTimers('modern')
    const wrapper = draw(Guide, createTools({ steps: STEPS }))
    await button(wrapper, 'Show me').trigger('click')
    expect(wrapper.text()).toContain('It is not on this page.')
    // The first is one that is not shown, as on a phone.
    const hidden = document.body.appendChild(document.createElement('i'))
    hidden.className = 'card'
    const card = place()
    card.className = 'card'
    await button(wrapper, 'Show me').trigger('click')
    expect(wrapper.text()).not.toContain('It is not on this page.')
    expect(card.scrollIntoView).toHaveBeenCalled()
    expect(card.className).toContain('druxt-example-lit')
    jest.advanceTimersByTime(3000)
    expect(card.className).toBe('card')
  })

  test('lights up a part again, for as long, and lets go of it', async () => {
    jest.useFakeTimers('modern')
    window.innerWidth = 1280
    const wrapper = draw(Guide, createTools({ steps: STEPS }))
    const first = place()
    const second = place({ left: 900, top: 100, width: 200, height: 50 })
    first.className = 'card'
    await button(wrapper, 'Show me').trigger('click')
    expect(wrapper.classes('is-left')).toBe(false)
    first.className = `${first.className} gone`.replace(/^card /, '')
    second.className = 'card'
    jest.advanceTimersByTime(2000)
    await button(wrapper, 'Show me').trigger('click')
    // The one before is let go at once, and the panel is out of the way.
    expect(first.className).toBe('gone')
    expect(second.className).toContain('druxt-example-lit')
    expect(wrapper.classes('is-left')).toBe(true)
    jest.advanceTimersByTime(2000)
    expect(second.className).toContain('druxt-example-lit')
    wrapper.destroy()
    expect(second.className).toBe('card')
  })

  test('says nothing of an editor that was for another step', async () => {
    let answer
    global.fetch = jest.fn(
      () => new Promise((resolve) => (answer = () => resolve({ ok: false })))
    )
    const tools = createTools({ steps: STEPS, canOpen: true })
    const wrapper = draw(Guide, tools)
    await button(wrapper, 'Open in the editor').trigger('click')
    const titles = wrapper.findAll('.druxt-example-steps__title')
    await titles.at(1).trigger('click')
    await titles.at(0).trigger('click')
    answer()
    await settle()
    expect(wrapper.text()).not.toContain('did not open')
  })

  test('takes the keyboard from the bar, and gives it back', async () => {
    const tools = createTools({ steps: STEPS })
    const wrapper = draw(Guide, tools)
    tools.toggleGuide(true)
    await Vue.nextTick()
    await Vue.nextTick()
    expect(document.activeElement).toBe(button(wrapper, 'Close').element)
    const opener = inBar('guide')
    await wrapper.trigger('keydown.esc')
    expect(tools.guide).toBe(false)
    expect(document.activeElement).toBe(opener)
    // An example's own bar can have no such button.
    opener.remove()
    tools.toggleGuide(true)
    await button(wrapper, 'Close').trigger('click')
    expect(tools.guide).toBe(false)
  })
})
