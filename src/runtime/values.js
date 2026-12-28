/**
 * What a component on the page has in it: its props, its data and what it
 * works out, and where its code names them.
 */
import { highlight } from './highlight.js'

/** Something JSON has no way to write, as the words to show for it. */
export class Word {
  constructor(text) {
    this.text = text
  }
}

// How far into a value to go. Drupal's own answers are some levels deep, and
// a component can have the whole site in one of its props.
const DEEP = 8
const MOST = 4000

/**
 * A copy of a value as it is now, that can be drawn as JSON. It is a copy so
 * that Vue follows nothing in it, and so that it ends.
 *
 * @param {*} value - Anything a component has.
 * @returns {*} JSON, with a `Word` for each thing that JSON has no way to write.
 */
export const plain = (value) => {
  let left = MOST
  const copy = (from, within) => {
    if (from === null || /^(?:boolean|string)$/.test(typeof from)) return from
    if (Number.isFinite(from)) return from
    if (typeof from === 'function') return new Word(`${from.name || ''}()`)
    if (typeof from !== 'object') return new Word(String(from))
    const isList = Array.isArray(from)
    const above = Object.getPrototypeOf(from)
    if (!isList && above && Object.getPrototypeOf(above)) {
      if (from instanceof Date) return new Word(String(from))
      return new Word((from.constructor || {}).name || 'Object')
    }
    if (within.includes(from) || within.length > DEEP || left <= 0) {
      return new Word('…')
    }
    const to = isList ? [] : {}
    for (const key of Object.keys(from)) {
      if (left-- <= 0) break
      try {
        to[key] = copy(from[key], [...within, from])
      } catch (e) {
        to[key] = new Word('…')
      }
    }
    return to
  }
  return Object.freeze(copy(value, []))
}

/** The names a component has, by what they are, in the order to show them. */
const namesOf = (vm) => ({
  props: vm.$props,
  attrs: vm.$attrs,
  data: vm.$data,
  computed: vm.$options.computed,
})

/**
 * What a component has, by kind.
 *
 * @param {object} vm - The component.
 * @returns {{ kind: string, names: string[] }[]} The kinds it has any of.
 */
export const kindsOf = (vm) =>
  Object.entries(namesOf(vm))
    .map(([kind, from]) => ({
      kind,
      // Vue and its plugins start their own with these.
      names: Object.keys(from || {}).filter((name) => !/^[$_]/.test(name)),
    }))
    .filter(({ names }) => names.length)

/** One value of a component, as it is now. */
export const valueOf = (vm, kind, name) => {
  try {
    return plain((kind === 'attrs' ? vm.$attrs : vm)[name])
  } catch (e) {
    // One that nothing on the page uses can need what is not there.
    return new Word('…')
  }
}

const isName = (text) => /^[A-Za-z_$][\w$]*$/.test(text)
const same = (tokens) => tokens.map((token) => ({ token }))

/**
 * Takes a line's expression apart, with the name of each value in it.
 *
 * @param {string[][]} tokens - Script.
 * @param {Function} isValue - Whether a name is one.
 * @param {string[]} before - What came last, which this adds to.
 */
const inExpression = (tokens, isValue, before) =>
  tokens.map((token) => {
    const [kind, text] = token
    const [one, two, three] = before.slice(-3)
    // `item.title` is not the component's `title`, and `...title` is.
    const isWithin = three === '.' && !(one === '.' && two === '.')
    const isIt = !kind && isName(text) && !isWithin && isValue(text)
    if (text.trim()) before.push(text)
    return isIt ? { token, name: text } : { token }
  })

