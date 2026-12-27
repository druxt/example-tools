<script>
import DruxtExampleChoice from '../runtime/choice.js'
import DruxtExampleIcon from '../runtime/icon.js'
import DruxtExampleMark from '../runtime/mark.js'
import { ALL_EXAMPLES } from '../runtime/examples.js'
import { barBottom } from '../runtime/layer/reveal.js'
import tool from '../runtime/tool.js'
import DruxtExampleReset from './DruxtExampleReset.vue'

// What the bar leaves out, a step at a time, when its words need more room
// than there is: the notice, the example's own links, all that the middle
// width folds, "Druxt example", all that a phone folds, and the name's words.
const FOLDS = 6

/** The panel of an open menu, and the button that opened it. */
const partsOf = (menu) => [...menu.children].filter((el) => !el.dataset.shade)

/**
 * The bar over an example, in one row at every width: which example it is, with
 * the others in a menu, its own control, the links, the switches for the notes and the components, and
 * "Try it". What a narrower window has no room for is in the menu.
 *
 * The control is the module's `control` option, or the `control` slot. The
 * status is the `status` option, or the `status` slot. Each slot is drawn in
 * every place that has it, with `place` as `bar` or `menu`.
 *
 * Themed by `DruxtExampleBarDefault` in the site's `components/druxt/example/`,
 * which works through `$druxtExample`.
 *
 * @example @lang vue
 * <DruxtExampleBar />
 *
 * @example @lang vue
 * <DruxtExampleBar>
 *   <template #control><LanguageSwitch /></template>
 * </DruxtExampleBar>
 */
