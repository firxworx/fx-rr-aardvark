# @workspace/rr

Shared React Router middleware, server helpers, hooks, and framework primitives for workspace apps.

Server-only code is strictly separated under `./<feature>/server` subpaths so client bundles never import server
middleware, cookies, or session storage. This package contains no Tailwind-styled UI components (only `@workspace/ui`
and `apps/*` are scanned by Tailwind CSS).

## Exports

### Client & Isomorphic Subpaths

- `@workspace/rr/nonce`: `CSP_NONCE_META_PROPERTY`, `getDocumentNonce()`, `NonceContextProvider`, `useNonceContext()`
- `@workspace/rr/route-transition`: `RouteTransition` (keyed React `<ViewTransition>` boundary for route content)
- `@workspace/rr/theme`: `THEME_MODES`, `zThemeMode`, `ThemeMode`, `DEFAULT_THEME_MODE`, `THEME_COOKIE_NAME`,
  `THEME_INPUT_NAME`, `THEME_FETCHER_KEY`, `APP_ACTIONS_THEME_PATHNAME`, `useTheme()`, `useResolvedTheme()`
  - Must remain a single plain `.ts` file with no JSX and no extensionless relative imports so plain Node scripts (such as
    `apps/web/scripts/shot.ts`) can import it directly.
- `@workspace/rr/toast`: `useServerToast()`, `AppToastMessage`, `UseServerToastOptions`

### Server-Only Subpaths (`/server`)

- `@workspace/rr/nonce/server`: `nonceContext`, `NonceContext`
- `@workspace/rr/request-logging/server`: `requestLogging` (`ServerInstrumentation` logging requests via
  `@workspace/logger`)
- `@workspace/rr/security/server`: `crossOriginMiddleware()`, `CrossOriginMiddlewareOptions` (CSRF protection with
  optional `exempt` predicate)
- `@workspace/rr/theme/server`: `createThemeCookie()`, `getTheme()`, `getThemeSetCookieHeaderValue()`,
  `createThemeAction()`, `ThemeActionOptions`, `ThemeSecureOption`
- `@workspace/rr/toast/server`: `toastMiddleware()`, `setToast()`, `getToast()`, `zAppToastMessage`,
  `ToastMiddlewareOptions`
- `@workspace/rr/trailing-slash/server`: `trailingSlashMiddleware()`, `TrailingSlashMiddlewareOptions`

## Usage

### Middleware (`app/root.tsx`)

```ts
import { crossOriginMiddleware } from '@workspace/rr/security/server'
import { getToast, toastMiddleware } from '@workspace/rr/toast/server'
import { trailingSlashMiddleware } from '@workspace/rr/trailing-slash/server'

export const middleware = [
  crossOriginMiddleware(),
  trailingSlashMiddleware({
    permanent: ({ context }) => context.get(envContext).ENVIRONMENT === 'production',
  }),
  toastMiddleware({
    secret: ({ context }) => context.get(envContext).TOAST_COOKIE_SECRET,
  }),
]
```

### Theme Resource Route (`app/routes/actions.theme.ts`)

```ts
import { createThemeAction } from '@workspace/rr/theme/server'

export const action = createThemeAction()
```

### Server-Initiated Toasts

```ts
// in a route action or loader
import { setToast } from '@workspace/rr/toast/server'

setToast(context, { type: 'success', title: 'Saved' })
```

```tsx
// in app/root.tsx
import { useServerToast } from '@workspace/rr/toast'

useServerToast(loaderData.toast)
```

## Tests

Vitest runs dual projects (refer to `vitest.config.ts`): `test/**/*.test.ts` in Node.js and `test/**/*.test.tsx` in
jsdom with React Testing Library.

```sh
pnpm --filter @workspace/rr test
```
