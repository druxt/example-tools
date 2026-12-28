/**
 * Loads the installed package the way Nuxt does, and runs it once. The build
 * jobs copy this beside a tarball they installed. It isn't a Jest test: it
 * has to run where the package is a dependency, with none of its own.
 */
const assert = require('node:assert')
const { existsSync, readdirSync, readFileSync } = require('node:fs')
const { join } = require('node:path')

const loaded = require('@druxt/example-tools')

const site = {
  build: {},
  srcDir: '/site',
  druxtExample: { colors: { bar: '#123' } },
}
const dirs = []
const rules = []
let plugin
const nuxt = {
  hook: (name, fn) => name === 'components:dirs' && fn(dirs),
  resolver: { resolvePath: (path) => path },
}
;(loaded.default || loaded).call({
  nuxt,
  options: site,
  addPlugin: (one) => (plugin = one),
  addServerMiddleware: () => {},
  extendBuild: (extend) => extend({ module: { rules } }),
})

assert.match(site.head.style[0].cssText, /--druxt-example-bar:#123/)

// The loader is CommonJS, and webpack loads it by its path.
assert.equal(typeof require(rules[0].loader), 'function')

// Every file that the module hands to Nuxt, and each one that those import.
const { runtime } = plugin.options
const own = Object.values(plugin.options).filter(
  (value) => value !== runtime && typeof value === 'string'
)
const inPlugin = readFileSync(plugin.src, 'utf8')
  .match(/\$\{options\.runtime\}\/[\w./-]+/g)
  .map((path) => join(runtime, path.split('}/')[1]))
const components = readdirSync(dirs[0].path)
  .filter((name) => name.endsWith('.vue'))
  .map((name) => join(dirs[0].path, name))
assert.ok(components.length > 0)

const seen = new Set()
const follow = (file) => {
  if (seen.has(file)) return
  seen.add(file)
  assert.ok(existsSync(file), `The package has no ${file}`)
  const text = readFileSync(file, 'utf8')
  for (const [, path] of text.matchAll(/(?:from|import\() ?['"](\.[^'"]+)/g)) {
    const at = join(file, '..', path)
    follow(existsSync(at) ? at : `${at}.js`)
  }
}
;[...site.css, ...own, ...inPlugin, ...components].forEach(follow)

// An ES module, copied into the package rather than built.
import('@druxt/example-tools/start').then(({ start }) => {
  assert.equal(typeof start, 'function')
  console.log(`The installed package sets up a site, with ${seen.size} files.`)
})
