import DruxtModule from 'druxt/dist/components/DruxtModule.vue'
import { inLanguage, word } from './text.js'

/**
 * What the package's own components share: they are Druxt modules, so a site
 * can theme each one, they mark their element so the overlay passes over it,
 * and they draw nothing when the example has the tools turned off.
 */
export default {
  extends: DruxtModule,

  computed: {
    tools: ({ $druxtExample }) => $druxtExample || {},
  },

  methods: {
    /** One of the tools' words, in English where there are no tools. */
    t(key, values) {
      return this.tools.t ? this.tools.t(key, values) : word(key, { values })
    },
    say(value) {
      return this.tools.say ? this.tools.say(value) : inLanguage(value)
    },
  },

  render(h) {
    if (this.tools.enabled === false) return h()
    const node = DruxtModule.render.call(this, h)
    // `note` for DruxtExampleNote, which the notes switch hides.
    const kind = this.$options.name.replace('DruxtExample', '').toLowerCase()
    node.data.attrs = { ...node.data.attrs, 'data-druxt-example': kind }
    return node
  },
}
