# @workspace/core

Zero-dependency shared errors, guards, assertions, and utilities for the workspace.

Runtime-agnostic: works in Cloudflare Workers, Node.js, and browsers. No dependencies on React or React Router.

## Exports

- `@workspace/core/errors`: custom error classes (`CustomError` and subclasses) and error utilities
  (`getErrorMessage()`, `toError()`)
- `@workspace/core/helpers`: type guards, invariant assertions, `ensure*` helpers for values and query results, and
  HTTP status helpers

Refer to the `exports` entry in `package.json` and the source in `src/`.
