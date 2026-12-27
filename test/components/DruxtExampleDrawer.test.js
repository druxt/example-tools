import { TextEncoder } from 'util'
import 'regenerator-runtime/runtime'
import { createLocalVue, mount } from '@vue/test-utils'
import DruxtWrapper from 'druxt/dist/components/DruxtWrapper.vue'
import DruxtExampleDrawer from '../../src/components/DruxtExampleDrawer.vue'

const localVue = createLocalVue()
localVue.component('DruxtWrapper', DruxtWrapper)

// The site's own look for it, which is given the answer.
const Default = {
  props: ['path', 'open', 'response', 'error', 'loading'],
  render(h) {
    const { error, loading, open, response } = this
    const text = loading ? 'Loading' : error || JSON.stringify(response)
    return h('div', open ? text : 'Closed')
  },
}

const mountDrawer = async (
  get,
  { path = '/jsonapi/node/page/1', theme } = {}
) => {
  const wrapper = mount(DruxtExampleDrawer, {
    localVue,
    components: theme ? { DruxtExampleDrawerDefault: Default } : {},
    propsData: { path },
    mocks: {
      $druxt: { axios: { get } },
      $fetchState: { pending: false },
      $route: { meta: {} },
    },
  })
  await wrapper.vm.$options.fetch.call(wrapper.vm)
  await settle()
  return wrapper
}

const answer = (data) => ({ data: { data }, status: 200 })
const settle = async () => {
  for (let turn = 0; turn < 3; turn++) {
    await new Promise((resolve) => setTimeout(resolve, 0))
  }
}
const press = async (wrapper) => {
  wrapper.vm.model = 'toggle'
  await settle()
}

describe('DruxtExampleDrawer', () => {
  beforeAll(() => (global.TextEncoder = TextEncoder))
  afterAll(() => delete global.TextEncoder)

  test('asks as it opens, and draws the answer as a tree', async () => {
    const get = jest.fn(async () => ({
      data: { data: { id: '1' } },
      status: 200,
    }))
    const wrapper = await mountDrawer(get)
    expect(wrapper.vm.component.options).toEqual(['DruxtExampleDrawerDefault'])
    expect(wrapper.find('button').text()).toBe('Raw JSON:API')
    expect(wrapper.find('button').attributes('aria-expanded')).toBe('false')
    expect(get).not.toHaveBeenCalled()
    await wrapper.find('button').trigger('click')
    await settle()
    expect(wrapper.find('button').attributes('aria-expanded')).toBe('true')
    expect(get).toHaveBeenCalledTimes(1)
    expect(wrapper.find('.druxt-example-json').text()).toContain('"1"')
  })

  test('gives a theme the answer, fetched once', async () => {
    const get = jest.fn(async () => answer({ id: '1', api_key: 'abc' }))
    const wrapper = await mountDrawer(get, { theme: true })
    expect(wrapper.text()).toBe('Closed')
    await press(wrapper)
    expect(wrapper.vm.model).toBeNull()
    expect(get).toHaveBeenCalledWith('/jsonapi/node/page/1', {
      headers: { Accept: 'application/vnd.api+json' },
    })
    expect(wrapper.text()).toBe('{"data":{"id":"1","api_key":"…"}}')
    await press(wrapper)
    expect(wrapper.text()).toBe('Closed')
    await press(wrapper)
    expect(get).toHaveBeenCalledTimes(1)
    wrapper.vm.model = 'other'
    await settle()
    expect(wrapper.vm.open).toBe(true)
  })

  test('gives a theme the error, and starts again for a new path', async () => {
    const get = jest.fn(async () => {
      throw Object.assign(new Error('x'), { response: { status: 500 } })
    })
    const wrapper = await mountDrawer(get, { theme: true })
    await press(wrapper)
    expect(wrapper.text()).toContain('could not answer')
    await wrapper.setProps({ path: '/jsonapi/node/page/2' })
    await settle()
    expect(wrapper.vm.failure).toBe('')
  })

  test('says when Drupal is being reset, and tries again on the next open', async () => {
    const get = jest.fn(async () => {
      throw Object.assign(new Error('x'), { response: { status: 503 } })
    })
    const wrapper = await mountDrawer(get, { theme: true })
    await press(wrapper)
    expect(wrapper.text()).toContain('Drupal is being reset')
    await press(wrapper)
    await press(wrapper)
    expect(get).toHaveBeenCalledTimes(2)
  })

  test('leaves out an answer or an error that comes for an old path', async () => {
    const waiting = []
    const get = jest.fn(
      () => new Promise((resolve, reject) => waiting.push({ resolve, reject }))
    )
    const wrapper = await mountDrawer(get, { theme: true })
    await press(wrapper)
    expect(wrapper.text()).toBe('Loading')
    // Asked for already.
    await wrapper.vm.load()
    expect(get).toHaveBeenCalledTimes(1)
    await wrapper.setProps({ path: '/jsonapi/node/page/2' })
    wrapper.vm.load()
    await settle()
    await wrapper.setProps({ path: '/jsonapi/node/page/3' })
    waiting[0].resolve(answer({ id: 'old' }))
    waiting[1].reject(new Error('old'))
    await settle()
    expect(wrapper.vm.response).toBeNull()
    expect(wrapper.vm.failure).toBe('')
  })

  test('leaves out an old answer for the path it came back to', async () => {
    const waiting = []
    const get = jest.fn(() => new Promise((resolve) => waiting.push(resolve)))
    const path = '/jsonapi/node/page/1'
    const wrapper = await mountDrawer(get, { path, theme: true })
    await press(wrapper)
    await wrapper.setProps({ path: '/jsonapi/node/page/2' })
    await wrapper.setProps({ path })
    wrapper.vm.load()
    await settle()
    waiting[0](answer({ id: 'old' }))
    await settle()
    expect(wrapper.text()).toBe('Loading')
    waiting[1](answer({ id: 'new' }))
    await settle()
    expect(wrapper.text()).toContain('new')
  })

  test('has no error left once a second open has the answer', async () => {
    const get = jest.fn(async () => answer({ id: '1' }))
    get.mockRejectedValueOnce({ response: { status: 503 } })
    const wrapper = await mountDrawer(get, { theme: true })
    await press(wrapper)
    expect(wrapper.text()).toContain('Drupal is being reset')
    await press(wrapper)
    await press(wrapper)
    expect(wrapper.text()).toBe('{"data":{"id":"1"}}')
  })

  test('asks for nothing on another site, and says when it cannot ask', async () => {
    const get = jest.fn()
    const path = 'https://elsewhere.example.com/jsonapi'
    const wrapper = await mountDrawer(get, { path, theme: true })
    await press(wrapper)
    expect(get).not.toHaveBeenCalled()
    expect(wrapper.vm.failure).toBe(wrapper.vm.t('elsewhere'))
    const broken = await mountDrawer(get, { theme: true })
    broken.vm.$druxt.axios = undefined
    await press(broken)
    expect(broken.vm.failure).toBe(broken.vm.t('failed'))
    expect(broken.vm.loading).toBe(false)
  })
})
