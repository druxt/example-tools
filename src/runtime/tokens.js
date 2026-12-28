import { highlight } from './highlight.js'

/** Draws tokens as text in their colours. */
export const drawTokens = (h, tokens) =>
  tokens.map(([kind, text]) =>
    kind ? h('span', { class: `druxt-example-code--${kind}` }, text) : text
  )

/** A line or two of code, in its colours. */
export default {
  functional: true,
  props: {
    text: { type: String, required: true },
    file: { type: String, default: '' },
  },
  render: (h, { props }) =>
    h('code', drawTokens(h, highlight(props.text, props.file))),
}