export default {
  name: 'DruxtExampleBar',

  extends: tool,

  props: {
    /** The example's name. The module option by default. */
    name: { type: String, default: undefined },
    /** The link to the code, such as this page's own file. */
    source: { type: String, default: undefined },
    /** The documentation link. */
    docs: { type: String, default: undefined },
    /** The community link. */
    discord: { type: String, default: undefined },
    /** One line naming what is live and what a reset wipes. */
    notice: { type: [String, Object], default: undefined },
  },

  watch: {
    notice: 'share',
  },

  mounted() {
    this.share()
    this.follow()
  },

  updated() {
    this.follow()
  },

  beforeDestroy() {
    if (this.sizes) this.sizes.disconnect()
    this.shut()
  },

  methods: {
    /** A notice given here is the one that "Try it" shows too. */
    share() {
      if (this.notice !== undefined) this.tools.notice = this.notice
    },

    /** Fits the bar to its row now, and whenever its size changes. */
    follow() {
      const { $el } = this
      const bar = $el.querySelector && $el.querySelector('.druxt-example-bar')
      if (bar && bar !== this.bar && typeof ResizeObserver !== 'undefined') {
        if (this.sizes) this.sizes.disconnect()
        this.sizes = new ResizeObserver(() => this.fit(bar))
        this.sizes.observe(bar)
        // These have a size of their own, which can change by itself.
        bar
          .querySelectorAll('[data-own]')
          .forEach((el) => this.sizes.observe(el))
      }
      this.bar = bar
      if (bar) this.fit(bar)
    },

    /**
     * Folds the bar until it is one row with nothing cut off. The styles do
     * this by the window's width, before any script. An example's own words
     * can be longer than those widths allow for.
     */
    fit(bar) {
      const tooLong = () => {
        const { right } = bar.getBoundingClientRect()
        const notice = bar.querySelector('.druxt-example-bar__notice')
        return (
          [...bar.children].some(
            (el) => el.getBoundingClientRect().right > right + 0.5
          ) ||
          (!!notice && notice.scrollWidth > notice.clientWidth + 1)
        )
      }
      const folds = []
      bar.removeAttribute('data-fold')
      while (folds.length < FOLDS && tooLong()) {
        folds.push(folds.length + 1)
        bar.setAttribute('data-fold', folds.join(' '))
      }
    },

    /** A menu opened or closed, by the pointer, the keyboard or the page. */
    onToggle({ target }) {
      if (!target.open) {
        if (this.menu === target) this.shut()
        return
      }
      if (this.menu && this.menu !== target) this.shut()
      this.menu = target
      // The shade under a phone's menu starts where the bar ends.
      if (this.tools.sticky === false) {
        target.style.setProperty(
          '--druxt-example-bar-height',
          `${barBottom()}px`
        )
      }
      const within = (el) => partsOf(target).some((part) => part.contains(el))
      this.away = (event) => {
        if (event.type === 'keydown') {
          if (event.key !== 'Escape') return
          // The question in this menu closes first, by itself.
          const asked = target.querySelector('.druxt-example-reset__dialog')
          if (asked && asked.contains(event.target)) return
          event.stopPropagation()
          this.shut(true)
        } else if (!within(event.target)) this.shut()
      }
      // Captured, so Escape closes the menu before a panel under it.
      for (const type of ['keydown', 'pointerdown', 'focusin']) {
        document.addEventListener(type, this.away, true)
      }
    },

    /** Closes the open menu, and can put the keyboard back on its button. */
    shut(back = false) {
      const { menu } = this
      if (!menu) return
      this.menu = null
      for (const type of ['keydown', 'pointerdown', 'focusin']) {
        document.removeEventListener(type, this.away, true)
      }
      menu.open = false
      if (back) menu.querySelector('summary').focus()
    },
  },

  druxt: {
    componentOptions: () => [['default']],

    propsData: ({ say, tools, name, source, docs, discord, notice }) => ({
      name: name !== undefined ? name : tools.name || '',
      source: source !== undefined ? source : tools.source || '',
      docs: docs !== undefined ? docs : tools.docs || '',
      discord: discord !== undefined ? discord : tools.discord || '',
      notice: say(notice !== undefined ? notice : tools.notice),
      examples: tools.examples
        ? tools.examples(name !== undefined ? name : tools.name)
        : [],
      links: (tools.links || []).map((link) => ({
        ...link,
        title: say(link.title),
      })),
      session: tools.session || '',
      reset: !!tools.canReset && tools.canReset(),
      steps: (tools.steps || []).length,
      guide: !!tools.guide && !tools.selected,
      notes: !!tools.notes,
      overlay: !!tools.overlay,
    }),

    slots(h) {
      const p = this.component.propsData
      const { t, tools } = this
      const { control: controlSlot, status: statusSlot } = this.$scopedSlots
      const call = (name) => () => (tools[name] || (() => {}))()
      const icon = (name) => h(DruxtExampleIcon, { props: { name } })
      const css = (name) => `druxt-example-bar__${name}`

      // A button that stays pressed while what it shows is on.
      const press = (key, on, name, toggle) =>
        h(
          'button',
          {
            class: ['druxt-example-bar__button', css(key), 'is-roomy'],
            attrs: { type: 'button', 'aria-pressed': on ? 'true' : 'false' },
            on: { click: call(toggle) },
          },
          [icon(name), t(key)]
        )
      // The same one in the menu, as a switch with a line about it.
      const flip = (key, on, name, toggle, after = () => {}) =>
        h(
          'button',
          {
            class: 'druxt-example-item',
            attrs: { type: 'button', 'aria-pressed': on ? 'true' : 'false' },
            on: {
              click: () => {
                call(toggle)()
                after()
              },
            },
          },
          [
            icon(name),
            h('span', { class: 'druxt-example-item__text' }, [
              `${t(key)} `,
              h('small', t(`${key}Hint`)),
            ]),
            h('span', {
              class: 'druxt-example-switch',
              attrs: { 'aria-hidden': 'true' },
            }),
          ]
        )

      const outside = { rel: 'noopener', target: '_blank' }
      const link = ({ href, title, to }, extra) => {
        const data = { key: title, class: ['druxt-example-bar__button', extra] }
        return to
          ? h('NuxtLink', { ...data, props: { to } }, title)
          : h('a', { ...data, attrs: { href, ...outside } }, title)
      }
      const item = ({ href, name, title, to }, extra) => {
        const data = { key: title, class: ['druxt-example-item', extra] }
        const text = [
          icon(name || 'right'),
          h('span', { class: 'druxt-example-item__text' }, title),
        ]
        return to
          ? h(
              'NuxtLink',
              {
                ...data,
                props: { to },
                nativeOn: { click: () => this.shut() },
              },
              text
            )
          : h('a', { ...data, attrs: { href, ...outside } }, [
              ...text,
              icon('open'),
            ])
      }

      const menu = (key, summary, panel, label) =>
        h(
          'details',
          {
            class: ['druxt-example-bar__fold', css(key)],
            on: { toggle: (event) => this.onToggle(event) },
          },
          [
            h(
              'summary',
              {
                class: 'druxt-example-bar__button',
                attrs: label ? { 'aria-label': label } : {},
              },
              summary
            ),
            h('span', {
              class: 'druxt-example-bar__shade',
              attrs: { 'data-shade': 'true' },
            }),
            h('div', { class: 'druxt-example-menu' }, panel),
          ]
        )

      return {
        default: () => {
          const choice = !controlSlot && tools.choice ? tools.choice() : null
          const back = () => this.shut(true)
          const own = (place) => {
            if (controlSlot) return controlSlot({ place })
            if (choice) {
              return [
                h(DruxtExampleChoice, {
                  props: { choice, list: place === 'menu' },
                  on: { picked: back },
                }),
              ]
            }
            return tools.control
              ? [h(tools.control, { props: { place } })]
              : null
          }
          const heading = (text) =>
            h('p', { class: 'druxt-example-menu__heading' }, text)
          const name = h('span', { class: css('name') }, [
            h(DruxtExampleMark),
            h('span', { class: css('title') }, p.name || t('example')),
            p.name &&
              h('small', { class: [css('kind'), 'is-roomy'] }, t('example')),
          ])
          // The one that is open here is not a link to itself.
          const example = ({ href, on, text, title }) =>
            h(
              on ? 'div' : 'a',
              {
                key: title,
                class: 'druxt-example-item',
                attrs: on ? { 'aria-current': 'true' } : { href },
              },
              [
                h('span', { class: 'druxt-example-item__text' }, [
                  `${title} `,
                  text && h('small', text),
                ]),
                on && icon('tick'),
              ]
            )
          const others = () => [
            heading(t('examples')),
            ...p.examples.map(example),
            h('hr'),
            item({
              href: ALL_EXAMPLES,
              name: 'components',
              title: t('allExamples'),
            }),
          ]
          const inMenu = () => [
            choice && heading(choice.heading),
            h('div', { class: 'druxt-example-menu__control' }, own('menu')),
          ]
          const hasControl = !!(controlSlot || tools.control)
          const status = statusSlot
            ? statusSlot()
            : tools.status
              ? [h(tools.status)]
              : p.session
                ? [t('session', { code: p.session })]
                : null

          const source = p.source && {
            href: p.source,
            name: 'code',
            title: t('sourceLong'),
          }
          const docs = p.docs && {
            href: p.docs,
            name: 'note',
            title: t('docsLong'),
          }
          // What a wide bar has no room for either.
          const more = [
            ...(p.links || []),
            p.discord && { href: p.discord, title: t('discord') },
          ].filter(Boolean)

          const stackblitz = !tools.canOpen && tools.stackblitz

          return h(
            'nav',
            {
              class: [
                'druxt-example-bar',
                {
                  'has-more': more.length || stackblitz || p.notice || p.reset,
                },
              ],
              attrs: { 'aria-label': t('bar') },
            },
            [
              p.examples && p.examples.length
                ? menu(
                    'examples',
                    [name, icon('down')],
                    others(),
                    t('otherExamples', { name: p.name || t('example') })
                  )
                : name,
              hasControl &&
                h(
                  'div',
                  {
                    class: [css('control'), 'is-wide'],
                    attrs: { 'data-own': 'true' },
                  },
                  own('bar')
                ),
              hasControl &&
                menu(
                  'pick',
                  [
                    h(
                      'span',
                      { class: css('label') },
                      choice ? choice.title : t('options')
                    ),
                    choice && h('span', choice.chosen),
                    icon('down'),
                  ],
                  inMenu()
                ),
              p.notice && h('p', { class: css('notice') }, p.notice),
              h('div', { class: css('gap') }),
              status &&
                h(
                  'div',
                  { class: css('status'), attrs: { 'data-own': 'true' } },
                  status
                ),
              press('notes', p.notes, 'note', 'toggleNotes'),
              press('components', p.overlay, 'components', 'toggleOverlay'),
              p.source &&
                link({ href: p.source, title: t('source') }, 'is-wide'),
              p.docs && link({ href: p.docs, title: t('docs') }, 'is-wide'),
              ...more.map((one) => link(one, 'is-extra')),
              p.steps &&
                h(
                  'button',
                  {
                    class: ['druxt-example-bar__button', css('guide')],
                    attrs: {
                      type: 'button',
                      'aria-expanded': p.guide ? 'true' : 'false',
                    },
                    on: { click: call('toggleGuide') },
                  },
                  t('tryIt')
                ),
              menu(
                'menu',
                [icon('menu')],
                [
                  h('div', { class: 'druxt-example-menu__small' }, [
                    ...(hasControl ? [...inMenu(), h('hr')] : []),
                    flip('notes', p.notes, 'note', 'toggleNotes'),
                    flip(
                      'components',
                      p.overlay,
                      'components',
                      'toggleOverlay',
                      // The page is what to choose a part from.
                      () => tools.overlay && back()
                    ),
                    h('hr'),
                  ]),
                  source && item(source, 'is-folded'),
                  docs && item(docs, 'is-folded'),
                  ...more.map((one) => item(one)),
                  stackblitz &&
                    item({
                      href: stackblitz,
                      name: 'run',
                      title: t('edit'),
                    }),
                  p.notice &&
                    h('p', { class: 'druxt-example-menu__notice' }, p.notice),
                  p.reset &&
                    h('div', { class: 'druxt-example-menu__reset' }, [
                      h(DruxtExampleReset),
                    ]),
                ],
                t('menu')
              ),
            ]
          )
        },
      }
    },
  },
}
</script>
