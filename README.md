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
an example's colours and words. The bar, the notes, the guide and the view of the
components are here too, and so are the scripts that start an example.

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

## The guide and the components

`steps` names a JSON file with the guide's small changes. Each has a `title` and a
`body`, and can name a `file` with the line to `find` and the `change` to make:

```json
[
  {
    "title": "Change every card at once",
    "body": "One Vue file draws every card. Swap the line marked - for the line marked +.",
    "file": "components/Card.vue",
    "find": "<h3>",
    "change": "<h2>"
  }
]
```

The Components button outlines each part of the page. A click on one shows the
code of the file that drew it and what Drupal answers for it.

The site serves that code at `/_example/source/`, without any dotfile and without
`node_modules`. `code: false` serves none of it.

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
