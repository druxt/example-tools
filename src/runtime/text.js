import es from './es.js'

/**
 * Every word the tools draw or say to a screen reader. An example's `text`
 * option goes over these, a word at a time. A word can have `{names}` in it.
 */
export const TEXT = {
  en: {
    // The bar and its menu.
    bar: 'About this example',
    example: 'Druxt example',
    examples: 'Druxt examples',
    allExamples: 'All examples',
    otherExamples: '{name}: go to another example',
    notes: 'Notes',
    notesHint: 'How each page works',
    components: 'Components',
    componentsHint: 'Choose a part to see its code',
    tryIt: 'Try it',
    menu: 'Menu',
    options: 'Options',
    source: 'Source',
    sourceLong: 'Source on GitHub',
    docs: 'Docs',
    docsLong: 'Druxt documentation',
    discord: 'Discord',
    edit: 'Edit in your browser',
    session: 'Session {code}',
    // More than one part of the tools.
    close: 'Close',
    copy: 'Copy',
    copied: 'Copied',
    notCopied: 'Not copied',
    copyFailed: 'Not copied. Select the text and copy it.',
    copyPath: 'Copy the path',
    showCode: 'Show the code',
    hideCode: 'Hide the code',
    openInEditor: 'Open in the editor',
    editorOpened: 'Open in the editor now.',
    editorFailed:
      "The editor did not open. Find the file in your editor's list.",
    raw: 'Raw JSON:API',
    // A note.
    noteHeading: 'How this page works',
    noteLink: 'Read the guide',
    hideNotes: 'Hide every note',
    // What Drupal answered.
    asking: 'Asking Drupal…',
    run: 'Run again',
    copyAnswer: 'Copy the answer',
    open: 'Open',
    openAnswer: 'Open the answer in a new tab',
    answer: 'The answer, as JSON',
    field: '{count} field',
    fields: '{count} fields',
    item: '{count} item',
    items: '{count} items',
    characters: '{count} characters',
    empty:
      'The answer is empty. Drupal leaves out what this visitor may not see.',
    denied: 'Drupal does not let this visitor see it.',
    notFound: 'Drupal has nothing at this address.',
    resetting: 'Drupal is being reset. Try again in a minute.',
    failed: 'Drupal could not answer this request.',
    noAnswer: 'Drupal did not answer. Is it running?',
    notJson: 'The answer is not JSON.',
    elsewhere:
      "This address is not on this site or its Drupal, so it isn't asked.",
    // The components and their code.
    parts: 'Components on this page',
    showCodeOf: 'Show the code of {name}',
    code: 'Code',
    names: 'Names tried',
    namesIntro:
      'Druxt looks for these components in order, and uses the first that exists. Add one higher up the list to change only this part.',
    used: 'used',
    tree: 'Page',
    values: 'Values',
    valuesProps: 'Props',
    valuesAttrs: 'Attributes',
    valuesData: 'Data',
    valuesComputed: 'Computed',
    firstOf: 'The first of {count} on this page',
    sourceCode: 'Source code',
    fold: 'Lines {from} to {to}',
    noSource: "This site does not have the file's code to show.",
    ownDrawing: 'Druxt drew this itself.',
    drawAnother:
      'To draw it another way, add a component with one of the names it tried.',
    drawnBy: '{name} drew this.',
    packageDrawing: '{name} is from the {package} package.',
    drawOver:
      'To draw it another way, add a component with a name higher up the list.',
    slotDrawing:
      '{name} draws this in its own template, so Druxt looked for no component.',
    inside: 'Inside {name}',
    slotShows: 'Shows {count} components',
    slotShowsOne: 'Shows 1 component',
    slotMayShow: 'May show {count} components',
    slotMayShowOne: 'May show 1 component',
    slotEmpty: 'Empty on this page',
    backTo: 'Back to {name}',
    openOnGitHub: 'Open on GitHub',
    partDocs: '{name} docs',
    showsRouter: 'Shows the page at {what}',
    showsRegion: 'Shows the {what} region',
    showsBlock: 'Shows the block {what}',
    showsMenu: 'Shows the {what} menu',
    showsView: 'Shows the view {what}',
    showsEntity: 'Shows {what}',
    showsForm: 'Shows a form for {what}',
    showsField: 'Shows the field {what}',
    // Try it.
    intro: 'Small changes, in your own copy',
    introEditing: 'Change a file, save it, and the page follows',
    editHere: 'Edit it in your browser',
    showMe: 'Show me',
    notHere: 'It is not on this page.',
    takeOut: 'Take out',
    putIn: 'Put in',
    copyOut: 'Copy the line to take out',
    copyIn: 'Copy the new line',
    find: 'Find',
    copyTo: 'Copy it to',
    copyThis: 'Copy {text}',
    // The other components.
    viewMode: 'View mode',
    reset: 'Reset the site',
    resetBusy: 'Resetting',
    resetAsk:
      'This puts the site back to its fresh state, for everyone using it. Carry on?',
    resetYes: 'Yes, reset it',
    resetNo: 'No',
    resetDone: 'The site is back to its fresh state.',
    resetFailed: 'The reset failed: {message}',
  },
  es,
}

/** The codes to look for, in order: `es-MX`, then `es`, then English. */
const codes = (code) => {
  const whole = String(code || '')
  return [whole, whole.split(/[-_]/)[0], 'en']
}

/**
 * A value that is a text, or one text for each language.
 *
 * @param {string|Record<string, string>} value - The text or texts.
 * @param {string} [code] - The language wanted.
 * @returns {string} The text in that language, or in the nearest there is.
 */
export const inLanguage = (value, code) => {
  if (value === null || value === undefined) return ''
  if (typeof value !== 'object') return String(value)
  const has = codes(code).find((one) => value[one])
  return has ? value[has] : Object.values(value)[0] || ''
}

/**
 * One of the tools' words.
 *
 * @param {string} key - Its name in the lists above.
 * @param {object} [options] - How to say it.
 * @param {string} [options.code] - The language.
 * @param {object} [options.text] - An example's own words, by language.
 * @param {object} [options.values] - What goes in its `{names}`.
 * @returns {string} The word. A key with none is given back, to be seen.
 */
export const word = (key, { code, text = {}, values = {} } = {}) => {
  for (const one of codes(code)) {
    const found = (text[one] || {})[key] || (TEXT[one] || {})[key]
    if (found) {
      return found.replace(/\{(\w+)\}/g, (all, name) =>
        name in values ? values[name] : all
      )
    }
  }
  return key
}

/** One list of words over another, for each language either has. */
export const mergeText = (...lists) => {
  const all = {}
  for (const list of lists) {
    for (const [code, words] of Object.entries(list || {})) {
      all[code] = { ...all[code], ...words }
    }
  }
  return all
}
