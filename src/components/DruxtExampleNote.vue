<script>
import DruxtExampleIcon from '../runtime/icon.js'
import DruxtExampleMark from '../runtime/mark.js'
import tool from '../runtime/tool.js'

// Loaded when a note first opens it, as few visitors do.
const DruxtExampleRaw = () => import('../runtime/layer/Raw.vue')

/**
 * A note in the page: what this part of it is, in a line or two. It folds out
 * what Drupal answered the page, and shows the code of the file it is about.
 * The bar's Notes button shows and hides every one.
 *
 * The prose is the `body` prop, or the `body` slot where it has markup in it.
 * It isn't the default slot, which replaces all that a DruxtModule draws. The
 * `sample` slot is for a few lines of code under it. Themed by `DruxtExampleNoteDefault`, which emits `input` with
 * `'code'` or `'raw'`.
 *
 * @example @lang vue
 * <DruxtExampleNote
 *   match="/jsonapi/node/recipe"
 *   file="pages/recipes.vue"
 *   body="One request fetched every recipe. The filters work on that collection."
 * />
 */
export default {
  name: 'DruxtExampleNote',

  extends: tool,

  props: {
    /**
     * A part of the address of a request the page makes. The latest one that
     * has it is asked again. With none made, a `match` that is a path is.
     */
    match: { type: String, default: '' },
    /** The JSON:API path to ask for, when it is not one the page asked for. */
    path: { type: String, default: '' },
    /** The note's prose. */
    body: { type: String, default: '' },
    /** What the note says it is, where it has no title. */
    kicker: { type: String, default: undefined },
    /** The note's title. */
    title: { type: String, default: '' },
    /** The file to show, from the application's own directory. */
    file: { type: String, default: '' },
    /** The call to action's text. */
    cta: { type: String, default: undefined },
    /** An internal link for the call to action. */
    to: { type: String, default: '' },
    /** An external link for the call to action, when there is no `to`. */
    href: { type: String, default: '' },
  },

  data: () => ({ open: false }),

  computed: {
    /** The latest logged request to Drupal whose URL includes `match`. */
    request: ({ match, tools }) =>
      (match &&
        [...(tools.requests || [])]
          .reverse()
          .find(
            (r) => r.method === 'GET' && !r.elsewhere && r.url.includes(match)
          )) ||
      null,

    /** What the fold-out asks Drupal for. */
    raw: ({ match, path, request }) =>
      path || (request || {}).url || (match[0] === '/' ? match : ''),

    /** Where the file can be read, for a browser with no JavaScript. */
    link: ({ file, tools }) => (tools.link && file ? tools.link(file) : ''),
  },

  watch: {
    raw: 'follow',

    // The theme's action, over the v-model channel every DruxtModule has.
    model(action) {
      if (!action) return
      if (action === 'code') this.showCode()
      if (action === 'raw') this.open = !this.open
      this.model = null
    },
  },

  // The server draws a note before the page's other parts have asked for
  // anything, so the browser is the first to know of some requests.
  mounted() {
    this.follow()
  },

  methods: {
    follow() {
      const { propsData } = this.component
      if (!propsData || propsData.raw === this.raw) return
      this.component = {
        ...this.component,
        propsData: { ...propsData, raw: this.raw, request: this.request },
      }
    },

    showCode() {
      if (this.tools.show) this.tools.show(this.file)
    },

    /** This button goes with the notes, so the keyboard goes to the bar's. */
    hide() {
      if (this.tools.toggleNotes) this.tools.toggleNotes(false)
      const button = [
        ...document.querySelectorAll(
          '.druxt-example-bar__notes, .druxt-example-bar__menu > summary'
        ),
      ].find((el) => el.getClientRects().length)
      if (button) button.focus()
    },
  },

  druxt: {
    componentOptions: () => [['default']],

    propsData: ({
      match,
      body,
      kicker,
      title,
      file,
      link,
      cta,
      to,
      href,
      open,
      raw,
      request,
    }) => ({
      match,
      body,
      kicker,
      title,
      file,
      link,
      cta,
      to,
      href,
      open,
      raw,
      request,
    }),

    slots(h) {
      const p = this.component.propsData
      const { t } = this
      const { body, sample } = this.$scopedSlots
      const icon = (name) => h(DruxtExampleIcon, { props: { name } })
      const act = (tag, name, text, data) =>
        h(tag, { ...data, class: 'druxt-example-action' }, [icon(name), text])
      return {
        default: () => {
          const heading = p.title || p.kicker || t('noteHeading')
          return h(
            'aside',
            {
              class: 'druxt-example-note',
              attrs: { 'aria-label': heading },
            },
            [
              h('div', { class: 'druxt-example-note__head' }, [
                h(DruxtExampleMark),
                h('p', { class: 'druxt-example-note__title' }, heading),
                h(
                  'button',
                  {
                    class: 'druxt-example-icon-button',
                    attrs: { type: 'button', 'aria-label': t('hideNotes') },
                    on: { click: this.hide },
                  },
                  [icon('x')]
                ),
              ]),
              body
                ? h('div', { class: 'druxt-example-note__body' }, body())
                : p.body &&
                  h('p', { class: 'druxt-example-note__body' }, p.body),
              sample &&
                h('div', { class: 'druxt-example-note__sample' }, sample()),
              h('div', { class: 'druxt-example-note__actions' }, [
                p.raw &&
                  act('button', p.open ? 'down' : 'right', t('raw'), {
                    attrs: {
                      type: 'button',
                      'aria-expanded': p.open ? 'true' : 'false',
                    },
                    on: { click: () => (this.open = !this.open) },
                  }),
                p.file &&
                  act(p.link ? 'a' : 'button', 'code', t('showCode'), {
                    attrs: p.link ? { href: p.link } : { type: 'button' },
                    on: {
                      click: (event) => {
                        event.preventDefault()
                        this.showCode()
                      },
                    },
                  }),
                p.to &&
                  act('NuxtLink', 'right', p.cta || t('noteLink'), {
                    props: { to: p.to },
                  }),
                !p.to &&
                  p.href &&
                  act('a', 'open', p.cta || t('noteLink'), {
                    attrs: { href: p.href, rel: 'noopener', target: '_blank' },
                  }),
              ]),
              p.open && p.raw && h(DruxtExampleRaw, { props: { path: p.raw } }),
            ]
          )
        },
      }
    },
  },
}
</script>
