import 'regenerator-runtime/runtime'
import { createLocalVue, mount } from '@vue/test-utils'
import DruxtWrapper from 'druxt/dist/components/DruxtWrapper.vue'
import DruxtExampleReset from '../../src/components/DruxtExampleReset.vue'
import { createTools } from '../../src/runtime/tools'

const localVue = createLocalVue()
localVue.component('DruxtWrapper', DruxtWrapper)

const mountReset = (tools, options = {}) =>
  mount(DruxtExampleReset, {
    localVue,
    ...options,
    mocks: {
      $druxtExample: tools,
      $fetchState: { pending: false },
      $route: { meta: {} },
    },
  })

/** The keyboard follows two updates after what was pressed. */
const settle = async (wrapper) => {
  for (let turn = 0; turn < 4; turn++) await wrapper.vm.$nextTick()
}

describe('DruxtExampleReset', () => {
  test('renders nothing without a reset', async () => {
    const wrapper = mountReset(createTools({}))
    await wrapper.vm.$options.fetch.call(wrapper.vm)
    await settle(wrapper)
    expect(wrapper.vm.component.options).toEqual(['DruxtExampleResetDefault'])
    expect(wrapper.find('button').exists()).toBe(false)
  })

  test('asks first, can be declined, then calls the reset once and reports', async () => {
    const reset = jest.fn(async () => 'Back to the fresh site.')
    const wrapper = mountReset(createTools({ reset: { default: reset } }))
    await wrapper.vm.$options.fetch.call(wrapper.vm)
    await settle(wrapper)
    await wrapper.find('button').trigger('click')
    await settle(wrapper)
    expect(reset).not.toHaveBeenCalled()
    expect(wrapper.text()).toContain('for everyone')
    const no = wrapper
      .findAll('button')
      .filter((b) => b.text() === 'No')
      .at(0)
    await no.trigger('click')
    await settle(wrapper)
    expect(wrapper.find('[role="dialog"]').exists()).toBe(false)
    await wrapper.find('button').trigger('click')
    await settle(wrapper)
    await wrapper.find('[data-confirm]').trigger('click')
    await settle(wrapper)
    expect(reset).toHaveBeenCalledTimes(1)
    expect(wrapper.text()).toContain('Back to the fresh site.')
    const close = wrapper
      .findAll('button')
      .filter((b) => b.text() === 'Close')
      .at(0)
    await close.trigger('click')
    await settle(wrapper)
    expect(wrapper.find('[role="dialog"]').exists()).toBe(false)
  })

  test('reports a failure, and a reset with no message gets the default one', async () => {
    const failing = jest.fn(async () => {
      throw new Error('locked')
    })
    const wrapper = mountReset(createTools({ reset: { default: failing } }))
    await wrapper.vm.$options.fetch.call(wrapper.vm)
    await settle(wrapper)
    await wrapper.find('button').trigger('click')
    await settle(wrapper)
    await wrapper.find('[data-confirm]').trigger('click')
    await settle(wrapper)
    expect(wrapper.text()).toContain('The reset failed: locked')

    const quiet = jest.fn(async () => undefined)
    const other = mountReset(createTools({ reset: { default: quiet } }))
    await other.vm.$options.fetch.call(other.vm)
    await settle(other)
    await other.find('button').trigger('click')
    await settle(other)
    await other.find('[data-confirm]').trigger('click')
    await settle(other)
    expect(other.text()).toContain('back to its fresh state')
  })

  test('takes the keyboard to the question, and back with Escape', async () => {
    const wrapper = mountReset(
      createTools({ reset: { default: async () => 'Done.' } }),
      { attachTo: document.body }
    )
    await wrapper.vm.$options.fetch.call(wrapper.vm)
    await settle(wrapper)
    const text = () => document.activeElement.textContent
    await wrapper.find('button').trigger('click')
    await settle(wrapper)
    expect(text()).toBe('No')
    await wrapper.find('[role="dialog"]').trigger('keydown', { key: 'Tab' })
    expect(wrapper.vm.open).toBe(true)
    await wrapper.find('[role="dialog"]').trigger('keydown', { key: 'Escape' })
    await settle(wrapper)
    expect(wrapper.vm.open).toBe(false)
    expect(text()).toBe('Reset the site')
    await wrapper.find('button').trigger('click')
    await settle(wrapper)
    await wrapper.find('[data-confirm]').trigger('click')
    await settle(wrapper)
    expect(text()).toBe('Close')
    wrapper.destroy()
  })

  test('a theme drives it over the v-model channel', async () => {
    const reset = jest.fn(async () => 'Done.')
    const wrapper = mountReset(createTools({ reset: { default: reset } }))
    await wrapper.vm.$options.fetch.call(wrapper.vm)
    await settle(wrapper)
    wrapper.vm.model = 'start'
    await settle(wrapper)
    expect(wrapper.vm.open).toBe(true)
    wrapper.vm.model = 'cancel'
    await settle(wrapper)
    expect(wrapper.vm.open).toBe(false)
    wrapper.vm.model = 'start'
    await settle(wrapper)
    wrapper.vm.model = 'confirm'
    await settle(wrapper)
    expect(reset).toHaveBeenCalledTimes(1)
    expect(wrapper.vm.message).toBe('Done.')
    expect(wrapper.vm.model).toBeNull()
  })

  test('a theme resets only what it asked first, and once', async () => {
    let finish
    let may = true
    const reset = jest.fn(() => new Promise((resolve) => (finish = resolve)))
    const wrapper = mountReset(
      createTools({ reset: { default: reset, available: () => may } })
    )
    wrapper.vm.$druxtExample.isReady = true
    await wrapper.vm.$options.fetch.call(wrapper.vm)
    const send = async (action) => {
      wrapper.vm.model = action
      await settle(wrapper)
    }
    await send('confirm')
    expect(reset).not.toHaveBeenCalled()
    await send('start')
    // With no move of the page, so what it drew with is out of date.
    may = false
    await send('confirm')
    expect(reset).not.toHaveBeenCalled()
    may = true
    await send('confirm')
    await send('confirm')
    expect(reset).toHaveBeenCalledTimes(1)
    finish('Done.')
    await settle(wrapper)
    await send('confirm')
    expect(reset).toHaveBeenCalledTimes(1)
    expect(wrapper.vm.busy).toBe(false)
  })

  test('is done with no text of its own from the site', async () => {
    const reset = jest.fn(async () => '')
    const wrapper = mountReset(createTools({ reset: { default: reset } }))
    await wrapper.vm.$options.fetch.call(wrapper.vm)
    for (const action of ['start', 'confirm', 'confirm']) {
      wrapper.vm.model = action
      await settle(wrapper)
    }
    expect(reset).toHaveBeenCalledTimes(1)
    expect(wrapper.vm.message).toBe(wrapper.vm.t('resetDone'))
  })
})
