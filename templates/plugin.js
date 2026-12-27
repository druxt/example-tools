import Vue from 'vue'
import { createInspector } from <%= JSON.stringify(`${options.runtime}/inspector.js`) %>
import { attachRequestLog, createTools } from <%= JSON.stringify(`${options.runtime}/tools.js`) %>
import control from <%= JSON.stringify(options.control) %>
import language from <%= JSON.stringify(options.language) %>
import * as reset from <%= JSON.stringify(options.reset) %>
import status from <%= JSON.stringify(options.status) %>
import steps from <%= JSON.stringify(options.steps) %>
import text from <%= JSON.stringify(options.text) %>

const options = <%= JSON.stringify(options.tools) %>

export default (context, inject) => {
  const server = process.server
  // The browser starts from the requests the server made for this page, so
  // a note can name a request the page never had to repeat.
  const requests = server ? [] : (context.nuxtState || {}).druxtExample || []
  const { base } = context
  const given = { base, context, control, language, requests, reset, status, steps, text }
  const tools = createTools({ ...options, ...given }, Vue)
  inject('druxtExample', tools)
  if (!tools.enabled) return

  if (context.$druxt && context.$druxt.axios) {
    attachRequestLog(context.$druxt.axios, tools, {
      endpoint: (context.$druxt.options || {}).endpoint,
      where: server ? 'server' : 'browser',
    })
  }
  if (server) {
    context.beforeNuxtRender(({ nuxtState }) => {
      nuxtState.druxtExample = tools.requests
    })
    return
  }

  if (context.app.router) context.app.router.afterEach(() => tools.moved())

  // Before any component mounts, as it watches them come and go.
  const inspector = createInspector(Vue)
  window.onNuxtReady(async () => {
    tools.restore()
    const { default: Layer } = await import(<%= JSON.stringify(`${options.runtime}/layer/Layer.vue`) %>)
    const place = document.body.appendChild(document.createElement('div'))
    // An app of its own, with what the site's plugins gave the site, as the
    // example's control and panes are the site's components.
    const { app } = context
    const injected = Object.entries(app).filter(([key]) => key[0] === '$')
    new Vue({
      ...Object.fromEntries(injected),
      router: app.router,
      store: app.store,
      render: (h) => h(Layer, { props: { inspector } }),
    }).$mount(place)
  })
}
