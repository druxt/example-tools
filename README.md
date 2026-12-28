# @druxt/example-tools

[![npm](https://img.shields.io/npm/v/%40druxt%2Fexample-tools)](https://www.npmjs.com/package/@druxt/example-tools)
[![npm@next](https://img.shields.io/npm/v/%40druxt%2Fexample-tools/next)](https://www.npmjs.com/package/@druxt/example-tools?activeTab=versions)
[![npm@dev](https://img.shields.io/npm/v/%40druxt%2Fexample-tools/dev)](https://www.npmjs.com/package/@druxt/example-tools?activeTab=versions)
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

It is not on npm yet. The first versions there will be alphas.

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

```js
// nuxt.config.js
export default {
  modules: ['druxt-site', '@druxt/example-tools'],
  druxtExample: {
    name: 'Umami',
    source: 'https://github.com/druxt/umami.demo.druxtjs.org',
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

| Option       | Default               |                                                                 |
| ------------ | --------------------- | --------------------------------------------------------------- |
| `name`       | none                  | The example's name                                              |
| `source`     | none                  | The repository. The bar and the code panel link to it           |
| `branch`     | `HEAD`                | The branch those links show                                     |
| `directory`  | none                  | Where the Nuxt application is in the repository, such as `nuxt` |
| `docs`       | `https://druxtjs.org` | The documentation link                                          |
| `discord`    | none                  | The community link                                              |
| `id`         | none                  | Which of the examples this is, when `name` doesn't say          |
| `examples`   | the live examples     | The [list to go between](#the-other-examples), or `false`       |
| `sticky`     | `true`                | Whether the bar [stays at the top](#a-bar-that-scrolls-away)    |
| `links`      | none                  | More links: a list of `{ title, href }` or `{ title, to }`      |
| `notice`     | none                  | One line in the bar and "Try it", such as what a reset wipes    |
| `stackblitz` | none                  | Where a visitor can edit a copy                                 |
| `intro`      | a line of its own     | The line at the top of "Try it"                                 |
| `steps`      | none                  | The [steps](#try-it): a JSON file, or a JavaScript one          |
| `control`    | none                  | The example's [own control](#the-examples-own-control)          |
| `status`     | none                  | A component for something live and small in the bar             |
| `text`       | none                  | A file of [words](#words-and-languages) over the package's own  |
| `language`   | the page's `lang`     | A file that says which language to use                          |
| `reset`      | none                  | A file that [resets the site](#druxtexamplereset)               |
| `colors`     | none                  | The [colours](#colours)                                         |
| `notes`      | `true`                | Whether the notes show for a new visitor                        |
| `code`       | `true`                | Whether the site [serves its own code](#the-components) as text |
| `css`        | `true`                | Load the default styles                                         |

`druxtExample: false` gives the site alone. The components stay, and draw
nothing, so an example's pages can keep them. The files that the options name are
not loaded.

## The bar

`DruxtExampleBar` is one row at every width, and stays at the top of the window:

| Window             | In the bar                                                               |
| ------------------ | ------------------------------------------------------------------------ |
| 1180 pixels and up | The name, the control in full, Notes, Components, the links and "Try it" |
| 860 to 1180        | The same, with the control and the links each in a menu                  |
| Under 860          | The name, the status, "Try it" and a menu with the rest                  |

It folds further by itself when an example's words are too long for that. Props
`name`, `source`, `docs`, `discord` and `notice` are the options unless they are
set, and stay live.

A site's own header or drawer that sticks to the top starts under the bar. The
bar's height is a custom property, which is not set with the tools off, and is `0px`
for a bar that scrolls away:

```css
.my-header {
  position: sticky;
  top: var(--druxt-example-bar-height, 0px);
}
.my-drawer {
  position: fixed;
  top: var(--druxt-example-bar-height, 0px);
}
```

The package gives `html` a `scroll-padding-top` of that height, so a link to a
heading does not end up under the bar. Any rule of the site's own goes over it.

A panel starts 12 pixels below the bar. To keep a header of the site's own clear,
set `--druxt-example-panel-top` to that header's height or more:

```css
html {
  --druxt-example-panel-top: 80px;
}
```

Under 900 pixels a panel is at the bottom of the window, and this changes nothing.

### The other examples

The name in the bar is a button for a menu of the live Druxt examples, with this one
marked. The package has the list. An example is found in it by `id`, or by `name`.

`examples` replaces the list. An entry with no `href` shows on its own site alone:

```js
examples: [
  { id: 'shop', title: 'Shop', text: 'A shop with a cart', href: 'https://shop.example.com' },
],
```

With no other example to go to, or `examples: false`, the name is plain text.

### A bar that scrolls away

With `sticky: false` the bar scrolls away with the page. A site's own sticky header
then goes to the top of the window, and so do the panels. A very short window, such
as one at 400% zoom, gets the same.

### The example's own control

A list to choose from is a JavaScript file. The bar draws it, as buttons or as a
menu:

```js
// countries/control.js
export default {
  title: 'Design',
  heading: 'Same Drupal, drawn as',
  name: 'country',
  choices: [
    { id: 'uk', title: 'United Kingdom', detail: 'GOV.UK Frontend' },
    { id: 'nl', title: 'Netherlands', detail: 'NL Design System' },
  ],
  current: ({ store }) => store.state.country,
  choose: (id, { store }) => store.commit('country', id),
}
```

`title`, `heading`, `choices` and `current` can each be a function of the Nuxt
context, read as the page draws. A choice can have an `href` or a `to` in place
of `choose`. With no JavaScript, the choice is sent as the query parameter `name`.

Anything else is a component file, or the bar's `control` slot. It gets a `place`,
which is `bar` or `menu`. For its current choice it can use
`--druxt-example-chosen` and `--druxt-example-chosen-text`, which are right in both.

The `status` option, or the `status` slot, is for something live, such as a shared
session. It shows at every width, so keep it under about 110 pixels.

## Try it

The steps are a list, in the file `steps` names. One shows at a time. The panel
starts closed for a new visitor, and after that as they left it.

```json
[
  {
    "title": "Change every card at once",
    "body": "One Vue file draws every card. Swap the line marked - for the line marked +.",
    "file": "components/Card.vue",
    "find": "<h3>",
    "change": "<h2>",
    "to": "/recipes",
    "go": "Go to the recipes",
    "spotlight": ".card"
  }
]
```

| Field           |                                                                       |
| --------------- | --------------------------------------------------------------------- |
| `title`, `body` | The heading, and what to do                                           |
| `file`          | The file, from the application's directory                            |
| `find`          | A line in it. With `change` or `remove`, the line to take out         |
| `change`        | The line to put in its place                                          |
| `remove`        | `true` when nothing goes in its place                                 |
| `copy`          | A path to copy the file to                                            |
| `to`, `href`    | A page of the site, or any other address, to look at                  |
| `go`            | The text of that link                                                 |
| `spotlight`     | A CSS selector. **Show me** lights up the first match that is showing |
| `pane`          | A component to draw in the step, from a JavaScript file               |

A step with a pane of its own is in a JavaScript file, which can import it:

```js
import Workspaces from '~/components/guide/Workspaces.vue'

export default [{ title: 'Change the content', body: '...', pane: Workspaces }]
```

While the site runs for editing, a step's file opens in the editor. That is the
one `EDITOR` names, or `code`. StackBlitz, VS Code and the editors made from it go
to the step's line too.

## The notes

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

### Raw JSON:API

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

## The components

The Components button marks the corners of each part of the page that Druxt drew.
That is each Druxt module, and each file in `components/druxt/`. A component
of the example's theme has a thin line, and only as the pointer or the keyboard is
on it. The Druxt part around it has its name then too, where there is room.

Pointing at a part, or moving the keyboard to it, outlines it and shows its name. A
click chooses it and opens the code panel, on the other side of the window:

- **Code** is the file that drew the part. The arrow beside a line folds the element
  that starts there. An import of another of the site's files opens that file.
  A `<slot>` opens to the parts it renders on this page, and each goes to its own code
- **Raw JSON:API** is what Drupal answers for it
- **Names tried** is the names Druxt looked for, in order, and the one it used
- **Page** is every part of the page, each under the one it is in. Choosing one goes
  to it, and the list stays open

The arrow at the top folds the panel down to its name and its buttons. It does so by
itself once **Open in the editor** has the file open, so the page can be seen.

`$druxtExample.show('components/Card.vue')` opens the same panel for any file.

The site serves the text at `/_example/source/`. That is any `.vue`, `.js`, `.mjs`,
`.ts`, `.json` or style file in the site's source folder, even one that isn't in the
repository. It has no dotfile and nothing from `node_modules`. Keep a file with a
secret in it out of that folder, or set `code: false`, which serves none of it and
leaves the links.

A generated site has a copy of the usual Nuxt folders there, `nuxt.config.js`, and
each file that a JSON steps file names. For more, `code` is a list of folders and
files, such as `code: ['countries']`.

### Making room for the site's own dialog

The panels are drawn over the page. While the site has a dialog of its own open,
`$druxtExample.away(true)` puts them away, and `$druxtExample.away(false)` brings
them back as they were.

## Words and languages

Every word the tools draw or give to a screen reader is in
`src/runtime/text.js`, in English, and in `src/runtime/es.js`, in Spanish. The
`text` option names a file that goes over them, a word at a time:

```json
{ "en": { "tryIt": "Have a go" }, "es": { "tryIt": "Pruébalo" } }
```

The language is the page's `lang`. A site that switches without a page load can say
it in the file `language` names, which is read as the page draws:

```js
export default ({ app }) => app.i18n.locale
```

The options `notice` and `intro`, a link's `title`, and a step's `title`, `body`,
`go`, `to` and `href` can each be one text, or one for each language, such as
`{ "en": "/en/news", "es": "/es/news" }`.

## Colours

`colors` sets any of these: `bar`, `barText`, `button`, `buttonText`, `accent`,
`accentText`, `ink`, `mutedInk`, `paper`, `tint`, `line`, `font` and `mono`.
Each is a custom property, such as `--druxt-example-bar`, that
`src/assets/example-tools.css` has the default of.

The build warns of a pair of colours that is under 4.5 to 1. It can only check hex
colours, such as `#fff` and `#1b1b1f`.

A site with styles of its own sets `css: false` and themes the components.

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

## Theming the components

The components extend `DruxtModule` and are themed the Druxt way: a component
named `DruxtExample<Name>Default` in the site's `components/druxt/example/`
receives the props and replaces the default markup. The props are data. A theme
that needs the module to act emits `input` with the action named below, the
v-model channel every DruxtModule has, and the module does it.

The bar's theme works through `$druxtExample`: `toggleGuide()` for "Try it",
`toggleOverlay()` for Components, and `toggleNotes()`. The note's theme emits `code`
to show its file, and `raw` to fold out the JSON.

### DruxtExampleDrawer

```vue
<DruxtExampleDrawer path="/jsonapi/node/recipe?page[limit]=3" />
```

[Raw JSON:API](#raw-jsonapi) for one path, in a page. A theme receives `path`,
`open`, `response`, `error` and `loading`, and opens or closes it with
`this.$emit('input', 'toggle')`. The path is fetched for it on the
first open, and again only after a failure. Without a theme, every open asks again.

### DruxtExampleViewModes

```vue
<DruxtExampleViewModes type="node--recipe" :uuid="uuid" :modes="['card', 'teaser']" />
```

Renders a `DruxtEntity` in the chosen mode. `full` is left out by default,
since a switcher inside a full renderer would nest another copy of it. The
theme receives `type`, `uuid`, `modes` and `mode`, and picks one with
`this.$emit('input', 'teaser')`.

### DruxtExampleReset

```vue
<DruxtExampleReset />
```

Renders nothing unless the `reset` option names a file. The bar's menu has the same
button.

```js
// example/reset.js
export default async ({ $axios }) => {
  await $axios.post('/reset')
  return 'The site is as it was.'
}

// Optional: who can. Read as the page draws, once it has hydrated.
export const available = ({ $auth }) => $auth.loggedIn
```

The default export is called with the Nuxt context after the visitor confirms, and
may return a string to show. The theme receives `available`, `open`, `busy` and
`message`, and emits `input` with `start`, `confirm` or `cancel`. The file is
imported on the server as well, so it must load without a browser.

## Contributing

[CONTRIBUTING.md](CONTRIBUTING.md) covers getting set up, what to run before
you push, and commit messages. [RELEASING.md](RELEASING.md) has how a version
gets to npm.

## Licence

[MIT](LICENSE)
