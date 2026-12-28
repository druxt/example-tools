/**
 * What the overlay knows about a page: which components drew it, what each
 * one shows of Drupal, and where its label goes. The overlay's own component
 * draws from this and measures nothing itself.
 */

import { kindsOf, valueOf } from './values.js'

/** Druxt's modules, by the name each declares, and their documentation page. */
export const KINDS = {
  DruxtRouter: { kind: 'router', docs: 'router' },
  DruxtBlockRegion: { kind: 'region', docs: 'blocks' },
  DruxtBlock: { kind: 'block', docs: 'blocks' },
  DruxtMenu: { kind: 'menu', docs: 'menu' },
  DruxtBreadcrumb: { kind: 'block', docs: 'breadcrumb' },
  DruxtView: { kind: 'view', docs: 'views' },
  DruxtEntity: { kind: 'entity', docs: 'entity' },
  DruxtEntityForm: { kind: 'form', docs: 'entity' },
  DruxtField: { kind: 'field', docs: 'entity' },
}

/** The mark on every element that belongs to the tools, not to the site. */
export const OWN = '[data-druxt-example]'

// Every picture is a media entity around a file, and fields are many. These
// are named when the pointer is on them, and the rest always.
const QUIET = /^(file|media)--/

/**
 * What is in the address of the request that has a module's data. Each entry
 * is one way to ask for it, as the texts its address has.
 */
const addresses = (vm, kind) => {
  const path = (vm.type || '').replace('--', '/')
  if (kind === 'entity' && path && vm.uuid) return [[`/${path}/${vm.uuid}`]]
  if (kind === 'menu' && vm.name) {
    return [[`/menu_items/${vm.name}`], ['/menu_link_content', vm.name]]
  }
  if (kind === 'view' && vm.viewId) {
    return [[`/views/${words(vm.viewId, vm.displayId).replace(' ', '/')}`]]
  }
  if (kind === 'region' && vm.name) return [['/block/block', vm.name]]
  if (kind === 'block' && vm.uuid) return [[`/block/block/${vm.uuid}`]]
  return []
}

const words = (...parts) => parts.filter(Boolean).join(' ')

/** What a Druxt module shows, by the name Drupal has for it. */
const drupalName = (vm, kind) => {
  if (kind === 'router') return vm.path || (vm.$route || {}).path || ''
  if (kind === 'region' || kind === 'menu') return vm.name || ''
  if (kind === 'view') return words(vm.viewId, vm.displayId)
  if (kind === 'entity' || kind === 'form') return words(vm.type, vm.mode)
  if (kind === 'field')
    return words((vm.schema || {}).id, (vm.schema || {}).type)
  const { drupal_internal__id: id, plugin } = (vm.block || {}).attributes || {}
  return words(vm.id || id, plugin)
}

/** The file a component is in, which the build gives the example's own. */
const fileOf = (vm) => ((vm || {}).$options || {}).__exampleFile || ''

/**
 * The component of the example's that draws a Druxt module in its own template,
 * as the module's default slot. Druxt then looks for no component to draw it.
 */
const slotOwner = ({ $options, $scopedSlots, $vnode, component }) => {
  if (!KINDS[$options.name] || !($scopedSlots || {}).default) return null
  if (((component || {}).options || []).length) return null
  const { context } = $vnode || {}
  return fileOf(context) ? context : null
}

// A component of the example's that is here draws something of Druxt's.
const WRAPPER = /(?:^|\/)components\/druxt\//

