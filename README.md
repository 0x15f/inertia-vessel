# Inertia Vessel

Serve Inertia v3 React pages from private [Vessel API routes](https://vesseljs.com/routing). The adapter renders React, collects head tags and returns the JSON envelope used by the Inertia SSR gateway. Your application still owns authentication, routing, page props and the browser client.

Requires Node 22.18+, React 19.3.1, Inertia React and core 3.11+ and Vessel 0.2.0-alpha.18. Vessel is in alpha. Test with synthetic data first.

## Install

In a TypeScript Vessel project with React installed, run

```sh
npm install github:0x15f/inertia-vessel#v0.1.0 @inertiajs/react@3 @inertiajs/core@3 vessel-react@0.2.0-alpha.18
```

Create an API route in `app/render/route.ts`.

```ts
import { createHandler, createRenderer } from '@0x15f/inertia-vessel'
import { createElement } from 'react'

function Welcome({ name }: { name: string }) {
  return createElement('main', null, 'Hello ', name)
}

const render = createRenderer({
  resolve: name => name === 'Welcome' ? Welcome : undefined,
})

export const POST = createHandler(render)
```

Create `app/health/route.ts`.

```ts
import { health } from '@0x15f/inertia-vessel'

export const GET = health
```

Build the project and start a loopback listener.

```sh
npx vessel build
npx vessel start --host 127.0.0.1 --port 13714 --engine node
```

Try a request from a second shell.

```sh
curl -sS http://127.0.0.1:13714/render -H 'Content-Type: application/json' \
  -d '{"component":"Welcome","url":"/","version":null,"props":{"name":"Jo","errors":{}}}'
```

Expect a JSON object with `head` and `body`. Point your gateway at the base URL. If your Laravel app has no local SSR bundle, configure `inertia.ssr.ensure_bundle_exists` accordingly. Supervise the Vessel process separately and use SIGTERM for shutdown.

## Integration details

- Resolve components from a fixed map. Never import a path supplied by the request. The resolver may return a component, a module with a default export or a promise for either.
- `createRenderer` accepts `id`, `title`, `setup({ App, props })` and synchronous `render(tree, page)` options. Construct providers per request and match the browser component tree for hydration.
- `createHandler(render, { parse, onError })` accepts any renderer that returns the Inertia envelope. Parsing defaults to Inertia’s `parsePage`. Errors call `onError(error, page?)` synchronously. Malformed pages return 400 and rendering errors return a classified 500. The latter can include stack traces. Keep this service private and do not forward responses directly to visitors.
- Vessel limits request sizes before dispatch. The default limit is 1 MiB. Use the Node listener to raise `VESSEL_MAX_BODY_BYTES` if needed. The adapter disables response caching.

Run `npm ci && npm test` to compare output with Inertia React and check failure handling.

MIT © Jake Casto
