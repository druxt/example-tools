// The tools' icons, on a 16 pixel square, drawn as lines in the text's colour.
const ICONS = {
  code: ['M5.5 4.5L2 8l3.5 3.5M10.5 4.5L14 8l-3.5 3.5'],
  components: [
    'M2.5 5.5v-3h3M10.5 2.5h3v3M13.5 10.5v3h-3M5.5 13.5h-3v-3',
    'M5.7 5.7h4.6v4.6H5.7z',
  ],
  copy: ['M5.5 5.5h8v8h-8z', 'M10.5 5.5v-3h-8v8h3'],
  down: ['M4 6l4 4 4-4'],
  eye: [
    'M1.5 8S4 3.7 8 3.7 14.5 8 14.5 8 12 12.3 8 12.3 1.5 8 1.5 8z',
    'M6 8a2 2 0 1 0 4 0 2 2 0 1 0-4 0z',
  ],
  menu: ['M2.5 4.5h11M2.5 8h11M2.5 11.5h11'],
  note: ['M2.5 3h11v7.5H7L4 13v-2.5H2.5z', 'M5 5.8h6M5 7.9h4'],
  open: ['M6 3H3v10h10v-3M9 2.5h4.5V7M13.5 2.5l-6 6'],
  right: ['M6 4l4 4-4 4'],
  run: ['M5 3.5v9l7-4.5z'],
  tick: ['M3 8.5l3.2 3L13 4.5'],
  x: ['M4 4l8 8M12 4l-8 8'],
}

/** One of the tools' icons, by name. It has no words of its own to read. */
export default {
  functional: true,
  props: { name: { type: String, required: true } },
  render: (h, { data, props }) =>
    h(
      'svg',
      {
        class: ['druxt-example-icon', data.staticClass],
        attrs: {
          viewBox: '0 0 16 16',
          'aria-hidden': 'true',
          focusable: 'false',
        },
      },
      ICONS[props.name].map((d) => h('path', { attrs: { d } }))
    ),
}
