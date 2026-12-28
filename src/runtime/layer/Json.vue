<script>
import { Word } from '../values.js'

// How much of a long text a line of the tree has.
const LONG = 88
// What is open to start with: the first thing Drupal sent, and its fields.
const OPEN = /^(?:\.(?:data|errors)(?:\.0)?(?:\.attributes)?)?$/

/**
 * A JSON value as a tree that folds. What is folded is not drawn until it is
 * opened, so a long answer costs what is seen of it.
 */
const DruxtExampleJson = {
  name: 'DruxtExampleJson',

  props: {
    // String is first, as Vue has '' as true for one that Boolean is.
    value: { type: [String, Array, Boolean, Number, Object], default: null },
    /** Its key, in an object. */
    name: { type: String, default: null },
    /** Where it is, from the root, as `.data.0`. */
    path: { type: String, default: '' },
    /** Whether nothing comes after it. */
    last: { type: Boolean, default: true },
    /** Gives one of the tools' words. */
    t: { type: Function, required: true },
  },

  data: ({ path }) => ({ open: OPEN.test(path) }),

  render(h) {
    const { last, name, path, t, value } = this
    const span = (kind, text) =>
      h('span', { class: `druxt-example-code--${kind}` }, text)
    const key =
      name === null
        ? []
        : [span('tag', JSON.stringify(name)), span('mark', ': ')]
    const comma = last ? null : span('mark', ',')
    const line = (...content) =>
      h('div', { class: 'druxt-example-json__line' }, content)

    if (value instanceof Word) {
      return line(...key, span('keyword', value.text), comma)
    }
    if (value === null || typeof value !== 'object') {
      const long = typeof value === 'string' && value.length > LONG
      const kind = { number: 'number', string: 'string' }[typeof value]
      return line(
        ...key,
        span(
          kind || 'keyword',
          JSON.stringify(long ? `${value.slice(0, LONG)}…` : value)
        ),
        long && h('small', ` ${t('characters', { count: value.length })}`),
        comma
      )
    }

    const isList = Array.isArray(value)
    const [start, end] = isList ? '[]' : '{}'
    const entries = Object.entries(value)
    if (!entries.length) return line(...key, span('mark', start + end), comma)
    const count = entries.length
    const unit = `${isList ? 'item' : 'field'}${count === 1 ? '' : 's'}`
    return h(
      'details',
      {
        class: 'druxt-example-json__part',
        attrs: { open: this.open },
        on: { toggle: ({ target }) => (this.open = target.open) },
      },
      [
        h('summary', [
          ...key,
          span('mark', start),
          this.open ? null : h('small', ` ${t(unit, { count })}`),
        ]),
        ...(this.open
          ? [
              h(
                'div',
                { class: 'druxt-example-json__within' },
                entries.map(([one, inner], index) =>
                  h(DruxtExampleJson, {
                    key: one,
                    props: {
                      value: inner,
                      name: isList ? null : one,
                      path: `${path}.${one}`,
                      last: index === count - 1,
                      t,
                    },
                  })
                )
              ),
              line(span('mark', end), comma),
            ]
          : []),
      ]
    )
  },
}

export default DruxtExampleJson
</script>
