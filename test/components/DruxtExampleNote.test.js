import { TextEncoder } from 'util'
import 'regenerator-runtime/runtime'
import { createLocalVue, mount } from '@vue/test-utils'
import DruxtWrapper from 'druxt/dist/components/DruxtWrapper.vue'
import DruxtExampleNote from '../../src/components/DruxtExampleNote.vue'
import { createTools } from '../../src/runtime/tools'

const localVue = createLocalVue()
localVue.component('DruxtWrapper', DruxtWrapper)
localVue.component('NuxtLink', {
  props: { to: { type: String, default: '' } },
  render(h) {
    return h('a', { attrs: { href: this.to } }, this.$slots.default)
  },
})

const mounted = []
const mountNote = async (tools, propsData, options = {}) => {
  const wrapper = mount(DruxtExampleNote, {
    attachTo: document.body,
    localVue,
    propsData,
    mocks: {
      $druxt: { axios: { get: jest.fn(async () => answer) } },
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

const answer = { data: { data: { id: 'abc' } }, status: 200, statusText: 'OK' }
const settle = async () => {
  for (let turn = 0; turn < 3; turn++) {
    await new Promise((resolve) => setTimeout(resolve, 0))
  }
}

const entry = (url, method = 'GET') => ({ method, url, status: 200 })
const actions = (wrapper) =>
  wrapper
    .findAll('.druxt-example-note__actions > *')
    .wrappers.map((one) => one.text())

describe('DruxtExampleNote', () => {
  beforeAll(() => (global.TextEncoder = TextEncoder))
  afterAll(() => delete global.TextEncoder)
  afterEach(() => {
    mounted.splice(0).forEach((wrapper) => wrapper.destroy())
    document.body.innerHTML = ''
  })

  test('folds out what Drupal answers the latest request that matches', async () => {
    const latest = '/jsonapi/commerce_product/physical?include=variations'
    const tools = createTools({
      requests: [
        entry('/jsonapi/commerce_product/physical'),
        entry(latest),
        entry('/jsonapi/node/page'),
        // Asking again must not write anything.
        entry('/jsonapi/commerce_product/physical?write', 'PATCH'),
      ],
    })
    const wrapper = await mountNote(tools, {
      match: '/jsonapi/commerce_product',
      title: 'One request',
      file: 'store/catalogue.js',
      href: 'https://druxtjs.org',
      body: 'One request, filtered in the browser.',
    })
    expect(wrapper.vm.component.options).toEqual(['DruxtExampleNoteDefault'])
    expect(wrapper.vm.component.propsData.raw).toBe(latest)
    expect(wrapper.attributes('data-druxt-example')).toBe('note')
    expect(wrapper.find('aside').attributes('aria-label')).toBe('One request')
    expect(wrapper.find('p.druxt-example-note__body').text()).toBe(
      'One request, filtered in the browser.'
    )
    expect(actions(wrapper)).toEqual([
      'Raw JSON:API',
      'Show the code',
      'Read the guide',
    ])
    const { get } = wrapper.vm.$druxt.axios
    expect(get).not.toHaveBeenCalled()
    const fold = wrapper.find('[aria-expanded]')
    await fold.trigger('click')
    await settle()
    expect(fold.attributes('aria-expanded')).toBe('true')
    expect(get.mock.calls.map(([url]) => url)).toEqual([latest])
    expect(wrapper.text()).toContain('200 OK')
    await fold.trigger('click')
    expect(wrapper.find('.druxt-example-raw').exists()).toBe(false)
  })

  test('asks for its path, or for a match that is one, with none logged', async () => {
    const raw = async (propsData, requests = []) =>
      (await mountNote(createTools({ requests }), propsData)).vm.raw
    const match = '/jsonapi/node/recipe'
    expect(await raw({ match })).toBe(match)
    expect(await raw({ match: 'node/recipe' })).toBe('')
    expect(await raw({ match, path: '/jsonapi' }, [entry(match)])).toBe(
      '/jsonapi'
    )
  })

  test('has the request the browser knows of, after the server drew it without', async () => {
    const tools = createTools({})
    const wrapper = await mountNote(tools, { match: 'node/recipe', to: '/a' })
    expect(actions(wrapper)).toEqual(['Read the guide'])
    expect(wrapper.find('a').attributes('href')).toBe('/a')
    tools.requests = [entry('/jsonapi/node/recipe?a=1')]
    await settle()
    expect(actions(wrapper)).toEqual(['Raw JSON:API', 'Read the guide'])
    // What the page came with: the note as the server drew it.
    const { component } = wrapper.vm
    wrapper.vm.component = {
      ...component,
      propsData: { ...component.propsData, raw: '' },
    }
    wrapper.vm.$options.mounted.forEach((hook) => hook.call(wrapper.vm))
    expect(wrapper.vm.component.propsData.raw).toBe('/jsonapi/node/recipe?a=1')
  })

  test('has markup in its prose, and a sample of code, from its slots', async () => {
    const h = mount({ render: (create) => create('i') }).vm.$createElement
    const wrapper = await mountNote(
      createTools({}),
      { body: 'Not this.' },
      {
        scopedSlots: {
          body: () => h('p', ['Built from ', h('code', 'blocks')]),
          sample: () => h('pre', 'one line'),
        },
      }
    )
    expect(wrapper.find('.druxt-example-note__body code').text()).toBe('blocks')
    expect(wrapper.find('.druxt-example-note__sample').text()).toBe('one line')
    expect(wrapper.text()).not.toContain('Not this.')
    expect(wrapper.find('aside').attributes('aria-label')).toBe(
      'How this page works'
    )
  })

  test('shows the code of its file, and links to it with no JavaScript', async () => {
    const file = 'pages/recipes.vue'
    const tools = createTools({ source: 'https://example.com/repo' })
    const wrapper = await mountNote(tools, { file, match: '/jsonapi' })
    const link = wrapper.find('a')
    expect(link.attributes('href')).toBe(
      'https://example.com/repo/blob/HEAD/pages/recipes.vue'
    )
    await link.trigger('click')
    expect(tools.selected.file).toBe(file)
    // A theme's button does the same through the model.
    tools.close()
    wrapper.vm.model = 'code'
    await wrapper.vm.$nextTick()
    expect(tools.selected.file).toBe(file)
    wrapper.vm.model = 'raw'
    await wrapper.vm.$nextTick()
    expect(wrapper.vm.open).toBe(true)
    tools.close()
    wrapper.vm.model = 'other'
    await wrapper.vm.$nextTick()
    expect(tools.selected).toBeNull()
  })

  test('hides every note, and takes the keyboard to the button that shows them', async () => {
    const tools = createTools({})
    const wrapper = await mountNote(tools, {})
    const hide = wrapper.find('[aria-label="Hide every note"]')
    await hide.trigger('click')
    expect(tools.notes).toBe(false)
    const narrow = document.body.appendChild(document.createElement('button'))
    const wide = document.body.appendChild(document.createElement('button'))
    narrow.className = wide.className = 'druxt-example-bar__notes'
    wide.getClientRects = () => [{}]
    await hide.trigger('click')
    expect(document.activeElement).toBe(wide)
  })

  test('is a note with no tools', async () => {
    const bare = await mountNote(undefined, { file: 'pages/a.vue' })
    await bare.find('.druxt-example-action').trigger('click')
    await bare.find('[aria-label="Hide every note"]').trigger('click')
    expect(bare.text()).toContain('How this page works')
  })
})
