// cspell:ignore Notas Hola oken
import 'regenerator-runtime/runtime'
import {
  attachRequestLog,
  cleanUrl,
  createTools,
  useDruxtExample,
  withoutSecrets,
} from '../../src/runtime/tools'

// Runs a request through interceptors the way axios would.
const fakeAxios = () => {
  const request = []
  const response = []
  return {
    interceptors: {
      request: { use: (fn) => request.push(fn) },
      response: { use: (ok, fail) => response.push([ok, fail]) },
    },
    async run(config, res) {
      let c = config
      for (const fn of request) c = fn(c)
      let out = { ...res, config: c }
      for (const [ok] of response) out = await ok(out)
      return out
    },
    async fail(config, error) {
      let c = config
      for (const fn of request) c = fn(c)
      error.config = c
      await this.failRaw(error)
    },
    async failRaw(error) {
      for (const [, fail] of response) {
        await fail(error).catch(() => {})
      }
    },
  }
}

const notFound = () =>
  Object.assign(new Error('x'), { response: { status: 404, headers: {} } })

const kept = () => JSON.parse(window.localStorage.getItem('druxt-example'))
const hidden = () =>
  document.documentElement.classList.contains('druxt-example-no-notes')

describe('createTools', () => {
  beforeEach(() => {
    window.localStorage.clear()
    window.innerWidth = 1280
    document.documentElement.className = ''
  })

  test('has what the example named, and is reachable through useDruxtExample', () => {
    const tools = createTools({
      name: 'Umami',
      source: 'https://example.com/repo/',
      notice: 'Live',
    })
    expect(useDruxtExample()).toBe(tools)
    expect(tools).toMatchObject({
      enabled: true,
      name: 'Umami',
      source: 'https://example.com/repo',
      notice: 'Live',
      steps: [],
      control: null,
      reset: null,
      requests: [],
    })
    tools.setSession('K7QF2M')
    expect(tools.session).toBe('K7QF2M')
    tools.setSession()
    expect(tools.session).toBe('')
  })

  test('uses the Vue it is given', () => {
    const observable = jest.fn((o) => o)
    createTools({}, { observable })
    expect(observable).toHaveBeenCalledTimes(1)
  })

  test('starts as the server drew it, and restores what the visitor chose', () => {
    window.localStorage.setItem(
      'druxt-example',
      '{"guide":false,"notes":false,"overlay":true,"step":1}'
    )
    const tools = createTools({ steps: [{}, {}] })
    expect(tools).toMatchObject({ guide: false, notes: true, overlay: false })
    tools.restore()
    expect(tools).toMatchObject({
      guide: false,
      notes: false,
      overlay: true,
      step: 1,
    })
    expect(hidden()).toBe(true)
  })

  test('opens the guide for a visitor who left it open, if it has steps', () => {
    const opens = (steps) => {
      const tools = createTools({ steps })
      tools.restore()
      return tools.guide
    }
    // It could be over what a new visitor came to press.
    expect(opens([{}])).toBe(false)
    window.localStorage.setItem('druxt-example', '{"guide":true}')
    expect(opens([{}])).toBe(true)
    expect(opens([])).toBe(false)
  })

  test('keeps each choice, and hides the notes with one class', () => {
    const tools = createTools({ steps: [{}, {}] })
    tools.toggleNotes()
    expect(hidden()).toBe(true)
    tools.toggleNotes(true)
    expect(hidden()).toBe(false)
    tools.toggleOverlay()
    tools.toggleGuide(true)
    tools.choose(1)
    // There is no such step.
    tools.choose(7)
    expect(kept()).toEqual({ guide: true, notes: true, overlay: true, step: 1 })
    // All of them closed is a choice too.
    tools.choose(-1)
    const again = createTools({ steps: [{}, {}] })
    again.restore()
    expect(again.step).toBe(-1)
  })

  test('works in a browser that keeps nothing, or something else', () => {
    for (const text of ['not json', 'null', '{"notes":"no","step":"x"}']) {
      window.localStorage.setItem('druxt-example', text)
      const tools = createTools({ steps: [{}] })
      tools.restore()
      expect(tools).toMatchObject({ guide: false, notes: true, step: 0 })
    }
    const descriptor = Object.getOwnPropertyDescriptor(window, 'localStorage')
    Object.defineProperty(window, 'localStorage', {
      configurable: true,
      get() {
        throw new Error('denied')
      },
    })
    try {
      const tools = createTools({})
      tools.restore()
      tools.toggleOverlay()
      expect(tools.overlay).toBe(true)
    } finally {
      Object.defineProperty(window, 'localStorage', descriptor)
    }
  })

  test('links to a file where it is in the repository', () => {
    const tools = createTools({
      source: 'https://example.com/repo',
      branch: '1.0.x',
      directory: '/nuxt/',
    })
    expect(tools.link('pages/index.vue')).toBe(
      'https://example.com/repo/blob/1.0.x/nuxt/pages/index.vue'
    )
    expect(tools.link('')).toBe('')
    // The repository has no copy of a package.
    expect(tools.link('node_modules/druxt-menu/dist/DruxtMenu.vue')).toBe('')
    const bare = createTools({})
    expect(bare.link('pages/index.vue')).toBe('')
    expect(bare.path('/pages/index.vue')).toBe('pages/index.vue')
  })

  test('shows the code of a part, or of a file, and closes it', () => {
    const tools = createTools({})
    tools.show({ name: 'DruxtMenu', el: document.body })
    expect(tools.selected.name).toBe('DruxtMenu')
    expect(Object.isFrozen(tools.selected)).toBe(true)
    tools.show('pages/index.vue')
    expect(tools.selected).toEqual({
      file: 'pages/index.vue',
      name: 'pages/index.vue',
    })
    tools.close()
    expect(tools.selected).toBeNull()
  })

  test('brings the guide back over the code, and closes it after', () => {
    const tools = createTools({ steps: [{}] })
    tools.toggleGuide()
    tools.show('pages/index.vue')
    tools.toggleGuide()
    expect(tools).toMatchObject({ guide: true, selected: null })
    tools.toggleGuide()
    expect(tools.guide).toBe(false)
    tools.show('pages/index.vue')
    tools.toggleGuide(false)
    expect(tools).toMatchObject({ guide: false, selected: null })
  })

  test("goes away for a dialog of the site's own, and comes back as it was", () => {
    const tools = createTools({ steps: [{}] })
    tools.toggleGuide(true)
    const isAway = () => [
      tools.isAway,
      document.documentElement.classList.contains('druxt-example-away'),
    ]
    tools.away()
    expect(isAway()).toEqual([true, true])
    tools.away(false)
    expect(isAway()).toEqual([false, false])
    expect(tools.guide).toBe(true)
  })

  test('resets with the context, for a visitor who may', async () => {
    expect(createTools({}).canReset()).toBe(false)
    const context = { user: null }
    const reset = jest.fn(async ({ user }) => `Reset by ${user}`)
    expect(createTools({ reset: { default: reset } }).canReset()).toBe(true)
    const available = ({ user }) => user
    const tools = createTools({ context, reset: { default: reset, available } })
    context.user = 'an editor'
    // The server drew the page with no button, so the browser starts so too.
    expect(tools.canReset()).toBe(false)
    tools.restore()
    expect(tools.canReset()).toBe(true)
    expect(await tools.reset()).toBe('Reset by an editor')
    context.user = null
    expect(tools.canReset()).toBe(false)
  })
})

