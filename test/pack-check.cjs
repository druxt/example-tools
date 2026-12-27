/**
 * Loads the installed package the way Nuxt does, and runs it once. The build
 * jobs copy this beside a tarball they installed. It isn't a Jest test: it
 * has to run where the package is a dependency, with none of its own.
 */
const assert = require('node:assert')

const loaded = require('@druxt/example-tools')
const site = { druxtExample: { colors: { bar: '#123' } } }
;(loaded.default || loaded).call({ options: site })

assert.match(site.head.style[0].cssText, /--druxt-example-bar:#123/)

// An ES module, copied into the package rather than built.
import('@druxt/example-tools/start').then(({ start }) => {
  assert.equal(typeof start, 'function')
  console.log('The installed package loads, and sets up a site.')
})
