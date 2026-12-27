import { copyText } from '../copy.js'
import DruxtExampleIcon from '../icon.js'

/** What a panel with copy buttons shares: which text was copied, and if it was. */
export default {
  components: { DruxtExampleIcon },

  data: () => ({ copied: null, copyWorked: true }),

  computed: {
    copyStatus() {
      if (this.copied === null) return ''
      return this.$druxtExample.t(this.copyWorked ? 'copied' : 'copyFailed')
    },
  },

  beforeDestroy() {
    clearTimeout(this.copiedTimer)
  },

  methods: {
    copyIcon(text) {
      if (this.copied !== text) return 'copy'
      return this.copyWorked ? 'tick' : 'x'
    },

    async copy(text) {
      this.copyWorked = await copyText(text)
      this.copied = text
      clearTimeout(this.copiedTimer)
      this.copiedTimer = setTimeout(() => (this.copied = null), 1500)
    },
  },
}
