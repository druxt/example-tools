import { TextEncoder } from 'util'
import 'regenerator-runtime/runtime'
import { addressOf, ask, scrub, sizeOf } from '../../src/runtime/ask'

const page = 'https://shop.example.com/en/recipes'

describe('addressOf', () => {
  const of = (path, base) => addressOf(path, { base, page })

  test("is on this site, or on the site's Drupal", () => {
    expect(of('/jsonapi/node/recipe?include=uid&sort=-title')).toEqual({
      request: '/jsonapi/node/recipe?include=uid&sort=-title',
      href: 'https://shop.example.com/jsonapi/node/recipe?include=uid&sort=-title',
      path: '/jsonapi/node/recipe',
      query: [
        ['include', 'uid'],
        ['sort', '-title'],
      ],
    })
    expect(of('/jsonapi', 'https://api.example.com/drupal/')).toMatchObject({
      request: '/jsonapi',
      href: 'https://api.example.com/drupal/jsonapi',
    })
    expect(
      of('https://api.example.com/jsonapi', 'https://api.example.com')
    ).toMatchObject({ request: '/jsonapi' })
    // A whole address has Drupal's directory in it already.
    expect(
      of(
        'https://api.example.com/drupal/jsonapi',
        'https://api.example.com/drupal/'
      )
    ).toMatchObject({
      request: '/jsonapi',
      href: 'https://api.example.com/drupal/jsonapi',
      path: '/jsonapi',
    })
    expect(
      of('https://api.example.com/other', 'https://api.example.com/drupal')
    ).toMatchObject({
      request: 'https://api.example.com/other',
      href: 'https://api.example.com/other',
    })
    // This site's own, where its Drupal is somewhere else.
    expect(
      of('https://shop.example.com/jsonapi', 'https://api.example.com')
    ).toMatchObject({
      request: 'https://shop.example.com/jsonapi',
      href: 'https://shop.example.com/jsonapi',
    })
    expect(addressOf('/jsonapi').href).toBe('http://localhost/jsonapi')
  })

  test.each([
    'https://elsewhere.example.com/jsonapi',
    '//elsewhere.example.com/jsonapi',
    '/\\elsewhere.example.com/jsonapi',
    'http://shop.example.com/jsonapi',
    'javascript:alert(1)',
    'data:application/json,{}',
    'https://',
  ])('is nowhere for %s', (path) => {
    expect(of(path)).toBeNull()
  })

  test('has no way to say another site with its slashes', () => {
    expect(
      of('https://shop.example.com//elsewhere.example.com/x')
    ).toMatchObject({ request: '/elsewhere.example.com/x' })
    // The same after Drupal's directory is taken off.
    expect(
      of(
        'https://api.example.com/drupal//elsewhere.example.com/x',
        'https://api.example.com/drupal/'
      )
    ).toMatchObject({
      request: '/elsewhere.example.com/x',
      href: 'https://api.example.com/drupal/elsewhere.example.com/x',
    })
  })

  test('has no credential in any of its parts', () => {
    const address = of('/jsonapi?access_token=abc123&page[limit]=3')
    expect(JSON.stringify(address)).not.toMatch(/abc123|access_token/)
    expect(address.query).toEqual([['page[limit]', '3']])
  })
})

test('scrub takes the credentials out of an answer, and leaves the rest', () => {
  const encoded = 'access_token'.replace(/_/g, '%5F')
  const link = 'https://api.example.com/jsonapi?include=uid&access_token=abc#x'
  const answer = {
    data: [
      { id: 1, attributes: { title: 'A token of thanks?', nothing: null } },
    ],
    links: { self: { href: link } },
    text: '<a href="/x?a=1&amp;session=abc">',
    csrf_token: 'abc',
    password: ['abc'],
    api_key: 'abc',
    accessToken: { value: 'abc' },
    encoded: `/jsonapi?${encoded}=abc&filter[token]=kept`,
    inside: '/continue?url=/jsonapi?access_token=abc&a=what?',
    insideEncoded: `/continue?url=${encodeURIComponent('/a?jwt=abc')}`,
    secret: null,
    has_password: true,
    tokens: 2,
    count: 2,
  }
  const clean = scrub(answer)
  expect(JSON.stringify(clean)).not.toContain('abc')
  expect(clean).toMatchObject({
    data: answer.data,
    links: {
      self: {
        href: 'https://api.example.com/jsonapi?include=uid&access_token=…#x',
      },
    },
    csrf_token: '…',
    password: '…',
    api_key: '…',
    accessToken: '…',
    encoded: `/jsonapi?${encoded}=…&filter[token]=kept`,
    inside: '/continue?url=/jsonapi?access_token=…&a=what?',
    insideEncoded: `/continue?url=${encodeURIComponent('/a?jwt=…')}`,
    secret: null,
    has_password: true,
    tokens: 2,
    count: 2,
  })
})

test('scrub takes the login out of a link', () => {
  expect(scrub('https://ana:p@ss.word@example.com/a?b=1')).toBe(
    'https://example.com/a?b=1'
  )
  expect(scrub('<a href="//ana@example.com">me@example.com</a>')).toBe(
    '<a href="//example.com">me@example.com</a>'
  )
  const inside = (address) => `/go?to=${encodeURIComponent(address)}&a=1`
  const given = inside('https://ana:pass@example.com/')
  expect(scrub(given)).toBe(inside('https://example.com/'))
  expect(addressOf(given).request).toBe(inside('https://example.com/'))
  // An address with one in its path has no login.
  const page = 'https://example.com/@ana?mail=me@example.com'
  expect(scrub(page)).toBe(page)
})

