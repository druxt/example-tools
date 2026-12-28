const { createHash } = require('crypto')
const { readFileSync } = require('fs')
const { relative, sep } = require('path')

/**
 * A webpack loader that gives each of the example's own components, and each
 * that a Druxt package has, the file it is in, which the overlay shows. Vue
 * keeps that in development alone.
 *
 * A package can be in a folder further up, in another package or behind a
 * link, and a site can have two copies of it. So with `code`, the build has
 * the text of the very file it used among its own files, and the component
 * has the address.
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
  const { code, packages, root } = this.query
  const give = (name, value) => `\ncomponent.options.${name} = ${value}`
  const add = (lines) =>
    source.replace(
      /\nexport default component\.exports(?=\s|$)/,
      // A function, as a path can have a `$` in it.
      (end) => lines.join('') + end
    )
  if (!packages) {
    const file = relative(root, this.resourcePath).split(sep).join('/')
    return add([give('__exampleFile', JSON.stringify(file))])
  }
  const path = this.resourcePath.split(sep).join('/')
  const file = path.slice(path.lastIndexOf('/node_modules/') + 1)
  const lines = [give('__packageFile', JSON.stringify(file))]
  if (code) {
    const text = readFileSync(this.resourcePath)
    const hash = createHash('sha256').update(text).digest('hex').slice(0, 12)
    const name = `druxt-example/${hash}.txt`
    // The server's build has no files that a browser can ask for.
    if (this.target === 'web') this.emitFile(name, text)
    lines.push(
      give('__packageCode', `__webpack_public_path__ + ${JSON.stringify(name)}`)
    )
  }
  return add(lines)
}
