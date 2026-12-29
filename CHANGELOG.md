# @druxt/example-tools

## 1.0.0-alpha.1

### Patch Changes

- The code panel shows a component that comes from a Druxt package. ([`b18e108`](https://github.com/druxt/example-tools/commit/b18e108))

  A part that `DruxtEntityCanvasPageFull` or `DruxtBlockSystemMenuBlock` draws was said to be drawn by Druxt itself, with no code. The panel now shows the component's file and names its package. It doesn't offer to open the file in the editor, as it isn't part of the example.

- A slot in the code panel says what it shows. ([`61fdc5b`](https://github.com/druxt/example-tools/commit/61fdc5b))

  A `<slot>` with components in it has a label that says how many it shows on the page, and a click on it opens the slot. One that is known to put nothing on the page says that it is empty. Only a small arrow beside the line's number said so before.

## 1.0.0-alpha.0

### Major Changes

- The first release of the tools that the Druxt example sites share. ([`87a2b24`](https://github.com/druxt/example-tools/commit/87a2b24))

  The Nuxt module sets an example's colours, from the `colors` option.

### Minor Changes

- The code panel shows the values of the component on the page. ([`ab69f48`](https://github.com/druxt/example-tools/commit/ab69f48))

  - Pointing at a prop, data or computed name in the code shows its value. A tap does too,
    and so do the arrow keys and Enter.
  - "Values" lists them all, and follows the page as it changes.
  - `code: false` turns the values off, along with the code.
  - An empty string in "Raw JSON:API" was shown as `true`, and is now `""`.

- "Components" puts what Druxt drew first, and goes from part to part. ([`74a4a9c`](https://github.com/druxt/example-tools/commit/74a4a9c))

  - A part that Druxt drew has its corners marked. A component of the example's theme has a
    thin one, as the pointer comes to it.
  - The code panel has a list of the page's parts, each under the one it is in.
  - An element in the code folds.
  - An import of another of the example's files opens that file.
  - The code panel folds down to its name and its buttons, and does so by itself once the
    file is open in the editor.
  - A `<slot>` in the code opens to the parts it renders on the page.
  - "Open in the editor" goes to the line, in StackBlitz and in VS Code and its kind. The
    line that is marked is one of the code, not of a comment that has the same text.

- The bar, the notes and the parts that go with them. ([`0de1edb`](https://github.com/druxt/example-tools/commit/0de1edb))

  - `DruxtExampleBar` names the example, in one row at every width. It has the example's
    own control, its links, and the switches for the rest. Its name opens a menu of the
    other live examples. It stays at the top, or scrolls away with `sticky: false`.
  - `DruxtExampleNote` explains a part of a page, and folds out what Drupal answers. One
    button hides every note.
  - `DruxtExampleDrawer`, `DruxtExampleViewModes` and `DruxtExampleReset`, and a request
    log that doesn't keep credentials.
  - Every word is in English and Spanish, and an example can change each one.
  - The build warns of colours that are hard to read together.

- "Try it" and the view of the components. ([`f703efd`](https://github.com/druxt/example-tools/commit/f703efd))

  - "Try it" is a list of small changes to make, which an example gives in a file.
  - "Components" outlines each part of a page, and shows the code of the file that drew
    it, what Drupal answers for it, and the names Druxt tried.
  - The site serves its own code as text. While it runs for editing, a file opens in the
    editor.

- `@druxt/example-tools/start` starts an example on a recorded Drupal, with a. ([`bd84112`](https://github.com/druxt/example-tools/commit/bd84112))

  loading page until Nuxt is ready.

### Patch Changes

- Publish the documentation as a site, and in the package. ([`38a731d`](https://github.com/druxt/example-tools/commit/38a731d))
- The code panel says what drew a part that has no file, and its code can be read on every site. ([`023d39b`](https://github.com/druxt/example-tools/commit/023d39b))

  - The names Druxt tried are suggested only where it tried some, with a link to them.
  - For a part that a component draws in its own template, it says which one, and shows its code.
  - A site's own look for `code` and `pre`, such as Bulma's pale box, no longer reaches the panels.
  - A request in "Raw JSON:API" is laid out for the room it has, so a note in a sidebar can be read too.

- The headings in "Values" keep the tools' own font on a site that sets one for its headings. ([`cbcc75e`](https://github.com/druxt/example-tools/commit/cbcc75e))
