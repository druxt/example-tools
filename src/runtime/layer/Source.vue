<script>
import { foldsOf, highlightLines, lineOf } from '../highlight.js'
import { filesFor, importsOf } from '../imports.js'
import { packageOf } from '../packages.js'
import { drawTokens } from '../tokens.js'
import { namedLines } from '../values.js'
import DruxtExampleJson from './Json.vue'
import { KINDS } from './kinds.js'

// The room a value needs under its name, or else it goes where there is more.
const ROOM = 270
// How far it is from its name, and from the window's sides.
const GAP = 4
const EDGE = 8
// Where the arrow keys go, from one name to another.
const STEPS = { ArrowDown: 1, ArrowLeft: -1, ArrowRight: 1, ArrowUp: -1 }
// How long the pointer has to go from a name to its value.
const WAIT = 200

/** A part by its file, as a template would name it, or else by its module. */
const nameOf = ({ file, name }) =>
  file
    ? file
        .split('/')
        .pop()
        .replace(/\.vue$/, '')
    : name

/** The name in a slot's tag, or nothing where the code works it out. */
const slotName = (tokens) => {
  const end = tokens.findIndex(([, text]) => /^\/?>$/.test(text))
  const own = tokens.slice(0, end)
  const at = own.findIndex(([, text]) => /^(?::|v-bind:?)?name$/.test(text))
  if (at < 0) return 'default'
  const value = own.slice(at).find(([kind]) => kind === 'string')
  return value && own[at][1] === 'name' ? value[1].slice(1, -1) : ''
}

/** How a part's words start, as a page can have many from one file. */
const startOf = ({ el }) => {
  const text = el.textContent.replace(/\s+/g, ' ').trim()
  return text.length > 40 ? `${text.slice(0, 40).trim()}…` : text
}

/**
 * A file's text, with its lines numbered and its code in colour. The numbers
 * are the styles', so a selection of the text has none of them. An element that
 * goes on over more lines than one folds, and an import of another of the
 * example's files goes to it. A slot says how much it renders, and opens to it.
 */
