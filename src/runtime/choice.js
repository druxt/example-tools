import DruxtExampleIcon from './icon.js'

/**
 * An example's list to choose from, as the bar draws one: side by side in a
 * wide bar, and one under another in a menu. Each choice is a link when it has
 * an address, and else a button of a form, so both work with no JavaScript.
 */
export default {
  functional: true,
  props: {
    /** What `tools.choice()` returned. */
    choice: { type: Object, required: true },
    /** Whether it is in a menu. */
    list: { type: Boolean, default: false },
  },
  render(h, { listeners, props }) {
    const { choice, list } = props
    const { choose, name } = choice
    const pick = (id) => (event) => {
      if (choose) {
        event.preventDefault()
        choose(id)
      }
      if (listeners.picked) listeners.picked()
    }
    const words = ({ detail, on, title }) =>
      list
        ? [
            h('span', { class: 'druxt-example-item__text' }, [
              `${title} `,
              detail && h('small', detail),
            ]),
            on && h(DruxtExampleIcon, { props: { name: 'tick' } }),
          ]
        : title
    const one = (item) => {
      const { href, id, lang, on, to } = item
      const data = {
        key: id,
        class: list ? 'druxt-example-item' : 'druxt-example-choice__one',
        attrs: { lang },
      }
      if (href || to) {
        Object.assign(data.attrs, {
          hreflang: lang,
          'aria-current': on ? 'true' : null,
        })
        if (to && !choose) {
          return h(
            'NuxtLink',
            {
              ...data,
              props: { to },
              nativeOn: { click: pick(id) },
            },
            words(item)
          )
        }
        data.attrs.href = href || to
        return h('a', { ...data, on: { click: pick(id) } }, words(item))
      }
      Object.assign(data.attrs, {
        name,
        value: id,
        'aria-pressed': on ? 'true' : 'false',
      })
      return h('button', { ...data, on: { click: pick(id) } }, words(item))
    }
    return h(
      'form',
      {
        class: list ? 'druxt-example-list' : 'druxt-example-choice',
        attrs: { method: 'get', role: 'group', 'aria-label': choice.title },
      },
      choice.choices.map(one)
    )
  },
}