describe('the language', () => {
  afterEach(() => document.documentElement.removeAttribute('lang'))

  test("is the page's own, and changes with it", async () => {
    const tools = createTools({ lang: 'es' })
    expect(tools.t('notes')).toBe('Notas')
    document.documentElement.lang = 'en'
    tools.restore()
    expect(tools.t('notes')).toBe('Notes')
    document.documentElement.lang = 'es'
    await Promise.resolve()
    expect(tools.t('notes')).toBe('Notas')
    document.documentElement.removeAttribute('lang')
    await Promise.resolve()
    expect(tools.locale()).toBe('es')
    const none = createTools({})
    none.restore()
    expect(none.locale()).toBe('en')
  })

  test("is what the example's file says, read as the page draws", () => {
    const context = { route: { path: '/es' } }
    const language = ({ route }) => (route.path === '/es' ? 'es' : '')
    const tools = createTools({ context, language, lang: 'en' })
    tools.restore()
    expect(tools.say({ en: 'Hello', es: 'Hola' })).toBe('Hola')
    context.route = { path: '/' }
    tools.moved()
    expect(tools.moves).toBe(1)
    expect(tools.t('notes')).toBe('Notes')
  })

  test('has more words put over it while the page is open', () => {
    const tools = createTools({ text: { en: { notes: 'Hints' } } })
    tools.setText({ en: { menu: 'More' } })
    expect([tools.t('notes'), tools.t('menu')]).toEqual(['Hints', 'More'])
  })
})

