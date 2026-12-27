import { colorStyles } from './server/colors'

/**
 * Nuxt 2 module: what every Druxt example site has around it, set up by the
 * `druxtExample` option in nuxt.config or the module's own options. With
 * `druxtExample: false` the site is the site alone.
 *
 * So far it gives the page the example's colours, as custom properties.
 *
 * @param {object} moduleOptions - The Nuxt.js module options.
 */
const DruxtExampleModule = function (moduleOptions = {}) {
  const { options: site } = this
  if (site.druxtExample === false) return

  const options = {
    colors: {},
    ...(site.druxtExample || {}),
    ...moduleOptions,
  }

  const styles = colorStyles(options.colors)
  if (!styles) return

  const head = (site.head = site.head || {})
  head.style = [
    ...(head.style || []),
    { hid: 'druxt-example-colors', cssText: styles },
  ]
  // Without this, vue-meta escapes the quotes in a font's name.
  head.__dangerouslyDisableSanitizersByTagID = {
    ...head.__dangerouslyDisableSanitizersByTagID,
    'druxt-example-colors': ['cssText'],
  }
}

export default DruxtExampleModule
