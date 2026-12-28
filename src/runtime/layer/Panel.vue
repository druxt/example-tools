<!-- The frame of a panel: the Druxt mark, a title, a line under it, and the
     button that closes it, after any other. Escape closes it too. -->
<template>
  <aside
    class="druxt-example-panel"
    :aria-labelledby="id"
    @keydown.esc.stop="$emit('close')"
  >
    <header class="druxt-example-panel__head">
      <DruxtExampleMark />
      <div class="druxt-example-panel__titles">
        <h2 :id="id">{{ title }}</h2>
        <p><slot name="line" /></p>
      </div>
      <slot name="action" />
      <button
        ref="close"
        class="druxt-example-icon-button"
        type="button"
        :aria-label="$druxtExample.t('close')"
        @click="$emit('close')"
      >
        <DruxtExampleIcon name="x" />
      </button>
    </header>
    <slot />
  </aside>
</template>

<script>
import DruxtExampleIcon from '../icon.js'
import DruxtExampleMark from '../mark.js'

export default {
  name: 'DruxtExamplePanel',

  components: { DruxtExampleIcon, DruxtExampleMark },

  props: {
    id: { type: String, required: true },
    title: { type: String, required: true },
  },

  methods: {
    /** The keyboard goes to the panel as it opens. */
    focus() {
      this.$refs.close.focus()
    },
  },
}
</script>
