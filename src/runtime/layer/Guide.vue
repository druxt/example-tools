<!-- "Try it": small things to change, one at a time. The bar opens it. -->
<template>
  <DruxtExamplePanel
    id="druxt-example-guide-title"
    ref="panel"
    class="druxt-example-panel--guide"
    :class="{ 'is-left': isLeft }"
    :title="tools.t('tryIt')"
    @close="hide"
  >
    <template #line>{{ intro }}</template>

    <p v-if="tools.notice" class="druxt-example-panel__note">
      {{ tools.say(tools.notice) }}
    </p>
    <a
      v-if="!tools.canOpen && tools.stackblitz"
      class="druxt-example-main-action"
      :href="tools.stackblitz"
      target="_blank"
      rel="noopener"
      ><DruxtExampleIcon name="run" />{{ tools.t('editHere') }}</a
    >

    <ol class="druxt-example-steps">
      <li v-for="(step, index) in tools.steps" :key="index">
        <button
          class="druxt-example-steps__title"
          type="button"
          :aria-expanded="String(index === tools.step)"
          @click="choose(index)"
        >
          <span class="druxt-example-steps__number">{{ index + 1 }}</span>
          <span>{{ tools.say(step.title) }}</span>
          <DruxtExampleIcon name="down" />
        </button>

        <div v-if="index === tools.step" class="druxt-example-steps__body">
          <p v-if="step.body">{{ tools.say(step.body) }}</p>
          <div class="druxt-example-steps__actions">
            <nuxt-link
              v-if="step.to"
              class="druxt-example-action"
              :to="placeOf(step.to)"
              @click.native="goTo"
              ><DruxtExampleIcon name="right" />{{
                tools.say(step.go)
              }}</nuxt-link
            >
            <a
              v-else-if="step.href"
              class="druxt-example-action"
              :href="tools.say(step.href)"
              target="_blank"
              rel="noopener"
              ><DruxtExampleIcon name="open" />{{ tools.say(step.go) }}</a
            >
            <button
              v-if="step.spotlight"
              class="druxt-example-action"
              type="button"
              @click="spotlight(step)"
            >
              <DruxtExampleIcon name="eye" />{{ tools.t('showMe') }}
            </button>
            <button
              v-if="step.file"
              class="druxt-example-action"
              type="button"
              @click="
                tools.show({
                  file: step.file,
                  name: step.file,
                  line: step.find,
                })
              "
            >
              <DruxtExampleIcon name="code" />{{ tools.t('showCode') }}
            </button>
            <button
              v-if="step.file && tools.canOpen"
              class="druxt-example-action"
              type="button"
              :aria-disabled="opening === 'busy' ? 'true' : null"
              @click="open(step.file, step.find)"
            >
              <DruxtExampleIcon name="open" />{{ tools.t('openInEditor') }}
            </button>
          </div>
          <p v-if="lost === step" role="status">{{ tools.t('notHere') }}</p>
          <p v-if="opening === 'failed'" role="status">
            {{ tools.t('editorFailed') }}
          </p>
          <component :is="step.pane" v-if="step.pane" :step="step" />

          <div v-if="step.file" class="druxt-example-path">
            <code>{{ step.file }}</code>
            <button
              class="druxt-example-icon-button"
              type="button"
              :aria-label="tools.t('copyPath')"
              @click="copy(step.file)"
            >
              <DruxtExampleIcon :name="copyIcon(step.file)" />
            </button>
          </div>
          <!-- An edit reads as a diff: the line to take out after a -, and the
               line to put in after a +. Copy takes the line without its
               sign. -->
          <div v-if="step.find" class="druxt-example-diff">
            <div
              v-for="line in diff(step)"
              :key="line.name"
              :class="`druxt-example-diff__${line.name}`"
            >
              <span
                v-if="line.sign"
                class="druxt-example-diff__sign"
                aria-hidden="true"
                >{{ line.sign }}</span
              >
              <span class="druxt-example-hidden"
                >{{ tools.t(line.label) }}:
              </span>
              <DruxtExampleTokens :text="line.text" :file="step.file" />
              <button
                class="druxt-example-icon-button"
                type="button"
                :aria-label="tools.t(line.copy, { text: line.text })"
                @click="copy(line.text)"
              >
                <DruxtExampleIcon :name="copyIcon(line.text)" />
              </button>
            </div>
          </div>
          <template v-if="step.copy">
            <p class="druxt-example-steps__label">{{ tools.t('copyTo') }}</p>
            <div class="druxt-example-path">
              <code>{{ step.copy }}</code>
              <button
                class="druxt-example-icon-button"
                type="button"
                :aria-label="tools.t('copyThis', { text: step.copy })"
                @click="copy(step.copy)"
              >
                <DruxtExampleIcon :name="copyIcon(step.copy)" />
              </button>
            </div>
          </template>
        </div>
      </li>
    </ol>
    <p class="druxt-example-hidden" role="status">{{ copyStatus }}</p>
  </DruxtExamplePanel>
