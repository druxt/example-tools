/** The colours an example can set, and the custom property of each. */
export const COLORS = {
  bar: 'bar',
  barText: 'bar-text',
  button: 'button',
  buttonText: 'button-text',
  accent: 'accent',
  accentText: 'accent-text',
  ink: 'ink',
  mutedInk: 'ink-2',
  paper: 'paper',
  tint: 'paper-2',
  line: 'line',
  font: 'font',
  mono: 'mono',
}

/**
 * The example's colours as styles.
 *
 * @param {Record<string, string>} colors - The `colors` option.
 * @returns {string} The rule, or nothing when there are none.
 */
export const colorStyles = (colors = {}) => {
  const rules = Object.entries(colors).map(([name, value]) => {
    if (!Object.prototype.hasOwnProperty.call(COLORS, name)) {
      throw new Error(
        `druxtExample.colors has no "${name}". It has: ${Object.keys(
          COLORS
        ).join(', ')}.`
      )
    }
    if (/[;{}<]/.test(value)) {
      throw new Error(`druxtExample.colors.${name} is not one value: ${value}`)
    }
    return `--druxt-example-${COLORS[name]}:${value}`
  })
  // One more element than a `:root` rule, so the order of the page's styles
  // doesn't matter.
  return rules.length ? `html:root{${rules.join(';')}}` : ''
}
