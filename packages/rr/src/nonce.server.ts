/**
 * React Router server context for the per-request Content Security Policy (CSP) nonce.
 *
 * Set `nonceContext` in the Worker entrypoint (or server adapter) before passing the
 * `RouterContextProvider` to React Router's request handler, and read it in `entry.server.tsx`.
 *
 * @module
 */

import { createContext } from 'react-router'

export type NonceContext = {
  nonce: string
}

/**
 * Nonce value for the current request for Content Security Policy (CSP).
 */
export const nonceContext = createContext<NonceContext>()
