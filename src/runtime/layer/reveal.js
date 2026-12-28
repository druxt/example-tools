// The widest window, in pixels, whose panels come from the bottom. The styles
// have the same one.
const NARROW = 900

export const isNarrow = () => window.innerWidth < NARROW

/** How much of the window's top the bar has now. */
export const barBottom = () => {
  const bar = document.querySelector('.druxt-example-bar')
  return bar ? Math.max(0, bar.getBoundingClientRect().bottom) : 0
}

/** Whether a part has more of the window free on its left than on its right. */
export const isRight = (el) => {
  const { left, width } = el.getBoundingClientRect()
  return left > window.innerWidth - left - width
}

/** Brings a part of the page to where a panel leaves it to be seen. */
export const reveal = (el) =>
  el.scrollIntoView({ block: isNarrow() ? 'start' : 'center' })
