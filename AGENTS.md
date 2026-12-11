# AGENTS

pnpm workspace (monorepo) deployed to Cloudflare Workers.

Prefer `pnpm dlx` (or its alias `pnx`) instead of `npx` for one-off commands; `npx` is still OK if necessary.

Ignore contents of `docs.draft/` directory if it exists.

## Layout

App:

- `apps/web` — React Router v8 (framework mode, SSR) on Cloudflare Workers
- `apps/web/workers/app.ts` - worker entry point

Packages are source-shipped (no build step); no turborepo. Conventions:

- In packages, files and folders prefixed with `_` are excluded from type checking per tsconfig (work in progress).
- Relative imports have no file extension (`.ts` compiles, but don't use it).
- Package tests live in `test/`, with subfolders that mirror `src/`.
  - Never put tests next to the source: the wildcard `exports` in `packages/ui` would export them.

All packages are under `@workspace/` namespace e.g. `@workspace/ui` shared component library.

- `packages/core` - zero-dependency shared errors & utilities
- `packages/logger` - structured logging for server code (LogTape; refer to `docs/logging.md`)
- `packages/rr` - shared React Router middleware, server helpers, hooks, and framework primitives (nonce, security, request logging, trailing slash, route transition, theme, toast)
- `packages/security` - CSP, security response headers, and request origin checks
- `packages/seo` - SEO tags (title, canonical, Open Graph, JSON-LD) from route values (refer to `docs/seo.md`)
- `packages/ui` - reusable UI components and global styles (tailwindcss v4)
- `packages/ui/src/styles/globals.css` — entrypoint for global styles
- `tooling/tsconfig` - shared TypeScript config presets

### Package Placement Rules

1. **Tier 1 — Framework-agnostic domain packages** (`@workspace/core`, `@workspace/security`, `@workspace/logger`, and future domain packages such as `@workspace/db` or `@workspace/email`):
   - Pure TypeScript and Web Standards (plus runtime libraries like LogTape or Drizzle).
   - **Never import `react` or `react-router`.**
   - Vitest runs in `environment: 'node'`.
2. **Tier 2 — UI & React Router app kits** (`@workspace/ui`, `@workspace/rr`, `@workspace/seo`):
   - `@workspace/ui`: no server code, cookies, actions, or app middleware.
   - `@workspace/rr`: **no Tailwind-styled UI components.**
   - **Vertical graduation rule:** create a separate top-level package (like `@workspace/seo` or a future `@workspace/auth`) only when a concern has a substantial, self-contained API surface (multiple cohesive modules, dedicated schemas/types, or distinct dependencies) that would dominate `@workspace/rr`.
3. **Tier 3 — Apps** (`apps/*`):
   - Composition root and product code: Worker entrypoint (`workers/app.ts`), `entry.{client,server}.tsx`, `root.tsx`, `env.server.ts`, `context.server.ts`, `cloudflare.config.ts`, `routes.ts` + route modules, app chrome (`AppLayout`, `ThemeSelector`, `ErrorBoundary`), and product features.
   - Packages never import from an app. Pass secrets, `ENVIRONMENT`, `secure` flags, and CSP extensions into package factories as options.
   - Route modules always live in the app; packages export factories/handlers (e.g. `createThemeAction()`), and the app route wires them.

Non-negotiable invariants:

- **Tailwind CSS scanning boundary:** only `packages/ui` and `apps/*` may contain Tailwind utility classes. Never place styled components in `@workspace/rr` or Tier 1 packages (preserves `packages/ui/src/styles/globals.css`'s single `@source` directive).
- **Explicit server/client subpath separation:** never export server-only code (`createCookie`, `createCookieSessionStorage`, middleware, server contexts) from the same subpath as client hooks or components. Use `./<feature>` for client/isomorphic exports and `./<feature>/server` for server-only exports.
- **No `import.meta.env` or app-typed `href()` inside packages:** accept runtime flags (`secure`, `isDevelopment`, `permanent`, `fallbackPath`) via explicit options.
- **Node script compatibility:** subpaths imported directly by plain Node scripts (such as `@workspace/rr/theme` used by `apps/web/scripts/shot.ts`) must resolve to plain `.ts` files with no JSX and no extensionless relative imports.

## Commands

- `pnpm dev` / `pnpm --filter web dev`
  - Stop it with Ctrl+C or `kill <pid>` (SIGTERM). Never SIGKILL it (`kill -9`, `fuser -k`, `kill-port`): its `workerd` child survives as an orphan. If port 5173 is busy, check what owns it first. To clean up orphans, run `pkill -f "$PWD/node_modules/.*/bin/workerd"` from the repo root: it matches only this repo's `workerd` (with `$PWD` written out it would also match the shell running it).
- `pnpm check` — biome lint + format (run before considering any task done)
- `pnpm typecheck`
- `pnpm test` — vitest
- `pnpm knip` — unused files, dependencies and exports (runs in CI); run it after adding or removing files, dependencies or exports

Deploys with the `cf` CLI; the app's Worker config is `apps/web/cloudflare.config.ts` (committed). Wrangler is not used: never add it or a Wrangler config file, and translate Wrangler commands in Cloudflare docs to `cf` (refer to https://developers.cloudflare.com/cf/wrangler/reference/ and `cf cli search`).

## Styling

- Read `docs/styling.md` before changing global styles, tokens, the theme, or view transitions.
- Components are built on Base UI; read `docs/styling.md` "Building Components" before adding or changing one.
  - Interactive (dialog, menu, select, tooltip, etc.): build from Base UI parts; read the coss-ui version first for structure and details, then adapt it. Never hand-roll focus, keyboard, or ARIA behaviour.
  - Presentational (card, badge, skeleton, etc.): write directly, following existing `packages/ui` components.
- Token names follow shadcn/ui and coss-ui (`bg-background`, `text-muted-foreground`): keep them.
- Tokens use `light-dark()` CSS. One class covers both modes:
  - **Never** write `dark:` color variants unless absolutely necessary.
  - Non-color `dark:` variants (rare) are allowed.
  - Any use of `dark:` should be flagged in your summary.
- Always prefer Tailwind logical property utilities (`ms-`, `me-`, `ps-`, `pe-`, `start-`, `end-`) instead of physical ones (`ml-`, `mr-`, `pl-`, `pr-`, `left-`, `right-`).
- Navigation is animated by React `<ViewTransition>` (`RouteTransition` from `@workspace/rr/route-transition`, used in `apps/web/app/routes/(site)/_layout.tsx`).
  - Never use the deprecated react-router `viewTransition` prop/option or call `document.startViewTransition()`.
  - Consider view transitions in any UI/UX work.

## TypeScript conventions

- Strict, professional grade, nullish-safe code: explicitly handle `undefined`/`null`
- Array types: `T[]`, never `Array<T>`
- Full parameter names: `event` vs. `e`, `error` vs. `e` or `err`
- 2-space indentation
- zod v4 schema names prefixed with `z` (e.g. `zUserProfile`)
- zod v4 namespace import: `import * as z from 'zod'` (not `import { z }` or a default import) per zod docs
  - bundlers can tree-shake namespace imports, not the `z` object
- Formatting/linting is Biome (incl. Markdown and YAML) — do not add ESLint/Prettier config

## `apps/web`

- React Router v8 framework mode with SSR. Prefer loaders/actions over client-side fetching.
- Routing: explicit configuration in `app/routes.ts` (`@react-router/fs-routes` is not used):
  - Read `docs/routing.md` before adding, renaming, or moving routes.
  - Keep file paths under `app/routes/` in agreement with `app/routes.ts`.
- Environment awareness: do not rely on `import.meta.env.PROD` or `NODE_ENV` to distinguish Cloudflare environments
  - use explicit `ENVIRONMENT` var from the Worker env (set per mode in `cloudflare.config.ts`).
- Any Cloudflare bindings (D1, R2, Queues, KV, etc) should come from context; never import them globally.
- Read `docs/environment.md` before adding a variable, secret, binding, or environment.
- Environment variables: read validated values with `context.get(envContext)` (set in `workers/app.ts`).
  - Never import `env` from `cloudflare:workers` in app code.
  - Never create values or clients from secrets at module scope: an isolate may be reused after a secret changes.
  - Add new variables to the schema in `app/env.server.ts`.
- Import shared components from `@workspace/ui`; do not duplicate components into the app.
- Check `@workspace/ui`, then coss-ui (as a reference for a new `packages/ui` component), before building UI in the app.
- Validate all input at the boundary with Zod schemas.
- SEO: set `seo` in a route `handle` or return it from the loader:
  - Read `docs/seo.md` before adding a route or changing SEO values
  - Never set SEO tags (title, description, canonical, robots, Open Graph) with a route `meta` export or by rendering `<title>`, `<meta>`, or `<link>` elements in routes: they duplicate the tags of `<DocumentSeo />`.
- Logging: server code uses `createLogger('<name>')` from `@workspace/logger`, never `console`.
  - Use a constant message with values as properties.
  - Pass errors as `error`: `logger.error('Failed to save', { error, id })`.
  - Never log personal data, secrets, cookies, or query strings.
  - Use `error` level only for failures that need attention.
  - Read `docs/logging.md` before changing logging or observability settings.
- Vars and bindings are declared in `cloudflare.config.ts` per mode; `.dev.vars` only sets the values of secrets declared with `bindings.secret()`.
- Unit tests live in `apps/web/test/`: `*.test.ts` runs in Node.js and `*.test.tsx` in jsdom.
  - Modules that import `cloudflare:workers` cannot be tested there: keep logic in plain functions.
- Never create `apps/web/public/assets`: `/assets/` is reserved for hashed build output and cached as immutable. Use another directory such as `public/images`.

## Dependencies

Dependency versions are managed with pnpm catalog and checked with `syncpack`.

Ask before adding dependencies; weigh the platform against a library:

- Use the platform when it covers the need: Web APIs available in Workers (and widely supported browsers for client code) with no polyfill or glue code.
- Otherwise recommend a library rather than hand-rolling a substitute to avoid asking, especially for problems that are hard to get right (accessibility, dates and time zones, parsing, security) or code that would need its own tests to trust.
- Recommend libraries that are widely used and maintained (prefer a release within about a year unless it is highly stable), ship their own types, are ESM, work in Workers (or browsers for client code), have a permissive license and few dependencies of their own. Prefer libraries the stack already uses.
- In the recommendation, say why and what the platform-only alternative would cost.

## Agent skills

- Skills in `.agents/skills` and `.claude/skills` are gitignored and restored from `skills-lock.json` (`skills` CLI).
- Custom skills for this repo use the `cx-` prefix and are committed (`.gitignore` exceptions):
  - files in `.agents/skills/cx-<name>/` (read by most agents)
  - Claude Code reads `.claude/skills`: add a relative symlink `.claude/skills/cx-<name>` → `../../.agents/skills/cx-<name>`
  - never add them to `skills-lock.json`; read `docs/setup.md` before adding a custom skill
- Prefer instructions in `SKILL.md` that an agent follows over scripts to maintain; add a script only for work that must be exact or repeatable.

## Markdown

- Biome formats and lints Markdown and YAML.
  - `AGENTS.md`/`CLAUDE.md`, `docs/**`, `.agents/**`, and `.claude/**` are lint-only (not formatted) because Biome pads every table column to its widest cell.
- Do not hard-wrap Markdown paragraphs or list items: keep each on a single line and let editors soft-wrap (`proseWrap: "never"` in `biome.jsonc` unwraps formatted files; lint-only files rely on this rule).
- In docs meant for people, prefer lists over very wide tables.
- Use a trailing `\` for hard line breaks, not trailing spaces (trailing whitespace is trimmed).
