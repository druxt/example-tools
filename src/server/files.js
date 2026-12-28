import { spawn } from 'child_process'
import {
  copyFileSync,
  createReadStream,
  lstatSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  realpathSync,
  statSync,
} from 'fs'
import { dirname, join, relative, resolve, sep } from 'path'
import { highlightLines, lineOf } from '../runtime/highlight'
import { packageOf } from '../runtime/packages'
import { withoutEndSlash } from '../runtime/slashes'

// The example's own code, by its path from the application's directory. No
// part of the path starts with a dot, so neither `..` nor `.env` is one, and
// only what a person wrote for the site has these endings.
const FILE =
  /^(?:[\w@[\]-][\w@.[\]-]*\/)*[\w@[\]-][\w@.[\]-]*\.(?:vue|js|mjs|ts|css|less|sass|scss|json)$/
// In any case, as some disks take NODE_MODULES for the same folder.
const NOT = /(?:^|\/)(?:node_modules|dist|package-lock\.json)(?:\/|$)/i

const isCode = (path) => FILE.test(path) && !NOT.test(path)

/**
 * Where one of the example's own files is. A link is followed, and what it
 * leads to has to be the example's own code as well.
 *
 * @param {string} root - The application's directory.
 * @param {string|null} file - The path, from that directory.
 * @param {Function} [isOne] - Whether a path is one to find.
 * @returns {string} The file's full path, or nothing for any other.
 */
const find = (root, file, isOne = isCode) => {
  if (!file || !isOne(file)) return ''
  try {
    const base = realpathSync(root)
    const path = resolve(base, file)
    const real = path.startsWith(base + sep) ? realpathSync(path) : ''
    if (!real.startsWith(base + sep)) return ''
    if (!isOne(relative(base, real).split(sep).join('/'))) return ''
    return statSync(real).isFile() ? real : ''
  } catch (e) {
    return ''
  }
}

/**
 * Whether a file is one the example shows: its own code, and there.
 *
 * @param {string} root - The application's directory.
 * @param {string|null} file - The path, from that directory.
 * @returns {boolean} True for a file to show.
 */
export const isShown = (root, file) => !!find(root, file)

/**
 * Answers with one of the example's own files, or with a component that a
 * Druxt package has, as text.
 *
 * @param {string} root - The application's directory.
 * @returns {Function} The handler, for Nuxt's server middleware.
 */
export const reader = (root) => (req, res) => {
  let file = ''
  try {
    file = decodeURIComponent(req.url.split('?')[0]).replace(/^\/+/, '')
  } catch (e) {
    // Not a path.
  }
  const path = find(root, file) || find(root, file, packageOf)
  if (!path) {
    res.statusCode = 404
    return res.end()
  }
  res.setHeader('Content-Type', 'text/plain; charset=utf-8')
  res.setHeader('X-Content-Type-Options', 'nosniff')
  const text = createReadStream(path)
  // One this server can't read, or that has gone since. Without a listener,
  // the error would end the server.
  text.once('error', () => {
    if (res.headersSent) return res.destroy()
    res.statusCode = 404
    res.end()
  })
  res.once('close', () => text.destroy())
  text.pipe(res)
}

// Where an example's own code is, in a Nuxt 2 application.
const PLACES = [
  'assets',
  'components',
  'layouts',
  'lib',
  'locales',
  'middleware',
  'mixins',
  'pages',
  'plugins',
  'store',
  'utils',
  'nuxt.config.js',
]

/** Each component that the Druxt packages of an example have. */
const packaged = (root) => {
  const found = []
  const look = (folder) => {
    let entries = []
    try {
      entries = readdirSync(join(root, folder), { withFileTypes: true })
    } catch (e) {
      // The example's packages are somewhere else.
    }
    for (const entry of entries) {
      const path = `${folder}/${entry.name}`
      if (entry.isDirectory() && packageOf(`${path}/A.vue`)) look(path)
      else if (entry.isDirectory() && /\/@druxt(-contrib)?$/.test(path))
        look(path)
      else if (entry.isFile() && packageOf(path)) found.push(path)
    }
  }
  look('node_modules')
  return found
}

/**
 * Copies the example's code beside a generated site, where its pages ask for
 * it, with the components that its Druxt packages have.
 *
 * @param {string} root - The application's directory.
 * @param {string} to - The directory to copy it to.
 * @param {string[]} [more] - More folders and files to copy.
 */
