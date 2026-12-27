// What an example's `npm run dev` does: the recorded Drupal first, then Nuxt,
// with a loading page in front of both. An example's own script says which
// recording, and calls start().
import { spawn } from 'node:child_process'
import { randomUUID } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'

import { address, fetchPage, hold, spare } from './loading.mjs'

export * from './loading.mjs'

// The mock listens on this machine alone. The browser never calls it: every
// Drupal request goes through the site's own origin.
const MOCK_HOST = '127.0.0.1'
const MOCK_PORT = 3005

/**
 * The Drupal the environment names, if any.
 *
 * @param {Record<string, string | undefined>} env - The environment.
 * @returns {string} DRUXT_BASE_URL with no slash at its end, or nothing.
 */
export const drupalOf = (env) => {
  const url = String(env.DRUXT_BASE_URL || '').trim()
  // Counted back, as a pattern for this is slow on a long run of slashes.
  let end = url.length
  while (url[end - 1] === '/') end--
  return url.slice(0, end)
}

/**
 * The backend the site reads: the Drupal that is named, or the mock.
 *
 * @param {Record<string, string | undefined>} [env] - The environment.
 * @returns {{ mock: boolean, url: string, port?: number }} For a Drupal, its
 *   address. For the mock, its address and its port: DRUXT_MOCK_PORT, or the
 *   mock's own.
 */
export const backend = (env = process.env) => {
  const drupal = drupalOf(env)
  if (drupal) return { mock: false, url: drupal }
  const asked = Number(env.DRUXT_MOCK_PORT)
  const port = Number.isInteger(asked) && asked > 0 ? asked : MOCK_PORT
  return { mock: true, url: `http://${MOCK_HOST}:${port}`, port }
}

/**
 * The backend beside a site: the mock's own port gives way to a site that has
 * it, and one that was asked for stays.
 *
 * @param {Record<string, string | undefined>} env - The environment.
 * @param {number} site - The site's port.
 * @param {(from: number) => Promise<number|null>} find - Finds a free port.
 * @returns {Promise<{ mock: boolean, url: string, port?: number }>} The backend.
 */
export const backendBeside = async (env, site, find) => {
  const drupal = backend(env)
  if (!drupal.mock || drupal.port !== site || env.DRUXT_MOCK_PORT) return drupal
  return backend({
    ...env,
    DRUXT_MOCK_PORT: String((await find(site + 1)) || ''),
  })
}

/**
 * The mock's arguments.
 *
 * @param {object} options - What the example records.
 * @param {string} options.preset - The mock's preset.
 * @param {string[]} [options.overlays] - Files of answers over the preset's.
 * @param {string} [options.extension] - A module that answers more than a
 *   recording can.
 * @param {number} port - The port to listen on.
 * @returns {string[]} The arguments.
 */
export const mockArgs = ({ preset, overlays = [], extension }, port) => [
  'serve',
  preset,
  '--port',
  String(port),
  '--host',
  MOCK_HOST,
  // Its own list of addresses is not where the reader's page is.
  '--quiet',
  ...overlays.flatMap((file) => ['--overlay', file]),
  ...(extension ? ['--extension', extension] : []),
]

/**
 * Takes an option out of Nuxt's arguments, in each way it can be written.
 *
 * @param {string[]} args - The arguments.
 * @param {string} long - The option's long name, such as `--port`.
 * @param {string} short - Its short name, such as `-p`.
 * @returns {{ value?: string, rest: string[] }} The last value given, and the arguments without the option.
 */
export const take = (args, long, short) => {
  let value
  const rest = []
  for (let index = 0; index < args.length; index++) {
    const arg = args[index]
    if (arg === long || arg === short) value = args[++index]
    else if (arg.startsWith(`${long}=`)) value = arg.slice(long.length + 1)
    // The short name with its value after it, as in `-p4000`.
    else if (arg.startsWith(short) && !arg.startsWith('--'))
      value = arg.slice(2).replace(/^=/, '')
    else rest.push(arg)
  }
  return { value, rest }
}

