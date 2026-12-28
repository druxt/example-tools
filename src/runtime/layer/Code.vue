<!-- One part of the page: the code of the file that drew it, what Drupal sent
     for it, the names Druxt tried, and the rest of the page's parts to go to.
     It opens on the side away from the
     part, so both can be seen. -->
<template>
  <DruxtExamplePanel
    id="druxt-example-code-title"
    ref="panel"
    class="druxt-example-panel--code"
    :class="{ 'is-left': isLeft, 'is-folded': isFolded }"
    :title="title"
    @close="tools.close()"
  >
    <template #line>
      <span v-if="shows">{{ shows }}</span>
      <button
        v-if="part.from"
        class="druxt-example-link"
        type="button"
        @click="tools.show(part.from)"
      >
        {{ tools.t('backTo', { name: titleOf(part.from) }) }}
      </button>
      <button
        v-else-if="part.around"
        class="druxt-example-link"
        type="button"
        @click="$emit('show', part.around)"
      >
        {{ tools.t('inside', { name: part.around.name }) }}
      </button>
    </template>

    <template #action>
      <button
        class="druxt-example-icon-button druxt-example-panel__fold"
        type="button"
        :aria-label="tools.t(isFolded ? 'showCode' : 'hideCode')"
        @click="fold(!isFolded)"
      >
        <DruxtExampleIcon name="down" />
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
    <p v-if="!part.file || packageName" class="druxt-example-panel__note">
      <template v-if="packageName || part.drawn">
        {{ drawnBy }}
        <template v-if="(part.options || []).indexOf(part.drawn) > 0">
          {{ tools.t('drawOver') }}
          <button
            v-if="tab !== 'names'"
            class="druxt-example-link"
            type="button"
            @click="goTo('names')"
          >
            {{ tools.t('names') }}
          </button>
        </template>
      </template>
      <template v-else-if="part.slotOf">
        {{ tools.t('slotDrawing', { name: titleOf(part.slotOf) }) }}
        <button
          class="druxt-example-link"
          type="button"
          @click="enter(part.slotOf)"
        >
          {{ tools.t('showCode') }}
        </button>
      </template>
      <template v-else-if="tabs.includes('names')">
        {{ tools.t('ownDrawing') }} {{ tools.t('drawAnother') }}
        <button
          v-if="tab !== 'names'"
          class="druxt-example-link"
          type="button"
          @click="goTo('names')"
        >
          {{ tools.t('names') }}
        </button>
      </template>
      <template v-else>{{ tools.t('ownDrawing') }}</template>
    </p>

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
          :t="tools.t"
          :rendered="rendered"
          :empty="empty"
          :values="values"
          @follow="follow"
          @show="enter"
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
      <div v-else-if="tab === 'values'" class="druxt-example-values">
        <p v-if="values.count > 1">
          {{ tools.t('firstOf', { count: values.count }) }}
        </p>
        <section v-for="{ kind, now } in groups" :key="kind">
          <h3>{{ tools.t(KINDS[kind]) }}</h3>
          <div
            class="druxt-example-json"
            tabindex="0"
            role="region"
            :aria-label="tools.t(KINDS[kind])"
          >
            <DruxtExampleJson
              v-for="(value, name) in now"
              :key="name"
              :name="name"
              :path="`.${kind}.${name}`"
              :value="value"
              :t="tools.t"
            />
          </div>
        </section>
      </div>
      <ul v-else-if="tab === 'tree'" class="druxt-example-tree">
        <li v-for="(row, index) in rows" :key="index">
          <button
            :ref="row.isHere ? 'here' : null"
            type="button"
            :class="{ 'is-druxt': row.part.druxt }"
            :style="{ paddingLeft: `${12 + Math.min(row.level, 8) * 14}px` }"
            :aria-current="row.isHere ? 'true' : null"
            @click="$emit('show', row.part)"
          >
            <DruxtExampleMark v-if="row.part.druxt" />
            <span
              >{{ row.part.name
              }}<small v-if="row.part.wrapper || row.part.drupal">{{
                row.part.wrapper || row.part.drupal
              }}</small></span
            >
          </button>
        </li>
      </ul>
    </div>

    <p v-if="failed" class="druxt-example-panel__note" role="status">
      {{ tools.t('editorFailed') }}
    </p>
    <p v-if="lost" class="druxt-example-panel__note" role="status">
      {{ tools.t('noSource') }}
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
        v-if="canOpen"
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
    <p class="druxt-example-hidden" role="status">
      {{ copyStatus || (opened ? tools.t('editorOpened') : '') }}
    </p>
  </DruxtExamplePanel>
