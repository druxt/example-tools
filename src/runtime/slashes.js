/**
 * A text with no slash at its end. It counts back, as a pattern for this is
 * slow on a long run of slashes.
 *
 * @param {string} text - The text.
 * @returns {string} The text up to its last slashes.
 */
export const withoutEndSlash = (text) => {
  let end = text.length
  while (text[end - 1] === '/') end--
  return text.slice(0, end)
}

/**
 * A path without the directory it is in, for a client whose base has it.
 *
 * @param {string} path - The path.
 * @param {string} directory - The base's own path, such as `/drupal`.
 * @returns {string|null} The rest, or null for a path that is not in there.
 */
export const pathUnder = (path, directory) => {
  const root = withoutEndSlash(directory)
  if (path === root) return '/'
  return path.startsWith(`${root}/`) ? path.slice(root.length) : null
}
