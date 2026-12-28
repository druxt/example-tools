# Words, colours and themes

What an example can change of the look and the words of the tools.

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

[Raw JSON:API](notes.md#raw-jsonapi) for one path, in a page. A theme receives `path`,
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
