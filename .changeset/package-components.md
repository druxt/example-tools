---
'@druxt/example-tools': patch
---

fix: the code panel shows a component that comes from a Druxt package.

A part that `DruxtEntityCanvasPageFull` or `DruxtBlockSystemMenuBlock` draws was said to be drawn by Druxt itself, with no code. The panel now shows the component's file and names its package. It doesn't offer to open the file in the editor, as it isn't part of the example.
