import { withoutEndSlash } from './slashes.js'

/** Where the site's own server shows a file, and where it opens one. */
export const SOURCE = '_example/source'
export const OPEN = '_example/open'

const address = ({ base }, path) => `${withoutEndSlash(base)}/${path}`

/**
 * Reads one of the example's own files.
 *
 * @param {object} tools - The tools object.
 * @param {string} file - The file, from the application's directory.
 * @param {string} [at] - The address of its text, for a file of a package.
 * @returns {Promise<string>} Its text. It rejects when the site has no copy.
 */
export const readFile = async (tools, file, at = '') => {
  if (!tools.code) throw new Error('The example does not show its code.')
  const response = await fetch(at || address(tools, `${SOURCE}/${file}`))
  // A static host can answer for a file it lacks with a page of its own.
  const { ok, headers } = response
  if (!ok || /html/.test(headers.get('content-type') || '')) {
    throw new Error(`There is no ${file} here.`)
  }
  return response.text()
}

/**
 * Opens a file in the editor of the person running the site.
 *
 * @param {object} tools - The tools object.
 * @param {string} file - The file, from the application's directory.
 * @param {string} [line] - What the line to go to has in it.
 * @returns {Promise<boolean>} Whether the editor was started.
 */
export const openFile = async (tools, file, line = '') => {
  try {
    const at = line && `&line=${encodeURIComponent(line)}`
    const query = `?file=${encodeURIComponent(file)}${at}`
    const response = await fetch(address(tools, OPEN) + query, {
      method: 'POST',
    })
    return response.ok
  } catch (e) {
    return false
  }
}
