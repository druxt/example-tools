/**
 * @jest-environment node
 */
import { createTools, useDruxtExample } from '../../src/runtime/tools'

// The components are drawn on the server too, where there is no window.
test('the tools work with no window or document', () => {
  const tools = createTools({ notice: 'Live' })
  tools.toggleNotes()
  tools.toggleOverlay()
  expect(tools).toMatchObject({ notes: false, overlay: true })
  // Another visitor's page can be in the middle of being drawn.
  expect(useDruxtExample()).toBeNull()
})
