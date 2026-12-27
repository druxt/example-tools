import 'regenerator-runtime/runtime'
import { copyText } from '../../src/runtime/copy'

/** A document whose older copy command answers `result`, or throws it. */
const older = (result) => {
  const area = document.createElement('textarea')
  return {
    area,
    createElement: () => area,
    body: document.body,
    execCommand: () => {
      if (result instanceof Error) throw result
      return result
    },
  }
}

const denied = {
  clipboard: {
    writeText: async () => {
      throw new Error('denied')
    },
  },
}

describe('copyText', () => {
  test('uses the clipboard where the browser allows it', async () => {
    const writeText = jest.fn(async () => {})
    const nav = { clipboard: { writeText } }
    expect(await copyText('a line', nav, older(false))).toBe(true)
    expect(writeText).toHaveBeenCalledWith('a line')
  })

  test.each([
    [true, true],
    [false, false],
    [new Error('blocked'), false],
  ])(
    'says whether the older way worked, and tidies up: %s',
    async (result, copied) => {
      const doc = older(result)
      expect(await copyText('a line', denied, doc)).toBe(copied)
      expect(doc.area.value).toBe('a line')
      expect(doc.area.isConnected).toBe(false)
    }
  )

  test("is for this page's browser unless given another", async () => {
    // jsdom has neither way.
    expect(await copyText('a line')).toBe(false)
  })
})
