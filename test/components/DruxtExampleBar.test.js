// cspell:ignore Componentes Pruébalo Explorador Idioma
import 'regenerator-runtime/runtime'
import { createLocalVue, mount } from '@vue/test-utils'
import DruxtWrapper from 'druxt/dist/components/DruxtWrapper.vue'
import DruxtExampleBar from '../../src/components/DruxtExampleBar.vue'
import { createTools } from '../../src/runtime/tools'

const localVue = createLocalVue()
localVue.component('DruxtWrapper', DruxtWrapper)
localVue.component('NuxtLink', {
  props: { to: { type: String, default: '' } },
  render(h) {
    return h('a', { attrs: { href: this.to } }, this.$slots.default)
  },
})

const Control = {
  props: { place: { type: String, default: '' } },
  render(h) {
    return h('form', `Languages in the ${this.place}`)
  },
}

const mounted = []
const mountBar = async (tools, options = {}) => {
  const wrapper = mount(DruxtExampleBar, {
    attachTo: document.body,
    localVue,
    mocks: {
      $druxtExample: tools,
      $fetchState: { pending: false },
      $route: { meta: {} },
    },
    ...options,
  })
  mounted.push(wrapper)
  await wrapper.vm.$options.fetch.call(wrapper.vm)
  await wrapper.vm.$nextTick()
  return wrapper
}

const settle = async (wrapper) => {
  await wrapper.vm.$nextTick()
  await wrapper.vm.$nextTick()
}

/** Opens or closes a menu as a browser does, which says so after. */
const toggle = (menu, open) => {
  menu.element.open = open
  menu.element.dispatchEvent(new Event('toggle'))
}
const links = (wrapper) =>
  wrapper.findAll('a').wrappers.map((a) => [a.text(), a.attributes('href')])
const inBar = (wrapper) =>
  links(wrapper).slice(0, -links(menuOf(wrapper)).length)
const menuOf = (wrapper) => wrapper.find('.druxt-example-bar__menu')
const pickOf = (wrapper) => wrapper.find('.druxt-example-bar__pick')