</template>

<script>
import { openFile } from '../files.js'
import DruxtExampleTokens from '../tokens.js'
import copies from './copies.js'
import DruxtExamplePanel from './Panel.vue'
import { isNarrow, isRight, reveal } from './reveal.js'

const LIT = 'druxt-example-lit'

export default {
  name: 'DruxtExampleGuide',

  components: { DruxtExamplePanel, DruxtExampleTokens },

  mixins: [copies],

  props: {
    /** Whether it takes the keyboard as it is first drawn. */
    focused: { type: Boolean, default: false },
  },

  data: () => ({ isLeft: false, lost: null, opening: null }),

  computed: {
    tools: ({ $druxtExample }) => $druxtExample,

    intro: ({ tools }) =>
      tools.say(tools.intro) ||
      tools.t(tools.canOpen ? 'introEditing' : 'intro'),
  },

  watch: {
    // The bar's button opened it: the keyboard follows. It is not taken to a
    // guide that was already open when the page loaded.
    'tools.guide'(open) {
      if (open) this.$nextTick(() => this.$refs.panel.focus())
    },
  },

  mounted() {
    if (this.focused) this.$refs.panel.focus()
  },

  beforeDestroy() {
    this.putOut()
  },

  methods: {
    // The button that was pressed goes with the panel, so the keyboard goes
    // to the one that opens it again.
    hide() {
      this.tools.toggleGuide(false)
      const button = document.querySelector('.druxt-example-bar__guide')
      if (button) button.focus()
    },

    // The page is under the panel on a phone, so the panel goes with the link.
    goTo() {
      if (isNarrow()) this.hide()
    },

    // An open step closes, as its button says it will.
    choose(index) {
      // An editor that is still starting is another step's.
      this.turnOf = null
      this.opening = null
      this.lost = null
      this.tools.choose(index === this.tools.step ? -1 : index)
    },

    // A route of its own, or a path that can be one for each language.
    placeOf(to) {
      return to.path || to.name ? to : this.tools.say(to)
    },

    // A step's edit: the line to take out, and the one to put in. Or the line
    // to look at, for a step that changes nothing.
    diff({ change, find, remove }) {
      if (!change && !remove) {
        return [{ name: 'find', label: 'find', copy: 'copyThis', text: find }]
      }
      const out = {
        name: 'out',
        sign: '-',
        label: 'takeOut',
        copy: 'copyOut',
        text: find,
      }
      const into = {
        name: 'in',
        sign: '+',
        label: 'putIn',
        copy: 'copyIn',
        text: change,
      }
      return change ? [out, into] : [out]
    },

    async open(file, line) {
      const turn = (this.turnOf = {})
      this.opening = 'busy'
      const isOpen = await openFile(this.tools, file, line)
      if (turn === this.turnOf) this.opening = isOpen ? null : 'failed'
    },

    // Lights up the part of the page a step is about, for a moment: the first
    // that can be seen, as a site can have one for a phone and one for the rest.
    spotlight(step) {
      const el = [...document.querySelectorAll(step.spotlight)].find(
        (one) => one.getClientRects().length
      )
      this.lost = el ? null : step
      if (!el) return
      reveal(el)
      // To the other side of the page from the part.
      this.isLeft = isRight(el)
      this.putOut()
      el.classList.add(LIT)
      this.lit = el
      this.litTimer = setTimeout(this.putOut, 3000)
    },

    putOut() {
      clearTimeout(this.litTimer)
      if (this.lit) this.lit.classList.remove(LIT)
      this.lit = null
    },
  },
}
</script>
