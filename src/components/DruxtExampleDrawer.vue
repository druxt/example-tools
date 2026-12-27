<script>
import DruxtExampleIcon from '../runtime/icon.js'
import tool from '../runtime/tool.js'

// Loaded when a drawer first opens.
const DruxtExampleRaw = () => import('../runtime/layer/Raw.vue')

/**
 * A JSON:API response, as a tree that folds. Themed by
 * `DruxtExampleDrawerDefault`, which opens and closes it by emitting `input`
 * with `'toggle'`, and is given the response, fetched on the first open. That
 * is the one the tree shows: from this site or its Drupal, with no credential.
 *
 * @example @lang vue
 * <DruxtExampleDrawer path="/jsonapi/node/recipe?page[limit]=3" />
 */
export default {
  name: 'DruxtExampleDrawer',

  extends: tool,

  props: {
    /** The JSON:API path, with its query. */
    path: { type: String, required: true },
  },

  // `failure`, since DruxtModule has an `error` method of its own.
  data: () => ({ open: false, response: null, failure: '', loading: false }),

  watch: {
    // The theme's action, over the v-model channel every DruxtModule has.
    model(action) {
      if (!action) return
      if (action === 'toggle') this.toggle()
      this.model = null
    },

    // A reused drawer starts again for the new path.
    path() {
      this.response = null
      this.failure = ''
      this.loading = false
      this.asked = null
    },
  },

  methods: {
    async toggle() {
      this.open = !this.open
      // What the drawer draws itself asks for its own.
      if (this.open && this.component.is !== 'DruxtWrapper') await this.load()
    },

    /** Fetched once, through the same client the page uses. */
    async load() {
      if (this.response || this.loading) return
      // An object for each request: a path can be asked for twice.
      const asked = (this.asked = {})
      this.loading = true
      let answer = { message: 'elsewhere' }
      try {
        const { addressOf, ask } = await import('../runtime/ask.js')
        const { axios } = this.$druxt
        const { baseURL } = axios.defaults || {}
        const address = addressOf(this.path, { base: baseURL })
        if (address) answer = await ask(axios, address)
      } catch (e) {
        // The code to ask with did not load.
        answer = { message: 'failed' }
      }
      if (asked !== this.asked) return
      const { data, message, ok } = answer
      this.response = (ok && data) || null
      // A site answers 503 while it installs or resets. That passes, so the
      // words say so, and a second open tries again.
      this.failure = this.response ? '' : this.t(message)
      this.loading = false
    },
  },

  druxt: {
    componentOptions: () => [['default']],

    propsData: ({ path, open, response, failure, loading }) => ({
      path,
      open,
      response,
      error: failure,
      loading,
    }),

    slots(h) {
      const p = this.component.propsData
      return {
        default: () =>
          h('div', { class: 'druxt-example-drawer' }, [
            h(
              'button',
              {
                class: 'druxt-example-action',
                attrs: {
                  type: 'button',
                  'aria-expanded': p.open ? 'true' : 'false',
                },
                on: { click: () => this.toggle() },
              },
              [
                h(DruxtExampleIcon, {
                  props: { name: p.open ? 'down' : 'right' },
                }),
                this.t('raw'),
              ]
            ),
            p.open && h(DruxtExampleRaw, { props: { path: p.path } }),
          ]),
      }
    },
  },
}
</script>
