const { test, expect } = require('@playwright/test')

/**
 * End-to-end checks against the example application.
 *
 * Unit tests establish that the Nuxt module registers its components
 * directory. They cannot establish that the module loads inside a real Nuxt
 * application against a real Drupal backend, which is the only thing a
 * consumer of the module actually cares about.
 *
 * These are deliberately thin. A template's tests are read as an example of
 * what to write, so they should show the shape rather than exhaustively cover
 * a component that every consumer is going to replace.
 */

test.describe('the example application', () => {
  test('serves the page the module contributes to', async ({ page }) => {
    const response = await page.goto('/')
    expect(response.status()).toBe(200)
  })

  test('has the bar, the notes and the components', async ({ page }) => {
    await page.goto('/')
    const note = page.getByRole('complementary', {
      name: 'How this page works',
    })
    await expect(note).toBeVisible()
    // A phone has the switches in the bar's menu. The one that shows is used.
    const notes = page
      .getByRole('button', { name: /^Notes/ })
      .filter({ visible: true })
    const isPhone = page.viewportSize().width < 860
    const menu = page.locator('.druxt-example-bar__menu > summary')
    if (isPhone) await menu.click()
    await expect(notes).toHaveAttribute('aria-pressed', 'true')
    await notes.click()
    await expect(note).toBeHidden()
    // The next page load keeps it so.
    await page.reload()
    await expect(note).toBeHidden()
    if (isPhone) await menu.click()
    await expect(notes).toHaveAttribute('aria-pressed', 'false')
    await notes.click()
    await expect(note).toBeVisible()
    if (isPhone) await page.keyboard.press('Escape')
    // The note's button shows the code of the file it names, and Escape puts
    // the keyboard back on the button.
    const show = note.getByText('Show the code')
    await show.click()
    await expect(
      page.getByRole('complementary', { name: 'index.vue' })
    ).toContainText('<DruxtExampleBar />')
    await page.keyboard.press('Escape')
    await expect(show).toBeFocused()
    // The drawer asks as it opens. What the backend answers is for the unit
    // tests, as it depends on its CORS settings for the example's origin.
    await page
      .locator('.druxt-example-drawer')
      .getByRole('button', { name: 'Raw JSON:API' })
      .click()
    await expect(
      page.locator('.druxt-example-drawer .druxt-example-raw')
    ).toContainText('/jsonapi')
    // Reset is not configured in the example, so it renders nothing.
    await expect(
      page.getByRole('button', { name: 'Reset the site' })
    ).toHaveCount(0)
  })

  test('has "Try it", closed until it is asked for', async ({ page }) => {
    await page.goto('/')
    const guide = page.getByRole('complementary', { name: 'Try it' })
    await expect(guide).toBeHidden()
    const open = page.getByRole('button', { name: 'Try it' })
    await open.click()
    await expect(guide).toContainText('An example. Nothing here is kept.')
    await guide.getByRole('button', { name: 'Close' }).click()
    await expect(guide).toBeHidden()
    await expect(open).toBeFocused()
  })

  test('keeps its code readable where a site has a look for code', async ({
    page,
  }) => {
    await page.goto('/')
    // As Bulma has it, after the package's own styles.
    await page.addStyleTag({
      content: 'code, pre { background: #f5f5f5; color: #c00; padding: 9px }',
    })
    await page.getByRole('button', { name: 'Try it' }).click()
    const line = page.locator('.druxt-example-diff code').first()
    await expect(line).toBeVisible()
    await expect(line).toHaveCSS('background-color', 'rgba(0, 0, 0, 0)')
    await expect(line).toHaveCSS('padding', '0px')
    await expect(line).not.toHaveCSS('color', 'rgb(204, 0, 0)')
  })

  test('lays a request out for the room it has', async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 800 })
    await page.goto('/')
    const drawer = page.locator('.druxt-example-drawer')
    await drawer.getByRole('button', { name: 'Raw JSON:API' }).click()
    const request = drawer.locator('.druxt-example-raw__request')
    const columns = () =>
      request.evaluate(
        (el) => getComputedStyle(el).gridTemplateColumns.split(' ').length
      )
    await expect.poll(columns).toBe(2)
    // In a sidebar, the names go over their values, however wide the window.
    await drawer.evaluate((el) => (el.style.width = '350px'))
    await expect.poll(columns).toBe(1)
  })

  test('starts a panel lower for a site that says so', async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 800 })
    await page.goto('/')
    await page.getByRole('button', { name: 'Try it' }).click()
    const guide = page.getByRole('complementary', { name: 'Try it' })
    // From where the bar ends, which is lower on a page with a margin.
    const below = () =>
      guide.evaluate(
        (el) =>
          el.getBoundingClientRect().top -
          document.querySelector('.druxt-example-bar').getBoundingClientRect()
            .bottom
      )
    await expect.poll(below).toBe(12)
    // First in the head, where the package's own styles come after it.
    await page.evaluate(() => {
      const style = document.createElement('style')
      style.textContent = 'html { --druxt-example-panel-top: 80px }'
      document.head.prepend(style)
    })
    await expect.poll(below).toBe(80)
  })

  test('matches the committed baseline @visual', async ({ page }) => {
    await page.goto('/')
    // Fonts and images settle after load; without this the first render is
    // captured mid-layout and every run differs from every other.
    await page.waitForLoadState('networkidle')
    await expect(page).toHaveScreenshot('home.png', { fullPage: true })
  })
})
