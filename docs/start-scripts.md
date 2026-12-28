# The start-up scripts

```js
// scripts/dev.mjs
import { start } from '@druxt/example-tools/start'

await start({ preset: 'umami' })
```

`npm run dev` is then `node scripts/dev.mjs`, and `npm run build` is
`node scripts/dev.mjs build`. It starts
[decoupled-drupal-mock](https://github.com/Decipher/decoupled-drupal-mock) with
that preset, then Nuxt. A loading page answers on the site's port until Nuxt has
something to show. The example installs `decoupled-drupal-mock` itself.

| Option      |                                                                |
| ----------- | -------------------------------------------------------------- |
| `preset`    | The recording                                                  |
| `name`      | What tells the example from another one. The preset by default |
| `overlays`  | Files of answers that go over the recording's                  |
| `extension` | A module that answers more than a recording can                |
| `host`      | The host the site is on, when that is not this machine alone   |
| `env`       | A function that gives Nuxt variables, from `{ mock, url }`     |

Nuxt gets Drupal's address in `DRUXT_BASE_URL`, and `nuxt.config.js` reads it
there. Set by hand, it names a real Drupal, and then no mock starts.
`DRUXT_MOCK_PORT` moves the mock from port 3005.
