import { pathUnder, withoutEndSlash } from '../../src/runtime/slashes'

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

test('pathUnder is the rest of a path in a directory, or null', () => {
  expect(pathUnder('/drupal/jsonapi', '/drupal/')).toBe('/jsonapi')
  expect(pathUnder('/drupal', '/drupal')).toBe('/')
  expect(pathUnder('/drupal-two/jsonapi', '/drupal')).toBeNull()
  expect(pathUnder('/jsonapi', '/')).toBe('/jsonapi')
})
