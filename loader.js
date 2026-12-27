const { relative, sep } = require('path')

/**
 * A webpack loader that gives each of the example's own components the file
 * it is in, which the overlay shows. Vue keeps that in development alone.
 *
 * It runs on what vue-loader made of a component, which ends by exporting it.
 * Nuxt may have added the component's imports after that.
 *
 * @param {string} source - The component's module.
 * @returns {string} The same module, with the file on the component.
 */
module.exports = function fileLoader(source) {
  // The component's template, script and styles come through here too. A rule
  // can't leave them out: webpack 4 skips one with a condition on the query
  // for every file that has none.
  if (this.resourceQuery) return source
  const { root } = this.query
  const file = relative(root, this.resourcePath).split(sep).join('/')
  return source.replace(
    /\nexport default component\.exports(?=\s|$)/,
    `\ncomponent.options.__exampleFile = ${JSON.stringify(file)}$&`
  )
}
