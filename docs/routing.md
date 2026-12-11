# React Router Routing Conventions

React Router apps in the workspace use explicit routing configuration defined in `app/routes.ts`.

A strict custom naming & organization convention is followed for modules under `app/routes/` so the file tree communicates URL structure, nesting, layouts, dynamic params, and resource routes at a glance.

Always keep module file paths and `app/routes.ts` entries in agreement for maintainability.

## Naming & Layout Convention Rules

The convention has similarities to the file route conventions of `@react-router/fs-routes` for familiarity but is revised to ensure consistent output from coding agents.

### 1. Pathless Layout Groups: `(group)/`

- Wrap a folder name in parentheses for a **pathless group** that shares layout chrome or middleware without adding a URL segment (e.g. `(site)/`, `(app)/`, `(auth)/`).
- Its layout route is `_layout.tsx` inside the group folder, e.g.
  - `routes/(site)/_layout.tsx` wraps public site routes with `<AppLayout>` and `<RouteTransition>`.
  - `routes/(auth)/_layout.tsx` can wrap `/login`, `/signup`, `/reset-password` with centered auth chrome.

**Shell & glob caveat:** `$` and `(...)` are special in shells, and glob engines (Biome, `knip`, Vitest) treat `(...)` as grouping. Single-quote paths containing `$` or `(group)` in shell commands, and escape parentheses or use `**` when writing glob patterns that must match inside a group folder.

### 2. URL Segments & Hierarchy: Folders First

**Use folders for URL hierarchy** in UI routes:

- `routes/(site)/posts/_layout.tsx` → layout for `/posts/*`
- `routes/(site)/posts/index.tsx` → `/posts`
- `routes/(site)/posts/$slug.tsx` → `/posts/:slug`
- `routes/(site)/posts/new.tsx` → `/posts/new` (static sibling overrides `$slug`)

**Dot-separated UI filenames** are only used for occasional single leaf routes that do not warrant a nested folder (e.g. `routes/(site)/docs.$.tsx` → `/docs/*`). Do not create both a folder and dot-separated files for the same URL prefix.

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

### 5. Special Roles: Leading `_`

Leading `_` is reserved for files with a special framework role (never for `fs-routes`-style layout opt-out escapes like `actions_.theme.tsx`):

- `_layout.tsx` — layout route for its enclosing folder.
- `_404.tsx` — catch-all not-found route (`route('*', 'routes/_404.tsx')`), named for its role instead of bare `$.tsx`.

### 6. Resource Routes (No Default Component)

In React Router, _resource routes_ export `loader` and/or `action` and no default React component so they don't render any UI. Examples include API routes, dynamic robots.txt, etc. Modules typically have `.ts` extension.

Flat resource routes live directly under `app/routes/` using **bare dots**:

- `routes/health.ts` → `/health`
- `routes/robots.txt.ts` → `/robots.txt`
- `routes/sitemap.xml.ts` → `/sitemap.xml`
- `routes/actions.theme.ts` → `/actions/theme`
- `routes/api.search.ts` → `/api/search`

Rules:

- **No `[.]` escape syntax** (as in fs-routes): Bare dots are unambiguous because `routes.ts` is the source of truth. Drop `.ts`: if the trailing segment is a file extension (`.txt`, `.xml`, `.json`, `.ico`), it maps to that extension; otherwise dots represent `/` path segments.
- If an app grows many API or action resource routes (e.g. > 5 under one prefix), group them into a matching folder (`routes/api/search.ts`, `routes/actions/theme.ts`) wired with `prefix(...)` in `routes.ts`.

### 7. Middleware & Error Boundary Placement

- `app/root.tsx` holds the HTML document shell (`Layout`), global middleware (`crossOriginMiddleware`, `trailingSlashMiddleware`, `toastMiddleware`), root providers, `<DocumentSeo>`, and root `ErrorBoundary`.
- App chrome (`<AppLayout>` + `<RouteTransition>`) lives in `routes/(site)/_layout.tsx` (not `root.tsx`), so:
  - Standalone routes (e.g. `/login`, embeds, or print views) do not inherit the main header/footer.
  - `routes/_404.tsx` stays at the top level of `routes.ts` (outside `(site)/_layout.tsx`) and throws `data(null, { status: 404 })`; it bubbles to `root.tsx`'s `ErrorBoundary` (no header/footer) while still running the root `loader` so the user's theme preference applies.
  - Uncaught errors inside `(site)/*` also bubble to `root.tsx`'s `ErrorBoundary` (since `(site)/_layout.tsx` defines no `ErrorBoundary`), preserving full-viewport error pages.

## Reference Configuration

[`apps/web/app/routes.ts`](../apps/web/app/routes.ts) is the reference. It wraps site pages in the `(site)` layout and keeps resource routes and the catch-all 404 outside it:

```ts
export default [
  layout('routes/(site)/_layout.tsx', [
    index('routes/(site)/index/route.tsx'),
    route('example', 'routes/(site)/example.tsx'),
  ]),
  route('health', 'routes/health.ts'),
  route('*', 'routes/_404.tsx'),
] satisfies RouteConfig
```

## After Adding a Route

- Add the paths of public pages to `SITEMAP_INCLUDE_PATHS` in `app/constants.ts`.
- Disallow routes that should not be crawled (e.g. `/actions/`) in `app/routes/robots.txt.ts`.

## Static Analysis (`knip`)

Knip's React Router plugin resolves `app/root.tsx`, `app/entry.{client,server}.tsx`, and every route file referenced by `app/routes.ts`, so `knip.jsonc` needs no broad `app/routes/**` entry glob (which fs-routes would need, at the risk of false positives). Always pass route file paths as static string literals in `app/routes.ts` so knip can resolve them.
