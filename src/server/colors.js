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

/** What the stylesheet has, for a colour that an example does not set. */
export const DEFAULTS = {
  bar: '#16202b',
  barText: '#e5ecf1',
  button: '#68cb9f',
  buttonText: '#08121b',
  accent: '#036397',
  accentText: '#ffffff',
  ink: '#1f2937',
  mutedInk: '#526071',
  paper: '#ffffff',
  tint: '#f4f7fa',
}

// The text each of these has on it.
const PAIRS = [
  ['barText', 'bar'],
  ['buttonText', 'button'],
  ['accentText', 'accent'],
  ['accent', 'paper'],
  ['accent', 'tint'],
  ['ink', 'paper'],
  ['ink', 'tint'],
  ['mutedInk', 'paper'],
  ['mutedInk', 'tint'],
]

const channels = (hex) => {
  const [, digits] = /^#([\da-f]{3}|[\da-f]{6})$/i.exec(hex) || []
  if (!digits) return null
  const pairs =
    digits.length === 3
      ? [...digits].map((one) => one + one)
      : digits.match(/../g)
  return pairs.map((pair) => parseInt(pair, 16) / 255)
}

const light = (rgb) =>
  rgb
    .map((c) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4))
    .reduce((sum, c, index) => sum + c * [0.2126, 0.7152, 0.0722][index], 0)

/** WCAG's contrast of two colours, each as its red, green and blue. */
export const contrast = (one, two) => {
  const [low, high] = [light(one), light(two)].sort((a, b) => a - b)
  return (high + 0.05) / (low + 0.05)
}

const mix = (top, under, share) =>
  top.map((c, index) => c * share + under[index] * (1 - share))

/**
 * Which of an example's colours are hard to read together: less than 4.5 to
 * 1. A colour that is not a hex value is not checked.
 *
 * @param {Record<string, string>} colors - The `colors` option.
 * @returns {string[]} A line for each pair, none when all are clear.
 */
export const faintColors = (colors = {}) => {
  const all = Object.fromEntries(
    Object.entries({ ...DEFAULTS, ...colors }).map(([name, value]) => [
      name,
      channels(value),
    ])
  )
  const { bar, barText, button } = all
  const checks = PAIRS.map(([text, ground]) => [
    `${text} on ${ground}`,
    all[text],
    all[ground],
  ])
  // As the stylesheet mixes them: a pressed button, and the quieter words.
  if (bar && barText && button) {
    checks.push([
      'barText on a pressed button',
      barText,
      mix(button, bar, 0.24),
    ])
  }
  if (bar && barText) {
    checks.push(['quiet text on bar', mix(barText, bar, 0.75), bar])
  }
  return checks
    .filter(([, text, ground]) => text && ground)
    .map(([name, text, ground]) => [name, contrast(text, ground)])
    .filter(([, ratio]) => ratio < 4.5)
    .map(([name, ratio]) => `${name}: ${ratio.toFixed(2)} to 1`)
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
  // The mark has colours of its own on the default bar alone.
  if (colors.bar) {
    rules.push('--druxt-example-bar-mark:var(--druxt-example-bar-text)')
  }
  // One more element than the defaults' `:root`, so the order of the page's
  // styles doesn't matter.
  return rules.length ? `html:root{${rules.join(';')}}` : ''
}
