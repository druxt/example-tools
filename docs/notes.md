# The notes

![A note on a recipe, with Raw JSON:API open. It shows the address of the request, its status, and the answer as a tree](https://raw.githubusercontent.com/druxt/example-tools/1.0.x/.github/screenshots/notes.webp)

```vue
<DruxtExampleNote
  match="/jsonapi/node/recipe"
  file="pages/recipes.vue"
  body="One request fetched every recipe. The filters work on that collection."
/>
```

A note says what a part of the page is. The bar's Notes button shows and hides all
of them, on every page, and the browser remembers it.

- `match` is a part of a request's address. **Raw JSON:API** then asks for the
  latest GET request that has it, from the [request log](#the-request-log).
- `path` is a JSON:API path to ask for, when the page doesn't ask for it itself.
- `file` adds **Show the code**.
- `title`, `kicker`, `cta`, `to` and `href` are the other props.

The `body` slot is for prose with markup in it. The `sample` slot is for a few
lines of code under the prose.

## Raw JSON:API

It runs the request as it opens. It shows the address, the status, the time and the
size, and the answer as a tree that folds.

- It only ever uses GET, and only on this site or the Drupal its Druxt client has.
- It uses that client, so a header the site adds in an interceptor is sent. No
  header is shown, and **Open** is left out when there was one, since a new tab
  can't send it.
- A credential is known by its name, such as `token`, `password` or `api_key`, or by
  its place before an address's host. One in the address is left out of what is
  shown, copied and opened. One in an answer is left out of what is shown and
  copied. One with another name stays. **Open** goes to Drupal, and shows its answer
  as it is.

## The request log

Every request the Druxt client makes is recorded as method, URL, status,
duration, where it was made (`server` or `browser`) and Drupal's
`X-Drupal-Cache` header. No request header and no cookie is read. A query value
whose name says it is a credential, such as `access_token`, is removed from the
URL before it is kept. JSON:API's own parameters stay whatever they name, so don't
put a credential in a `filter`.

The requests a page's server render made travel to the browser in the Nuxt
payload, so a note can name a request the page never had to repeat. Those are
the ones to JSON:API and for routes, with only their own parameters. A request
to anything else stays on the server. In the browser, `elsewhere` marks one that
did not go to Drupal, and a note doesn't ask for it again.

The last fifty are held on `$druxtExample.requests`. In the browser,
`useDruxtExample()` returns the same object from any module. On a server it returns
`null`, as each page being drawn has its own.

```js
import { useDruxtExample } from '@druxt/example-tools/runtime/tools.js'

const tools = useDruxtExample()
tools.requests.at(-1) // { method, url, status, ms, cache, where, at }
```
