import control from '../../src/runtime/no-control'
import language from '../../src/runtime/no-language'
import reset from '../../src/runtime/no-reset'
import status from '../../src/runtime/no-status'
import steps from '../../src/runtime/no-steps'
import text from '../../src/runtime/no-text'

test('an example that names none of its own files has none', () => {
  expect([control, language, reset, status]).toEqual([null, null, null, null])
  expect([steps, text]).toEqual([[], {}])
})