const plainName = (file) =>
  file.replace(/^components\//, '').replace(/\.vue$/, '')

/**
 * One mounted component, as the overlay and the code panel describe it.
 *
 * @param {object} vm - The component.
 * @returns {object|null} The part, or null for one the overlay leaves out.
 */
export const describe = (vm) => {
  const { name = '' } = vm.$options
  const file = fileOf(vm)
  const meta = KINDS[name]
  if (!meta) {
    if (!file) return null
    return {
      kind: 'component',
      druxt: WRAPPER.test(file),
      name: plainName(file),
      drupal: '',
      file,
      quiet: true,
    }
  }
  const { is = '', options = [] } = vm.component || {}
  // The component Druxt picked to draw it, and where a package has that.
  const drawn = is === 'DruxtWrapper' ? '' : is
  const { component } = vm.$refs || {}
  const drawing = fileOf(component)
  const packaged = (drawn && !drawing && (component || {}).$options) || {}
  return {
    kind: meta.kind,
    druxt: true,
    name,
    // The example's own component that draws it, by its place in the site.
    wrapper: plainName(drawing),
    drupal: drupalName(vm, meta.kind),
    drawn,
    // The names it looked for.
    options,
    file: drawing || packaged.__packageFile || '',
    // Where the build put a package's file, which is not among the example's.
    codeAt: packaged.__packageCode || '',
    docs: meta.docs,
    asks: addresses(vm, meta.kind),
    quiet: meta.kind === 'field' || QUIET.test(vm.type || ''),
  }
}

// Whether an address has a name or a path in it whole: `main` is not in
// `main_extra`, which is another menu.
const has = (url, text) => {
  const isPart = (letter = '') => /[\w-]/.test(letter)
  let at = url.indexOf(text)
  while (at >= 0) {
    const before = text[0] === '/' ? '' : url[at - 1]
    if (!isPart(before) && !isPart(url[at + text.length])) return true
    at = url.indexOf(text, at + 1)
  }
  return false
}

/**
 * The request that has a part's data: the one the page made, which has what it
 * was made with, or for an entity the address it always has.
 *
 * @param {object} part - From `describe`.
 * @param {object[]} requests - The request log.
 * @returns {string} Its path and query, or nothing.
 */
export const askedFor = ({ asks = [], kind }, requests = []) => {
  const plain = (url) => {
    try {
      return decodeURIComponent(url)
    } catch (e) {
      return url
    }
  }
  const made = [...requests]
    .reverse()
    .find(
      ({ elsewhere, method, url }) =>
        method === 'GET' &&
        !elsewhere &&
        asks.some((texts) => texts.every((text) => has(plain(url), text)))
    )
  if (made) return made.url
  return kind === 'entity' && asks.length ? `/jsonapi${asks[0][0]}` : ''
}

/**
 * The part around another one, which has it in its element.
 *
 * @param {object} part - From an inspector's `parts`.
 * @param {object[]} parts - All of them.
 * @returns {object|null} The nearest one, or null for the outermost.
 */
export const partAround = (part, parts) => {
  const index = parts.findIndex(
    ({ depth, el }) => el === part.el && depth === part.depth
  )
  return (
    parts
      .slice(0, Math.max(0, index))
      .reverse()
      .find(({ el }) => el.contains(part.el)) || null
  )
}

/**
 * The box a component takes up on the page. One with `display: contents` has
 * no box of its own, so the one around its children stands in for it.
 *
 * @param {Element} el - The component's element.
 * @returns {{ left: number, top: number, width: number, height: number }}
 */
export const boxOf = (el) => {
  const own = el.getBoundingClientRect()
  if ((own.width && own.height) || !el.children.length) return own
  const boxes = [...el.children]
    .map((child) => child.getBoundingClientRect())
    .filter(({ height, width }) => width && height)
  if (!boxes.length) return own
  const left = Math.min(...boxes.map((box) => box.left))
  const top = Math.min(...boxes.map((box) => box.top))
  return {
    left,
    top,
    width: Math.max(...boxes.map((box) => box.left + box.width)) - left,
    height: Math.max(...boxes.map((box) => box.top + box.height)) - top,
  }
}

/**
 * The component of a part's own file. A Druxt module has the one that draws it
 * in a ref, and any other component can use that name for something else.
 */
const drawerOf = (vm) => {
  const { component } = vm.$refs || {}
  const isDrawn = !!KINDS[vm.$options.name] && !!component
  return isDrawn && component.$options ? component : vm
}

/** Whether a component is another one, or somewhere below it. */
const isWithin = (vm, outer) => {
  for (let up = vm; up; up = up.$parent) if (up === outer) return true
  return false
}

/**
 * What came to a component in a slot, and has another component in it or is
 * it: the outermost that was written somewhere outside.
 */
const givenAround = (vm, outer) => {
  let given = null
  for (let up = vm; up && up !== outer; up = up.$parent)
    if (!isWithin(up.$vnode.context, outer)) given = up
  return given
}

/** Whether two nodes are for the same component, with the same props. */
const isSameNode = (a, b) => {
  const [one, other] = [a, b].map((node) => node.componentOptions || {})
  const [mine, theirs] = [one, other].map((from) => from.propsData || {})
  return (
    one.Ctor === other.Ctor &&
    a.key === b.key &&
    Object.keys({ ...mine, ...theirs }).every(
      (key) => mine[key] === theirs[key]
    )
  )
}

/**
 * The names of the slots that have a component in them. Vue keeps no note of
 * that, so this asks each slot what it has. Druxt gives a part under a name of
 * its own, and with the others in `default`.
 */
const slotsOf = ({ $vnode }, { $scopedSlots }) => {
  const has = (nodes) =>
    [nodes]
      .flat()
      .some(
        (node) =>
          node &&
          (isSameNode(node, $vnode) ||
            has(node.children) ||
            has((node.componentOptions || {}).children))
      )
  return Object.keys($scopedSlots).filter((name) => {
    try {
      return has($scopedSlots[name]({}))
    } catch (e) {
      // It needs something that only its component can give it.
      return false
    }
  })
}

/**
 * The components that a node can be, wherever they are in another. More than
 * one can have the same props, and nothing says which of them it is.
 */
const drawnFor = (node, { $children }) =>
  $children.flatMap((vm) =>
    isSameNode(vm.$vnode, node) ? [vm] : drawnFor(node, vm)
  )

/** Stands in for what a slot is given, and fails for one that reads it. */
const UNKNOWN = new Proxy(
  {},
  {
    get(given, name) {
      throw new Error(`The slot needs ${String(name)}`)
    },
  }
)

/** Whether a component put nothing on the page. */
const isBlank = ({ $el }) => {
  if ($el.nodeType === 8) return true
  const { height, width } = boxOf($el)
  return !$el.textContent.trim() && !(height && width)
}

/**
 * Whether nodes put nothing on the page. One whose component isn't found can
 * have something, so it counts as if it does, and so does one that can be any
 * of a few when one of them has something.
 */
const isNothing = (nodes, drawer) =>
  [nodes].flat(Infinity).every((node) => {
    if (!node || node.isComment) return true
    if (!node.componentOptions) return !node.tag && !`${node.text}`.trim()
    const drawn = drawnFor(node, drawer)
    return drawn.length > 0 && drawn.every(isBlank)
  })

const depthOf = (vm) => {
  let depth = 0
  for (let up = vm.$parent; up; up = up.$parent) depth++
  return depth
}

/**
 * Watches every component as it comes and goes. Nothing here touches what the
 * server sent, so the overlay can't make a page hydrate differently.
 *
 * @param {object} vue - The application's Vue constructor.
 * @returns {{ parts: () => object[], inSlots: (part: object) => object[], isSlotEmpty: (part: object, name: string) => boolean, values: (part: object) => object|null, onChange: (fn: Function) => Function }}
 *   `parts` lists what is on the page, in its order. `inSlots` lists what is
 *   in the slots of the file that drew a part, each with the `slots` it is
 *   known to be in. `isSlotEmpty` says that a slot puts nothing on the page,
 *   and only where that is known. `values` says what the component of a part's
 *   file has, and reads each as it is asked for. `onChange` calls back when any
 *   of it may have changed, until the function it returns is called.
 */
export const createInspector = (vue) => {
  const mounted = new Set()
  const listeners = new Set()
  const changed = () => listeners.forEach((fn) => fn())
  const wanted = ({ $options }) =>
    !!KINDS[$options.name] || !!$options.__exampleFile

  vue.mixin({
    mounted() {
      if (!wanted(this)) return
      mounted.add(this)
      changed()
    },
    updated() {
      if (mounted.has(this)) changed()
    },
    destroyed() {
      if (mounted.delete(this)) changed()
    },
  })

  /** Each part of the page, with its component. */
  const found = () => {
    const all = [...mounted].filter(
      ({ $el }) =>
        $el && $el.nodeType === 1 && $el.isConnected && !$el.closest(OWN)
    )
    // A file that draws a Druxt module is that module's, not another part.
    const drawing = new Set(all.map(({ $refs }) => ($refs || {}).component))
    // So the one that fills a module's slot can be another module's file, and
    // the code panel then goes to that module.
    const whereIs = (owner) => {
      const at = all.find(({ $refs }) => ($refs || {}).component === owner)
      const vm = at && KINDS[at.$options.name] ? at : owner
      return { depth: depthOf(vm), el: vm.$el, file: fileOf(owner) }
    }
    return (
      all
        .filter((vm) => KINDS[vm.$options.name] || !drawing.has(vm))
        .map((vm) => {
          const part = { depth: depthOf(vm), el: vm.$el, ...describe(vm) }
          const owner = part.file ? null : slotOwner(vm)
          if (owner) part.slotOf = whereIs(owner)
          return { part, vm }
        })
        // As a reader comes to them: each after what it is in.
        .sort(({ part: a }, { part: b }) => {
          if (a.el === b.el) return a.depth - b.depth
          const { DOCUMENT_POSITION_FOLLOWING: after } = Node
          return a.el.compareDocumentPosition(b.el) & after ? -1 : 1
        })
    )
  }

  /**
   * What a part's file drew: the part itself, or for a file that the part's
   * own one imports, what is in it. For a file alone, all that it drew. A part
   * that has gone from the page drew nothing, even with another of its file.
   */
  const drawnBy = (all, { depth, el, file }) => {
    const named = all.find(({ part }) => isSame(part, { depth, el }))
    if (el && !named) return []
    if (named && named.part.file === file) return [named]
    return all.filter(
      ({ part, vm }) =>
        file && part.file === file && (!named || isWithin(vm, named.vm))
    )
  }

  return {
    parts: () => found().map(({ part }) => part),

    inSlots(part) {
      const all = found()
      const [host] = drawnBy(all, part)
      if (!host) return []
      const drawer = drawerOf(host.vm)
      const given = []
      for (const one of all) {
        if (one === host || !isWithin(one.vm, drawer)) continue
        const outermost = givenAround(one.vm, drawer)
        if (!outermost) continue
        if (given.some(({ vm }) => isWithin(one.vm, vm))) continue
        const slots = slotsOf(outermost, drawer)
        given.push({ ...one, part: { ...one.part, slots } })
      }
      return visible(
        given.map((one) => one.part),
        boxOf
      ).map((one) => one.part)
    },

    isSlotEmpty(part, name) {
      const [host] = drawnBy(found(), part)
      if (!host) return false
      const drawer = drawerOf(host.vm)
      const slot = drawer.$scopedSlots[name]
      if (!slot) return true
      try {
        return isNothing(slot(UNKNOWN), drawer)
      } catch (e) {
        // It needs something that only its component can give it.
        return false
      }
    },

    values(part) {
      const all = drawnBy(found(), part)
      if (!all.length) return null
      const [host] = all
      const vm = drawerOf(host.vm)
      return {
        count: all.length,
        kinds: kindsOf(vm),
        read: (kind, name) => valueOf(vm, kind, name),
      }
    },
    onChange(fn) {
      listeners.add(fn)
      return () => listeners.delete(fn)
    },
  }
}

const LABEL = 26
// A letter of a label, and the room beside each name, as the stylesheet has
// them.
const LETTER = 8
const BESIDE = 19
// And the Druxt mark on the label of a part that is Druxt's.
const MARK = 30
// How far outside a part its corners go, clear of its words.
const ROOM = 5
// How far a label wider than its part stands from it.
const GAP = 4
// Two boxes this close to each other look like one.
const NEAR = 3
// A component this small, in another, is a word of what that one draws: a link
// in a card. Choosing the link then chooses the card.
const INLINE = /^(?:a|abbr|b|button|em|i|img|small|span|strong|svg|time)$/i
// A part this tall has its label in it, and a shorter one below it.
const TALL = 90

const near = (a, b) =>
  ['left', 'top', 'width', 'height'].every(
    (side) => Math.abs(a[side] - b[side]) <= NEAR
  )

/**
 * Where a part's label goes: above it, or where that is off the window or
 * under the bar, below a short part and at the top of what shows of a tall one.
 *
 * It joins the line around its part, as a tab does. One wider than the part
 * would stick out past that line, so it stands on its own beside it.
 */
const labelOf = (box, names, { bar, mark, width, x, y }) => {
  const wide = names.reduce((sum, name) => {
    return sum + name.length * LETTER + BESIDE
  }, mark)
  const loose = wide > box.width
  const gap = loose ? GAP : 0
  const first = y + bar
  // In the window, and then on the page, which can be scrolled across.
  const end = box.left - x + box.width
  // From the part's left side, or to its right side where the page ends too
  // soon, or else as far right as the page has room for it.
  const left = Math.max(0, box.left - x)
  let side = { left: left + x }
  if (left + wide > width) {
    side =
      end >= wide
        ? { right: Math.max(0, width - end) - x }
        : { left: Math.max(0, width - wide) + x }
  }
  const above = box.top - LABEL - gap
  if (above >= first) return { ...side, loose, place: 'above', top: above }
  return box.height < TALL
    ? { ...side, loose, place: 'below', top: box.top + box.height + gap }
    : { ...side, loose, place: 'inside', top: Math.max(box.top, first) + gap }
}

/** What a label says of a part: a Druxt module has the wrapper that drew it. */
const said = ({ name, wrapper }) => words(name, wrapper)

/**
 * The parts there is something to see of, with their boxes: not an empty
 * region, or a block that drew nothing, nor a word of what another draws.
 */
const visible = (parts, box) => {
  const seen = []
  for (const part of parts) {
    const { el, kind } = part
    const isWord =
      kind === 'component' &&
      INLINE.test(el.tagName) &&
      seen.some(({ part: outer }) => outer.el.contains(el))
    if (isWord) continue
    const at = box(el)
    if (at.width && at.height) seen.push({ at, part })
  }
  return seen
}

/**
 * The parts as a tree: each after what it is in, with how deep that is.
 *
 * @param {object[]} parts - From an inspector's `parts`.
 * @param {Function} [box] - Measures an element.
 * @returns {{ level: number, part: object }[]} The rows, the outermost at 0.
 */
export const treeOf = (parts, box = boxOf) => {
  const open = []
  return visible(parts, box).map(({ part }) => {
    while (open.length && !open[open.length - 1].contains(part.el)) open.pop()
    open.push(part.el)
    return { level: open.length - 1, part }
  })
}

/** Whether two answers of an inspector are the same part of the page. */
export const isSame = (a, b) =>
  !!a && !!b && a.el === b.el && a.depth === b.depth

/**
 * As much of a box as is inside the page's own width. One past the edge, as in
 * a row that scrolls, would make the page wider, and a phone then lays out
 * the bar's menu for that width, below the screen.
 */
const inPage = (box, { width, x }) => {
  const left = Math.max(box.left, x)
  const end = Math.min(box.left + box.width, x + width)
  return end > left ? { ...box, left, width: end - left } : null
}

/**
 * The parts by the box they take up: those with the same box are one group.
 *
 * @param {object[]} parts - What is on the page, each after what it is in.
 * @param {object} [view] - The page as it is in the window.
 * @param {number} [view.x] - How far it is scrolled across.
 * @param {number} [view.y] - How far it is scrolled down.
 * @param {number} [view.width] - The page's width.
 * @param {number} [view.bar] - The height of the bar over it.
 * @param {Element|null} [view.over] - The element under the pointer.
 * @param {object|null} [view.chosen] - The part whose code is showing.
 * @param {Function} [view.box] - Measures an element.
 * @returns {object[]} The groups, each with its parts, the `main` one, its box
 *   and where its label goes. `druxt` says whether Druxt drew any of it, and
 *   one that Druxt did not has the key of the nearest it did, in `within`.
 *   `room` is how far its corners can go outside it, and not off the page.
 */
export const layout = (
  parts,
  {
    x = 0,
    y = 0,
    width = 1280,
    bar = 0,
    over = null,
    chosen = null,
    box = boxOf,
  } = {}
) => {
  const all = []
  for (const { at: seen, part } of visible(parts, box)) {
    const { el } = part
    const at = {
      left: seen.left + x,
      top: seen.top + y,
      width: seen.width,
      height: seen.height,
    }
    const same = all.find(
      (group) => near(group.box, at) && group.parts[0].el.contains(el)
    )
    if (same) same.parts.push(part)
    else all.push({ box: at, parts: [part] })
  }
  const groups = all
    // Its key is its place among them all, so a part keeps the same one, and
    // the keyboard's focus, as those beside it scroll out of the page.
    .map((group, key) => ({
      ...group,
      box: inPage(group.box, { width, x }),
      key,
    }))
    .filter((group) => group.box)

  // The innermost part under the pointer.
  const under = over
    ? groups.filter(({ parts: [{ el }] }) => el.contains(over))
    : []
  const active = under[under.length - 1]

  const isDruxt = (group) => group.parts.some(({ druxt }) => druxt)
  const druxt = groups.filter(isDruxt)

  return groups.map((group) => {
    // The page's entity says more than the router that drew it.
    const loud = group.parts.filter(({ quiet }) => !quiet)
    const main =
      loud.find(({ kind }) => kind !== 'router') || loud[0] || group.parts[0]
    const [{ el }] = group.parts
    const around = druxt
      .filter(({ parts: [outer] }) => outer.el.contains(el))
      .pop()
    const own = isDruxt(group)
    return {
      ...group,
      main,
      druxt: own,
      room: Math.max(
        0,
        Math.min(
          ROOM,
          group.box.left - x,
          x + width - group.box.left - group.box.width
        )
      ),
      within: !own && around ? around.key : null,
      active: group === active,
      chosen: !!chosen && group.parts.some((part) => isSame(part, chosen)),
      label: labelOf(group.box, group.parts.map(said), {
        bar,
        mark: own ? MARK : 0,
        width,
        x,
        y,
      }),
    }
  })
}
