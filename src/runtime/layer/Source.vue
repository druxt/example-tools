<script>
import { foldsOf, highlightLines } from '../highlight.js'
import { drawTokens } from '../tokens.js'

/**
 * A file's text, with its lines numbered and its code in colour. The numbers
 * are the styles', so a selection of the text has none of them. An element that
 * goes on over more lines than one folds.
 */
export default {
  name: 'DruxtExampleSource',

  props: {
    source: { type: String, required: true },
    file: { type: String, required: true },
    /** A line to go to and mark: the first that has this in it. */
    line: { type: String, default: '' },
    label: { type: String, required: true },
    /** Gives one of the tools' words. */
    t: { type: Function, required: true },
  },

  // The first line of each element that is folded.
  data: () => ({ folded: [] }),

  computed: {
    lines: ({ file, source }) =>
      Object.freeze(highlightLines(source.replace(/\n$/, ''), file)),
    folds: ({ lines }) => foldsOf(lines),
    marked: ({ line, source }) =>
      line ? source.split('\n').findIndex((one) => one.includes(line)) : -1,
  },

  watch: {
    source() {
      this.folded = []
    },
    marked() {
      this.$nextTick(this.go)
    },
  },

  mounted() {
    this.go()
  },

  methods: {
    toggle(line) {
      this.folded = this.folded.includes(line)
        ? this.folded.filter((one) => one !== line)
        : [...this.folded, line]
    },

    go() {
      const [line] = this.$el.getElementsByClassName('is-marked')
      if (line) this.$el.scrollTop = line.offsetTop - this.$el.clientHeight / 3
    },
  },

  render(h) {
    const line = (index) => {
      const tokens = this.lines[index]
      const end = this.folds.get(index)
      const isFolded = this.folded.includes(index)
      const drawn = tokens.length ? drawTokens(h, tokens) : [' ']
      const button =
        end &&
        h('button', {
          class: 'druxt-example-source__fold',
          attrs: {
            type: 'button',
            'aria-expanded': isFolded ? 'false' : 'true',
            'aria-label': this.t('fold', { from: index + 1, to: end + 1 }),
          },
          on: { click: () => this.toggle(index) },
        })
      // Folded, it goes on with how it ends.
      const rest = isFolded && [
        h('small', ' … '),
        ...drawTokens(
          h,
          this.lines[end].filter(([, text]) => text.trim())
        ),
      ]
      return h(
        'li',
        {
          key: index,
          class: { 'is-marked': index === this.marked },
          attrs: { 'data-line': index + 1 },
        },
        [button, drawn, rest]
      )
    }
    const seen = []
    for (let index = 0; index < this.lines.length; index++) {
      seen.push(line(index))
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
