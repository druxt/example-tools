// A component that one of Druxt's packages has, which can draw a part of the
// page as a file of the example's does. The tools' own are not the page's.
const PACKAGED =
  /^node_modules\/(?!@druxt\/example-tools\/)(druxt(?:-[\w-]+)?|@druxt(?:-contrib)?\/[\w-]+)\/(?:(?!node_modules\/)[\w-][\w.-]*\/)*[\w-][\w.-]*\.vue$/

/** A path from the last `node_modules` in it, or nothing without one. */
export const inPackages = (path) => {
  const at = path.lastIndexOf('/node_modules/')
  return at < 0 ? '' : path.slice(at + 1)
}

/**
 * The Druxt package that a component's file is in.
 *
 * @param {string} [file] - The file, from the application's directory.
 * @returns {string} The package's name, or nothing for any other file.
 */
export const packageOf = (file = '') => (file.match(PACKAGED) || [])[1] || ''
