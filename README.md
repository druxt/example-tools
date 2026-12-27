# @druxt/example-tools

[![npm](https://img.shields.io/npm/v/%40druxt%2Fexample-tools)](https://www.npmjs.com/package/@druxt/example-tools)
[![npm@next](https://img.shields.io/npm/v/%40druxt%2Fexample-tools/next)](https://www.npmjs.com/package/@druxt/example-tools?activeTab=versions)
[![npm@dev](https://img.shields.io/npm/v/%40druxt%2Fexample-tools/dev)](https://www.npmjs.com/package/@druxt/example-tools?activeTab=versions)
[![CI](https://github.com/druxt/example-tools/actions/workflows/ci.yml/badge.svg?branch=1.0.x)](https://github.com/druxt/example-tools/actions/workflows/ci.yml)
[![codecov](https://codecov.io/gh/druxt/example-tools/branch/1.0.x/graph/badge.svg)](https://codecov.io/gh/druxt/example-tools)
[![Known Vulnerabilities](https://snyk.io/test/github/druxt/example-tools/badge.svg?targetFile=package.json)](https://snyk.io/test/github/druxt/example-tools?targetFile=package.json)
[![Discord](https://img.shields.io/discord/753866667590680587?label=discord&logo=discord&logoColor=white)](https://discord.druxtjs.org)

The parts that the [Druxt](https://druxtjs.org) example sites share. A bar at the
top names the example, and opens a guide of small changes to try. It also turns
on notes about the page, and a view of the components that drew it.

It is not on npm yet, and it is not finished. The Nuxt module is here, and sets
an example's colours and words. The bar and the notes are here too, and so are
the scripts that start an example. The guide and the view of the components
follow, so the bar's buttons for those two do nothing yet.

## What it works with

|       |                                    |
| ----- | ---------------------------------- |
| Nuxt  | 2                                  |
| Node  | 16.20.1 or later                   |
| Druxt | 0.25, 0.26 and the 1.0 prereleases |
| Vue   | 2.7                                |

The components this package brings don't work on Druxt 0.24 and older.

## The bar and the notes

```vue
<!-- layouts/default.vue, above the site's own header -->
<DruxtExampleBar />
```

The module's options set the bar's `name`, `source`, `docs`, `discord`, `links`
and `notice`, and the example's own `control`. A note goes in a page:

```vue
<DruxtExampleNote
  match="/jsonapi/node/recipe"
  file="pages/recipes.vue"
  body="One request fetched every recipe. The filters work on that collection."
/>
```

## Colours

```js
// nuxt.config.js
export default {
  modules: ['druxt-site', '@druxt/example-tools'],
  druxtExample: {
    name: 'Umami',
    colors: { bar: '#5b1a6b', barText: '#fff' },
  },
}
```

`colors` sets any of these: `bar`, `barText`, `button`, `buttonText`, `accent`,
`accentText`, `ink`, `mutedInk`, `paper`, `tint`, `line`, `font` and `mono`.
Each one is a custom property on the page, such as `--druxt-example-bar`.

`druxtExample: false` turns the module off.

## The start-up scripts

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

## Contributing

[CONTRIBUTING.md](CONTRIBUTING.md) covers getting set up, what to run before
you push, and commit messages. [RELEASING.md](RELEASING.md) has how a version
gets to npm.

## Licence

[MIT](LICENSE)
