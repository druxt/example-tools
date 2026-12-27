import { pathUnder, withoutEndSlash } from './slashes.js'
import { insideValue, isSecret, withoutLogin, withoutSecrets } from './tools.js'

// A credential in the middle of a text, such as a link in Drupal's answer
// that repeats the query it was asked with.
const IN_TEXT = /([?&](?:amp;)?)([^=?&#"'\s<>]+=)([^&#"'\s<]*)/gi
// A field of its own, in either way to write a name of more than one word.
const NAMED =
  /(?:^|[_-])(?:token|secret|password|pass|jwt|(?:api|access|private)[_-]?key)$/i
const isNamed = (key) => NAMED.test(key.replace(/([a-z\d])([A-Z])/g, '$1_$2'))
const isSet = (value) => value !== null && typeof value !== 'boolean'

/** Why there is nothing to show, by the status Drupal answered with. */
const REASONS = {
  401: 'denied',
  403: 'denied',
  404: 'notFound',
  503: 'resetting',
}

/**
 * Where a request goes: this site, or the Drupal its Druxt client is set up
 * for, and nowhere else. A credential in the address is left out.
 *
 * @param {string} path - The path, or an address on one of those two.
 * @param {object} [options] - What to resolve it with.
 * @param {string} [options.base] - The Druxt client's base URL.
 * @param {string} [options.page] - The page's own address.
 * @returns {{ request: string, href: string, path: string, query: string[][] }|null}
 *   What to ask the client for, where a browser can open it, and the parts to
 *   show. Null for an address anywhere else.
 */
export const addressOf = (
  path,
  { base = '', page = window.location.href } = {}
) => {
  let site
  let drupal
  let url
  try {
    site = new URL(page)
    drupal = new URL(base || '/', site)
    // Resolved as the browser would, so `//elsewhere` and `/\elsewhere` are
    // seen for what they are.
    url = new URL(path, `${drupal.origin}/`)
  } catch (e) {
    return null
  }
  if (![drupal.origin, site.origin].includes(url.origin)) return null
  const { pathname } = url
  const isAtDrupal = url.origin === drupal.origin
  // A whole address has Drupal's own directory in it. A path is within it.
  const isWhole = /^(?:[a-z][a-z\d+.-]*:|[\\/]{2})/i.test(path)
  const inside = isAtDrupal && isWhole && pathUnder(pathname, drupal.pathname)
  // What is left can start with two slashes of its own, and name a host.
  const short = (inside || pathname).replace(/^\/{2,}/, '/')
  const asked = withoutSecrets(short + url.search)
  const { search } = new URL(asked, site)
  const under = withoutEndSlash(drupal.pathname)
  const parts = { path: short, query: [...new URLSearchParams(search)] }
  return isAtDrupal && (inside || !isWhole)
    ? { ...parts, request: asked, href: drupal.origin + under + asked }
    : { ...parts, request: url.origin + asked, href: url.origin + asked }
}

/** A JSON value with no credential in it, whatever its shape. */
export const scrub = (value) => {
  if (typeof value === 'string') {
    return withoutLogin(value).replace(
      IN_TEXT,
      (all, mark, name, given) =>
        mark + name + (isSecret(name) ? '…' : insideValue(given, scrub))
    )
  }
  if (Array.isArray(value)) return value.map(scrub)
  if (!value || typeof value !== 'object') return value
  return Object.fromEntries(
    Object.entries(value).map(([key, one]) => [
      key,
      isNamed(key) && isSet(one) ? '…' : scrub(one),
    ])
  )
}

/** A size, in the unit that suits it. */
export const sizeOf = (bytes) => {
  if (bytes < 1000) return `${bytes} B`
  if (bytes < 1e6) return `${Math.round(bytes / 1000)} KB`
  return `${(bytes / 1e6).toFixed(1)} MB`
}

const isEmpty = ({ data }) =>
  data === null || (Array.isArray(data) && !data.length)

// The headers any request has. With another, the site has said who is asking,
// and a new tab can't.
const USUAL = /^(?:accept(?:-\w+)?|content-type|user-agent|x-requested-with)$/i

const isUsual = ({ config, status }) =>
  !!status &&
  Object.entries((config || {}).headers || {}).every(
    ([name, value]) => typeof value !== 'string' || USUAL.test(name)
  )

/**
 * Asks Drupal, through the site's own Druxt client, and only ever with GET.
 * The answer has no header in it, of the request's or of the response's.
 *
 * @param {object} axios - The Druxt client's axios instance.
 * @param {{ request: string }} address - From `addressOf`.
 * @returns {Promise<object>} The `status`, its `reason` in HTTP's words, the
 *   time in `ms`, the `size`, the `data` where it is JSON, a `message` that
 *   names one of the tools' words, what Drupal says of an error, and whether
 *   it is one a new tab `canOpen` with the same answer.
 */
export const ask = async (axios, { request }) => {
  const started = Date.now()
  let response
  try {
    response = await axios.get(request, {
      headers: { Accept: 'application/vnd.api+json' },
    })
  } catch (e) {
    response = e.response
  }
  const ms = Date.now() - started
  if (!response)
    return { ms, message: 'noAnswer', errors: [], ok: false, canOpen: true }
  const { data: body, status, statusText: reason = '' } = response
  const ok = status >= 200 && status < 300
  const isJson = !!body && typeof body === 'object'
  const text =
    (response.request || {}).responseText ||
    (isJson ? JSON.stringify(body) : body)
  const data = isJson ? scrub(body) : undefined
  let message = ''
  if (!ok) message = REASONS[status] || 'failed'
  else if (!isJson) message = 'notJson'
  else if (isEmpty(body)) message = 'empty'
  return {
    status,
    reason,
    ok,
    canOpen: isUsual(response),
    ms,
    size: sizeOf(new TextEncoder().encode(String(text || '')).length),
    data,
    message,
    errors: ok
      ? []
      : [(data || {}).errors || []]
          .flat()
          .map(({ detail, title }) => detail || title)
          .filter(Boolean),
  }
}
