/**
 * Colours code, for reading: Vue, HTML, JavaScript, JSON and CSS. It knows a
 * comment from a string and a tag from an attribute, and no more than that.
 * It gives tokens and never markup, so a file's text stays text.
 *
 * A token is a pair: its kind and its text. The kinds are `comment`, `tag`,
 * `attribute`, `string`, `number`, `keyword` and `mark`, or '' for the rest.
 */
const KEYWORDS = new Set(
  (
    'as async await break case catch class const continue default delete do ' +
    'else export extends false finally for from function if import in ' +
    'instanceof let new null of return static super switch this throw true ' +
    'try typeof undefined var void while yield'
  ).split(' ')
)

const COMMENT = /\/\/[^\n]*|\/\*[\s\S]*?(?:\*\/|$)/y
const STRING =
  /'(?:\\[\s\S]|[^'\\\n])*'?|"(?:\\[\s\S]|[^"\\\n])*"?|`(?:\\[\s\S]|[^`\\])*`?/y
const REGEXP = /\/(?:\\.|\[(?:\\.|[^\]\\\n])*\]|[^/\\\n[])+\/[a-z]*/y
const NUMBER = /\d[\w.]*/y
const NAME = /[\w$]+/y
const SPACE = /\s+/y
const KEY = /\s*:/y

/** What a sticky pattern has at a place in the text, or nothing. */
const at = (pattern, text, index) => {
  pattern.lastIndex = index
  return (pattern.exec(text) || [''])[0]
}

/** Goes through a text with a reader that says what comes next. */
const read = (text, next) => {
  const tokens = []
  for (let index = 0; index < text.length; ) {
    const [kind, found] = next(index)
    tokens.push([kind, found])
    index += found.length
  }
  return tokens
}

const script = (text, json = false) => {
  // What came last, to tell a regular expression from a division.
  let last = ''
  return read(text, (index) => {
    const space = at(SPACE, text, index)
    if (space) return ['', space]
    const comment = at(COMMENT, text, index)
    if (comment) return ['comment', comment]
    const before = last
    let token
    const string = at(STRING, text, index)
    const name = at(NAME, text, index)
    if (string) {
      const isKey = json && at(KEY, text, index + string.length)
      token = [isKey ? 'tag' : 'string', string]
    } else if (/^\d/.test(name)) {
      token = ['number', at(NUMBER, text, index)]
    } else if (name) {
      const isKey = before !== '?' && at(KEY, text, index + name.length)
      const kind = KEYWORDS.has(name) ? 'keyword' : isKey ? 'tag' : ''
      token = [kind, name]
    } else {
      const expression =
        !/[\w$)\]'"`]$/.test(before) || KEYWORDS.has(before)
          ? at(REGEXP, text, index)
          : ''
      token = expression ? ['string', expression] : ['mark', text[index]]
    }
    last = token[1]
    return token
  })
}

