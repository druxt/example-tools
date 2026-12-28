import { createRequire } from 'module'
import { join } from 'path'

/**
 * Nuxt's badge, and the check it makes before it shows it: nothing but a plain
 * line in CI. Both are Nuxt's own files, found from the installed `nuxt`.
 *
 * @param {string} root - The application's directory.
 * @returns {{ showBanner: Function, env: { isMinimal: boolean } }} The two.
 */
export const nuxtCli = (root) => {
  const from = createRequire(join(root, 'package.json'))
  const fromNuxt = createRequire(from.resolve('nuxt/package.json'))
  const fromCli = createRequire(fromNuxt.resolve('@nuxt/cli/package.json'))
  return { ...fromCli('./dist/cli-banner.js'), env: fromCli('std-env') }
}

/**
 * Nuxt's side of the loading page that `@druxt/example-tools/start` holds in
 * front of it. Its badge gives the page's address, not the port behind it. It
 * answers with this launch's mark, so the page never passes a visitor to
 * another site that took the port. On StackBlitz, where Nuxt logs as it does
 * in CI and leaves its badge out, the badge is shown once the site is built.
 *
 * @param {object} nuxt - The Nuxt instance.
 * @param {object} [options] - Where the example runs, which a test replaces.
 * @param {string} [options.url] - The address to open, when it is not Nuxt's.
 * @param {string} [options.mark] - This launch's mark.
 * @param {boolean} [options.webcontainer] - Whether this is StackBlitz.
 * @param {Function} [options.cli] - Finds Nuxt's badge.
 */
export const badge = (
  nuxt,
  {
    url = process.env.DRUXT_EXAMPLE_URL,
    mark = process.env.DRUXT_EXAMPLE_MARK,
    webcontainer = !!process.versions.webcontainer,
    cli = nuxtCli,
  } = {}
) => {
  if (url) {
    nuxt.hook('listen', (server, listener) => {
      listener.url = url
    })
  }
  if (mark) {
    // The page is on http, and passes each request on as it came. Nuxt reads
    // this once its modules are done.
    const { server } = nuxt.options
    if (server && server.https) {
      server.https = false
      // eslint-disable-next-line no-console
      console.warn(
        'The loading page is on http, so server.https is off while it is in front of Nuxt.'
      )
    }
    // Ahead of all else Nuxt answers with, its loading screen included.
    nuxt.hook('render:setupMiddleware', (app) => {
      app.use((request, response, next) => {
        if (request.headers['x-example-mark'] === 'ask') {
          response.setHeader('X-Example-Mark', mark)
        }
        next()
      })
    })
  }
  if (!webcontainer) return
  nuxt.hook('build:done', () => {
    try {
      const { env, showBanner } = cli(nuxt.options.rootDir)
      const { isMinimal } = env
      env.isMinimal = false
      try {
        showBanner(nuxt, false)
      } finally {
        env.isMinimal = isMinimal
      }
    } catch (e) {
      // The site runs without it.
    }
  })
}