/**
 * Reads what the example was asked to do from the arguments after the script's
 * name, which are Nuxt's: `dev` when there are none.
 *
 * The page is on the port and the host Nuxt is given. With none given, they
 * are PORT or 3000, and HOST or the example's own, which is this machine alone.
 *
 * @param {string[]} argv - The arguments.
 * @param {Record<string, string | undefined>} [env] - The environment, for Nuxt's port and host.
 * @param {string} [otherwise] - The host when nothing names one.
 * @returns {{ given: string[], rest: string[], port: number, host: string, front: boolean }}
 *   `given` is Nuxt's arguments as asked, `rest` is the same without the port
 *   and the host, and `front` is whether the loading page can hold the port:
 *   only for Nuxt's dev command, on a port that is a number. Port 0 is any
 *   free one, which only Nuxt would know.
 */
export const plan = (argv, env = process.env, otherwise = 'localhost') => {
  const given = argv.length ? argv : ['dev']
  const ported = take(given, '--port', '-p')
  const hosted = take(ported.rest, '--hostname', '-H')
  const port = Number(ported.value ?? (env.NUXT_PORT || env.PORT || 3000))
  const host = hosted.value ?? (env.NUXT_HOST || env.HOST || otherwise)
  // Nuxt takes arguments that begin with an option as its dev command.
  const dev = given[0] === 'dev' || given[0].startsWith('-')
  return {
    given,
    rest: hosted.rest,
    port,
    host,
    front: dev && Number.isInteger(port) && port > 0,
  }
}

/**
 * Nuxt's arguments: behind the loading page it listens on this machine alone,
 * on a port of its own. With no page it starts as it was asked to.
 *
 * @param {{ given: string[], rest: string[] }} asked - The plan.
 * @param {number|null} inner - Nuxt's own port, or null with no loading page.
 * @returns {string[]} The arguments.
 */
export const nuxtArgs = ({ given, rest }, inner) =>
  inner ? [...rest, '--port', String(inner), '--hostname', '127.0.0.1'] : given

/**
 * How to start a package's command.
 *
 * The command's own file is run with this Node, so the process started is the
 * command itself and stopping it stops the server. Through `npx` the process
 * started is npm, which does not pass a signal on, and the server it started
 * outlives the example with its port still taken. StackBlitz keeps `npx`, as
 * does a package whose command cannot be found: a WebContainer ends every
 * process with the project.
 *
 * @param {string} name - The package, whose command has the same name.
 * @param {string[]} args - The command's arguments.
 * @param {object} [where] - Where to look.
 * @param {string} [where.root] - The directory whose node_modules has the package.
 * @param {boolean} [where.webcontainer] - Whether this is a WebContainer.
 * @returns {[string, string[]]} The program to run, and its arguments.
 */
export const command = (
  name,
  args,
  {
    root = process.cwd(),
    webcontainer = Boolean(process.versions.webcontainer),
  } = {}
) => {
  if (!webcontainer) {
    try {
      const home = resolve(root, 'node_modules', name)
      const { bin } = JSON.parse(
        readFileSync(resolve(home, 'package.json'), 'utf8')
      )
      const file = typeof bin === 'string' ? bin : bin?.[name]
      if (file) return [process.execPath, [resolve(home, file), ...args]]
    } catch {
      // Not installed here.
    }
  }
  return ['npx', [name, ...args]]
}

/**
 * Starts a program with this process's terminal.
 *
 * @param {string} program - The program.
 * @param {string[]} args - Its arguments.
 * @param {Record<string, string>} [env] - Variables to add to the environment.
 * @returns {import('node:child_process').ChildProcess} The process.
 */
export const run = (program, args, env = {}) =>
  spawn(program, args, { stdio: 'inherit', env: { ...process.env, ...env } })

/** The exit code a shell reports for a process a signal ended. */
const SIGNALS = { SIGHUP: 129, SIGINT: 130, SIGTERM: 143 }

