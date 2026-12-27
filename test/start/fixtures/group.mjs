// Two processes that would run for ever, kept together as an example keeps the
// mock and Nuxt. Prints their ids, for the test that stops this one.
import { run, together } from '../../../src/start/index.mjs'

const group = together()
const forever = ['-e', 'setInterval(() => {}, 1000)']
const children = [
  group.add(run(process.execPath, forever)),
  group.add(run(process.execPath, forever)),
]
console.log(JSON.stringify(children.map((child) => child.pid)))
