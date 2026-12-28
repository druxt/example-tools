# The bar

![The bar of the Umami example, with the menu of the examples open under its name](https://raw.githubusercontent.com/druxt/example-tools/1.0.x/.github/screenshots/bar.webp)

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

## The other examples

The name in the bar is a button for a menu of the live Druxt examples, with this one
marked. The package has the list. An example is found in it by `id`, or by `name`.

`examples` replaces the list. An entry with no `href` shows on its own site alone:

```js
examples: [
  { id: 'shop', title: 'Shop', text: 'A shop with a cart', href: 'https://shop.example.com' },
],
```

With no other example to go to, or `examples: false`, the name is plain text.

## A bar that scrolls away

With `sticky: false` the bar scrolls away with the page. A site's own sticky header
then goes to the top of the window, and so do the panels. A very short window, such
as one at 400% zoom, gets the same.

## The example's own control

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