/**
 * Keeps the example's processes together: when one exits, or this process is
 * told to stop, the others are stopped and this process exits.
 *
 * @param {object} [host] - The process to act for.
 * @param {NodeJS.Process} [host.process] - Receives the signals and exits.
 * @returns {{ add: (child: import('node:child_process').ChildProcess) => typeof child, stop: (code?: number|null) => void }}
 *   `add` takes a process into the group, and `stop` ends the group.
 */
export const together = ({ process: host = process } = {}) => {
  const children = []
  const end = () => {
    for (const child of children) child.kill()
  }
  // The first reason to stop decides the exit code. Stopping ends the others
  // by signal, and their exits must not change it.
  let stopping = false
  const stop = (code) => {
    if (stopping) return
    stopping = true
    end()
    host.exit(code ?? 0)
  }
  for (const [signal, code] of Object.entries(SIGNALS))
    host.on(signal, () => stop(code))
  // However this process ends, an error included.
  host.on('exit', end)
  return {
    add: (child) => {
      children.push(child)
      // One that a signal ended, before anything asked it to stop, failed.
      child.on('exit', (code, signal) => stop(code ?? (signal ? 1 : 0)))
      return child
    },
    stop,
  }
}

/**
 * Waits for the mock to answer.
 *
 * @param {object} options - How to wait.
 * @param {string} options.url - The address to ask.
 * @param {number} [options.attempts] - How many times to ask.
 * @param {number} [options.wait] - Milliseconds between attempts.
 * @returns {Promise<void>} Resolves once it answers, and rejects when it never does.
 */
export const ready = async ({ url, attempts = 120, wait = 500 } = {}) => {
  for (let attempt = 0; attempt < attempts; attempt++) {
    try {
      const { status } = await fetchPage(url)
      if (status >= 200 && status < 300) return
    } catch {
      // Not listening yet.
    }
    await new Promise((resolve) => setTimeout(resolve, wait))
  }
  throw new Error(`The mock did not answer at ${url}.`)
}

/**
 * Whether the example is already running: its mock answers, and so does its own
 * server at the address it would report. Every example uses the same ports, so
 * the server names its example. A codespace runs `npm run dev` each time the
 * reader reconnects, while the example started the last time may still be running.
 *
 * @param {object} options - Where to ask.
 * @param {string} options.url - The mock's address.
 * @param {string} options.site - The site's address.
 * @param {string} options.name - The example's name.
 * @param {number} [options.timeout] - Milliseconds to wait for each to answer.
 * @returns {Promise<'running'|'starting'|''>} `running` when both answer,
 *   `starting` when the loading page answers for the site, and nothing for
 *   anything else.
 */
export const running = async ({ url, site, name, timeout = 1000 }) => {
  const ask = (address) =>
    fetchPage(address, { headers: { 'X-Holding': 'ask' }, timeout })
  try {
    await ask(url)
    const { headers } = await ask(site)
    if (headers['x-example'] !== name) return ''
    return 'x-holding' in headers ? 'starting' : 'running'
  } catch {
    return ''
  }
}

/**
 * Starts the recorded Drupal, then Nuxt, with the loading page in front where
 * it can be. With DRUXT_BASE_URL set, the site reads that Drupal and no mock
 * starts. Nuxt gets the address in DRUXT_BASE_URL either way.
 *
 * @example
 * await start({ preset: 'umami' }, process.argv.slice(2))
 *
 * @param {object} example - The example.
 * @param {string} example.preset - The mock's preset.
 * @param {string} [example.name] - What tells the example from another on the
 *   same port, when that is not the preset.
 * @param {string[]} [example.overlays] - Files of answers over the preset's.
 * @param {string} [example.extension] - A module of answers for the mock.
 * @param {string} [example.host] - The host the site is on, when that is not
 *   this machine alone. It is the one nuxt.config.js has.
 * @param {(drupal: { mock: boolean, url: string }) => Record<string, string>} [example.env]
 *   Variables for Nuxt.
 * @param {string[]} [argv] - Nuxt's arguments, `dev` when there are none.
 * @param {object} [parts] - The pieces it works with, which a test replaces.
 */
