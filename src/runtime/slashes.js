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
