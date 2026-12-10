# React Router Routing Conventions

## Philosophy

Each app uses **explicit configuration-based routing** in `app/routes.ts` (`@react-router/dev/routes`) — `@react-router/fs-routes` is not installed.

Because `routes.ts` does not enforce filenames, files under `app/routes/` follow a **strict naming and folder convention** so that:

1. `app/routes.ts` is the single source of truth for the route tree, layouts, route ordering, and pathname constants.
2. Browsing `app/routes/` in an editor still communicates URL structure, nesting, layouts, dynamic params, and resource routes at a glance.
3. Static analysis (`knip`) resolves exact route entrypoints from `app/routes.ts` instead of treating every file under `app/routes/**` as an entry, catching dead files and unused exports in co-located route components.

When adding, renaming, or moving a route, **always keep the file path and its `app/routes.ts` entry in agreement**.

## Naming & Layout Rules

### 1. Pathless Layout Groups: `(group)/`

- Wrap a folder name in parentheses for a **pathless group** that shares layout chrome or middleware without adding a URL segment (e.g. `(site)/`, `(app)/`, `(auth)/`).
- Its layout route is `_layout.tsx` inside the group folder:
  - `routes/(site)/_layout.tsx` wraps public site routes with `<AppLayout>` and `<RouteTransition>`.
  - `routes/(auth)/_layout.tsx` can wrap `/login`, `/signup`, `/reset-password` with centered auth chrome.
- **Shell & glob caveat:** Parentheses are special in both shells and glob engines (Biome, `knip`, Vitest treat `(...)` as grouping). Single-quote paths containing `(group)` in shell commands, and escape parentheses or use `**` when writing glob patterns that must match inside a group folder.

### 2. URL Segments & Hierarchy: Folders First

- **Use folders for URL hierarchy** in UI routes:
  - `routes/(site)/posts/_layout.tsx` → layout for `/posts/*`
  - `routes/(site)/posts/index.tsx` → `/posts`
  - `routes/(site)/posts/$slug.tsx` → `/posts/:slug`
  - `routes/(site)/posts/new.tsx` → `/posts/new` (static sibling overrides `$slug`)
- **Dot-separated UI filenames** are only used for occasional single leaf routes that do not warrant a nested folder (e.g. `routes/(site)/docs.$.tsx` → `/docs/*`). Do not create both a folder and dot-separated files for the same URL prefix.

### 3. Single-File Routes vs. Co-Located Route Folders

- **Simple route (no route-private files):** a single file directly in its parent folder.
  - `routes/(site)/example.tsx` → `/example`
  - `routes/(site)/posts/$slug.tsx` → `/posts/:slug`
- **Complex route (with route-private components, copy, schemas, or queries):** a folder named after the route containing **`route.tsx`** as the route module, plus private siblings (`components/`, `content.tsx`, `queries.server.ts`, etc.).
  - `routes/(site)/index/route.tsx` + `routes/(site)/index/components/*` + `routes/(site)/index/content.tsx` → `/`
  - `routes/(site)/settings/route.tsx` + `routes/(site)/settings/components/*` → `/settings`
- **Rule of thumb:** A folder containing `route.tsx` is a single leaf route whose siblings are private to that route. A folder containing `_layout.tsx`, `index.tsx`, or child route files is a URL subtree.
- **Never** import a route's private `components/` or helpers from another route; promote shared UI to `app/components/` (app-specific) or `@workspace/ui` (workspace-wide).

### 4. Dynamic Params & Splats

- `$name.tsx` (or `$name/route.tsx`) denotes a URL parameter (`:name`).
- `$.tsx` (or `<prefix>.$.tsx`) denotes a splat route (`*`).
- Single-quote paths containing `$` or `(...)` in shell commands so the shell does not expand variables or interpret subshells.

### 5. Special Roles: Leading `_`

Leading `_` is reserved for files with a special framework role (never for `fs-routes`-style layout opt-out escapes like `actions_.theme.tsx`):

- `_layout.tsx` — layout route for its enclosing folder.
- `_404.tsx` — catch-all not-found route (`route('*', 'routes/_404.tsx')`), named for its role instead of bare `$.tsx`.

### 6. Resource Routes (No Default Component)

- Resource routes export `loader` and/or `action` and **no default React component**, so they use `.ts` (never `.tsx`).
- Flat resource routes live directly under `app/routes/` using **bare dots** — never `[.]` bracket syntax:
  - `routes/health.ts` → `/health`
  - `routes/robots.txt.ts` → `/robots.txt`
  - `routes/sitemap.xml.ts` → `/sitemap.xml`
  - `routes/actions.theme.ts` → `/actions/theme`
  - `routes/api.search.ts` → `/api/search`
- **No `[.]` escape syntax:** Bare dots are unambiguous because `routes.ts` is the source of truth. Drop `.ts`: if the trailing segment is a file extension (`.txt`, `.xml`, `.json`, `.ico`), it maps to that extension; otherwise dots represent `/` path segments.
- If an app grows many API or action resource routes (e.g. > 5 under one prefix), group them into a matching folder (`routes/api/search.ts`, `routes/actions/theme.ts`) wired with `prefix(...)` in `routes.ts`.

### 7. Middleware & Error Boundary Placement

- `app/root.tsx` holds the HTML document shell (`Layout`), global security/canonical middleware (`crossOriginMiddleware`, `trailingSlashMiddleware`, `toastMiddleware`), root providers, `<DocumentSeo>`, and root `ErrorBoundary`.
- App chrome (`<AppLayout>` + `<RouteTransition>`) lives in `routes/(site)/_layout.tsx` (not `root.tsx`), so:
  - Standalone routes (e.g. `/login`, embeds, or print views) do not inherit the main header/footer.
  - `routes/_404.tsx` stays at the top level of `routes.ts` (outside `(site)/_layout.tsx`) and throws `data(null, { status: 404 })`; it bubbles to `root.tsx`'s `ErrorBoundary` (no header/footer) while still running the root `loader` so the user's theme preference applies.
  - Uncaught errors inside `(site)/*` also bubble to `root.tsx`'s `ErrorBoundary` (since `(site)/_layout.tsx` defines no `ErrorBoundary`), preserving full-viewport error pages.

## Reference Configuration (`apps/web/app/routes.ts`)

```ts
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
```

## Static Analysis (`knip`)

Knip's React Router plugin resolves `app/root.tsx`, `app/entry.{client,server}.tsx`, `app/routes.ts`, and every route file referenced by `app/routes.ts` automatically, so `knip.jsonc` does **not** need a broad `app/routes/**/*.{ts,tsx}` entry glob.

Because only route modules registered in `app/routes.ts` are treated as entrypoints, Knip detects unused files and unused exports inside co-located route folders (e.g. `app/routes/(site)/index/components/`). Always pass route file paths as static string literals (e.g. `'routes/actions.theme.ts'`) in `app/routes.ts` so static analysis can resolve them.