export const start = async (
  example,
  argv = process.argv.slice(2),
  parts = {}
) => {
  const { env: variables = () => ({}), host, name = example.preset } = example
  const use = {
    env: process.env,
    running,
    log: console.log,
    hold,
    spare,
    run,
    ready,
    together,
    command,
    ...parts,
  }
  const asked = plan(argv, use.env, host)
  const named = backend(use.env)
  // Starting a second example would fail on the mock's port, with advice about
  // naming another port that does not apply, while the first one still serves.
  const site = address(asked)
  // A mock that gave way to the site has a port this run does not know, so
  // the site alone answers for the example.
  const url =
    named.port === asked.port && !use.env.DRUXT_MOCK_PORT
      ? site
      : `${named.url}/jsonapi`
  if (named.mock && asked.front) {
    const already = await use.running({ url, site, name })
    if (already) {
      use.log(`The example is already ${already}: open ${site}`)
      return
    }
    // Only one that was asked for: the mock's own port gives way to the site.
    if (named.port === asked.port && use.env.DRUXT_MOCK_PORT) {
      throw new Error(
        `DRUXT_MOCK_PORT is ${named.port}, and so is the site's port. Give one of them another.`
      )
    }
  }
  const drupal = await backendBeside(use.env, asked.port, use.spare)
  const api = `${drupal.url}/jsonapi`
  // The site's port opens before the mock's, so a preview that shows the first
  // port to open shows the loading page, not the mock's "not found".
  // Nuxt listens behind the page, on the next port that is free. When the
  // port cannot be held, or none is free for Nuxt, the example starts without
  // the page, as Nuxt was asked to.
  const inner = asked.front
    ? await use.spare(asked.port + 1, drupal.mock ? [drupal.port] : [])
    : null
  // The port was free a moment ago, and nothing keeps it so. Nuxt answers with
  // this launch's mark, so the page is never handed to another site.
  const mark = randomUUID()
  const front = inner
    ? await use
        .hold({
          port: asked.port,
          host: asked.host,
          inner,
          // Named apart, so a site on a real Drupal is not taken for the mock.
          name: drupal.mock ? name : `${name} on Drupal`,
          mark,
        })
        .catch(() => null)
    : null
  const group = use.together()

  if (drupal.mock) {
    group.add(
      use.run(
        ...use.command('decoupled-drupal-mock', mockArgs(example, drupal.port))
      )
    )
    await use.ready({ url: api })
  } else {
    use.log(`Reading Drupal at ${drupal.url}: no mock starts.`)
  }
  front?.say('Starting Nuxt...')
  // Nuxt 2's webpack 4 needs the legacy OpenSSL provider on Node 17 and later.
  // Node 16 does not start when it is given the option.
  const legacy = Number(process.versions.node.split('.')[0]) > 16
  // On StackBlitz the terminal starts narrow, and Nuxt's log lines are cut to
  // that width for good, so it logs plain lines there, as it does in CI.
  group.add(
    use.run(...use.command('nuxt', nuxtArgs(asked, front ? inner : null)), {
      NODE_OPTIONS: [
        process.env.NODE_OPTIONS,
        legacy && '--openssl-legacy-provider',
      ]
        .filter(Boolean)
        .join(' '),
      ...(process.versions.webcontainer
        ? { CI: 'true', FORCE_COLOR: '1' }
        : {}),
      // For the Nuxt module: Nuxt's own port is behind the page. With no page
      // they are empty, so one set in the shell is not taken for this one's.
      DRUXT_EXAMPLE_URL: front ? address(asked) : '',
      DRUXT_EXAMPLE_MARK: front ? mark : '',
      // What nuxt.config.js reads: the Drupal that was named, or the mock.
      DRUXT_BASE_URL: drupal.url,
      ...variables(drupal),
    })
  )
  front?.watch()
}
