# @workspace/core

Shared utilities, constants, zod schemas, and types for the workspace. Runtime agnostic: code must work in
browsers and Cloudflare Workers (with `nodejs_compat`).

## Exports

- `@workspace/core/csp`: Content Security Policy (nonce-based) helpers
- `@workspace/core/errors`: custom error classes (`CustomError` and subclasses) and error utilities
  (`getErrorMessage()`, `toError()`)
- `@workspace/core/helpers`: type guards, invariant assertions, `ensure*` helpers for values and query results, and
  HTTP status helpers
- `@workspace/core/request-origin`: request origin checks to protect against CSRF and open redirects
- `@workspace/core/security-headers`: security response headers (other than CSP)
- `@workspace/core/theme`: theme mode schema and conventions shared by the server and client

Refer to the `exports` entry in `package.json` and the source in `src/`.