/** The names that a template gives to things of its own, as in `v-for`. */
const ownNames = (lines) => {
  const own = new Set()
  let attribute = ''
  for (const [kind, text] of lines.flat()) {
    if (kind === 'attribute') attribute = text
    if (kind !== 'string') continue
    const given = /^v-for$/.test(attribute)
      ? text.split(/\s(?:in|of)\s/)[0]
      : /^(?:#|v-slot|slot-scope$)/.test(attribute) && text
    for (const name of (given || '').match(/[\w$]+/g) || []) own.add(name)
  }
  return own
}

/** Follows a script, to say which of its names are the component's. */
const createScript = (isValue) => {
  // The braces that are open. A component's own has `isRoot`, and one in it
  // the `group` it is for.
  const open = []
  const before = []
  const brace = () => open.filter(({ mark }) => mark === '{').pop()
  return (token) => {
    const [kind, text] = token
    const [other, last] = [before[before.length - 2], before[before.length - 1]]
    if (!text.trim() || kind === 'comment') return { token }
    before.push(text)
    const top = open[open.length - 1]
    const around = brace()
    if (kind === 'mark') {
      if (text === '{') {
        const isRoot =
          last === 'default' || (last === '(' && other === 'extend')
        let group = ''
        if (around && around.isRoot) group = around.key
        else if (around && !around.key) group = around.group
        // `links: ({ items }) =>`, which takes them from the component.
        else if (around && around.group === 'computed') {
          group = last === '(' && other === ':' ? 'computed' : ''
        }
        open.push({ mark: text, isRoot, group, key: '' })
      } else if (/[([]/.test(text)) open.push({ mark: text })
      else if (/[)\]}]/.test(text)) open.pop()
      return { token }
    }
    const name = kind === 'string' ? text.slice(1, -1) : text
    if (last === '.' && other === 'this') {
      return isValue(name) ? { token, name } : { token }
    }
    // `props: ['title']`
    const isListed =
      kind === 'string' &&
      !!top &&
      top.mark === '[' &&
      around &&
      around.isRoot &&
      around.key === 'props'
    const isMember =
      kind !== 'keyword' &&
      isName(text) &&
      !!top &&
      top.mark === '{' &&
      /^[{,]$/.test(last)
    if (isMember) top.key = text
    const isOwn =
      isListed ||
      (isMember && /^(?:props|data|computed)$/.test(top.group || ''))
    return isOwn && isValue(name) ? { token, name } : { token }
  }
}

/**
 * Where the code of a Vue file names what its component has.
 *
 * @param {string[][][]} lines - From `highlightLines`.
 * @param {string[]} names - What the component has.
 * @returns {{ token: string[], name?: string }[][]} Each line's tokens, with
 *   the name on each that is one. An attribute's expression is in pieces.
 */
export const namedLines = (lines, names) => {
  if (!names.length) return lines.map(same)
  const own = ownNames(lines)
  const inTemplate = (name) => names.includes(name) && !own.has(name)
  const script = createScript((name) => names.includes(name))
  let tag = ''
  let isInTag = false
  let attribute = ''
  let depth = 0
  let before = []
  return lines.map((tokens) =>
    tokens.flatMap((token, index) => {
      const [kind, text] = token
      const [next, following] = tokens[index + 1] || []
      if (kind === 'mark' && /^<\/?$/.test(text) && next === 'tag') {
        isInTag = true
        tag = text === '<' ? following : ''
        attribute = ''
        return [{ token }]
      }
      if (isInTag) {
        if (kind === 'mark' && /^\/?>$/.test(text)) isInTag = false
        if (kind === 'attribute') {
          attribute = text
          before = []
        }
        if (kind !== 'string' || !/^(?:[:@#]|v-)/.test(attribute)) {
          return [{ token }]
        }
        const quote = /^["']/.test(text) && !before.length ? text[0] : ''
        const code = highlight(text.slice(quote.length), 'expression.js')
        if (quote) before.push(quote)
        // It is a string in the file, and keeps that colour.
        return [
          { token: ['string', quote] },
          ...inExpression(code, inTemplate, before).map(({ name, token }) => ({
            token: ['string', token[1]],
            name,
          })),
        ]
      }
      if (tag === 'script') return [script(token)]
      if (tag === 'style') return [{ token }]
      if (kind === 'mark' && text === '{' && !depth) before = []
      if (kind === 'mark' && text === '{') depth++
      if (kind === 'mark' && text === '}') depth--
      return depth > 1 ? inExpression([token], inTemplate, before) : [{ token }]
    })
  )
}
