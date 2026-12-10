/**
 * Explicit route configuration.
 *
 * Files under `app/routes/` follow `docs/routing.md` so the route hierarchy is evident
 * from the file tree. Keep each file path in agreement with its entry here.
 *
 * @see https://reactrouter.com/start/framework/routing
 * @module
 */

import { index, layout, type RouteConfig, route } from '@react-router/dev/routes'

import { APP_ACTIONS_THEME_PATHNAME } from '@workspace/core/theme'

// React Router route paths are relative (no leading slash)
const toRoutePath = (pathname: string): string => pathname.replace(/^\/+/, '')

export default [
  // site pages wrapped in AppLayout + RouteTransition
  layout('routes/(site)/_layout.tsx', [
    index('routes/(site)/index/route.tsx'),
    route('example', 'routes/(site)/example.tsx'),
  ]),

  // resource routes (no layout chrome)
  route(toRoutePath(APP_ACTIONS_THEME_PATHNAME), 'routes/actions.theme.ts'),
  route('health', 'routes/health.ts'),
  route('robots.txt', 'routes/robots.txt.ts'),
  route('sitemap.xml', 'routes/sitemap.xml.ts'),

  // catch-all 404 (outside site layout; bubbles to root ErrorBoundary with root loader theme)
  route('*', 'routes/_404.tsx'),
] satisfies RouteConfig
