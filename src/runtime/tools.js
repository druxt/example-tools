import Vue from 'vue'
import { EXAMPLES, examplesFor } from './examples.js'
import { AWAY, KEY, NO_NOTES } from './keys.js'
import { withoutEndSlash } from './slashes.js'
import { inLanguage, mergeText, word } from './text.js'

let current = null

const read = () => {
  try {
    return JSON.parse(window.localStorage.getItem(KEY) || '{}') || {}
  } catch (e) {
    return {}
  }
}

const slashless = (text) =>
  withoutEndSlash(String(text || '')).replace(/^\/+/, '')

/**
 * The tools' state: one reactive object every component reads.
 *
 * The plugin passes the application's Vue. A package installed through a
 * `file:` link can resolve a second copy of Vue from its own node_modules,
 * and an observable made by that copy is invisible to the application's
 * reactivity, so this file's own import is only the fallback for tests.
 *
 * It starts the same on the server and in the browser, so a page hydrates as
 * it was sent. `restore` then brings back what this visitor had chosen.
 *
 * @param {object} options - The module options the plugin was given, with the
 *   Nuxt `context`, which an example's `language` and `control` read.
 * @param {object} [vue] - The application's Vue constructor.
 * @returns {object} The reactive tools object.
 */
export const createTools = (options = {}, vue = Vue) => {
  const tools = vue.observable({
    enabled: options.enabled !== false,
    name: options.name || '',
    source: withoutEndSlash(String(options.source || '')),
    branch: options.branch || 'HEAD',
    directory: slashless(options.directory),
    docs: options.docs || '',
    discord: options.discord || '',
    notice: options.notice || '',
    stackblitz: options.stackblitz || '',
    intro: options.intro || '',
    base: options.base || '/',
    // The bar stays at the top as the page scrolls.
    sticky: options.sticky !== false,
    canOpen: !!options.canOpen,
    code: options.code !== false,
    // What the visitor can switch.
    guide: false,
    step: 0,
    notes: options.notes !== false,
    overlay: false,
    // The part whose code is showing.
    selected: null,
    // The browser starts from what the server requested for this page.
    requests: Array.isArray(options.requests) ? [...options.requests] : [],
    session: '',
    // The example's own words over the package's, and the page's language.
    text: Object.freeze(mergeText(options.text)),
    lang: options.lang || 'en',
    // Whether the site has a dialog of its own open.
    isAway: false,
    // Whether the page has hydrated, and can be other than the server drew it.
    isReady: false,
    // Goes up as the page changes: Nuxt's `context.route` is not reactive.
    moves: 0,
  })

  // Components and functions, which have nothing in them to react to.
  tools.steps = options.steps || []
  tools.control = options.control || null
  tools.status = options.status || null
  tools.links = options.links || []

  const { context = {}, language } = options
  const { default: reset, available } = options.reset || {}
  tools.reset = reset ? () => reset(context) : null
  /** Whether this visitor can reset the site. Read as the page draws. */
  tools.canReset = () =>
    !!reset &&
    (!available || (tools.isReady && tools.moves >= 0 && !!available(context)))

  /** The language's code. Read as the page draws, so a change redraws it. */
  tools.locale = () =>
    (language && tools.moves >= 0 && language(context)) || tools.lang
  /** One of the tools' own words, as `text.js` names them. */
  tools.t = (key, values) =>
    word(key, { code: tools.locale(), text: tools.text, values })
  /** An example's own text, which can be one for each language. */
  tools.say = (value) => inLanguage(value, tools.locale())
  /** Put more words over the ones there are, as `{ en: { notes: '...' } }`. */
  tools.setText = (text) => {
    tools.text = Object.freeze(mergeText(tools.text, text))
  }
  tools.moved = () => {
    tools.moves++
  }

  /**
   * The live examples, for the bar's name to go between.
   *
   * @param {string} [name] - The name the bar has, when it is not the option.
   */
  tools.examples = (name = tools.name) => {
    const { examples = EXAMPLES, id } = options
    return examplesFor(examples || [], { id, name }).map((one) => ({
      ...one,
      title: tools.say(one.title),
      text: tools.say(one.text),
    }))
  }

  /**
   * The example's control, when it is a list to choose from: the bar draws
   * that itself. Read as the page draws, like the language.
   *
   * @returns {object|null} The list, or null for a component of its own.
   */
  tools.choice = () => {
    const { control } = tools
    if (!control || !control.choices) return null
    const from = (value) =>
      typeof value === 'function' && tools.moves >= 0 ? value(context) : value
    const current = from(control.current)
    const choices = from(control.choices).map((one) => ({
      ...one,
      title: tools.say(one.title),
      detail: tools.say(one.detail),
      on: one.id === current,
    }))
    const title = tools.say(from(control.title))
    return {
      title,
      heading: tools.say(from(control.heading)) || title,
      name: control.name || '',
      choices,
      chosen: (choices.find(({ on }) => on) || {}).title || '',
      choose: control.choose ? (id) => control.choose(id, context) : null,
    }
  }

  const keep = () => {
    const { guide, notes, overlay, step } = tools
    try {
      window.localStorage.setItem(
        KEY,
        JSON.stringify({ guide, notes, overlay, step })
      )
    } catch (e) {
      // A browser that keeps nothing: the choice holds for this page.
    }
  }

  const apply = () => {
    if (typeof document === 'undefined') return
    document.documentElement.classList.toggle(NO_NOTES, !tools.notes)
  }

  const flip = (key) => (value) => {
    tools[key] = typeof value === 'boolean' ? value : !tools[key]
    apply()
    keep()
  }

  /** Open or close the guide, or show and hide the notes or the overlay. */
  const toggleGuide = flip('guide')
  tools.toggleGuide = (value) => {
    // The code is in front of the guide, so the guide's button brings it back.
    const covered = !!tools.selected && value !== false
    tools.selected = null
    toggleGuide(covered || value)
  }
  tools.toggleNotes = flip('notes')
  tools.toggleOverlay = flip('overlay')

  /** Move the guide to a step, or close them all with -1. */
  tools.choose = (index) => {
    if (!tools.steps[index] && index !== -1) return
    tools.step = index
    keep()
  }

  /**
   * What this visitor had chosen, once the page has hydrated.
   */
  tools.restore = () => {
    const kept = read()
    const chosen = (key, otherwise) =>
      typeof kept[key] === 'boolean' ? kept[key] : otherwise
    tools.notes = chosen('notes', tools.notes)
    tools.overlay = chosen('overlay', false)
    tools.guide = tools.steps.length > 0 && chosen('guide', false)
    if (tools.steps[kept.step] || kept.step === -1) tools.step = kept.step
    tools.isReady = true
    apply()
    if (language) return
    // A site can change its page's language, with nothing to tell the tools.
    const root = document.documentElement
    const follow = () => {
      tools.lang = root.lang || options.lang || 'en'
    }
    follow()
    new MutationObserver(follow).observe(root, { attributeFilter: ['lang'] })
  }

  /**
   * Show the code of a part of the page.
   *
   * @param {object|string} part - A part from the overlay, or a file, from the
   *   application's own directory.
   */
  tools.show = (part) => {
    // Frozen, so Vue does not walk into the element a part carries.
    tools.selected = Object.freeze(
      typeof part === 'string' ? { file: part, name: part } : { ...part }
    )
  }
  tools.close = () => {
    tools.selected = null
  }

  /**
   * Puts the tools out of the way of a dialog of the site's own, and back
   * after it. What the visitor had open is as it was.
   *
   * @param {boolean} [away] - Whether the dialog is open.
   */
  tools.away = (away = true) => {
    tools.isAway = !!away
    document.documentElement.classList.toggle(AWAY, tools.isAway)
  }

  /** A file's path in the repository. */
  tools.path = (file) =>
    [tools.directory, slashless(file)].join('/').replace(/^\//, '')

  /** Where a file can be read in the repository, or nothing without one. */
  tools.link = (file) =>
    tools.source && file
      ? `${tools.source}/blob/${tools.branch}/${tools.path(file)}`
      : ''

  tools.setSession = (code) => {
    tools.session = String(code || '')
  }

  current = tools
  return tools
}

/** The tools object the plugin created. */
export const useDruxtExample = () => current

// A query value with one of these in its name is a credential. JSON:API's own
// can name a field that is called the same, and that is not one.
const SECRET = /token|secret|password|api[-_]?key|signature|session|jwt|^auth/i
const JSONAPI = /^(?:fields|filter|include|page|sort)\b/

const isSecret = (pair) => {
  let name = pair.split('=')[0]
  try {
    name = decodeURIComponent(name)
  } catch (e) {
    // Not encoded.
  }
  return SECRET.test(name) && !JSONAPI.test(name)
}

/**
 * An address without the credentials in its query.
 *
 * @param {string} url - The address.
 * @returns {string} The same address, with the rest of its query as it was.
 */
export const withoutSecrets = (url) => {
  const [, path, query, hash] = String(url).match(/^([^?#]*)\??([^#]*)(#.*)?$/s)
  const kept = query.split('&').filter((pair) => pair && !isSecret(pair))
  return `${path}${kept.length ? `?${kept.join('&')}` : ''}${hash || ''}`
}

/**
 * The path a request was made to, with its query and without its token.
 * The origin is dropped: it is Drupal's, and on a server it is an internal
 * hostname that has no place on a public page.
 *
 * @param {object} config - An axios request config.
 * @returns {string} The path and query.
 */
export const cleanUrl = (config = {}) =>
  withoutSecrets(String(config.url || '').replace(/^https?:\/\/[^/]+/, ''))

/**
 * Record every request the Druxt client makes, as facts a note can show.
 * Headers are never read: an entry has the fields it has and no more.
 *
 * @param {object} axios - The axios instance.
 * @param {object} tools - The tools object.
 * @param {object} [settings] - `max`, how many entries to keep, and `where`
 *   the requests are made, `browser` or `server`.
 */
export const attachRequestLog = (
  axios,
  tools,
  { max = 50, where = 'browser' } = {}
) => {
  // In place, never replaced: the server hands the array itself to the Nuxt
  // payload before the page's fetch hooks run, and it is serialized after.
  const record = (config, response) => {
    const headers = (response || {}).headers || {}
    if (tools.requests.length >= max) {
      tools.requests.splice(0, tools.requests.length - max + 1)
    }
    tools.requests.push({
      method: String(config.method || 'get').toUpperCase(),
      url: cleanUrl(config),
      status: (response || {}).status || 0,
      ms: Date.now() - (config.druxtExampleStart || Date.now()),
      // Drupal's page cache answers anonymous requests, its dynamic page
      // cache the rest. One header or the other says which happened.
      cache:
        headers['x-drupal-cache'] || headers['x-drupal-dynamic-cache'] || '',
      where,
      at: Date.now(),
    })
  }
  axios.interceptors.request.use((config) => {
    config.druxtExampleStart = Date.now()
    return config
  })
  axios.interceptors.response.use(
    (response) => {
      record(response.config, response)
      return response
    },
    (error) => {
      if (error && error.config) record(error.config, error.response)
      return Promise.reject(error)
    }
  )
}
