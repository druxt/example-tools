import 'regenerator-runtime/runtime'
import { createLocalVue, mount } from '@vue/test-utils'
import DruxtWrapper from 'druxt/dist/components/DruxtWrapper.vue'
import DruxtExampleViewModes from '../../src/components/DruxtExampleViewModes.vue'

const localVue = createLocalVue()
localVue.component('DruxtWrapper', DruxtWrapper)
localVue.component('DruxtEntity', {
  props: {
    type: { type: String, default: '' },
    uuid: { type: String, default: '' },
    mode: { type: String, default: '' },
  },
  render(h) {
    return h('div', {
      attrs: { 'data-mode': this.mode, 'data-type': this.type },
    })
  },
})

describe('DruxtExampleViewModes', () => {
  test('renders a button per mode and the entity in the chosen mode', async () => {
    const wrapper = mount(DruxtExampleViewModes, {
      localVue,
      propsData: { type: 'node--page', uuid: 'abc' },
      mocks: { $fetchState: { pending: false }, $route: { meta: {} } },
    })
    await wrapper.vm.$options.fetch.call(wrapper.vm)
    await wrapper.vm.$nextTick()
    expect(wrapper.vm.component.options).toEqual([
      'DruxtExampleViewModesDefault',
    ])
    const buttons = wrapper.findAll('button')
    expect(buttons.length).toBe(2)
    expect(buttons.at(0).attributes('aria-pressed')).toBe('true')
    expect(
      wrapper.find('[data-mode="card"][data-type="node--page"]').exists()
    ).toBe(true)
    await buttons.at(1).trigger('click')
    await wrapper.vm.$nextTick()
    await wrapper.vm.$nextTick()
    expect(wrapper.find('[data-mode="teaser"]').exists()).toBe(true)
    expect(wrapper.findAll('button').at(1).attributes('aria-pressed')).toBe(
      'true'
    )
  })

  test('a theme picks a mode over the v-model channel, within the list', async () => {
    const wrapper = mount(DruxtExampleViewModes, {
      localVue,
      propsData: { type: 'node--page', uuid: 'abc' },
      mocks: { $fetchState: { pending: false }, $route: { meta: {} } },
    })
    await wrapper.vm.$options.fetch.call(wrapper.vm)
    wrapper.vm.model = 'teaser'
    await wrapper.vm.$nextTick()
    expect(wrapper.vm.mode).toBe('teaser')
    expect(wrapper.vm.model).toBeNull()
    wrapper.vm.model = 'full'
    await wrapper.vm.$nextTick()
    expect(wrapper.vm.mode).toBe('teaser')
  })
})
