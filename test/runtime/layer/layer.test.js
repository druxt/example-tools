import { TextEncoder } from 'util'
import 'regenerator-runtime/runtime'
import { mount } from '@vue/test-utils'
import Vue from 'vue'
import Raw from '../../../src/runtime/layer/Raw.vue'
import { createTools } from '../../../src/runtime/tools'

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

beforeAll(() => (global.TextEncoder = TextEncoder))
afterAll(() => delete global.TextEncoder)
beforeEach(() => {
  get = jest.fn(async () => ({
    data: { data: { id: 'abc' } },
    status: 200,
    statusText: 'OK',
  }))
  window.localStorage.clear()
})
afterEach(() => {
  mounted.splice(0).forEach((wrapper) => wrapper.destroy())
  document.body.innerHTML = ''
  jest.useRealTimers()
})

describe('Raw', () => {
  const raw = async (path, tools = createTools({})) => {
    const wrapper = draw(Raw, tools, { propsData: { path } })
    await settle()
    return wrapper
  }

  test('says what it asked and how it went, with the answer as a tree', async () => {
    const attributes = {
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
