import { createElement } from 'react'
import { renderToString } from 'react-dom/server'
import { App } from '@inertiajs/react'
import { buildSSRBody } from '@inertiajs/core'
import { parsePage } from '@inertiajs/core/json'
import { classifySSRError } from '@inertiajs/core/ssrErrors'

// Keep head collection and provider construction local to each request.
export function createRenderer({
  resolve,
  setup,
  render = renderToString,
  id = 'app',
  title,
}) {
  async function resolveComponent(name, page) {
    const module = await resolve(name, page)
    if (!module) throw new Error(`Page not found: ${name}`)
    return module.default ?? module
  }

  return async function renderPage(page) {
    const initialComponent = await resolveComponent(page.component, page)
    let head = []
    const props = {
      initialPage: page,
      initialComponent,
      resolveComponent,
      titleCallback: title,
      onHeadUpdate(elements) {
        head = elements
      },
    }
    const tree = setup ? setup({ App, props }) : createElement(App, props)
    const html = render(tree, page)
    return { head, body: buildSSRBody(id, page, html) }
  }
}

function json(value, status = 200) {
  const body = JSON.stringify(value)
  return new Response(body, {
    status,
    headers: {
      'Content-Type': 'application/json',
      'Cache-Control': 'private, no-store',
      'Content-Length': String(Buffer.byteLength(body)),
    },
  })
}

export function health() {
  return json({ status: 'OK', timestamp: Date.now() })
}

// Vessel enforces VESSEL_MAX_BODY_BYTES before invoking the route.
export function createHandler(render, { parse = parsePage, onError } = {}) {
  return async function POST(request) {
    let page
    try {
      page = parse(await request.text())
      if (
        typeof page?.component !== 'string' ||
        !page.component ||
        typeof page.url !== 'string' ||
        !page.props ||
        typeof page.props !== 'object' ||
        Array.isArray(page.props)
      ) {
        throw new TypeError('Invalid Inertia page')
      }
    } catch (error) {
      onError?.(error)
      return json({ type: 'render', error: 'Invalid Inertia page' }, 400)
    }

    try {
      return json(await render(page))
    } catch (error) {
      onError?.(error, page)
      const failure = classifySSRError(error, page.component, page.url)
      return json(failure, 500)
    }
  }
}
