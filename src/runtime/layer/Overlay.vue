<!-- The components: the corners of each part of the page that Druxt drew. One
     the example's theme drew has a thin line, as the pointer comes to it. The part under the pointer, the one the keyboard
     is on, and the one whose code is showing have their names on them. While
     this is on, a click on the page chooses a part and shows its code. -->
<template>
  <nav class="druxt-example-parts" :aria-label="tools.t('parts')">
    <div
      v-for="group in groups"
      :key="group.key"
      class="druxt-example-part"
      :class="{
        'is-active': isActive(group),
        'is-chosen': group.chosen,
        'is-around': isAround(group),
        'is-druxt': group.druxt,
        'is-quiet': group.main.quiet,
      }"
      @focusin="focused = group.key"
      @focusout="focused = null"
    >
      <button
        class="druxt-example-part__box"
        type="button"
        :style="{
          ...px(group.box),
          '--druxt-example-room': `${group.room}px`,
        }"
        :aria-label="tools.t('showCodeOf', { name: group.main.name })"
        @click="$emit('show', group.main)"
      />
      <div
        v-if="isNamed(group)"
        class="druxt-example-part__label"
        :class="[
          `druxt-example-part__label--${group.label.place}`,
          { 'druxt-example-part__label--loose': group.label.loose },
        ]"
        :style="px(group.label)"
      >
        <DruxtExampleMark v-if="group.druxt" />
        <!-- One of them is the box's own button again, for the pointer. -->
        <button
          v-for="part in group.parts"
          :key="part.depth"
          class="druxt-example-part__name"
          :class="{ 'is-theme': !part.druxt }"
          type="button"
          :tabindex="part === group.main ? -1 : null"
          :aria-hidden="part === group.main ? 'true' : null"
          :aria-label="tools.t('showCodeOf', { name: part.name })"
          @click="$emit('show', part)"
        >
          {{ part.name
          }}<span v-if="part.wrapper" class="druxt-example-part__wrapper">
            {{ part.wrapper }}</span
          >
        </button>
      </div>
    </div>
  </nav>
</template>

<script>
import { layout, OWN } from '../inspector.js'
import { PICKING } from '../keys.js'
import DruxtExampleMark from '../mark.js'
import { barBottom } from './reveal.js'

// How long, in ms, the pointer stays on a part before it is the active one.
// Without it, the label goes as the pointer crosses another part to reach it.
const DWELL = 80
// Two labels closer than this, in pixels, would be over each other.
const APART = 28

const isOwn = (target) => !target.closest || !!target.closest(OWN)

export default {
  name: 'DruxtExampleOverlay',

  components: { DruxtExampleMark },

  props: {
    inspector: { type: Object, required: true },
    /** The part whose code is showing, which stays marked. */
    chosen: { type: Object, default: null },
  },

  data: () => ({ groups: [], focused: null }),

  computed: {
    tools: ({ $druxtExample }) => $druxtExample,
    current: ({ groups, isActive }) => groups.find(isActive),
  },

  watch: {
    chosen: 'measure',
  },

  mounted() {
    this.over = null
    this.soon = () => {
      if (this.frame) return
      this.frame = window.requestAnimationFrame(() => {
        this.frame = null
        this.measure()
      })
    }
    this.point = ({ target }) => {
      clearTimeout(this.dwell)
      if (isOwn(target)) return
      this.dwell = setTimeout(() => {
        this.over = target
        this.soon()
      }, DWELL)
    }
    // A click on the page chooses the part there, a link's included. One made
    // with the keyboard is the site's, as the parts have buttons for that. So
    // is one that would open a new tab.
    this.pick = (event) => {
      const { ctrlKey, detail, metaKey, shiftKey, target } = event
      if (!detail || ctrlKey || metaKey || shiftKey || isOwn(target)) return
      clearTimeout(this.dwell)
      this.over = target
      this.measure()
      const group = this.groups.find(({ active }) => active)
      if (!group) return
      event.preventDefault()
      event.stopPropagation()
      this.$emit('show', group.main)
    }
    this.leave = ({ defaultPrevented, key }) => {
      if (key !== 'Escape' || defaultPrevented || this.chosen) return
      this.tools.toggleOverlay(false)
    }
    this.stop = this.inspector.onChange(this.soon)
    // Captured: a page can have parts that scroll on their own.
    window.addEventListener('scroll', this.soon, {
      capture: true,
      passive: true,
    })
    window.addEventListener('resize', this.soon, { passive: true })
    window.addEventListener('load', this.soon, { capture: true })
    document.addEventListener('mouseover', this.point, { passive: true })
    document.addEventListener('click', this.pick, true)
    document.addEventListener('keydown', this.leave)
    document.documentElement.classList.add(PICKING)
    this.measure()
  },

  beforeDestroy() {
    this.stop()
    clearTimeout(this.dwell)
    window.cancelAnimationFrame(this.frame)
    window.removeEventListener('scroll', this.soon, { capture: true })
    window.removeEventListener('resize', this.soon)
    window.removeEventListener('load', this.soon, { capture: true })
    document.removeEventListener('mouseover', this.point)
    document.removeEventListener('click', this.pick, true)
    document.removeEventListener('keydown', this.leave)
    document.documentElement.classList.remove(PICKING)
  },

  methods: {
    measure() {
      const { over } = this
      this.groups = Object.freeze(
        layout(this.inspector.parts(), {
          x: window.scrollX,
          y: window.scrollY,
          width: document.documentElement.clientWidth,
          bar: barBottom(),
          over: over && over.isConnected ? over : null,
          chosen: this.chosen,
        })
      )
      // A browser says nothing as the button with the focus is taken away.
      if (!this.groups.some(({ key }) => key === this.focused)) {
        this.focused = null
      }
    },

    isActive({ active, key }) {
      return this.focused === null ? active : this.focused === key
    },

    /** What Druxt drew around a component of the theme's, which is active. */
    isAround({ key }) {
      return !!this.current && this.current.within === key
    },

    /** One around the active part has its name too, where there is room. */
    isNamed(group) {
      if (this.isActive(group) || group.chosen) return true
      return (
        this.isAround(group) &&
        Math.abs(group.label.top - this.current.label.top) >= APART
      )
    },

    px: (box) =>
      Object.fromEntries(
        ['left', 'right', 'top', 'width', 'height']
          .filter((side) => side in box)
          .map((side) => [side, `${box[side]}px`])
      ),
  },
}
</script>
