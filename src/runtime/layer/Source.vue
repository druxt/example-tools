<script>
import { highlightLines } from '../highlight.js'
import { drawTokens } from '../tokens.js'

/**
 * A file's text, with its lines numbered and its code in colour. The numbers
 * are the styles', so a selection of the text has none of them.
 */
export default {
  name: 'DruxtExampleSource',

  props: {
    source: { type: String, required: true },
    file: { type: String, required: true },
    /** A line to go to and mark: the first that has this in it. */
    line: { type: String, default: '' },
    label: { type: String, required: true },
  },

  computed: {
    lines: ({ file, source }) =>
      Object.freeze(highlightLines(source.replace(/\n$/, ''), file)),
    marked: ({ line, source }) =>
      line ? source.split('\n').findIndex((one) => one.includes(line)) : -1,
  },

  watch: {
    marked() {
      this.$nextTick(this.go)
    },
  },

  mounted() {
    this.go()
  },

  methods: {
    go() {
      const [line] = this.$el.getElementsByClassName('is-marked')
      if (line) this.$el.scrollTop = line.offsetTop - this.$el.clientHeight / 3
    },
  },

  render(h) {
    return h(
      'div',
      {
        class: 'druxt-example-source',
        // Reached by keyboard, as it scrolls.
        attrs: { tabindex: 0, role: 'region', 'aria-label': this.label },
      },
      [
        h(
          'ol',
          this.lines.map((tokens, index) =>
            h(
              'li',
              { key: index, class: { 'is-marked': index === this.marked } },
              tokens.length ? drawTokens(h, tokens) : ' '
            )
          )
        ),
      ]
    )
  },
}
</script>
