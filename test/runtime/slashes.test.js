import { withoutEndSlash } from '../../src/runtime/slashes'

describe('withoutEndSlash', () => {
  test('takes the slashes off the end, and leaves the others', () => {
    expect(withoutEndSlash('https://drupal.example/en//')).toBe(
      'https://drupal.example/en'
    )
    expect(withoutEndSlash('/en')).toBe('/en')
    expect(withoutEndSlash('//')).toBe('')
    expect(withoutEndSlash('')).toBe('')
  })
})
