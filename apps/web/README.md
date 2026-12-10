# web

React Router Framework Mode (SSR) application on Cloudflare Workers with TailwindCSS and Base UI.

- `/workers/app.ts` - worker entrypoint (validates environment variables at startup; provides `cloudflareContext`,
  `envContext`, and `nonceContext` from `@workspace/rr/nonce/server` to react-router context; applies security headers)
- `/public/_headers` - cache and security headers for static assets (keep security headers in sync with
  `@workspace/security/security-headers`)
- `/public/assets` - **must not exist**: `/assets/` is reserved for build output, which is cached as immutable
- `app/constants.ts` - key constants and configuration
- `app/seo.ts` - site-wide SEO values (title, description, share image; refer to `docs/seo.md`)
- `app/env.server.ts` - zod v4 schema for environment variables (read them with `context.get(envContext)`)
- `app/entry.server.tsx` - server entrypoint that sets the CSP header (policy defined in `@workspace/security/csp`) and
  registers `requestLogging` (`@workspace/rr/request-logging/server`)
- `app/entry.client.tsx` - client entrypoint with error hooks (attach an error tracker in `app/lib/report-client-error.ts`)
- `app/routes.ts` - explicit route configuration (refer to `docs/routing.md`)
- `app/root.tsx` - application composition root with Base UI providers, global middleware from `@workspace/rr`
  (cross-origin protection, trailing-slash redirects, server-initiated toasts), and CSP nonce wiring

## Config

Key configuration files:

- `apps/web/react-router.config.ts`
- `apps/web/vite.config.ts`

## Unit Tests

Vitest tests in `test/`: `*.test.ts` runs in Node.js and `*.test.tsx` in jsdom with React Testing Library (refer to
`vitest.config.ts`). Modules that import `cloudflare:workers` cannot be tested here.

```sh
pnpm --filter web test
```

## Smoke Tests

Playwright tests in `e2e/` run against a production build in the Workers runtime and cover page loads (including CSP
violations and hydration errors), caching and security headers, cross-origin protection, and theme switching.

```sh
pnpm --filter web exec playwright install chromium # once
pnpm test:e2e
```

Update the tests when you replace the demo routes.

## Routing

Routes are configured explicitly in `app/routes.ts` following the naming and layout conventions in [docs/routing.md](../../docs/routing.md).

`/health` reports the environment and the deployed version (`CF_VERSION_METADATA` binding in `cloudflare.config.ts`)
for uptime monitoring.

Ensure the resource routes for `sitemap.xml` and `robots.txt` are maintained and kept in sync for any special or reserved routes that may be added to the project and should be excluded from search indexes (e.g. `actions`, `api`, etc.).