const CSS_NAME = /\d*\.?\d+[a-z%]*|[@#.]?-{0,2}[\w%-]+/y

// Sass has comments of one line too.
const styles = (text, lines = false) => {
  let depth = 0
  return read(text, (index) => {
    const space = at(SPACE, text, index)
    if (space) return ['', space]
    const comment =
      text[index + 1] === '*' || lines ? at(COMMENT, text, index) : ''
    if (comment) return ['comment', comment]
    const string = at(STRING, text, index)
    if (string) return ['string', string]
    const name = at(CSS_NAME, text, index)
    if (!name) {
      if (text[index] === '{') depth++
      if (text[index] === '}') depth--
      return ['mark', text[index]]
    }
    if (name[0] === '@') return ['keyword', name]
    if (/^(?:[\d.]|#[\da-f]{3,8}$)/i.test(name) && depth)
      return ['number', name]
    if (!depth) return ['tag', name]
    return [at(KEY, text, index + name.length) ? 'attribute' : '', name]
  })
}

const TAG = /<\/?[A-Za-z][\w.:-]*/y
const TAG_END = /\/?>/y
const ATTRIBUTE = /[^\s=>"'/]+/y
const VALUE = /"[^"]*"?|'[^']*'?/y
const HTML_COMMENT = /<!--[\s\S]*?(?:-->|$)/y
const WORDS = /\{\{[\s\S]*?(?:\}\}|$)|(?:[^<{]|\{(?!\{))+/y

const markup = (text, inTag = false) => {
  const tokens = []
  let within = inTag ? 'tag' : ''
  let index = 0
  const add = (kind, found) => {
    tokens.push([kind, found])
    index += found.length
  }
  while (index < text.length) {
    if (within) {
      const end = at(TAG_END, text, index)
      const space = at(SPACE, text, index)
      const value = at(VALUE, text, index)
      const name = at(ATTRIBUTE, text, index)
      if (space) add('', space)
      else if (value) add('string', value)
      else if (name) add('attribute', name)
      else if (!end) add('mark', text[index])
      else {
        add('mark', end)
        // The rest of a script or a style is code of its own.
        const isOpen = end === '>'
        const code =
          (isOpen && within === 'script' && script) ||
          (isOpen && within === 'style' && styles)
        const close = text.indexOf(`</${within}`, index)
        if (code) {
          const inner = text.slice(index, close < 0 ? text.length : close)
          for (const token of code(inner)) add(...token)
        }
        within = ''
      }
      continue
    }
    const comment = at(HTML_COMMENT, text, index)
    const tag = at(TAG, text, index)
    if (comment) add('comment', comment)
    else if (tag) {
      const [, open, name] = tag.match(/^(<\/?)(.*)$/)
      add('mark', open)
      add('tag', name)
      within = open === '<' ? name : 'tag'
    } else {
      const words = at(WORDS, text, index) || text[index]
      if (words.startsWith('{{')) script(words).forEach((one) => add(...one))
      else add('', words)
    }
  }
  return tokens
}

/**
 * A text's tokens.
 *
 * @param {string} text - The code.
 * @param {string} [file] - The file it is from, which says what it is. A line
 *   out of a Vue file can be a tag, an attribute or script.
 * @returns {string[][]} The tokens, which joined are the text again.
 */
export const highlight = (text, file = '') => {
  const type = file.split('.').pop()
  if (/^(?:css|less|sass|scss)$/.test(type)) return styles(text, type !== 'css')
  if (type === 'json') return script(text, true)
  if (/^\s*</.test(text) && !/^(?:js|mjs|ts)$/.test(type)) return markup(text)
  if (type === 'vue' && /^\s*[:@#]?[\w-]+="/.test(text)) {
    return markup(text, true)
  }
  return script(text)
}

/** The same tokens, a list for each line. */
export const highlightLines = (text, file) => {
  const lines = [[]]
  for (const [kind, found] of highlight(text, file)) {
    found.split('\n').forEach((part, index) => {
      if (index) lines.push([])
      if (part) lines[lines.length - 1].push([kind, part])
    })
  }
  return lines
}

/**
 * The line that has a text in it: the first in the code itself, or else in a
 * comment, which can have the same line to explain it.
 *
 * @param {string[][][]} lines - From `highlightLines`.
 * @param {string} text - What to look for, which is on one line.
 * @returns {number} Its index, or -1.
 */
export const lineOf = (lines, text) => {
  if (!text) return -1
  const has = (tokens) =>
    tokens
      .map(([, found]) => found)
      .join('')
      .includes(text)
  // A comment's own words can't match, and the code around it stays apart.
  const code = (tokens) =>
    tokens.map(([kind, found]) => [kind, kind === 'comment' ? '\n' : found])
  const inCode = lines.findIndex((one) => has(code(one)))
  return inCode < 0 ? lines.findIndex(has) : inCode
}

/** The elements that have no closing tag. */
export const VOID =
  /^(?:area|base|br|col|embed|hr|img|input|link|meta|source|track|wbr)$/

/**
 * Which lines of markup fold: each that starts an element, with the line that
 * ends it. Of two that start on one line, it is the longer.
 *
 * @param {string[][][]} lines - From `highlightLines`.
 * @returns {Map<number, number>} The last line of each, by its first.
 */
export const foldsOf = (lines) => {
  const folds = new Map()
  const open = []
  let inTag = false
  lines.forEach((tokens, line) =>
    tokens.forEach(([kind, text], index) => {
      const [next, name] = tokens[index + 1] || []
      if (kind !== 'mark') return
      if (inTag && /^\/?>$/.test(text)) {
        inTag = false
        const { name: opened } = open[open.length - 1]
        if (text === '/>' || VOID.test(opened)) open.pop()
      } else if (text === '<' && next === 'tag') {
        inTag = true
        open.push({ line, name })
      } else if (text === '</') {
        const at = open.map((one) => one.name).lastIndexOf(name)
        if (at < 0) return
        // One that was never closed goes with the one around it.
        const [{ line: first }] = open.splice(at)
        if (line > first) folds.set(first, line)
      }
    })
  )
  return folds
}
