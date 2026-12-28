/**
 * What a component on the page has in it: its props, its data and what it
 * works out, and where its code names them.
 */
import { highlight, VOID } from './highlight.js'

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
 * that Vue adds nothing to it, and so that it ends. A getter that an object has
 * of its own is not run, as it can do anything. Vue's are.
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
    // Without a prototype, a `__proto__` that JSON had is a field like any.
    const to = isList ? [] : Object.create(null)
    // Vue marks what it follows, and has a getter for each field of it.
    const isFollowed = Object.prototype.hasOwnProperty.call(from, '__ob__')
    for (const key of Object.keys(from)) {
      if (left-- <= 0) break
      const field = Object.getOwnPropertyDescriptor(from, key)
      if (!('value' in field) && !isFollowed) {
        to[key] = new Word('…')
        continue
      }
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

const DEPTH = new Map([...'([{'].map((mark) => [mark, 1]))
for (const mark of ')]}') DEPTH.set(mark, -1)

/** The mark that goes with the one at a place, after it or before it. */
const pairOf = (tokens, from, by = 1) => {
  let depth = 0
  let at = from
  for (; tokens[at]; at += by) {
    depth += DEPTH.get(tokens[at][1]) || 0
    if (!depth) break
  }
  return at
}

/** Where what a function gives back ends, or its braces do. */
const endOf = (tokens, from) => {
  if ((tokens[from] || [])[1] === '{') return pairOf(tokens, from)
  let depth = 0
  let at = from
  for (; at < tokens.length; at++) {
    const [, text] = tokens[at]
    if (!depth && /^[,;]$/.test(text)) break
    depth += DEPTH.get(text) || 0
    if (depth < 0) break
  }
  return at
}

/**
 * The names a pattern gives: `name`, for `{ title: name = other }`. A key that
 * is worked out, as in `{ [title]: name }`, reads its names and gives none.
 */
const givenBy = (tokens) => {
  const given = []
  const open = []
  // Where the key ends that this passes over.
  let key = -1
  let depth = 0
  // How deep the default is that this passes over.
  let past = null
  for (const [at, [kind, text]] of tokens.entries()) {
    if (at <= key) continue
    const isKey = text === '[' && open[open.length - 1] === '{'
    if (isKey && /^[{,]$/.test(tokens[at - 1][1])) {
      key = pairOf(tokens, at)
      continue
    }
    const by = DEPTH.get(text) || 0
    if (by > 0) open.push(text)
    if (by < 0) open.pop()
    if (depth + Math.min(by, 0) < past || (depth === past && text === ',')) {
      past = null
    }
    depth += by
    if (text === '=' && past === null) past = depth
    if (past === null && !kind && isName(text)) given.push(text)
  }
  return given
}

/** The functions in an expression, each with the names that it gives. */
const functionsIn = (tokens) =>
  tokens.flatMap(([, text], at) => {
    let [from, body] = [at, at]
    if (text === '=' && (tokens[at + 1] || [])[1] === '>') {
      from = at - 1
      if ((tokens[from] || [])[1] === ')') from = pairOf(tokens, from, -1)
      body = at + 2
    } else if (text === 'function') {
      while (tokens[from] && tokens[from][1] !== '(') from++
      at = pairOf(tokens, from)
      body = at + 1
    } else return []
    const names = givenBy(tokens.slice(Math.max(0, from), at))
    return [{ from, names, to: endOf(tokens, body) }]
  })

/**
 * Names the values in an expression.
 *
 * @param {{ code: string[], piece: object }[]} expression - Its tokens, each
 *   with the piece of the line that has the name.
 * @param {Function} isValue - Whether a name is one.
 */
const nameIn = (expression, isValue) => {
  const tokens = expression.map(({ code }) => code)
  const functions = functionsIn(tokens)
  expression.forEach(({ code: [kind, text], piece }, at) => {
    if (kind || !isName(text) || !isValue(text)) return
    const [one, two, three] = [3, 2, 1].map((by) => (tokens[at - by] || [])[1])
    // `item.title` is not the component's `title`, and `...title` is.
    if (three === '.' && !(one === '.' && two === '.')) return
    const isGiven = functions.some(
      ({ from, names, to }) => at >= from && at < to && names.includes(text)
    )
    if (!isGiven) piece.name = text
  })
}

/** Whether an attribute has a value that is code. */
const isRead = ({ expression }) => !!expression
const isCode = ({ code: [kind, text] }) => kind !== 'comment' && !!text.trim()

/**
 * Follows a template, to say which of its names are the component's. An
 * element can give names of its own to what is in it, as `v-for` does.
 */
const createTemplate = (names) => {
  const open = [{ given: [] }]
  const top = () => open[open.length - 1]
  const name = (expression, given) =>
    nameIn(expression, (one) => names.includes(one) && !given.includes(one))
  return {
    inside: () => top().tag,
    words: (expression) => name(expression, top().given),
    close(tag) {
      const at = open.map((one) => one.tag).lastIndexOf(tag)
      // One that was never closed goes with the one around it.
      if (at > 0) open.splice(at)
    },
    /** Reads a tag's attributes, once it has them all. */
    start(tag, attributes, isClosed) {
      const { given: around } = top()
      const here = [...around]
      const within = []
      const rest = []
      for (const { attribute, expression } of attributes) {
        const tokens = expression.map(({ code }) => code)
        if (attribute === 'v-for') {
          const at = tokens.findIndex(([, text]) => /^(?:in|of)$/.test(text))
          here.push(...givenBy(tokens.slice(0, at)))
          name(expression.slice(at + 1), around)
        } else if (/^(?:#|v-slot|slot-scope$)/.test(attribute)) {
          const given = givenBy(tokens)
          // The older way gives them to its own element too.
          ;(attribute === 'slot-scope' ? here : within).push(...given)
          name(expression, [...around, ...given])
        } else rest.push(expression)
      }
      rest.forEach((expression) => name(expression, here))
      if (!isClosed && !VOID.test(tag)) {
        open.push({ given: [...here, ...within], tag })
      }
    },
  }
}

// The words that go between two others in one statement, or before one.
const JOINS =
  /^(?:async|await|class|delete|extends|function|in|instanceof|new|return|typeof|void|yield)$/
/** Whether a word starts a statement, where the one before it has no `;`. */
const isNext = (last, text) =>
  isName(text) &&
  /[\w$)\]}'"`]$/.test(last) &&
  !JOINS.test(last) &&
  !/^(?:in|instanceof)$/.test(text)

/** Follows a script, to say which of its names are the component's. */
const createScript = (isValue) => {
  // The braces that are open. A component's own has `isRoot`, one in it the
  // `group` it is for, and a function's `isBody`.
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
    // What a `return` gives back ends with its statement.
    if (top === around && around && (text === ';' || isNext(last, text))) {
      around.isReturned = false
    }
    if (kind === 'mark') {
      if (text === '{') {
        const isRoot =
          last === 'default' || (last === '(' && other === 'extend')
        const isBody = last === ')' || last === '>'
        let group = ''
        if (around && around.isRoot) group = around.key
        // Of the objects in `data()`, the one it returns has the data.
        else if (around && around.isBody) {
          group = around.isReturned && !isBody ? around.group : ''
        } else if (around && !around.key) group = around.group
        // `links: ({ items }) =>`, which takes them from the component.
        else if (around && around.group === 'computed') {
          group = last === '(' && other === ':' ? 'computed' : ''
        }
        open.push({ mark: text, isBody, isRoot, group, key: '' })
      } else if (/[([]/.test(text)) open.push({ mark: text })
      else if (/[)\]}]/.test(text)) open.pop()
      return { token }
    }
    if (text === 'return' && around) around.isReturned = true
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
      !top.isBody &&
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
  const template = createTemplate(names)
  const script = createScript((name) => names.includes(name))
  // The tag that is being read, and what is in `{{ }}`.
  let tag = null
  let words = []
  let depth = 0
  /** Takes a tag's token, and names what is in it at its end. */
  const inTag = (token) => {
    const [kind, text] = token
    const { attributes, isClosing } = tag
    if (kind === 'tag') tag.name = text
    if (kind === 'attribute') attributes.push({ attribute: text })
    if (kind === 'mark' && /^\/?>$/.test(text)) {
      if (isClosing) template.close(tag.name)
      else template.start(tag.name, attributes.filter(isRead), text === '/>')
      tag = null
    }
    const last = attributes[attributes.length - 1]
    if (kind !== 'string' || !last) return [{ token }]
    if (!/^(?:[:@#]|v-|slot-scope$)/.test(last.attribute)) return [{ token }]
    const quote = isRead(last) ? '' : text[0]
    last.expression = last.expression || []
    // It is a string in the file, and keeps that colour.
    const pieces = highlight(text.slice(quote.length), 'expression.js').map(
      (code) => ({ code, piece: { token: ['string', code[1]] } })
    )
    last.expression.push(...pieces.filter(isCode))
    return [{ token: ['string', quote] }, ...pieces.map(({ piece }) => piece)]
  }
  return lines.map((tokens) =>
    tokens.flatMap((token, index) => {
      const [kind, text] = token
      const [next] = tokens[index + 1] || []
      if (kind === 'mark' && /^<\/?$/.test(text) && next === 'tag') {
        tag = { attributes: [], isClosing: text === '</' }
        return [{ token }]
      }
      if (tag) return inTag(token)
      if (template.inside() === 'script') return [script(token)]
      if (template.inside() === 'style') return [{ token }]
      const piece = { token }
      if (kind === 'mark' && text === '}' && --depth === 1) {
        template.words(words.filter(isCode))
        words = []
      }
      if (depth > 1) words.push({ code: token, piece })
      if (kind === 'mark' && text === '{') depth++
      return [piece]
    })
  )
}
