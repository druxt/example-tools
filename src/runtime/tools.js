import Vue from 'vue'
import { EXAMPLES, examplesFor } from './examples.js'
import { AWAY, KEY, NO_NOTES } from './keys.js'
import { packageOf } from './packages.js'
import { pathUnder, withoutEndSlash } from './slashes.js'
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
    tools.source && file && !packageOf(file)
      ? `${tools.source}/blob/${tools.branch}/${tools.path(file)}`
      : ''

  tools.setSession = (code) => {
    tools.session = String(code || '')
  }

  // A server draws pages for many visitors at once, and this is one for all.
  current = typeof window === 'undefined' ? null : tools
  return tools
}

/**
 * The tools object the plugin created, in the browser. A server has one for
 * each page it draws: there, use `$druxtExample` from the page's own context.
 */
export const useDruxtExample = () => current

// A query value with one of these in its name is a credential. JSON:API's own
// can name a field that is called the same, and that is not one.
const SECRET = /token|secret|password|api[-_]?key|signature|session|jwt|^auth/i
// The whole name of one, or its last word, in either way to write a name of
// more than one, or in the brackets of a query's list.
const NAMED =
  /(?:^|[_[-])(?:token|secret|password|pass|jwt|(?:api|access|private)[_-]?key)(?:\[\w*\]|\])?$/i
const JSONAPI = /^(?:fields|filter|include|page|sort)\b/

const decoded = (text) => {
  try {
    return decodeURIComponent(text)
  } catch (e) {
    return text
  }
}

/** Whether a value is a credential, by the name of its field. */
export const isNamed = (name) =>
  NAMED.test(name.replace(/([a-z\d])([A-Z])/g, '$1_$2'))

/** Whether a query's value is a credential, by its name, encoded or not. */
export const isSecret = (pair) => {
  const name = decoded(pair.split('=')[0])
  return (SECRET.test(name) || isNamed(name)) && !JSONAPI.test(name)
}

