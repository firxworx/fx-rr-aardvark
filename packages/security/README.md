# @workspace/security

Framework-agnostic HTTP security primitives built on Web Standards.

Works across Cloudflare Workers, Node.js, and browsers. No dependencies on React or React Router.

## Exports

- `@workspace/security/csp`: nonce-based Content Security Policy helpers (`createCspNonce()`,
  `createContentSecurityPolicy()`, `serializeContentSecurityPolicy()`, `CspDirectives`, `ContentSecurityPolicyOptions`)
  - `createContentSecurityPolicy({ nonce, isDevelopment })` returns the strict baseline policy for a Vite + SSR app.
  - Pass `extend` to append unique sources to existing directives or add new directives without mutating shared state.
    Edit the returned `CspDirectives` object directly if a directive needs full replacement.
- `@workspace/security/security-headers`: default security response headers (`SECURITY_HEADERS`, `applySecurityHeaders()`)
- `@workspace/security/request-origin`: request origin and referrer checks (`isCrossOriginWrite()`,
  `getSameHostReferrer()`) to protect against CSRF and open redirects

## Static Assets (`public/_headers`)

Cloudflare Workers Static Assets serves files in an app's `public/` directory without invoking the Worker, so headers applied by `applySecurityHeaders()` do not apply to static assets.

**Keep `SECURITY_HEADERS` in `src/security-headers.ts` in sync with each app's `public/_headers` file.**
