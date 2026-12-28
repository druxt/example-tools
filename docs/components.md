# The components

![An outline marks the ingredients on the page, and a panel shows the Vue file that draws them, with the value of one of its names](https://raw.githubusercontent.com/druxt/example-tools/1.0.x/.github/screenshots/components.webp)

The Components button marks the corners of each part of the page that Druxt drew.
That is each Druxt module, and each file in `components/druxt/`. A component
of the example's theme has a thin line, and only as the pointer or the keyboard is
on it. The Druxt part around it has its name then too, where there is room.

Pointing at a part, or moving the keyboard to it, outlines it and shows its name. A
click chooses it and opens the code panel, on the other side of the window:

- **Code** is the file that drew the part. For a component that comes with Druxt or one
  of its modules, it is the package's own file, and the panel names the package. The arrow beside a line folds the element
  that starts there. An import of another of the site's files opens that file.
  A `<slot>` with components in it says how many it shows on this page, or may show where
  its name is worked out as the page is drawn. Click that, or the word `slot`, to open it,
  and a component in it to go to its own code. A slot that is known to put nothing on the
  page says that it is empty.
  Any other name with a dotted line under it is one of the component's own: point at it, or
  tap it, for its value as it is now. By keyboard, Tab goes to one of the names, the
  arrow keys to the others, and Enter opens the value. Escape closes it, and then the
  panel
- **Values** is all that the component has: its props, its data and what it computes.
  They follow the page as it changes. Where the page has the file more than once and no
  part is chosen, they are the first one's. A part that has gone from the page has none
- **Raw JSON:API** is what Drupal answers for it
- **Names tried** is the names Druxt looked for, in order, and the one it used
- **Page** is every part of the page, each under the one it is in. Choosing one goes
  to it, and the list stays open

![The Values tab, with the title of an article in the entity that the component was given](https://raw.githubusercontent.com/druxt/example-tools/1.0.x/.github/screenshots/values.webp)

The arrow at the top folds the panel down to its name and its buttons. It does so by
itself once **Open in the editor** has the file open, so the page can be seen.

`$druxtExample.show('components/Card.vue')` opens the same panel for any file.

The site serves the text at `/_example/source/`. That is any `.vue`, `.js`, `.mjs`,
`.ts`, `.json` or style file in the site's source folder, even one that isn't in the
repository. It has no dotfile. It has nothing from `node_modules`. The code
of a component that a Druxt package has is among the build's own files. Keep a file with a
secret in it out of that folder, or set `code: false`, which serves none of it, shows no
values and leaves the links.

A generated site has a copy of the usual Nuxt folders there, `nuxt.config.js`, and
each file that a JSON steps file names. For more, `code` is a list of folders and
files, such as `code: ['countries']`.

## Values that visitors can see

The panel shows any visitor all the props, attributes, data and computed values of a
component, whether the page draws them or not. Only names that start with `$` or `_`
are left out. All of it is already in the visitor's browser, where Vue's own devtools
can read it, so the panel hides none of it. `code: false` turns the values off, along
with the code.

To show a computed value, the panel reads it, as the devtools do. Vue then works it
out, if nothing on the page had used it yet, and keeps the answer until something in it
changes. A getter on any other object isn't run, and shows as `…`.

## Making room for the site's own dialog

The panels are drawn over the page. While the site has a dialog of its own open,
`$druxtExample.away(true)` puts them away, and `$druxtExample.away(false)` brings
them back as they were.
