import type { Page } from '@inertiajs/core'
import type { App, ResolvedComponent } from '@inertiajs/react'
import type { ComponentProps, ReactElement } from 'react'

type Awaitable<T> = T | Promise<T>
type Renderer = (page: Page) => Awaitable<{ head: string[]; body: string }>
type Component = ResolvedComponent | { default: ResolvedComponent }

export function createRenderer(options: {
  resolve: (name: string, page?: Page) => Awaitable<Component | undefined>
  setup?: (context: {
    App: typeof App
    props: ComponentProps<typeof App>
  }) => ReactElement
  render?: (tree: ReactElement, page: Page) => string
  id?: string
  title?: (title: string, page: Page) => string
}): (page: Page) => Promise<{ head: string[]; body: string }>

export function createHandler(
  render: Renderer,
  options?: {
    parse?: (body: string) => Page
    onError?: (error: unknown, page?: Page) => void
  },
): (request: Request) => Promise<Response>

export function health(): Response