describe('DruxtExampleBar', () => {
  beforeEach(() => window.localStorage.clear())
  afterEach(() => mounted.splice(0).forEach((wrapper) => wrapper.destroy()))

  test('has the name and the links, and all of them in the menu', async () => {
    const tools = createTools({
      name: 'Umami',
      source: 'https://example.com/repo',
      docs: 'https://druxtjs.org',
      discord: 'https://example.com/chat',
      stackblitz: 'https://example.com/edit',
      notice: 'Carts reset daily',
      examples: false,
      links: [
        { title: { en: 'Explorer', es: 'Explorador' }, to: '/explorer' },
        { title: 'Blog', href: 'https://example.com/blog' },
      ],
    })
    const wrapper = await mountBar(tools)
    expect(wrapper.vm.component.options).toEqual(['DruxtExampleBarDefault'])
    expect(wrapper.attributes('data-druxt-example')).toBe('bar')
    const bar = wrapper.find('nav')
    expect(bar.attributes('aria-label')).toBe('About this example')
    expect(bar.classes()).toContain('has-more')
    expect(wrapper.find('.druxt-example-bar__name').text()).toMatch(
      /^Umami\s*Druxt example$/
    )
    expect(wrapper.find('.druxt-example-bar__notice').text()).toBe(
      'Carts reset daily'
    )
    expect(inBar(wrapper)).toEqual([
      ['Source', 'https://example.com/repo'],
      ['Docs', 'https://druxtjs.org'],
      ['Explorer', '/explorer'],
      ['Blog', 'https://example.com/blog'],
      ['Discord', 'https://example.com/chat'],
    ])
    expect(links(menuOf(wrapper))).toEqual([
      ['Source on GitHub', 'https://example.com/repo'],
      ['Druxt documentation', 'https://druxtjs.org'],
      ['Explorer', '/explorer'],
      ['Blog', 'https://example.com/blog'],
      ['Discord', 'https://example.com/chat'],
      ['Edit in your browser', 'https://example.com/edit'],
    ])
    expect(menuOf(wrapper).text()).toContain('Carts reset daily')
  })

  test('goes from its name to the other examples', async () => {
    const wrapper = await mountBar(createTools({ name: 'Commerce' }))
    const menu = wrapper.find('.druxt-example-bar__examples')
    const button = menu.find('summary')
    expect(button.text()).toMatch(/^Commerce\s*Druxt example$/)
    expect(button.attributes('aria-label')).toBe(
      'Commerce: go to another example'
    )
    expect(links(menu)).toEqual([
      ['Umami A food magazine, in two languages', expect.any(String)],
      ['All examples', 'https://github.com/druxt/druxt-examples'],
    ])
    // The same tab for an example, and a new one for the list of them.
    expect(
      menu.findAll('a').wrappers.map((one) => one.attributes('target'))
    ).toEqual([undefined, '_blank'])
    const here = menu.find('[aria-current="true"]')
    expect(here.element.tagName).toBe('DIV')
    expect(here.text()).toContain('Commerce')
    // One menu at a time, and Escape goes back to the name.
    toggle(menuOf(wrapper), true)
    toggle(menu, true)
    expect(menuOf(wrapper).element.open).toBe(false)
    document.dispatchEvent(
      Object.assign(new Event('keydown'), { key: 'Escape' })
    )
    expect(menu.element.open).toBe(false)
    expect(document.activeElement).toBe(button.element)
  })

  test('has its name as plain text with no other example, and none in its props', async () => {
    const wrapper = await mountBar(
      createTools({
        name: 'Umami',
        examples: [{ id: 'umami', title: 'Umami' }],
      })
    )
    expect(wrapper.find('.druxt-example-bar__examples').exists()).toBe(false)
    expect(wrapper.find('nav > .druxt-example-bar__name').text()).toContain(
      'Umami'
    )
    // The `name` prop says which one it is, as it does what it is called.
    const named = await mountBar(createTools({ name: 'Umami' }), {
      propsData: { name: 'Commerce' },
    })
    expect(named.find('[aria-current="true"]').text()).toContain('Commerce')
  })

  test('tells a menu where the bar ends', async () => {
    const end = async (options) => {
      const wrapper = await mountBar(createTools(options))
      const bar = wrapper.find('.druxt-example-bar').element
      bar.getBoundingClientRect = () => ({ bottom: 30, right: 0 })
      const menu = menuOf(wrapper)
      toggle(menu, true)
      const { style } = menu.element
      wrapper.destroy()
      return style.getPropertyValue('--druxt-example-bar-height')
    }
    expect(await end({ sticky: false })).toBe('30px')
    // One that stays can still be part way down, under a site's own notice.
    expect(await end({})).toBe('30px')
  })

  test('presses the notes and the components, in the bar and in the menu', async () => {
    const tools = createTools({})
    const wrapper = await mountBar(tools)
    const states = () =>
      wrapper
        .findAll('[aria-pressed]')
        .wrappers.map((one) => [
          one.text().replace(/\s+/g, ' '),
          one.attributes('aria-pressed'),
        ])
    expect(states()).toEqual([
      ['Notes', 'true'],
      ['Components', 'false'],
      ['Notes How each page works', 'true'],
      ['Components Choose a part to see its code', 'false'],
    ])
    const press = async (index) => {
      await wrapper.findAll('[aria-pressed]').at(index).trigger('click')
      await settle(wrapper)
    }
    await press(0)
    await press(1)
    expect(tools).toMatchObject({ notes: false, overlay: true })
    expect(states().map(([, on]) => on)).toEqual([
      'false',
      'true',
      'false',
      'true',
    ])
    // The menu goes with either, to show the page.
    toggle(menuOf(wrapper), true)
    await press(2)
    expect(tools.notes).toBe(true)
    await press(3)
    expect(tools.overlay).toBe(false)
    expect(menuOf(wrapper).element.open).toBe(false)
    toggle(menuOf(wrapper), true)
    await press(3)
    expect(tools.overlay).toBe(true)
    expect(menuOf(wrapper).element.open).toBe(false)
  })

  test('has "Try it" for an example with steps', async () => {
    const none = await mountBar(createTools({}))
    expect(none.text()).not.toContain('Try it')
    const tools = createTools({ steps: [{ title: 'One' }] })
    const wrapper = await mountBar(tools)
    const button = wrapper.find('.druxt-example-bar__guide')
    expect(button.text()).toBe('Try it')
    expect(button.attributes('aria-expanded')).toBe('false')
    await button.trigger('click')
    await settle(wrapper)
    expect(tools.guide).toBe(true)
    expect(button.attributes('aria-expanded')).toBe('true')
    // The code covers it, and the button brings it back.
    tools.show('pages/index.vue')
    await settle(wrapper)
    expect(button.attributes('aria-expanded')).toBe('false')
    await button.trigger('click')
    expect(tools).toMatchObject({ guide: true, selected: null })
  })

  test("has the example's own control and status, from the options or a slot", async () => {
    const places = (wrapper) =>
      wrapper
        .findAll('.druxt-example-bar__control, .druxt-example-menu__control')
        .wrappers.map((one) => one.text())
    const tools = createTools({
      control: Control,
      status: { render: (h) => h('b', 'Live') },
    })
    const wrapper = await mountBar(tools)
    expect(places(wrapper)).toEqual([
      'Languages in the bar',
      'Languages in the menu',
      'Languages in the menu',
    ])
    expect(pickOf(wrapper).find('summary').text()).toBe('Options')
    const status = '.druxt-example-bar__status'
    expect(wrapper.find(status).text()).toBe('Live')
    const slotted = await mountBar(tools, {
      scopedSlots: {
        control: '<b>Workspaces: {{ props.place }}</b>',
        status: '<i>Yours</i>',
      },
    })
    expect(places(slotted)).toEqual([
      'Workspaces: bar',
      'Workspaces: menu',
      'Workspaces: menu',
    ])
    expect(slotted.find(status).text()).toBe('Yours')
    const bare = createTools({})
    const none = await mountBar(bare)
    expect(places(none)).toEqual([])
    expect(none.find(status).exists()).toBe(false)
    bare.setSession('K7QF2M')
    await settle(none)
    expect(none.find(status).text()).toBe('Session K7QF2M')
  })

  test('draws a list to choose from itself, in the bar and in a menu', async () => {
    const choose = jest.fn()
    const context = { $country: { id: 'uk' } }
    const tools = createTools({
      context,
      control: {
        title: 'Design',
        heading: 'Same Drupal, drawn as',
        name: 'country',
        choices: () => [
          { id: 'uk', title: 'United Kingdom', detail: 'GOV.UK Frontend' },
          { id: 'nl', title: 'Netherlands' },
        ],
        current: ({ $country }) => $country.id,
        choose,
      },
    })
    const wrapper = await mountBar(tools)
    const pick = pickOf(wrapper)
    expect(pick.find('summary').text()).toMatch(/^Design\s*United Kingdom$/)
    expect(pick.text()).toContain('Same Drupal, drawn as')
    expect(pick.text()).toContain('GOV.UK Frontend')
    const [first, second] = pick.findAll('button').wrappers
    expect(first.attributes()).toMatchObject({
      name: 'country',
      value: 'uk',
      'aria-pressed': 'true',
    })
    toggle(pick, true)
    await second.trigger('click')
    expect(choose).toHaveBeenCalledWith('nl', context)
    // It closes, and the keyboard is on the button that opened it.
    expect(pick.element.open).toBe(false)
    expect(document.activeElement).toBe(pick.find('summary').element)
    await wrapper.findAll('.druxt-example-choice button').at(1).trigger('click')
    expect(choose).toHaveBeenCalledTimes(2)
  })

  test('has a choice as a link, when it has an address', async () => {
    const control = (extra) => ({
      title: { en: 'Language', es: 'Idioma' },
      choices: [
        { id: 'en', title: 'English', lang: 'en', href: '/en' },
        { id: 'es', title: 'Español', lang: 'es', to: '/es' },
      ],
      current: 'en',
      ...extra,
    })
    const linked = async (extra) => {
      const tools = createTools({ control: control(extra) })
      const wrapper = await mountBar(tools)
      return wrapper.findAll('.druxt-example-choice a').wrappers
    }
    const [en, es] = await linked()
    expect(en.attributes()).toMatchObject({
      href: '/en',
      hreflang: 'en',
      lang: 'en',
      'aria-current': 'true',
    })
    expect(es.attributes('href')).toBe('/es')
    expect(es.attributes('aria-current')).toBeUndefined()
    const choose = jest.fn()
    const [, chosen] = await linked({ choose })
    await chosen.trigger('click')
    expect(choose.mock.calls[0][0]).toBe('es')
  })

  test('opens one menu at a time, and closes it from anywhere', async () => {
    const wrapper = await mountBar(createTools({ control: Control }))
    const pick = pickOf(wrapper)
    const menu = menuOf(wrapper)
    const open = () => [pick.element.open, menu.element.open]
    const send = (type, target, init) =>
      target.dispatchEvent(
        Object.assign(new Event(type, { bubbles: true }), init)
      )
    toggle(pick, true)
    toggle(menu, true)
    expect(open()).toEqual([false, true])
    // In it, and with another key, it stays.
    send('pointerdown', menu.find('.druxt-example-menu').element)
    send('keydown', document.body, { key: 'a' })
    expect(open()).toEqual([false, true])
    send('pointerdown', menu.find('.druxt-example-bar__shade').element)
    expect(open()).toEqual([false, false])
    toggle(menu, true)
    send('focusin', document.body)
    expect(open()).toEqual([false, false])
    toggle(menu, true)
    send('keydown', document.body, { key: 'Escape' })
    expect(open()).toEqual([false, false])
    expect(document.activeElement).toBe(menu.find('summary').element)
    // Its own button closes it too, and nothing listens after that.
    toggle(menu, true)
    toggle(menu, false)
    toggle(pick, false)
    expect(wrapper.vm.menu).toBeNull()
  })

  test('Escape closes the question about a reset before the menu', async () => {
    const wrapper = await mountBar(
      createTools({ reset: { default: async () => 'Done.' } })
    )
    const menu = menuOf(wrapper)
    toggle(menu, true)
    // Nuxt runs this one's fetch too.
    const { vm } = wrapper.findComponent({ name: 'DruxtExampleReset' })
    await vm.$options.fetch.call(vm)
    await settle(wrapper)
    const reset = menu.find('.druxt-example-reset__start')
    await reset.trigger('click')
    await settle(wrapper)
    await settle(wrapper)
    const question = () => menu.find('.druxt-example-reset__dialog')
    await question().trigger('keydown', { key: 'Escape' })
    await settle(wrapper)
    await settle(wrapper)
    expect(question().exists()).toBe(false)
    expect(menu.element.open).toBe(true)
    await reset.trigger('keydown', { key: 'Escape' })
    expect(menu.element.open).toBe(false)
  })

  test('keeps the menu on a wide window for StackBlitz alone', async () => {
    const more = async (options) =>
      (await mountBar(createTools({ examples: false, ...options })))
        .find('nav')
        .classes('has-more')
    const stackblitz = 'https://example.com/edit'
    expect(await more({ stackblitz })).toBe(true)
    // Where the code can be opened, there is no such link.
    expect(await more({ stackblitz, canOpen: true })).toBe(false)
    expect(await more({})).toBe(false)
  })

  test("closes the menu as the site goes to a link's page", async () => {
    const tools = createTools({
      links: [{ title: 'Explorer', to: '/explorer' }],
    })
    const wrapper = await mountBar(tools)
    const menu = menuOf(wrapper)
    toggle(menu, true)
    await menu.find('a[href="/explorer"]').trigger('click')
    expect(menu.element.open).toBe(false)
  })

  test('folds until it is one row, with nothing cut off', async () => {
    let sized
    const observe = jest.fn()
    const disconnect = jest.fn()
    global.ResizeObserver = jest.fn((fn) => {
      sized = fn
      return { disconnect, observe }
    })
    try {
      const wrapper = await mountBar(
        createTools({ notice: 'Carts reset daily', control: Control })
      )
      const bar = wrapper.find('.druxt-example-bar').element
      expect(observe).toHaveBeenCalledWith(bar)
      const fold = (needs, { notice = 0, width = 1200 } = {}) => {
        bar.getBoundingClientRect = () => ({ right: width })
        const folds = () => (bar.dataset.fold || '').split(' ').filter(Boolean)
        for (const el of bar.children) {
          el.getBoundingClientRect = () => ({ right: needs[folds().length] })
        }
        Object.defineProperty(
          wrapper.find('.druxt-example-bar__notice').element,
          'scrollWidth',
          { configurable: true, get: () => (folds().length ? 0 : notice) }
        )
        sized()
        return bar.dataset.fold
      }
      expect(fold([1200])).toBeUndefined()
      expect(fold([1200, 1000], { notice: 90 })).toBe('1')
      expect(fold([1500, 1400, 1300, 1100])).toBe('1 2 3')
      expect(fold([9e3, 9e3, 9e3, 9e3, 9e3, 9e3, 9e3])).toBe('1 2 3 4 5 6')
      expect(fold([900])).toBeUndefined()
      wrapper.destroy()
      expect(disconnect).toHaveBeenCalled()
    } finally {
      delete global.ResizeObserver
    }
  })

  test('props go over the options, and stay live', async () => {
    const propsData = {
      name: 'Shop',
      source: 'https://example.com/other',
      docs: '',
      discord: '',
      notice: { en: 'Today', es: 'Hoy' },
    }
    const tools = createTools({
      source: 'https://example.com/repo',
      notice: 'Never',
    })
    const wrapper = await mountBar(tools, { propsData })
    expect(wrapper.vm.component.propsData).toMatchObject({
      ...propsData,
      notice: 'Today',
    })
    await wrapper.setProps({ notice: 'Now yours' })
    await settle(wrapper)
    expect(wrapper.find('.druxt-example-bar__notice').text()).toBe('Now yours')
    // "Try it" has the same one.
    expect(tools.notice).toBe('Now yours')
  })

  test('has the reset in its menu, for a visitor who may', async () => {
    const reset = { default: jest.fn(), available: () => true }
    const tools = createTools({ reset })
    const wrapper = await mountBar(tools)
    const has = () =>
      menuOf(wrapper).find('.druxt-example-menu__reset').exists()
    expect(has()).toBe(false)
    tools.restore()
    await settle(wrapper)
    expect(has()).toBe(true)
    expect(wrapper.find('nav').classes()).toContain('has-more')
  })

  test("follows the page's language", async () => {
    const tools = createTools({
      steps: [{ title: 'One' }],
      links: [{ title: { en: 'Explorer', es: 'Explorador' }, href: '/e' }],
      notice: { en: 'Today', es: 'Hoy' },
    })
    const wrapper = await mountBar(tools)
    expect(wrapper.text()).toContain('Components')
    tools.lang = 'es'
    await settle(wrapper)
    await settle(wrapper)
    for (const text of ['Componentes', 'Pruébalo', 'Explorador', 'Hoy']) {
      expect(wrapper.text()).toContain(text)
    }
    expect(wrapper.text()).not.toContain('Components')
  })

  test('works with no tools, and draws nothing with them off', async () => {
    const bare = await mountBar(undefined)
    expect(bare.text()).toContain('Druxt example')
    await bare.find('[aria-pressed]').trigger('click')
    expect(bare.vm.component.propsData.overlay).toBe(false)
    const off = await mountBar(createTools({ enabled: false }))
    expect(off.html()).toBe('')
  })
})
