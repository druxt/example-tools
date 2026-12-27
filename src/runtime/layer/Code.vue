<!-- One part of the page: the code of the file that drew it, what Drupal sent
     for it, and the names Druxt tried. It opens on the side away from the
     part, so both can be seen. -->
<template>
  <DruxtExamplePanel
    id="druxt-example-code-title"
    ref="panel"
    class="druxt-example-panel--code"
    :class="{ 'is-left': isLeft }"
    :title="title"
    @close="tools.close()"
  >
    <template #line>
      <span v-if="shows">{{ shows }}</span>
      <button
        v-if="part.around"
        class="druxt-example-link"
        type="button"
        @click="$emit('show', part.around)"
      >
        {{ tools.t('inside', { name: part.around.name }) }}
      </button>
    </template>

    <div v-if="part.file" class="druxt-example-path">
      <code>{{ tools.path(part.file) }}</code>
      <button
        class="druxt-example-icon-button"
        type="button"
        :aria-label="tools.t('copyPath')"
        @click="copy(tools.path(part.file))"
      >
        <DruxtExampleIcon :name="copyIcon(tools.path(part.file))" />
      </button>
    </div>
    <p v-else class="druxt-example-panel__note">{{ tools.t('ownDrawing') }}</p>

    <div
      v-if="tabs.length > 1"
      class="druxt-example-tabs"
      role="tablist"
      :aria-label="title"
      @keydown.left="turn(-1)"
      @keydown.right="turn(1)"
    >
      <button
        v-for="name in tabs"
        :id="`druxt-example-tab-${name}`"
        :key="name"
        ref="tabs"
        type="button"
        role="tab"
        :aria-selected="name === tab ? 'true' : 'false'"
        aria-controls="druxt-example-code-body"
        :tabindex="name === tab ? 0 : -1"
        @click="tab = name"
      >
        {{ tools.t(name) }}
      </button>
    </div>

    <div
      id="druxt-example-code-body"
      class="druxt-example-panel__body"
      :class="`druxt-example-panel__body--${tab}`"
      :role="tabs.length > 1 ? 'tabpanel' : null"
      :aria-labelledby="tabs.length > 1 ? `druxt-example-tab-${tab}` : null"
    >
      <template v-if="tab === 'code'">
        <DruxtExampleSource
          v-if="source"
          :source="source"
          :file="part.file || ''"
          :line="part.line"
          :label="tools.t('sourceCode')"
        />
        <p v-else-if="missing" class="druxt-example-panel__note" role="status">
          {{ tools.t('noSource') }}
        </p>
      </template>
      <DruxtExampleRaw v-else-if="tab === 'raw'" :path="raw" />
      <template v-else-if="tab === 'names'">
        <p>{{ tools.t('namesIntro') }}</p>
        <ol class="druxt-example-names">
          <li
            v-for="name in part.options"
            :key="name"
            :class="{ 'is-used': name === part.drawn }"
          >
            <DruxtExampleIcon v-if="name === part.drawn" name="tick" />
            <code>{{ name }}</code>
            <span v-if="name === part.drawn" class="druxt-example-hidden"
              >({{ tools.t('used') }})</span
            >
          </li>
        </ol>
      </template>
    </div>

    <p v-if="failed" class="druxt-example-panel__note" role="status">
      {{ tools.t('editorFailed') }}
    </p>
    <footer v-if="hasLinks" class="druxt-example-panel__foot">
      <a
        v-if="tools.link(part.file)"
        class="druxt-example-action"
        :href="tools.link(part.file)"
        target="_blank"
        rel="noopener"
        ><DruxtExampleIcon name="open" />{{ tools.t('openOnGitHub') }}</a
      >
      <button
        v-if="tools.canOpen && part.file"
        class="druxt-example-action"
        type="button"
        @click="open"
      >
        <DruxtExampleIcon name="code" />{{ tools.t('openInEditor') }}
      </button>
      <a
        v-if="part.docs"
        class="druxt-example-action"
        :href="`https://druxtjs.org/modules/${part.docs}`"
        target="_blank"
        rel="noopener"
        ><DruxtExampleIcon name="note" />{{
          tools.t('partDocs', { name: part.name })
        }}</a
      >
    </footer>
    <p class="druxt-example-hidden" role="status">{{ copyStatus }}</p>
  </DruxtExamplePanel>
