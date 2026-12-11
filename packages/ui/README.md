# @workspace/ui

React components and global styles (Tailwind CSS v4).

Components are built on [Base UI](https://base-ui.com/) with [coss-ui](https://coss.com/ui) as the reference: see
[Building Components](../../docs/styling.md#building-components).

See [docs/styling.md](../../docs/styling.md) for global styles, tokens, and the light/dark theme.

## Exports

- `@workspace/ui/globals.css`: global styles (import in the app's CSS entrypoint)
- `@workspace/ui/cn`: `cn()` class name merge utility (refer to
  [Class Merging Utilities](../../docs/styling.md#class-merging-utilities))
- `@workspace/ui/constants`: shared constants (e.g. `MOBILE_MEDIA_QUERY`)
- `@workspace/ui/components/*`: components (`src/components/*.tsx`)
- `@workspace/ui/hooks/*`: React hooks (`src/hooks/*.ts`)
- `@workspace/ui/variants/*`: `cva` variants (`src/variants/*.ts`)

## Buttons

- `Button` (`components/button`) is for actions. It is built on Base UI `Button` with its full API (`render`,
  `nativeButton`) plus `loading`, and re-exports `buttonVariants` as components ported from coss-ui expect.
- `ButtonLink` (`components/button-link`) is for navigation that looks like a button: a React Router `Link` with the
  same `variant`, `size`, `loading`, and `disabled` props. Prefer it to `Button` with `render={<Link />}`, which also
  works (coss-ui uses it).

## References

- https://base-ui.com/react/overview/quick-start
- https://coss.com/ui/docs/get-started
