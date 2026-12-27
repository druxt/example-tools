/** How much of the window's top the bar has now. */
export const barBottom = () => {
  const bar = document.querySelector('.druxt-example-bar')
  return bar ? Math.max(0, bar.getBoundingClientRect().bottom) : 0
}
