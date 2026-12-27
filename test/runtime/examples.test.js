import { EXAMPLES, examplesFor } from '../../src/runtime/examples'
import { createTools } from '../../src/runtime/tools'

const shown = (list) => list.map(({ id, on }) => (on ? `${id}, here` : id))

describe('examplesFor', () => {
  const of = (current, examples = EXAMPLES) =>
    shown(examplesFor(examples, current))

  test('has the live ones, and the current one marked by its name', () => {
    expect(of({ name: 'Umami' })).toEqual(['umami, here', 'commerce'])
    expect(of({ name: 'shop' })).toEqual(['umami', 'commerce'])
  })

  test('has one with no address on its own site alone', () => {
    const own = EXAMPLES.map((one) =>
      one.id === 'commerce' ? { ...one, href: '' } : one
    )
    expect(of({ name: 'Umami' }, own)).not.toContain('commerce')
    expect(of({ name: 'Commerce' }, own)).toContain('commerce, here')
  })

  test('finds the current one by its id first', () => {
    expect(of({ id: 'commerce', name: 'Umami' })).toEqual([
      'umami',
      'commerce, here',
    ])
  })

  test('has none with no other to go to', () => {
    expect(of({ name: 'Umami' }, EXAMPLES.slice(0, 1))).toEqual([])
    expect(of({ name: 'Umami' }, [])).toEqual([])
  })
})

describe('tools.examples', () => {
  const one = { id: 'a', title: { en: 'One', es: 'Uno' }, href: '/a' }

  test("is the package's list, the example's own, or none", () => {
    expect(shown(createTools({ name: 'Umami' }).examples())).toContain(
      'umami, here'
    )
    const tools = createTools({ examples: [one], lang: 'es' })
    expect(tools.examples()).toEqual([
      { ...one, on: false, title: 'Uno', text: '' },
    ])
    expect(createTools({ examples: false }).examples()).toEqual([])
  })

  test('finds the current one by its title in any language', () => {
    const examples = [one, { id: 'b', title: 'Two', href: '/b' }]
    for (const name of ['One', 'Uno']) {
      const tools = createTools({ examples, lang: 'es', name })
      expect(shown(tools.examples())).toEqual(['a, here', 'b'])
    }
  })
})
