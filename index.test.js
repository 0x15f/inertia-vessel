import assert from 'node:assert/strict'
import test from 'node:test'
import { createElement as h } from 'react'
import { renderToString } from 'react-dom/server'
import { createInertiaApp, Head, usePage } from '@inertiajs/react'
import { createHandler, createRenderer, health } from './index.js'

function Profile() {
  const { name } = usePage().props
  return h('main', null, h(Head, { title: name }), name)
}

const page = (name) => ({
  component: 'Profile',
  url: '/profile',
  props: { name, errors: {} },
  version: null,
})
const request = (body) =>
  new Request('http://localhost/render', { method: 'POST', body })
const render = createRenderer({ resolve: async () => ({ default: Profile }) })

test('matches the Inertia React response, including escaping and head tags', async () => {
  for (const name of [
    'Jane',
    '</script><script>alert("x")</script>',
    'Zoë 🌱',
  ]) {
    const expected = await createInertiaApp({
      page: page(name),
      resolve: () => Profile,
      setup: ({ App, props }) => h(App, props),
      render: renderToString,
    })
    assert.deepEqual(await render(page(name)), expected)
    assert.ok(expected.head.length)
    assert.ok(!expected.body.includes('<script>alert'))
  }
})

test('keeps simultaneous responses separate and disallows caching', async () => {
  const post = createHandler(render)
  await Promise.all(
    ['Alice', 'Bob'].map(async (name) => {
      const response = await post(request(JSON.stringify(page(name))))
      assert.equal(response.status, 200)
      assert.match(response.headers.get('cache-control'), /no-store/)
      const data = await response.json()
      assert.match(data.body, new RegExp(name))
      assert.deepEqual(data.head, [`<title data-inertia="">${name}</title>`])
    }),
  )
})

test('rejects bad input before rendering', async () => {
  let calls = 0
  const post = createHandler(() => {
    calls++
  })
  for (const value of [
    '{',
    'null',
    '{}',
    '{"component":"X","url":"/","props":null}',
  ]) {
    assert.equal((await post(request(value))).status, 400)
  }
  assert.equal(calls, 0)
})

test('classifies failures for the SSR gateway and reports the original error', async () => {
  const error = new Error('window is not defined')
  let reported
  const post = createHandler(
    () => {
      throw error
    },
    {
      onError: (...args) => {
        reported = args
      },
    },
  )
  const response = await post(request(JSON.stringify(page('Alice'))))
  assert.equal(response.status, 500)
  assert.equal((await response.json()).type, 'browser-api')
  assert.deepEqual(reported, [error, page('Alice')])
})

test('supports custom providers, title formatting and root ids', async () => {
  const custom = createRenderer({
    resolve: () => Profile,
    id: 'root',
    title: (name) => name + '!',
    setup: ({ App, props }) => h('section', null, h(App, props)),
  })
  const result = await custom(page('Jane'))
  assert.match(result.head[0], /Jane!/)
  assert.match(result.body, /id="root"/)
  assert.match(result.body, /<section>/)
})

test('responds to health checks', async () => {
  assert.equal((await health().json()).status, 'OK')
})
