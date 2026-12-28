<!-- What the tools draw over the page: the components, the code of one, and
     "Try it". A small Vue app of its own, at the end of the page. The code of
     each is loaded when it is first asked for. -->
<template>
  <div
    v-show="!tools.isAway"
    data-druxt-example="layer"
    :class="{ 'druxt-example-has-panel': hasPanel }"
  >
    <LayerOverlay
      v-if="tools.overlay && !tools.isAway"
      :inspector="inspector"
      :chosen="tools.selected"
      @show="show"
    />
    <LayerCode v-if="tools.selected" :inspector="inspector" @show="show" />
    <LayerGuide
      v-if="tools.steps.length && used"
      v-show="tools.guide && !tools.selected"
      :focused="asked"
    />
  </div>
</template>

<script>
import { partAround } from '../inspector.js'
import { barBottom } from './reveal.js'

export default {
  name: 'DruxtExampleLayer',

  components: {
    LayerCode: () => import('./Code.vue'),
    LayerGuide: () => import('./Guide.vue'),
    LayerOverlay: () => import('./Overlay.vue'),
  },

  props: {
    /** What `createInspector` returned. */
    inspector: { type: Object, required: true },
  },

  data() {
    // A guide that was open when the page loaded does not take the keyboard.
    return { asked: false, used: this.$druxtExample.guide }
  },

  computed: {
    tools: ({ $druxtExample }) => $druxtExample,
    hasPanel: ({ tools }) =>
      !tools.isAway &&
      !!(tools.selected || (tools.guide && tools.steps.length)),
  },

  watch: {
    'tools.guide'(open) {
      if (!open) return
      this.asked = !this.used
      this.used = true
    },
  },

  // A bar that scrolls away takes its room with it, and the panels follow.
  // The site or the window's height decides whether it does.
  mounted() {
    this.follow = () =>
      this.$el.style.setProperty(
        '--druxt-example-bar-height',
        `${barBottom()}px`
      )
    window.addEventListener('scroll', this.follow, { passive: true })
    window.addEventListener('resize', this.follow, { passive: true })
    this.follow()
  },

  beforeDestroy() {
    window.removeEventListener('scroll', this.follow)
    window.removeEventListener('resize', this.follow)
  },

  methods: {
    show(part) {
      const parts = this.inspector.parts()
      this.tools.show({ ...part, around: partAround(part, parts) })
    },
  },
}
</script>
