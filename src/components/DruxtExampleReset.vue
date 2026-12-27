<script>
import tool from '../runtime/tool.js'

/**
 * The way back to the fresh site. Asks first: the reset is for everyone.
 * Renders nothing unless the module's `reset` option names a file, and that
 * file says this visitor may. The bar's menu has one of these. Themed
 * by `DruxtExampleResetDefault`, which emits `input` with `'start'`, `'confirm'`
 * or `'cancel'`.
 *
 * @example @lang vue
 * <DruxtExampleReset />
 */
export default {
  name: 'DruxtExampleReset',

  extends: tool,

  data: () => ({ open: false, busy: false, message: '' }),

  computed: {
    available: ({ tools }) => !!tools.canReset && tools.canReset(),
  },

  watch: {
    // The theme's action, over the v-model channel every DruxtModule has.
    model(action) {
      if (!action) return
      if (action === 'start') this.start()
      if (action === 'confirm') this.confirm()
      if (action === 'cancel') this.cancel()
      this.model = null
    },
  },

  methods: {
    start() {
      this.open = true
      this.message = ''
      this.focus('.druxt-example-reset__no')
    },

    cancel() {
      this.open = false
      this.focus('.druxt-example-reset__start')
    },

    /** The keyboard goes to the question, and back to what asked it. */
    async focus(selector) {
      // A theme draws nothing of this.
      await this.$nextTick()
      await this.$nextTick()
      const el = this.$el.querySelector && this.$el.querySelector(selector)
      if (el) el.focus()
    },

    /** Only what was asked, once, and by a visitor who still may. */
    async confirm() {
      const { busy, message, open, tools } = this
      // Asked again: the computed answer is as old as the last page change.
      const may = !!tools.canReset && tools.canReset()
      if (!open || !may || busy || message) return
      this.busy = true
      try {
        const result = await this.$druxtExample.reset()
        // Always some text, which is also what says the reset is done.
        this.message =
          (typeof result === 'string' && result) || this.t('resetDone')
      } catch (e) {
        this.message = this.t('resetFailed', { message: e.message })
      }
      this.busy = false
      this.focus('.druxt-example-reset__no')
    },
  },

  druxt: {
    componentOptions: () => [['default']],

    propsData: ({ open, busy, message, available }) => ({
      open,
      busy,
      message,
      available,
    }),

    slots(h) {
      const p = this.component.propsData
      if (!p.available) return { default: () => null }
      const button = (text, on, name, attrs = {}) =>
        h(
          'button',
          {
            class: `druxt-example-reset__${name}`,
            attrs: { type: 'button', ...attrs },
            on: { click: on },
          },
          text
        )
      return {
        default: () =>
          h('span', { class: 'druxt-example-reset' }, [
            button(
              this.t(p.busy ? 'resetBusy' : 'reset'),
              () => this.start(),
              'start',
              {
                'aria-expanded': p.open ? 'true' : 'false',
                disabled: p.busy,
              }
            ),
            p.open
              ? h(
                  'div',
                  {
                    class: 'druxt-example-reset__dialog',
                    attrs: {
                      role: 'dialog',
                      'aria-label': this.t('reset'),
                    },
                    on: {
                      keydown: (event) => {
                        if (event.key !== 'Escape') return
                        event.stopPropagation()
                        if (!p.busy) this.cancel()
                      },
                    },
                  },
                  [
                    h(
                      'p',
                      { attrs: { role: 'status' } },
                      p.message || this.t('resetAsk')
                    ),
                    p.message
                      ? button(this.t('close'), () => this.cancel(), 'no')
                      : h('div', [
                          button(
                            this.t('resetYes'),
                            () => this.confirm(),
                            'yes',
                            {
                              'data-confirm': '',
                              disabled: p.busy,
                            }
                          ),
                          button(this.t('resetNo'), () => this.cancel(), 'no'),
                        ]),
                  ]
                )
              : null,
          ]),
      }
    },
  },
}
</script>
