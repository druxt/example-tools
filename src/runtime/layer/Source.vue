<script>
import { foldsOf, highlightLines, lineOf } from '../highlight.js'
import { filesFor, importsOf } from '../imports.js'
import { drawTokens } from '../tokens.js'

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
 * example's files goes to it. A slot opens to what it renders.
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
    /** Gives one of the tools' words. */
    t: { type: Function, required: true },
  },

  // The first line of each element that is folded.
  // And of the slots that are open.
  data: () => ({ folded: [], slots: [] }),

  computed: {
    lines: ({ file, source }) =>
      Object.freeze(highlightLines(source.replace(/\n$/, ''), file)),
    folds: ({ lines }) => foldsOf(lines),
    imports: ({ lines }) => importsOf(lines),
    marked: ({ line, lines }) => lineOf(lines, line),
  },

  watch: {
    source() {
      this.folded = []
      this.slots = []
    },
    marked() {
      this.$nextTick(this.go)
    },
  },

  mounted() {
    this.go()
  },

  methods: {
    toggle(line, list = 'folded') {
      this[list] = this[list].includes(line)
        ? this[list].filter((one) => one !== line)
        : [...this[list], line]
    },

    /** The parts in the slot on a line, or those that can be. */
    partsIn(index) {
      const [first, ...more] = this.lines.slice(index)
      const at = first.findIndex(([, text]) => text === 'slot')
      const name = slotName([...first.slice(at + 1), ...more.flat()])
      return this.rendered.filter(
        ({ slots = [] }) => !name || !slots.length || slots.includes(name)
      )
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
    const hasSlot = (index) =>
      this.lines[index].some(
        ([kind, text], at, tokens) =>
          kind === 'tag' && text === 'slot' && tokens[at - 1][1] === '<'
      ) && this.partsIn(index).length > 0
    // The button that opens and closes an element, or what a slot renders.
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
    // The name of a slot whose element folds, which has the arrow.
    const draw = (tokens, slot, slotLink) =>
      tokens.map((token) => {
        const drawn = drawTokens(h, [token])
        if (token === slot) return slotLink(drawn)
        const files = this.imports.has(token)
          ? filesFor(token[1], this.file)
          : []
        if (!files.length) return drawn
        return link(drawn, () => this.$emit('follow', files))
      })
    const line = (index) => {
      let tokens = this.lines[index]
      // An open slot has a tag of its own to end it.
      const { end: closing, isClosed } = ends.get(index) || {}
      if (isClosed) {
        const at = tokens.indexOf(closing)
        const before = tokens.slice(0, at)
        // A space before it goes too, and not the one that a line starts with.
        if (at > 1 && !before[at - 1][1].trim()) before.pop()
        tokens = [...before, ['mark', '>'], ...tokens.slice(at + 1)]
      }
      const end = this.folds.get(index)
      const isFolded = this.folded.includes(index)
      const isOpen = this.slots.includes(index)
      const toggleSlot = () => this.toggle(index, 'slots')
      const slot =
        end &&
        hasSlot(index) &&
        tokens.find(([kind, text]) => kind === 'tag' && text === 'slot')
      const drawn = tokens.length
        ? draw(tokens, slot, (name) =>
            link(name, toggleSlot, {
              'aria-expanded': isOpen ? 'true' : 'false',
              'aria-label': this.t('inSlot'),
            })
          )
        : [' ']
      const buttons = [
        end &&
          arrow(
            !isFolded,
            this.t('fold', { from: index + 1, to: end + 1 }),
            () => this.toggle(index)
          ),
        // One with a text of its own for when it is empty folds there, and
        // its name opens it.
        !end && hasSlot(index) && arrow(isOpen, this.t('inSlot'), toggleSlot),
      ]
      // Folded, it goes on with how it ends.
      const rest = isFolded && [
        h('small', ' … '),
        ...draw(this.lines[end].filter(([, text]) => text.trim())),
      ]
      return h(
        'li',
        {
          key: index,
          class: { 'is-marked': index === this.marked },
          attrs: { 'data-line': index + 1 },
        },
        [buttons, drawn, rest]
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
    const seen = []
    for (let index = 0; index < this.lines.length; index++) {
      seen.push(line(index))
      if (ends.has(index)) seen.push(rendered(ends.get(index)))
      if (this.folded.includes(index)) index = this.folds.get(index)
    }
    return h(
      'div',
      {
        class: 'druxt-example-source',
        // Reached by keyboard, as it scrolls.
        attrs: { tabindex: 0, role: 'region', 'aria-label': this.label },
      },
      [h('ol', seen)]
    )
  },
}
</script>
