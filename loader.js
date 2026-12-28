const { relative, sep } = require('path')

/**
 * A webpack loader that gives each of the example's own components, and each
 * that a Druxt package has, the file it is in, which the overlay shows. Vue keeps that in development alone.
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
  const { packages, root } = this.query
  const path = this.resourcePath.split(sep).join('/')
  // A package can be in the node_modules of a folder further up.
  const [name, file] = packages
    ? ['__packageFile', path.slice(path.lastIndexOf('/node_modules/') + 1)]
    : ['__exampleFile', relative(root, this.resourcePath).split(sep).join('/')]
  return source.replace(
    /\nexport default component\.exports(?=\s|$)/,
    `\ncomponent.options.${name} = ${JSON.stringify(file)}$&`
  )
}
