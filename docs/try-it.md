# Try it

![The Try it panel, open at a step that says which line to change, with the line to take out and the line to put in](https://raw.githubusercontent.com/druxt/example-tools/1.0.x/.github/screenshots/try-it.webp)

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
one `EDITOR` names, or `code`. StackBlitz, VS Code and the editors made from it go to the step's line too.