test('takes a login out of an address, and not what is around it', () => {
  const secret =
    '/jsonapi?next=https://example.com&password=user@end.example.com'
  expect(scrub(secret)).toBe('/jsonapi?next=https://example.com&password=…')
  const other = '/jsonapi?next=https://example.com&mail=me@example.org'
  expect(scrub(other)).toBe(other)
  const path = 'https://example.com/a//ana@example.org'
  expect(scrub(path)).toBe(path)
  expect(scrub('/jsonapi?next=//ana:p&ss@example.com&a=b@c')).toBe(
    '/jsonapi?next=//example.com&a=b@c'
  )
  expect(scrub('Is it here? "https://ana:p&a=b@example.com"')).toBe(
    'Is it here? "https://example.com"'
  )
})

test('sizeOf is in the unit that suits', () => {
  expect([12, 51200, 2.34e6].map(sizeOf)).toEqual(['12 B', '51 KB', '2.3 MB'])
})

describe('ask', () => {
  beforeAll(() => (global.TextEncoder = TextEncoder))
  afterAll(() => delete global.TextEncoder)

  const address = { request: '/jsonapi/node/page' }
  const answers = (response) => ({ get: jest.fn(async () => response) })
  const fails = (response) => ({
    get: jest.fn(async () => {
      throw Object.assign(new Error('x'), { response })
    }),
  })

  test('gets the address with the client, and says how it went', async () => {
    const data = { data: [{ id: 'é' }] }
    const axios = answers({
      data,
      status: 200,
      statusText: 'OK',
      headers: { 'set-cookie': 'SESS=1' },
      config: { headers: { Authorization: 'Bearer abc' } },
      request: { responseText: JSON.stringify(data) },
    })
    const result = await ask(axios, address)
    expect(axios.get).toHaveBeenCalledWith('/jsonapi/node/page', {
      headers: { Accept: 'application/vnd.api+json' },
    })
    expect(result).toEqual({
      status: 200,
      reason: 'OK',
      ok: true,
      ms: expect.any(Number),
      size: '22 B',
      data,
      message: '',
      errors: [],
      // The site sends a header of its own with it.
      canOpen: false,
    })
    expect(JSON.stringify(result)).not.toMatch(/SESS|Bearer/)
  })

  test.each([
    [{ data: [] }, 'empty'],
    [{ data: null }, 'empty'],
    [{ data: { id: 1 } }, ''],
    [{ links: {} }, ''],
    ['<!doctype html>', 'notJson'],
    ['', 'notJson'],
  ])('says so of an answer with nothing in it: %j', async (data, message) => {
    const result = await ask(answers({ data, status: 200 }), address)
    expect(result).toMatchObject({ message, ok: true })
  })

  test.each([
    [401, 'denied'],
    [403, 'denied'],
    [404, 'notFound'],
    [503, 'resetting'],
    [500, 'failed'],
  ])(
    'reads a %i as %s, with what Drupal says of it',
    async (status, message) => {
      const data = {
        errors: [
          {
            title: 'Forbidden',
            detail: "The 'access x' permission is needed.",
          },
          { title: 'Only a title' },
          {},
        ],
      }
      const result = await ask(fails({ data, status }), address)
      expect(result).toMatchObject({
        status,
        message,
        ok: false,
        errors: ["The 'access x' permission is needed.", 'Only a title'],
      })
      const page = await ask(fails({ data: '<html>', status }), address)
      expect(page).toMatchObject({ data: undefined, errors: [], message })
    }
  )

  test('can be opened by itself with none but the usual headers', async () => {
    const headers = { Accept: 'x', 'Content-Type': 'x', common: { X: 1 } }
    const response = { data: {}, status: 200, config: { headers } }
    expect(await ask(answers(response), address)).toMatchObject({
      canOpen: true,
    })
  })

  test('says when there was no answer at all', async () => {
    expect(await ask(fails(), address)).toEqual({
      ms: expect.any(Number),
      message: 'noAnswer',
      errors: [],
      ok: false,
      canOpen: true,
    })
  })
})

test('a credential goes by the same names in an address and in an answer', () => {
  for (const name of ['pass', 'user_pass', 'accessKey', 'account[pass]']) {
    const { href } = addressOf(`/jsonapi?${name}=hush&page=2`, {
      page: 'https://example.com/',
    })
    expect(href).toBe('https://example.com/jsonapi?page=2')
    expect(scrub(`/jsonapi?${name}=hush&b=1`)).toBe(`/jsonapi?${name}=…&b=1`)
  }
  expect(scrub({ pass: 'hush', accessKey: 'hush' })).toEqual({
    pass: '…',
    accessKey: '…',
  })
  // A name that only has one of them in a longer word is another thing.
  expect(scrub('/jsonapi?bypass=1&compass=n')).toBe(
    '/jsonapi?bypass=1&compass=n'
  )
  expect(scrub({ bypass: 'yes' })).toEqual({ bypass: 'yes' })
})

test('scrub takes no longer for each address the more there are', () => {
  const count = 60000
  const started = Date.now()
  expect(scrub('https://a:b@example.com/a '.repeat(count))).toBe(
    'https://example.com/a '.repeat(count)
  )
  // Well under a second. A search back from each took over ten.
  expect(Date.now() - started).toBeLessThan(2000)
})

test('scrub sees where a query ends, with more than one address in a text', () => {
  expect(
    scrub(
      '/a?next=//ana:p&ss@example.com&b=c@d "//ana:p&a=b@example.com" /b?to=//eve:x@example.com&c=d@e'
    )
  ).toBe(
    '/a?next=//example.com&b=c@d "//example.com" /b?to=//example.com&c=d@e'
  )
})
