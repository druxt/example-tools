// As webpack looks for one with no ending, in a Nuxt 2 application.
const ENDINGS = ['.mjs', '.js', '.json', '.vue', '.ts']
const ENDS = /\.(?:css|js|json|less|mjs|sass|scss|ts|vue)$/

/**
 * The tokens that name a file or a package to import, in any of a file's
 * lines.
 *
 * @param {string[][][]} lines - From `highlightLines`.
 * @returns {Set<string[]>} Those tokens themselves.
 */
export const importsOf = (lines) => {
  const found = new Set()
  let last = ''
  let before = ''
  for (const token of lines.flat()) {
    const [kind, text] = token
    if (kind === 'comment' || !text.trim()) continue
    const word = last === '(' ? before : last
    const asks =
      last === '('
        ? /^(?:import|require)$/.test(word)
        : /^(?:from|import|@import)$/.test(word)
    if (kind === 'string' && asks) found.add(token)
    before = last
    last = text
  }
  return found
}

/**
 * The files of the example that an import can be, likeliest first.
 *
 * @param {string} text - What is imported, in its quotes.
 * @param {string} from - The file that imports it.
 * @returns {string[]} The files, from the application's directory. None for a
 *   package, or for one outside the example.
 */
export const filesFor = (text, from) => {
  const path = text.replace(/^['"`]|['"`]$/g, '')
  const isRoot = /^(?:~~?|@@?)\//.test(path)
  if (!isRoot && !/^\.\.?(?:\/|$)/.test(path)) return []
  const parts = isRoot ? [] : from.split('/').slice(0, -1)
  for (const part of path.split('/').slice(isRoot ? 1 : 0)) {
    if (part === '..' && !parts.length) return []
    if (part === '..') parts.pop()
    else if (part && part !== '.') parts.push(part)
  }
  const file = parts.join('/')
  if (ENDS.test(file)) return [file]
  return [
    ...(file ? ENDINGS.map((ending) => file + ending) : []),
    ...['index.js', 'index.vue'].map((name) => [...parts, name].join('/')),
  ]
}