export const copyFiles = (root, to, more = []) => {
  const copyOne = (path) => {
    mkdirSync(dirname(join(to, path)), { recursive: true })
    copyFileSync(join(root, path), join(to, path))
  }
  const copy = (path) => {
    if (isShown(root, path)) return copyOne(path)
    let names = []
    try {
      names = readdirSync(join(root, path))
    } catch (e) {
      // The example has no such folder, or it is a file that isn't shown.
    }
    // Not through a link, which can lead out of the example or back into it.
    names
      .map((name) => `${path}/${name}`)
      .filter(
        (one) => !NOT.test(one) && !lstatSync(join(root, one)).isSymbolicLink()
      )
      .forEach(copy)
  }
  const asked = [...PLACES, ...more].map(withoutEndSlash).filter(Boolean)
  new Set(asked).forEach(copy)
  packaged(root).forEach(copyOne)
}

// An editor's command and its own arguments, as in `code --wait`. A part with
// a space in it is in quotes, as in `--user-data-dir="/tmp/My Profile"`.
const words = (command) =>
  (command.match(/(?:"[^"]*"|'[^']*'|\S)+/g) || []).map((word) =>
    word.replace(/"([^"]*)"|'([^']*)'/g, '$1$2')
  )

// VS Code, and the editors made from it, go to a line with -g. StackBlitz's
// `code` does too.
const GOES =
  /^(?:.*[\\/])?(?:code|code-insiders|codium|cursor|windsurf)(?:\.(?:cmd|exe))?$/i

/** An editor's arguments for a file, and for the line that has a text. */
const argsFor = (command, root, file, text) => {
  if (!text || !GOES.test(command)) return [file]
  const source = readFileSync(join(root, file), 'utf8')
  const line = lineOf(highlightLines(source, file), text)
  return line < 0 ? [file] : ['-g', `${file}:${line + 1}`]
}

// Whether a request comes from this site's own pages. Another site's page can
// send a POST here too, which would start the reader's editor. A browser says
// where a request is from in Sec-Fetch-Site, or at least in Origin. A request
// with neither is not from a page of another site.
const own = ({ headers = {} }) => {
  const from = headers['sec-fetch-site']
  if (from) return from === 'same-origin'
  const { origin, host } = headers
  return !origin || origin.replace(/^https?:\/\//, '') === host
}

/**
 * Opens one of the example's own files in the editor.
 *
 * StackBlitz has a `code` command that opens a file in its editor, and sets
 * EDITOR to it. On a computer, EDITOR or `code` is the editor there. The
 * request names the file, and can have the text of the line to go to. The
 * reply is 204 when the editor was started, 403
 * for a request from another site, 404 for a file that is not shown, and 501
 * when the editor does not start, or ends at once with an error.
 *
 * @param {string} root - The application's directory.
 * @param {object} [options] - How to start a command.
 * @param {Function} [options.run] - Starts one, as child_process.spawn does.
 * @param {string} [options.editor] - The editor's command, with any arguments.
 * @param {string} [options.platform] - The system the site runs on.
 * @param {number} [options.wait] - How long, in ms, the editor has to fail.
 * @returns {Function} The handler, for Nuxt's server middleware.
 */
export const opener =
  (
    root,
    {
      run = spawn,
      editor = process.env.EDITOR || 'code',
      platform = process.platform,
      wait = 1000,
    } = {}
  ) =>
  (req, res) => {
    const { searchParams } = new URL(req.url, 'http://localhost')
    const file = searchParams.get('file')
    let replied = false
    const reply = (status) => {
      if (replied) return
      replied = true
      res.statusCode = status
      res.end()
    }
    if (req.method !== 'POST') return reply(405)
    if (!own(req)) return reply(403)
    if (!isShown(root, file)) return reply(404)
    const options = { cwd: root, stdio: 'ignore' }
    let child
    try {
      const [command, ...given] = words(editor)
      const args = argsFor(command, root, file, searchParams.get('line'))
      if (platform === 'win32') {
        // VS Code's launcher there is code.cmd, which only cmd can run. A
        // shown file's path has nothing in it to escape.
        const last = args.pop()
        child = run([editor, ...args, `"${last}"`].join(' '), [], {
          ...options,
          shell: true,
          windowsHide: true,
        })
      } else {
        child = run(command, [...given, ...args], {
          ...options,
          detached: true,
        })
      }
    } catch (e) {
      return reply(501)
    }
    child.once('error', () => reply(501))
    // A command that starts can still end at once with an error, as cmd does
    // when there is no such editor. One that runs on is an open editor.
    child.once('exit', (code) => reply(code === 0 ? 204 : 501))
    child.once('spawn', () => {
      child.unref()
      setTimeout(() => reply(204), wait)
    })
  }