// Where an address names its host. Two slashes further on, after a part of a
// path, are the path's own.
const AUTHORITY = /(^|[:=?#,|([{"'\s<>])\/\/([^/?#"'\s<>]+)/g

/** A text whose addresses have no user and password before the host. */
export const withoutLogin = (text) => {
  // Read once from start to end, as a text can have a great many addresses.
  let read = 0
  let isInQuery = false
  return text.replace(AUTHORITY, (all, before, rest, at) => {
    const start = at + before.length
    const words = text.slice(read, start).split(/["'\s<>]/)
    isInQuery =
      (isInQuery && words.length === 1) || words[words.length - 1].includes('?')
    read = start
    // An address that is a query's value ends where the next one starts.
    const end = isInQuery ? rest.search(/&[^=&]*=/) : -1
    const authority = end < 0 ? rest : rest.slice(0, end)
    const host = authority.slice(authority.lastIndexOf('@') + 1)
    return `${before}//${host}${rest.slice(authority.length)}`
  })
}

/**
 * A query's value, cleaned of what an address inside it has. It keeps the way
 * it was written, and is untouched where there was nothing to clean.
 *
 * @param {string} value - The value, encoded or not.
 * @param {Function} clean - What cleans the address.
 * @returns {string} The value.
 */
export const insideValue = (value, clean) => {
  const inner = decoded(value)
  if (!/[?&]|\/\//.test(inner)) return value
  const cleaned = clean(inner)
  if (cleaned === inner) return value
  return inner === value ? cleaned : encodeURIComponent(cleaned)
}

// Only an address with a credential in it is written again.
const withoutInner = (pair) => {
  const at = pair.indexOf('=') + 1
  const clean = (given) => {
    const inner = withoutLogin(given)
    const [, query = ''] = inner.split(/\?(.*)/s)
    const pairs = query.split('&')
    return pairs.some((one) => isSecret(one) || withoutInner(one) !== one)
      ? withoutSecrets(inner)
      : inner
  }
  return at ? pair.slice(0, at) + insideValue(pair.slice(at), clean) : pair
}

/**
 * An address without the credentials in its query, or in the query of an
 * address that is a value in it.
 *
 * @param {string} url - The address.
 * @returns {string} The same address, with the rest of its query as it was.
 */
export const withoutSecrets = (url) => {
  const [, path, query, hash] = String(url).match(/^([^?#]*)\??([^#]*)(#.*)?$/s)
  const kept = query
    .split('&')
    .filter((pair) => pair && !isSecret(pair))
    .map(withoutInner)
  return `${path}${kept.length ? `?${kept.join('&')}` : ''}${hash || ''}`
}

// The host of an address, with any user and password before it.
const HOST = /^(?:[a-z][a-z\d+.-]*:)?[\\/]{2}[^\\/?#]*/i

const originOf = (url) => {
  const page = typeof window === 'undefined' ? undefined : window.location.href
  try {
    return new URL(url || '/', page).origin
  } catch (e) {
    return null
  }
}

/** The path of an address, without its host or its query. */
const pathOf = (url) =>
  String(url || '')
    .replace(HOST, '')
    .split(/[?#]/)[0]

/**
 * Whether a request goes to the client's Drupal, and not another address, or
 * another application beside it.
 */
const isForDrupal = ({ baseURL, url }) =>
  !HOST.test(url || '') ||
  (!!originOf(url) &&
    originOf(url) === originOf(baseURL) &&
    pathUnder(pathOf(url), pathOf(baseURL)) !== null)

/**
 * The path a request was made to, with its query and without its token.
 * The origin is dropped: it is Drupal's, and on a server it is an internal
 * hostname that has no place on a public page. So is the directory Drupal is
 * in, which the client adds.
 *
 * @param {object} config - An axios request config.
 * @returns {string} The path and query.
 */
export const cleanUrl = (config = {}) => {
  const url = String(config.url || '')
  const path = url.replace(HOST, '')
  const directory = String(config.baseURL || '').replace(HOST, '')
  const inside =
    path !== url && isForDrupal(config) && pathUnder(path, directory)
  return withoutSecrets(inside || path)
}

// The parts of a query that Druxt and JSON:API write.
const KNOWN =
  /^(?:_format|fields|filter|include|page|path|resourceVersion|sort|views-(?:argument|filter|sort))(?:\[|$)/

/**
 * Whether a request the server made can be told to the browser: one to
 * JSON:API or for a route, with nothing in its query but their own. Another
 * can have a credential in its path, or by a name nobody knows here.
 */
const isPublic = (url, endpoint) => {
  const [path, query = ''] = url.split('#')[0].split('?')
  const isAsked = [endpoint, '/router/translate-path'].some((one) =>
    `${path}/`.includes(`${withoutEndSlash(one)}/`)
  )
  const names = query.split('&').filter(Boolean)
  return (
    isAsked && names.every((pair) => KNOWN.test(decoded(pair.split('=')[0])))
  )
}

/**
 * Record every request the Druxt client makes, as facts a note can show.
 * Headers are never read: an entry has the fields it has and no more. The
 * page has the server's entries in it, so those are the public ones alone.
 *
 * @param {object} axios - The axios instance.
 * @param {object} tools - The tools object.
 * @param {object} [settings] - `max`, how many entries to keep, `where` the
 *   requests are made, `browser` or `server`, and JSON:API's `endpoint`.
 */
export const attachRequestLog = (
  axios,
  tools,
  { endpoint = '/jsonapi', max = 50, where = 'browser' } = {}
) => {
  // In place, never replaced: the server hands the array itself to the Nuxt
  // payload before the page's fetch hooks run, and it is serialized after.
  const record = (config, response) => {
    const headers = (response || {}).headers || {}
    const { params, paramsSerializer } = config
    // The parameters an address is given apart, as the client writes them.
    const asked = params
      ? axios.getUri({ url: config.url, baseURL: '', params, paramsSerializer })
      : config.url
    const url = cleanUrl({ ...config, url: asked })
    const isOwn = isForDrupal(config)
    if (where === 'server' && !(isOwn && isPublic(url, endpoint))) return
    if (tools.requests.length >= max) {
      tools.requests.splice(0, tools.requests.length - max + 1)
    }
    tools.requests.push({
      method: String(config.method || 'get').toUpperCase(),
      url,
      // Not one to ask Drupal for again.
      ...(isOwn ? {} : { elsewhere: true }),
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