describe('cleanUrl', () => {
  test('leaves out what a credential could be in, and nothing else', () => {
    const clean = (query) => cleanUrl({ url: `/jsonapi?${query}` })
    expect(
      clean(
        'a=1&token=x&session_id=x&api-key=x&X-Signature=x&auth=x&%74oken=x&b=%20'
      )
    ).toBe('/jsonapi?a=1&b=%20')
    // Fields of Drupal's can be called the same.
    const own = 'filter[session.id]=4&include=field_token&sort=secret'
    expect(clean(own)).toBe(`/jsonapi?${own}`)
    expect(clean('%E0%A4%A=1')).toBe('/jsonapi?%E0%A4%A=1')
    // An address as a value, which has a query of its own.
    const inner = encodeURIComponent('/a?jwt=abc&b=1')
    expect(withoutSecrets(`/x?path=${inner}`)).toBe(
      `/x?path=${encodeURIComponent('/a?b=1')}`
    )
    expect(withoutSecrets('/x?path=/a?jwt=abc&c')).toBe('/x?path=/a&c')
    const deep = encodeURIComponent(`/b?to=${inner}`)
    expect(withoutSecrets(`/x?path=${deep}`)).not.toContain('abc')
    for (const kept of ['/x?q=what?', '/x?path=%2Fa%3F%26b%3D1', '/x?q=%zz?']) {
      expect(withoutSecrets(kept)).toBe(kept)
    }
    expect(withoutSecrets('https://example.com/a?token=x#b')).toBe(
      'https://example.com/a#b'
    )
  })

  test.each(['HTTPS://', '//', 'https://', '\\\\'])(
    'drops the user and password after %s',
    (scheme) => {
      const url = `${scheme}reader:abc@api.example.com/jsonapi?sort=title`
      expect(cleanUrl({ url })).toBe('/jsonapi?sort=title')
    }
  )

  test('keeps the path and query, drops the origin and access_token', () => {
    expect(
      cleanUrl({
        baseURL: 'https://api.example.com/',
        url: '/jsonapi/node/page?access_token=secret&include=uid',
      })
    ).toBe('/jsonapi/node/page?include=uid')
    expect(cleanUrl({ url: '/jsonapi?access_token=secret' })).toBe('/jsonapi')
    expect(
      cleanUrl({ url: 'https://drupal.example.com:8080/jsonapi/node/page?a=1' })
    ).toBe('/jsonapi/node/page?a=1')
    expect(cleanUrl()).toBe('')
  })
})