export default {
  name: 'DruxtExampleSource',

  props: {
    source: { type: String, required: true },
    file: { type: String, required: true },
    /** A line to go to and mark: the first that has this in it. */
    line: { type: String, default: '' },
    label: { type: String, required: true },
    /** The parts of the page that are in the file's slots. */
    rendered: { type: Array, default: () => [] },
    /** The names of the slots that put nothing on the page. */
    empty: { type: Array, default: () => [] },
    /** What the file's component has, from an inspector's `values`. */
    values: { type: Object, default: null },
    /** Gives one of the tools' words. */
    t: { type: Function, required: true },
  },

  // The first line of each element that is folded.
  // And of the slots that are open.
  data: () => ({
    folded: [],
    slots: [],
    /** The value that shows, and where. */
    shown: null,
    /** Which of the names Tab goes to. The arrow keys go to the others. */
    current: 0,
  }),

  computed: {
    lines: ({ file, source }) =>
      Object.freeze(highlightLines(source.replace(/\n$/, ''), file)),
    folds: ({ lines }) => foldsOf(lines),
    imports: ({ lines }) => importsOf(lines),
    marked: ({ line, lines }) => lineOf(lines, line),
    /** Each name the component has, with its kind. */
    kinds: ({ values }) =>
      new Map(
        ((values || {}).kinds || [])
          .filter(({ kind }) => kind !== 'attrs')
          .flatMap(({ kind, names }) => names.map((name) => [name, kind]))
      ),
    /** The value that shows, which Vue follows. */
    now: ({ kinds, shown, values }) =>
      shown && kinds.has(shown.name)
        ? values.read(shown.kind, shown.name)
        : null,
    /** The lines, with the names in them that are the component's. */
    named: ({ file, kinds, lines }) =>
      Object.freeze(
        namedLines(lines, /\.vue$/.test(file) ? [...kinds.keys()] : [])
      ),
  },

  watch: {
    source() {
      this.folded = []
      this.slots = []
      this.shown = null
      this.current = 0
    },
    // The component can have gone from the page, with its values.
    kinds(kinds) {
      if (this.shown && !kinds.has(this.shown.name)) this.shown = null
    },
    marked() {
      this.$nextTick(this.go)
    },
  },

  // Captured, as the pointer can show a value with the keyboard anywhere, and
  // Escape then closes the value before the panel.
  mounted() {
    document.addEventListener('keydown', this.dismiss, true)
    this.go()
  },

  beforeDestroy() {
    document.removeEventListener('keydown', this.dismiss, true)
    clearTimeout(this.timer)
  },

  methods: {
    /** Shows a value by its name in the code, as it is now. */
    tell(name, el) {
      clearTimeout(this.timer)
      this.teller = el
      const { bottom, left, top } = el.getBoundingClientRect()
      const below = innerHeight - bottom - GAP - EDGE
      const above = top - GAP - EDGE
      const isBelow = below >= ROOM || below >= above
      this.shown = Object.freeze({
        kind: this.kinds.get(name),
        name,
        at: {
          // Clear of the window's right side, whichever way the panel is.
          left: Math.max(EDGE, Math.min(left, innerWidth - 348)),
          // In the window too for a name that has scrolled out of it.
          maxHeight: Math.min(isBelow ? below : above, innerHeight - 2 * EDGE),
          ...(isBelow
            ? { top: Math.max(EDGE, bottom + GAP) }
            : { bottom: Math.max(EDGE, innerHeight - top + GAP) }),
        },
      })
    },

    /** Shows one that was asked for. The keyboard goes on to it. */
    async ask(name, { currentTarget, detail }) {
      this.tell(name, currentTarget)
      // A pointer's click has a count, and one from a key has none.
      if (detail) return
      await this.$nextTick()
      if (this.$refs.now) this.$refs.now.focus({ preventScroll: true })
    },

    /** Goes from one name to another, or shows the value of this one. */
    press(event) {
      const { altKey, ctrlKey, currentTarget, key, metaKey } = event
      if (altKey || ctrlKey || metaKey) return
      const isAsked = key === 'Enter' || key === ' '
      if (!isAsked && !STEPS[key]) return
      event.preventDefault()
      if (isAsked) return currentTarget.click()
      const names = [
        ...this.$el.querySelectorAll('.druxt-example-source__value'),
      ]
      const next = names.indexOf(currentTarget) + STEPS[key]
      if (!names[next]) return
      this.current = next
      names[next].focus()
    },

    /** Puts it away. The keyboard goes back to its name, if it was in it. */
    hide() {
      const { now } = this.$refs
      const hadFocus = !!now && now.contains(document.activeElement)
      this.shown = null
      if (hadFocus) this.teller.focus({ preventScroll: true })
    },

    /** Puts it away, unless the pointer goes on to it. */
    leave() {
      clearTimeout(this.timer)
      this.timer = setTimeout(this.hide, WAIT)
    },

    /** Escape closes the value first, and then the panel. */
    dismiss(event) {
      if (event.key !== 'Escape' || !this.shown) return
      event.stopPropagation()
      this.hide()
    },

    toggle(line, list = 'folded') {
      this[list] = this[list].includes(line)
        ? this[list].filter((one) => one !== line)
        : [...this[list], line]
    },

    /** The name of the slot on a line. */
    slotOn(index) {
      const [first, ...more] = this.lines.slice(index)
      const at = first.findIndex(([, text]) => text === 'slot')
      return slotName([...first.slice(at + 1), ...more.flat()])
    },

    /** The parts in the slot on a line, or those that can be. */
    partsIn(index) {
      const name = this.slotOn(index)
      return this.rendered.filter(
        ({ slots = [] }) => !name || !slots.length || slots.includes(name)
      )
    },

    /** Whether the parts of the slot on a line are known to be in it. */
    isKnown(index) {
      const name = this.slotOn(index)
      return this.partsIn(index).every(({ slots = [] }) => slots.includes(name))
    },

    /** Whether the slot on a line has something of its own to show. */
    hasOwn(index) {
      const { end, line } = this.tagEnd(index)
      if (!end || end[1] === '/>') return false
      const [first, ...more] = this.lines.slice(line)
      const inside = [...first.slice(first.indexOf(end) + 1), ...more.flat()]
      const next = inside.find(
        ([kind, text]) => kind !== 'comment' && text.trim()
      )
      return !!next && next[1] !== '</'
    },

    /** The line that ends the tag of the slot on a line, and what ends it. */
    tagEnd(index) {
      const after = this.lines[index].findIndex(([, text]) => text === 'slot')
      for (let line = index; line < this.lines.length; line++) {
        const end = this.lines[line].find(
          ([kind, text], at) =>
            kind === 'mark' &&
            /^\/?>$/.test(text) &&
            (line > index || at > after)
        )
        if (end) return { line, end, isClosed: end[1] === '/>' }
      }
      return { line: index }
    },

    go() {
      const [line] = this.$el.getElementsByClassName('is-marked')
      if (line) this.$el.scrollTop = line.offsetTop - this.$el.clientHeight / 3
    },
  },

  render(h) {
    const link = (drawn, click, attrs) =>
      h(
        'button',
        {
          class: 'druxt-example-source__link',
          attrs: { type: 'button', ...attrs },
          on: { click },
        },
        drawn
      )
    // The slots that are open, by the line their tag ends on.
    const ends = new Map(
      this.slots.map((index) => {
        const { end, isClosed, line } = this.tagEnd(index)
        return [line, { end, index, isClosed }]
      })
    )
    const isSlot = (index) =>
      this.lines[index].some(
        ([kind, text], at, tokens) =>
          kind === 'tag' && text === 'slot' && tokens[at - 1][1] === '<'
      )
    const hasSlot = (index) => isSlot(index) && this.partsIn(index).length > 0
    // What each slot has on the page, by the line its tag ends on.
    const said = new Map()
    this.lines.forEach((tokens, index) => {
      if (!isSlot(index)) return
      const count = this.partsIn(index).length
      const { line } = this.tagEnd(index)
      // One with a text of its own shows that when it is empty.
      const isEmpty =
        !count && !this.hasOwn(index) && this.empty.includes(this.slotOn(index))
      if (count || isEmpty) said.set(line, { count, index })
    })
    // The words are the styles', as the numbers are.
    const say = ({ count, index }) => {
      // One whose name only the page knows can have any of them.
      const shows = this.isKnown(index) ? 'slotShows' : 'slotMayShow'
      const label = count
        ? this.t(count > 1 ? shows : `${shows}One`, { count })
        : this.t('slotEmpty')
      if (!count)
        return h('span', {
          class: 'druxt-example-source__empty',
          attrs: { role: 'note', 'aria-label': label, 'data-label': label },
        })
      return h('button', {
        class: 'druxt-example-source__slot',
        attrs: {
          type: 'button',
          'aria-expanded': this.slots.includes(index) ? 'true' : 'false',
          'aria-label': label,
          'data-label': label,
        },
        on: { click: () => this.toggle(index, 'slots') },
      })
    }
    // The button that opens and closes an element.
    const arrow = (isOpen, label, click) =>
      h('button', {
        class: 'druxt-example-source__fold',
        attrs: {
          type: 'button',
          'aria-expanded': isOpen ? 'true' : 'false',
          'aria-label': label,
        },
        on: { click },
      })
    const names = []
    // The name of a slot opens it too, for a pointer.
    const draw = (tokens, slot, slotLink) =>
      tokens.map(({ name, token }) => {
        const drawn = drawTokens(h, [token])
        if (token === slot) return slotLink(drawn)
        if (name) {
          // Not a button, whose text a selection of the code can leave out.
          const named = h(
            'span',
            {
              class: 'druxt-example-source__value',
              attrs: { role: 'button', tabindex: -1 },
              on: {
                click: (event) => this.ask(name, event),
                keydown: this.press,
                mouseenter: ({ currentTarget }) =>
                  this.tell(name, currentTarget),
                mouseleave: this.leave,
              },
            },
            drawn
          )
          names.push(named)
          return named
        }
        // What a package's file imports is not among the site's.
        const isKnown = this.imports.has(token) && !packageOf(this.file)
        const files = isKnown ? filesFor(token[1], this.file) : []
        if (!files.length) return drawn
        return link(drawn, () => this.$emit('follow', files))
      })
    const line = (index) => {
      let tokens = this.named[index]
      // An open slot has a tag of its own to end it.
      const { end: closing, isClosed } = ends.get(index) || {}
      if (isClosed) {
        const at = tokens.findIndex(({ token }) => token === closing)
        const before = tokens.slice(0, at)
        // A space before it goes too, and not the one that a line starts with.
        if (at > 1 && !before[at - 1].token[1].trim()) before.pop()
        tokens = [...before, { token: ['mark', '>'] }, ...tokens.slice(at + 1)]
      }
      const end = this.folds.get(index)
      const isFolded = this.folded.includes(index)
      const isOpen = this.slots.includes(index)
      const toggleSlot = () => this.toggle(index, 'slots')
      const slot =
        hasSlot(index) &&
        this.lines[index].find(
          ([kind, text]) => kind === 'tag' && text === 'slot'
        )
      const drawn = tokens.length
        ? draw(tokens, slot, (word) =>
            h(
              'span',
              {
                class: 'druxt-example-source__link',
                on: { click: toggleSlot },
              },
              word
            )
          )
        : [' ']
      const buttons = [
        end &&
          arrow(
            !isFolded,
            this.t('fold', { from: index + 1, to: end + 1 }),
            () => this.toggle(index)
          ),
        // For a pointer too, as its label is the button that opens it.
        !end &&
          hasSlot(index) &&
          h('span', {
            class: ['druxt-example-source__fold', { 'is-closed': !isOpen }],
            on: { click: toggleSlot },
          }),
      ]
      // Folded, it goes on with how it ends.
      const rest = isFolded && [
        h('small', ' … '),
        ...draw(this.named[end].filter(({ token }) => token[1].trim())),
      ]
      return h(
        'li',
        {
          key: index,
          class: { 'is-marked': index === this.marked },
          attrs: { 'data-line': index + 1 },
        },
        [buttons, drawn, said.has(index) && say(said.get(index)), rest]
      )
    }
    // What a slot has in it on this page, as elements in it. They are not in
    // the file, so they have no numbers.
    const rendered = ({ index, isClosed }) => {
      const [, indent] = /^(\s*)/.exec(
        this.lines[index].map(([, text]) => text).join('')
      )
      const row = (key, children) =>
        h('li', { key: `${index}-${key}`, class: 'is-rendered' }, children)
      const tag = (open, name) =>
        drawTokens(h, [
          ['mark', open],
          ['tag', name],
          ['mark', '>'],
        ])
      return [
        ...this.partsIn(index).map((part, at) =>
          row(at, [
            `${indent}  `,
            link(tag('<', nameOf(part)), () => this.$emit('show', part)),
            h('small', startOf(part)),
            ...tag('</', nameOf(part)),
          ])
        ),
        isClosed && row('end', [indent, ...tag('</', 'slot')]),
      ]
    }
    const value = ({ at, kind, name }) =>
      h(
        'div',
        {
          class: 'druxt-example-value',
          style: Object.fromEntries(
            Object.entries(at).map(([side, size]) => [side, `${size}px`])
          ),
          on: {
            focusout: ({ currentTarget, relatedTarget: to }) => {
              if (to && !currentTarget.contains(to)) this.shown = null
            },
            mouseenter: () => clearTimeout(this.timer),
            mouseleave: this.leave,
          },
        },
        [
          h('p', [h('code', name), h('small', this.t(KINDS[kind]))]),
          h(
            'div',
            {
              ref: 'now',
              class: 'druxt-example-json',
              attrs: { tabindex: 0, role: 'region', 'aria-label': name },
            },
            [
              h(DruxtExampleJson, {
                key: name,
                props: { value: this.now, t: this.t },
              }),
            ]
          ),
        ]
      )
    const seen = []
    for (let index = 0; index < this.lines.length; index++) {
      seen.push(line(index))
      if (ends.has(index)) seen.push(rendered(ends.get(index)))
      if (this.folded.includes(index)) index = this.folds.get(index)
    }
    // One stop for Tab, however many names there are.
    const stop = names[Math.min(this.current, names.length - 1)]
    if (stop) stop.data.attrs.tabindex = 0
    return h(
      'div',
      {
        class: 'druxt-example-source',
        // Reached by keyboard, as it scrolls.
        attrs: { tabindex: 0, role: 'region', 'aria-label': this.label },
        on: { scroll: this.hide },
      },
      [h('ol', seen), this.shown && value(this.shown)]
    )
  },
}
</script>
