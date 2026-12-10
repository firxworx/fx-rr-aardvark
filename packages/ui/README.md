# @workspace/ui

React components and global styles (tailwindcss v4).

Components are built on [Base UI](https://base-ui.com/) with [coss-ui](https://coss.com/ui) as the reference: see
[Building Components](../../docs/styling.md#building-components).

See [docs/styling.md](../../docs/styling.md) for details on styling, tokens, light/dark theme.

## Global Styles

All styles are under `src/styles` with global style root: `globals.css`.

Custom variants are in `variants.css` and custom utilities in `utilities.css`, including the `data-*` variants and
`scroll-fade` copied from shadcn/ui's `tailwind.css` (source linked in each file).

## Buttons

- `Button` (`components/button`) is for actions. It is built on Base UI `Button` with its full API (`render`,
  `nativeButton`) plus `loading`, and re-exports `buttonVariants` as components ported from coss-ui expect.
- `ButtonLink` (`components/button-link`) is for navigation that looks like a button: a react-router `Link` with the
  same `variant`, `size`, `loading`, and `disabled` props. Prefer it to `Button` with `render={<Link />}`, which also
  works (coss-ui uses it).

## Utilities

Package `@workspace/ui/cn` exports `cn()` classNames merge utility powered by the [cn](https://github.com/shadcn-ui/cn) package and configured with custom theme tokens.

## References

- https://base-ui.com/react/overview/quick-start
- https://coss.com/ui/docs/get-started
