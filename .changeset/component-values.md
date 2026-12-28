---
'@druxt/example-tools': minor
---

feat: the code panel shows the values of the component on the page.

- Pointing at a prop, data or computed name in the code shows its value. A tap does too,
  and so do the arrow keys and Enter.
- "Values" lists them all, and follows the page as it changes.
- `code: false` turns the values off, along with the code.
- An empty string in "Raw JSON:API" was shown as `true`, and is now `""`.
