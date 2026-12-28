import { readFileSync } from 'fs'
import { join, resolve, sep } from 'path'
import { badge } from './server/badge'
import { colorStyles, faintColors } from './server/colors'
import { copyFiles, opener, reader } from './server/files'
import { OPEN, SOURCE } from './runtime/files'
import { KEY, NO_NOTES } from './runtime/keys'
import { inPackages, packageOf } from './runtime/packages'

// Hides the notes before the page draws, for a visitor who had them hidden.
const beforeDrawing = (shown) =>
  `try{var k=JSON.parse(localStorage.getItem('${KEY}')||'{}');` +
  `if((typeof k.notes=='boolean'?k.notes:${shown})===false)` +
  `document.documentElement.classList.add('${NO_NOTES}')}catch(e){}`

/** The files that the steps name, when the steps are in a JSON file. */
const filesOf = (steps) => {
  if (!steps.endsWith('.json')) return []
  return JSON.parse(readFileSync(steps, 'utf8')).map(({ file }) => file || '')
}

/**
 * Nuxt 2 module: what every Druxt example has around it, set up by the
 * `druxtExample` option in nuxt.config or the module's own options. With
 * `druxtExample: false` the site is the site alone.
 *
 * @param {object} moduleOptions - The Nuxt.js module options.
 */
const DruxtExampleModule = function (moduleOptions = {}) {
  const { nuxt, options: site } = this
  const enabled = site.druxtExample !== false
  const options = {
    name: '',
    source: '',
    branch: 'HEAD',
    directory: '',
    docs: 'https://druxtjs.org',
    discord: '',
    notice: '',
    stackblitz: '',
    intro: '',
    steps: '',
    control: '',
    status: '',
    text: '',
    language: '',
    id: '',
    examples: undefined,
    sticky: true,
    links: [],
    reset: '',
    colors: {},
    notes: true,
    code: true,
    css: true,
    ...(site.druxtExample || {}),
    ...moduleOptions,
  }
  // The site's own files stay out of the build with the tools off.
  const file = (path, otherwise) =>
    enabled && path
      ? nuxt.resolver.resolvePath(path)
      : resolve(__dirname, 'runtime', otherwise)

  // By name, and by place: a copy an example installs from its own directory
  // is a link, and webpack sees the files where they are.
  site.build.transpile = site.build.transpile || []
  for (const entry of ['@druxt/example-tools', __dirname]) {
    if (!site.build.transpile.includes(entry)) site.build.transpile.push(entry)
  }

  nuxt.hook('components:dirs', (dirs) => {
    dirs.push({ path: join(__dirname, 'components') })
  })

  this.addPlugin({
    src: resolve(__dirname, '../templates/plugin.js'),
    fileName: 'druxt-example/plugin.js',
    // On the server too: the requests a page's render makes are handed to
    // the browser through the Nuxt payload.
    mode: 'all',
    options: {
      // By path: webpack 4 ignores the package's `exports` map.
      runtime: resolve(__dirname, 'runtime'),
      steps: file(options.steps, 'no-steps.js'),
      control: file(options.control, 'no-control.js'),
      status: file(options.status, 'no-status.js'),
      text: file(options.text, 'no-text.js'),
      language: file(options.language, 'no-language.js'),
      reset: file(options.reset, 'no-reset.js'),
      tools: {
        enabled,
        lang: ((site.head || {}).htmlAttrs || {}).lang || '',
        id: options.id,
        examples: options.examples,
        sticky: options.sticky,
        links: options.links,
        name: options.name,
        source: options.source,
        branch: options.branch,
        directory: options.directory,
        docs: options.docs,
        discord: options.discord,
        notice: options.notice,
        stackblitz: options.stackblitz,
        intro: options.intro,
        notes: options.notes,
        code: !!options.code,
        canOpen: !!site.dev,
      },
    },
  })

  // The start-up scripts need this with the tools turned off, too.
  if (site.dev) badge(nuxt)

  if (!enabled) return

  if (options.css) {
    site.css = site.css || []
    site.css.push(resolve(__dirname, 'assets/example-tools.css'))
  }

  const head = (site.head = site.head || {})
  const styles = colorStyles(options.colors)
  for (const line of faintColors(options.colors)) {
    // eslint-disable-next-line no-console
    console.warn(`druxtExample.colors are hard to read. ${line}, not 4.5.`)
  }
  if (styles) {
    head.style = [
      ...(head.style || []),
      { hid: 'druxt-example-colors', cssText: styles },
    ]
  }
  // From the server's first byte, so nothing moves as the page hydrates.
  if (!options.sticky) {
    head.style = [
      ...(head.style || []),
      {
        hid: 'druxt-example-sticky',
        cssText:
          'html:root{--druxt-example-bar-height:0px}' +
          "html:root [data-druxt-example='bar']{position:relative}",
      },
    ]
  }
  head.script = [
    ...(head.script || []),
    { hid: 'druxt-example', innerHTML: beforeDrawing(!!options.notes) },
  ]
  head.__dangerouslyDisableSanitizersByTagID = {
    ...head.__dangerouslyDisableSanitizersByTagID,
    'druxt-example': ['innerHTML'],
    'druxt-example-colors': ['cssText'],
    'druxt-example-sticky': ['cssText'],
  }

  // Each of the example's components says which file it is in.
  this.extendBuild((config) => {
    config.module.rules.push({
      test: /\.vue$/,
      include: site.srcDir,
      exclude: [/node_modules/, __dirname],
      enforce: 'post',
      loader: resolve(__dirname, '../loader.js'),
      options: { root: site.srcDir },
    })
    // And each that a Druxt package has, which can draw a part of the page.
    // The build has a copy of its code.
    config.module.rules.push({
      test: /\.vue$/,
      include: (path) => !!packageOf(inPackages(path.split(sep).join('/'))),
      enforce: 'post',
      loader: resolve(__dirname, '../loader.js'),
      options: { packages: true, code: !!options.code },
    })
  })

  if (options.code) {
    this.addServerMiddleware({
      path: `/${SOURCE}`,
      handler: reader(site.srcDir),
    })
    nuxt.hook('generate:done', ({ distPath }) => {
      copyFiles(site.srcDir, join(distPath, SOURCE), [
        ...(Array.isArray(options.code) ? options.code : []),
        ...filesOf(file(options.steps, 'no-steps.js')),
      ])
    })
  }

  // While the site runs for editing, its server can open a file in the
  // editor. A built site has no editor to open.
  if (site.dev) {
    this.addServerMiddleware({ path: `/${OPEN}`, handler: opener(site.srcDir) })
  }
}

export default DruxtExampleModule
