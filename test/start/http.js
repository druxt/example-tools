import { createServer, request as ask } from 'http'

/**
 * Asks a server for a page. Node 16 has no `fetch`.
 *
 * @param {string} url - The address.
 * @param {object} [options] - `method`, `headers` and `body`.
 * @returns {Promise<{ status: number, headers: object, body: string }>}
 */
export const get = (url, { method = 'GET', headers = {}, body } = {}) =>
  new Promise((resolve, reject) => {
    const request = ask(url, { method, headers }, (answer) => {
      let text = ''
      answer.setEncoding('utf8')
      answer.on('data', (chunk) => (text += chunk))
      answer.on('error', reject)
      answer.on('end', () =>
        resolve({
          status: answer.statusCode,
          headers: answer.headers,
          body: text,
        })
      )
    })
    request.on('error', reject)
    request.end(body)
  })

/**
 * Starts a server on a free port of this machine.
 *
 * @param {Function} [handler] - Answers its requests.
 * @returns {Promise<{ port: number, url: string, stop: Function, server: object }>}
 */
export const listen = (handler = () => {}) =>
  new Promise((resolve, reject) => {
    const server = createServer(handler)
    // A connection that changed protocol is no longer the server's to close.
    const sockets = new Set()
    server.on('connection', (socket) => {
      sockets.add(socket)
      socket.on('close', () => sockets.delete(socket))
    })
    let stopped
    const stop = () =>
      (stopped =
        stopped ||
        new Promise((done) => {
          sockets.forEach((socket) => socket.destroy())
          server.close(done)
        }))
    server.once('error', reject)
    server.listen(0, '127.0.0.1', () => {
      const { port } = server.address()
      resolve({ port, url: `http://127.0.0.1:${port}`, stop, server })
    })
  })