</template>

<script>
import { openFile, readFile } from '../files.js'
import { askedFor, isSame, treeOf } from '../inspector.js'
import DruxtExampleMark from '../mark.js'
import { packageOf } from '../packages.js'
import copies from './copies.js'
import DruxtExampleJson from './Json.vue'
import DruxtExamplePanel from './Panel.vue'
import DruxtExampleRaw from './Raw.vue'
import { isNarrow, isRight, reveal } from './reveal.js'
import DruxtExampleSource from './Source.vue'
import { KINDS } from './kinds.js'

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

  components: {
    DruxtExampleJson,
    DruxtExampleMark,
    DruxtExamplePanel,
    DruxtExampleRaw,
    DruxtExampleSource,
  },

  mixins: [copies],

  props: {
    /** What `createInspector` returned, which knows the page's other parts. */
    inspector: { type: Object, default: null },
  },

  data: () => ({
    failed: false,
    isFolded: false,
    isLeft: false,
    lost: false,
    missing: false,
    opened: false,
    /** The names of the file's slots that put nothing on this page. */
    empty: [],
    /** What the slots of the file have in them. */
    rendered: [],
    source: '',
    tab: '',
    tree: [],
    /** What the part's component has. */
    values: null,
  }),

  computed: {
    KINDS: () => KINDS,
    tools: ({ $druxtExample }) => $druxtExample,
    // The layer takes the panel away as the part is closed.
    part: ({ tools }) => tools.selected || {},
    title: ({ part, titleOf }) => titleOf(part),
    shows: ({ part, tools }) =>
      part.drupal ? tools.t(WORDS[part.kind], { what: part.drupal }) : '',
    raw: ({ part, tools }) => askedFor(part, tools.requests),
    rows: ({ part, tree }) =>
      tree.map((row) => ({ ...row, isHere: isSame(row.part, part) })),
    tabs: ({ part, raw, tree, values }) =>
      [
        part.file && 'code',
        values && values.kinds.length && 'values',
        raw && 'raw',
        (part.options || []).length && 'names',
        part.el && tree.length > 1 && 'tree',
      ].filter(Boolean),
    // Vue follows what this reads, so it is new when any of it changes, and
    // only while it shows.
    groups: ({ tab, values }) =>
      Object.freeze(
        (tab === 'values' && values ? values.kinds : []).map(
          ({ kind, names }) => ({
            kind,
            now: Object.fromEntries(
              names.map((name) => [name, values.read(kind, name)])
            ),
          })
        )
      ),
    /** The Druxt package that has the file, which is not the example's. */
    packageName: ({ part }) => packageOf(part.file),
    canOpen: ({ packageName, part, tools }) =>
      !!(tools.canOpen && part.file && !packageName),
    drawnBy: ({ packageName, part, tools }) =>
      packageName
        ? tools.t('packageDrawing', {
            name: part.drawn || part.file.split('/').pop(),
            package: packageName,
          })
        : tools.t('drawnBy', { name: part.drawn }),
    hasLinks: ({ canOpen, part, tools }) =>
      !!(tools.link(part.file) || canOpen || part.docs),
  },

  watch: {
    // Another part was chosen, with this one still open.
    'tools.selected'(part) {
      if (part) this.start()
    },
    async tab(name) {
      if (name !== 'tree') return
      await this.$nextTick()
      const [here] = this.$refs.here || []
      if (here) here.scrollIntoView({ block: 'nearest' })
    },
  },

  mounted() {
    if (this.inspector) this.stop = this.inspector.onChange(this.lookSoon)
    this.start()
  },

  // Back to what opened it, or where that has gone, to the bar.
  beforeDestroy() {
    if (this.stop) this.stop()
    // What it still waits for is for nobody.
    this.turnOf = null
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
    titleOf: ({ file, kind, name }) =>
      kind && kind !== 'component' ? name : (file || '').split('/').pop(),

    async start() {
      // What is asked for one part is not for the next, the same one again
      // included.
      const turn = (this.turnOf = {})
      const { codeAt, el, file } = this.part
      const { activeElement } = document
      if (!this.$el.contains(activeElement)) this.before = activeElement
      this.look()
      this.lookInside()
      // Whoever goes from part to part in the list stays in it.
      const isInTree = this.tab === 'tree' && this.tabs.includes('tree')
      const isInValues = this.tab === 'values' && this.tabs.includes('values')
      if (!isInTree && !isInValues) this.tab = this.tabs[0] || ''
      Object.assign(this, {
        failed: false,
        isFolded: false,
        lost: false,
        missing: false,
        opened: false,
        rendered: [],
        empty: [],
        source: '',
      })
      this.isLeft = !!el && isRight(el)
      if (el && (isNarrow() || isInTree)) reveal(el)
      if (!isInTree) this.$refs.panel.focus()
      if (!file) return
      const source = await readFile(this.tools, file, codeAt).catch(() => null)
      if (turn !== this.turnOf) return
      this.source = source || ''
      this.missing = source === null
      this.lookInSlots()
    },

    /**
     * Goes to a file that this one imports: the first of these that is there.
     * It is still about the same part of the page.
     */
    async follow(files) {
      const { part, tools, turnOf } = this
      this.lost = false
      for (const file of files) {
        const isThere = await readFile(tools, file).then(
          () => true,
          () => false
        )
        if (turnOf !== this.turnOf) return
        if (!isThere) continue
        const { depth, el } = part
        return tools.show({ depth, el, file, from: part })
      }
      this.lost = true
    },

    /** Goes to a part that is in a slot of this one. */
    enter(part) {
      this.$emit('show', { ...part, from: this.part })
    },

    /** Reads the page's parts again. */
    look() {
      this.tree = this.inspector ? treeOf(this.inspector.parts()) : []
    },

    /**
     * Finds the part's component again, which can have gone, with the tab that
     * was open.
     */
    lookInside() {
      const { inspector, part, tools } = this
      // A site that doesn't show its code doesn't show what is in it either.
      this.values = tools.code && inspector ? inspector.values(part) : null
      if (!this.tabs.includes(this.tab)) this.tab = this.tabs[0] || ''
    },

    /** Reads what is in the file's slots, if it has any. */
    lookInSlots() {
      const { inspector, part, source } = this
      if (!inspector || !/<slot\b/.test(source)) return
      this.rendered = inspector.inSlots(part)
      const named = source.matchAll(/<slot\b[^>]*?\sname=(["'])(.+?)\1/g)
      this.empty = ['default', ...[...named].map(([, , name]) => name)].filter(
        (name) => inspector.isSlotEmpty(part, name)
      )
    },

    /** Reads it all again, once for all that changes together. */
    async lookSoon() {
      if (this.isDue) return
      this.isDue = true
      await this.$nextTick()
      this.isDue = false
      if (!this.turnOf) return
      const hadFocus = this.$el.contains(document.activeElement)
      this.look()
      this.lookInSlots()
      this.lookInside()
      await this.$nextTick()
      // What had the keyboard can have gone, and Escape is to work still.
      if (!hadFocus || !this.turnOf) return
      if (document.activeElement === document.body) this.$refs.panel.focus()
    },

    turn(by) {
      const { length } = this.tabs
      const next = (this.tabs.indexOf(this.tab) + by + length) % length
      this.goTo(this.tabs[next])
    },

    /** Opens a tab, with the keyboard on it. */
    goTo(name) {
      this.tab = name
      this.$refs.tabs[this.tabs.indexOf(name)].focus()
    },

    /**
     * Folds the panel down to its name and its buttons, or opens it out. Its
     * lower edge stays where it is, and the upper one slides.
     */
    async fold(isFolded) {
      if (isFolded === this.isFolded) return
      const { $el } = this
      const before = $el.offsetHeight
      this.isFolded = isFolded
      await this.$nextTick()
      if (!$el.animate) return
      if (matchMedia('(prefers-reduced-motion: reduce)').matches) return
      const height = [before, $el.offsetHeight].map((size) => `${size}px`)
      const frames = height.map((one) => ({ height: one, top: 'auto' }))
      $el.animate(frames, { duration: 220, easing: 'ease-in-out' })
    },

    async open() {
      const turn = this.turnOf
      const { file, line } = this.part
      this.opened = false
      const isOpen = await openFile(this.tools, file, line)
      if (turn !== this.turnOf) return
      Object.assign(this, { failed: !isOpen, opened: isOpen })
      // The editor has the code now, so the page can be seen instead.
      if (isOpen) this.fold(true)
    },
  },
}
</script>
