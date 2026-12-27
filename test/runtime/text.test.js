// cspell:ignore Notas Menü Hola
import { inLanguage, mergeText, TEXT, word } from '../../src/runtime/text'

describe('the words', () => {
  test('are the same ones in each language, with the same names in them', () => {
    const names = (text) => (text.match(/\{\w+\}/g) || []).sort()
    expect(Object.keys(TEXT.es)).toEqual(Object.keys(TEXT.en))
    for (const [key, text] of Object.entries(TEXT.en)) {
      expect([key, names(TEXT.es[key])]).toEqual([key, names(text)])
    }
  })

  test('come in the language asked for, or the nearest there is', () => {
    expect(word('notes', { code: 'es' })).toBe('Notas')
    expect(word('notes', { code: 'es-MX' })).toBe('Notas')
    expect(word('notes', { code: 'de' })).toBe('Notes')
    expect(word('notes')).toBe('Notes')
    expect(word('nothing')).toBe('nothing')
  })

  test("have an example's own over them, and values in them", () => {
    const text = { en: { notes: 'Hints' }, de: { menu: 'Menü' } }
    expect(word('notes', { code: 'en', text })).toBe('Hints')
    expect(word('menu', { code: 'de', text })).toBe('Menü')
    // A language with only some of the words has the rest in English.
    expect(word('notes', { code: 'de', text })).toBe('Hints')
    expect(word('session', { values: { code: 'K7' } })).toBe('Session K7')
    expect(word('session')).toBe('Session {code}')
  })
})

test('inLanguage has a text, or one for each language', () => {
  const both = { en: 'Hello', es: 'Hola' }
  expect(inLanguage('Hello', 'es')).toBe('Hello')
  expect(inLanguage(both, 'es')).toBe('Hola')
  expect(inLanguage(both, 'fr')).toBe('Hello')
  expect(inLanguage({ es: 'Hola' }, 'fr')).toBe('Hola')
  expect(inLanguage({})).toBe('')
  expect(inLanguage()).toBe('')
  expect(inLanguage(null)).toBe('')
})

test('mergeText goes a word at a time', () => {
  expect(
    mergeText({ en: { a: '1', b: '2' } }, undefined, {
      en: { b: '3' },
      es: { a: '4' },
    })
  ).toEqual({ en: { a: '1', b: '3' }, es: { a: '4' } })
})
