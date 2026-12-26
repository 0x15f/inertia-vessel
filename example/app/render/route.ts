import { createHandler, createRenderer } from '@0x15f/inertia-vessel'
import { createElement } from 'react'

function Welcome({ name }: { name: string }) {
  return createElement('main', null, 'Hello ', name)
}

const render = createRenderer({
  resolve: name => name === 'Welcome' ? Welcome : undefined,
})

export const POST = createHandler(render)