describe('attachRequestLog', () => {
  test('records method, url, status, duration and cache and nothing else', async () => {
    const tools = createTools({})
    const axios = fakeAxios()
    attachRequestLog(axios, tools)
    await axios.run(
      {
        method: 'get',
        url: '/jsonapi/commerce_product/physical?include=variations',
        headers: { Authorization: 'Bearer abc', Cookie: 'SESS=1' },
      },
      { status: 200, headers: { 'x-drupal-cache': 'HIT' } }
    )
    expect(tools.requests).toHaveLength(1)
    const [entry] = tools.requests
    expect(Object.keys(entry).sort()).toEqual([
      'at',
      'cache',
      'method',
      'ms',
      'status',
      'url',
      'where',
    ])
    expect(entry.where).toBe('browser')
    expect(entry.method).toBe('GET')
    expect(entry.url).toBe(
      '/jsonapi/commerce_product/physical?include=variations'
    )
    expect(entry.status).toBe(200)
    expect(entry.cache).toBe('HIT')
    expect(typeof entry.ms).toBe('number')
    expect(JSON.stringify(tools.requests)).not.toMatch(
      /Bearer|SESS|Authorization|Cookie/
    )
  })

  test("starts from the server's requests, records a failure with its status, and keeps the last max", async () => {
    const server = createTools({})
    const serverAxios = fakeAxios()
    attachRequestLog(serverAxios, server, { where: 'server' })
    await serverAxios.run({ url: '/jsonapi/s' }, { status: 200, headers: {} })
    expect(server.requests[0].where).toBe('server')
    const tools = createTools({ requests: server.requests })
    expect(tools.requests.map((r) => r.url)).toEqual(['/jsonapi/s'])
    const axios = fakeAxios()
    attachRequestLog(axios, tools, { max: 2 })
    await axios.fail({ method: 'get', url: '/a' }, notFound())
    const failed = tools.requests.find((r) => r.url === '/a')
    expect(failed.status).toBe(404)
    expect(failed.cache).toBe('')
    await axios.run(
      { url: '/b' },
      { status: 200, headers: { 'x-drupal-dynamic-cache': 'MISS' } }
    )
    expect(tools.requests.find((r) => r.url === '/b').cache).toBe('MISS')
    await axios.run({ method: 'post', url: '/c' }, { status: 201, headers: {} })
    expect(tools.requests.map((r) => r.url)).toEqual(['/b', '/c'])
    expect(tools.requests[0].method).toBe('GET')
    // A failure with no response is recorded as status 0.
    await axios.fail({ url: '/d' }, new Error('network'))
    expect(tools.requests.map((r) => [r.url, r.status])).toEqual([
      ['/c', 201],
      ['/d', 0],
    ])
    // An error with no config, such as a cancelled request, is passed on.
    await axios.failRaw(new Error('cancelled'))
    expect(tools.requests).toHaveLength(2)
  })

  test('tells the browser only what the server asked Drupal for in the open', async () => {
    const tools = createTools({})
    const axios = fakeAxios()
    attachRequestLog(axios, tools, { endpoint: '/api', where: 'server' })
    const baseURL = 'http://cms.example.com/cms'
    const limit = encodeURIComponent('page[limit]')
    const recipes = `/es/api/node/recipe?${limit}=3&views-filter[a]=b`
    for (const url of [
      recipes,
      '/router/translate-path?path=/en',
      'http://cms.example.com/cms/api/node/page?access_token=abc',
      // Not a part of the page.
      '/reset/abc',
      '/apis/abc',
      '/api/node/page?key=abc',
      'http://other.example.com/api/node/page',
    ]) {
      await axios.run({ baseURL, url }, { status: 200 })
    }
    expect(tools.requests.map(({ url }) => url)).toEqual([
      recipes,
      '/router/translate-path?path=/en',
      '/api/node/page',
    ])
    expect(JSON.stringify(tools.requests)).not.toMatch(/abc|example/)
  })

  test('has the parameters given apart, and marks what is not for Drupal', async () => {
    const tools = createTools({})
    const axios = Object.assign(fakeAxios(), {
      getUri: jest.fn(({ params, url }) => `${url}?sort=${params.sort}`),
    })
    attachRequestLog(axios, tools)
    const baseURL = 'https://api.example.com'
    const sort = { url: '/jsonapi/a', params: { sort: 'title' } }
    await axios.run({ baseURL, ...sort }, { status: 200 })
    await axios.run({ baseURL, url: '/jsonapi/b' }, { status: 200 })
    await axios.run(
      { baseURL, url: `${window.location.origin}/jsonapi/c` },
      { status: 200 }
    )
    await axios.run({ baseURL, url: 'https://[' }, { status: 200 })
    // Beside the directory Drupal is in, and in it.
    const inCms = { baseURL: `${baseURL}/cms` }
    for (const path of ['/jsonapi/d', '/cms-2/e', '/cms/jsonapi/f']) {
      await axios.run({ ...inCms, url: baseURL + path }, { status: 200 })
    }
    expect(tools.requests.map((r) => [r.url, !!r.elsewhere])).toEqual([
      ['/jsonapi/a?sort=title', false],
      ['/jsonapi/b', false],
      ['/jsonapi/c', true],
      ['', true],
      ['/jsonapi/d', true],
      ['/cms-2/e', true],
      ['/jsonapi/f', false],
    ])
  })
})
