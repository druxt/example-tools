// cspell:ignore Una revista gastronómica dos idiomas tienda con carrito compra sitio ayuntamiento tres diseños
/** Where every Druxt example is listed. */
export const ALL_EXAMPLES = 'https://github.com/druxt/druxt-examples'

/**
 * The Druxt examples a visitor can go to. One with no address is not live yet,
 * so it shows on its own site alone.
 */
export const EXAMPLES = [
  {
    id: 'umami',
    title: 'Umami',
    text: {
      en: 'A food magazine, in two languages',
      es: 'Una revista gastronómica, en dos idiomas',
    },
    href: 'https://umami.demo.druxtjs.org',
  },
  {
    id: 'commerce',
    title: 'Commerce',
    text: {
      en: 'A shop, with a cart and a checkout',
      es: 'Una tienda, con carrito y compra',
    },
    href: 'https://commerce.demo.druxtjs.org',
  },
  {
    id: 'localgov',
    title: 'LocalGov',
    text: {
      en: 'A council site, in three designs',
      es: 'El sitio de un ayuntamiento, en tres diseños',
    },
    href: '',
  },
]

const same = (one, two) =>
  !!one && String(one).toLowerCase() === String(two || '').toLowerCase()

// A title can be one for each language, and the name is in any of them.
const isCalled = (title, name) =>
  (title && typeof title === 'object' ? Object.values(title) : [title]).some(
    (one) => same(one, name)
  )

/**
 * The examples to show in the bar, with the current one marked.
 *
 * @param {object[]} examples - The list, each `{ id, title, text, href }`.
 * @param {object} current - The site's own `id`, or the `name` to find it by.
 * @returns {object[]} Those to show, or none when there is no other to go to.
 */
export const examplesFor = (examples, { id, name }) => {
  const all = examples
    .map((one) => ({
      ...one,
      on: id
        ? same(one.id, id)
        : same(one.id, name) || isCalled(one.title, name),
    }))
    .filter(({ href, on }) => href || on)
  return all.some(({ on }) => !on) ? all : []
}
