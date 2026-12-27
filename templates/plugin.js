import Vue from 'vue'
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

  window.onNuxtReady(() => tools.restore())
}
