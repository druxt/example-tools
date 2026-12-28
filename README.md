<!-- vale off -->
<!-- The alt text describes what the banner shows: the @druxt/example-tools mark, name and description. The name-colon-description form trips ColonUsage. -->
<a href="https://druxtjs.org">
  <img src="https://raw.githubusercontent.com/druxt/example-tools/1.0.x/.github/banner.svg" alt="@druxt/example-tools: Example tools module for Druxt">
</a>
<!-- vale on -->

# @druxt/example-tools

[![npm](https://img.shields.io/npm/v/%40druxt%2Fexample-tools)](https://www.npmjs.com/package/@druxt/example-tools)
[![npm@next](https://img.shields.io/npm/v/%40druxt%2Fexample-tools/next)](https://www.npmjs.com/package/@druxt/example-tools?activeTab=versions)
[![npm@dev](https://img.shields.io/npm/v/%40druxt%2Fexample-tools/dev)](https://www.npmjs.com/package/@druxt/example-tools?activeTab=versions)
[![Docs](https://img.shields.io/badge/docs-online-blue)](https://packages.druxtjs.org/example-tools/)
[![CI](https://github.com/druxt/example-tools/actions/workflows/ci.yml/badge.svg?branch=1.0.x)](https://github.com/druxt/example-tools/actions/workflows/ci.yml)
[![codecov](https://codecov.io/gh/druxt/example-tools/branch/1.0.x/graph/badge.svg)](https://codecov.io/gh/druxt/example-tools)
[![Known Vulnerabilities](https://snyk.io/test/github/druxt/example-tools/badge.svg?targetFile=package.json)](https://snyk.io/test/github/druxt/example-tools?targetFile=package.json)
[![Discord](https://img.shields.io/discord/753866667590680587?label=discord&logo=discord&logoColor=white)](https://discord.druxtjs.org)

The parts that the Druxt examples share. A bar names the example, and opens
"Try it", a list of small changes to make. Notes explain the pages, and show what
Drupal answers. "Components" shows which file draws each part of a page, with its
code. The scripts that start an example on a recorded Drupal are here too.

An example sets its own name, colours, words and steps, and can put a control of
its own in the bar.

![The LocalGov example with Components on: corners mark the breadcrumb, and a panel shows the Vue file that draws it](https://raw.githubusercontent.com/druxt/example-tools/1.0.x/.github/screenshots/components.webp)

## What it works with

|       |                                    |
| ----- | ---------------------------------- |
| Nuxt  | 2                                  |
| Node  | 16.20.1 or later                   |
| Druxt | 0.25, 0.26 and the 1.0 prereleases |
| Vue   | 2.7                                |

The components this package brings don't work on Druxt 0.24 and older.

## Install

```sh
npm install --save-exact @druxt/example-tools@next
```

The `next` tag starts with the first alpha. Until then, install a development
build:

```sh
npm install --save-exact @druxt/example-tools@dev
```

```js
// nuxt.config.js
export default {
  modules: ['druxt-site', '@druxt/example-tools'],
  druxtExample: {
    name: 'Umami',
    source: 'https://github.com/druxt/druxt-example-umami',
    steps: '~/guide.json',
    control: '~/components/LanguageSwitch.vue',
    colors: { bar: '#5b1a6b' },
  },
}
```

```vue
<!-- layouts/default.vue, above the site's own header -->
<DruxtExampleBar />
```

Register it under `modules`, after `druxt`: the plugin attaches to the Druxt
client the moment it exists. It goes after any module that sets Nuxt's `listen`
address too, as the badge in the terminal shows that address.

| Option       | Default               |                                                                                   |
| ------------ | --------------------- | --------------------------------------------------------------------------------- |
| `name`       | none                  | The example's name                                                                |
| `source`     | none                  | The repository. The bar and the code panel link to it                             |
| `branch`     | `HEAD`                | The branch those links show                                                       |
| `directory`  | none                  | Where the Nuxt application is in the repository, such as `nuxt`                   |
| `docs`       | `https://druxtjs.org` | The documentation link                                                            |
| `discord`    | none                  | The community link                                                                |
| `id`         | none                  | Which of the examples this is, when `name` doesn't say                            |
| `examples`   | the live examples     | The [list to go between](docs/bar.md#the-other-examples), or `false`              |
| `sticky`     | `true`                | Whether the bar [stays at the top](docs/bar.md#a-bar-that-scrolls-away)           |
| `links`      | none                  | More links: a list of `{ title, href }` or `{ title, to }`                        |
| `notice`     | none                  | One line in the bar and "Try it", such as what a reset wipes                      |
| `stackblitz` | none                  | Where a visitor can edit a copy                                                   |
| `intro`      | a line of its own     | The line at the top of "Try it"                                                   |
| `steps`      | none                  | The [steps](docs/try-it.md): a JSON file, or a JavaScript one                     |
| `control`    | none                  | The example's [own control](docs/bar.md#the-examples-own-control)                 |
| `status`     | none                  | A component for something live and small in the bar                               |
| `text`       | none                  | A file of [words](docs/customising.md#words-and-languages) over the package's own |
| `language`   | the page's `lang`     | A file that says which language to use                                            |
| `reset`      | none                  | A file that [resets the site](docs/customising.md#druxtexamplereset)              |
| `colors`     | none                  | The [colours](docs/customising.md#colours)                                        |
| `notes`      | `true`                | Whether the notes show for a new visitor                                          |
| `code`       | `true`                | Whether the site [shows its code](docs/components.md), and its components' values |
| `css`        | `true`                | Load the default styles                                                           |

`druxtExample: false` gives the site alone. The components stay, and draw
nothing, so an example's pages can keep them. The files that the options name are
not loaded.

## Documentation

|                                                  |                                                                              |
| ------------------------------------------------ | ---------------------------------------------------------------------------- |
| [The bar](docs/bar.md)                           | The menu of examples, a control of the example's own, and headers that stick |
| [Try it](docs/try-it.md)                         | The list of small changes to make, and every field of a step                 |
| [The notes](docs/notes.md)                       | Notes on a page, with the raw JSON:API and the request log                   |
| [The components](docs/components.md)             | What drew each part of a page, with its code                                 |
| [Words, colours and themes](docs/customising.md) | Other words, other languages, the colours, and markup of your own            |
| [The start-up scripts](docs/start-scripts.md)    | `npm run dev` on a recorded Drupal                                           |

## Contributing

[CONTRIBUTING.md](CONTRIBUTING.md) covers getting set up, what to run before
you push, and commit messages. [RELEASING.md](RELEASING.md) has how a version
gets to npm.

## Licence

[MIT](https://github.com/druxt/example-tools/blob/1.0.x/LICENSE)