</template>

<script>
import { openFile, readFile } from '../files.js'
import { askedFor } from '../inspector.js'
import copies from './copies.js'
import DruxtExamplePanel from './Panel.vue'
import DruxtExampleRaw from './Raw.vue'
import { isNarrow, reveal } from './reveal.js'
import DruxtExampleSource from './Source.vue'

const WORDS = {
  router: 'showsRouter',
  region: 'showsRegion',
  block: 'showsBlock',
  menu: 'showsMenu',
  view: 'showsView',
  entity: 'showsEntity',
  form: 'showsForm',
  field: 'showsField',
}

export default {
  name: 'DruxtExampleCode',

  components: { DruxtExamplePanel, DruxtExampleRaw, DruxtExampleSource },

  mixins: [copies],

  data: () => ({
    failed: false,
    isLeft: false,
    missing: false,
    source: '',
    tab: '',
  }),

  computed: {
    tools: ({ $druxtExample }) => $druxtExample,
    // The layer takes the panel away as the part is closed.
    part: ({ tools }) => tools.selected || {},
    title: ({ part }) =>
      part.kind && part.kind !== 'component'
        ? part.name
        : (part.file || '').split('/').pop(),
    shows: ({ part, tools }) =>
      part.drupal ? tools.t(WORDS[part.kind], { what: part.drupal }) : '',
    raw: ({ part, tools }) => askedFor(part, tools.requests),
    tabs: ({ part, raw }) =>
      [
        part.file && 'code',
        raw && 'raw',
        (part.options || []).length && 'names',
      ].filter(Boolean),
    hasLinks: ({ part, tools }) =>
      !!(tools.link(part.file) || (tools.canOpen && part.file) || part.docs),
  },

  watch: {
    // Another part was chosen, with this one still open.
    'tools.selected'(part) {
      if (part) this.start()
    },
  },

  mounted() {
    this.start()
  },

  // Back to what opened it, or where that has gone, to the bar.
  beforeDestroy() {
    const seen = (el) => el && el.isConnected && el !== document.body
    const back = seen(this.before)
      ? this.before
      : [
          ...document.querySelectorAll(
            '.druxt-example-bar__components, .druxt-example-bar__menu > summary'
          ),
        ].find((el) => el.getClientRects().length)
    if (back) back.focus()
  },

  methods: {
    async start() {
      const { el, file } = this.part
      const { activeElement } = document
      if (!this.$el.contains(activeElement)) this.before = activeElement
      this.tab = this.tabs[0] || ''
      Object.assign(this, { failed: false, missing: false, source: '' })
      this.isLeft = !!el && this.isRight(el)
      if (el && isNarrow()) reveal(el)
      this.$refs.panel.focus()
      if (!file) return
      let source = ''
      try {
        source = await readFile(this.tools, file)
      } catch (e) {
        // Said below.
      }
      if (file !== this.part.file) return
      this.source = source
      this.missing = !source
    },

    /** Whether a part is in the right of the window, and leaves room there. */
    isRight(el) {
      const { left, width } = el.getBoundingClientRect()
      const middle = left + width / 2
      return width < window.innerWidth * 0.6 && middle > window.innerWidth / 2
    },

    turn(by) {
      const { length } = this.tabs
      const next = (this.tabs.indexOf(this.tab) + by + length) % length
      this.tab = this.tabs[next]
      this.$refs.tabs[next].focus()
    },

    async open() {
      this.failed = !(await openFile(this.tools, this.part.file))
    },
  },
}
</script>
