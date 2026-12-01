/**
 * Media query that matches viewports narrower than Tailwind's `md` breakpoint (`--breakpoint-md: 48rem`); it is the
 * same query as the `max-md:` variant. 48rem is 768px at the default font size of 16px.
 *
 * Media queries cannot use CSS variables, so JavaScript (e.g. `useIsMobile()`) needs its own copy. If you change
 * `--breakpoint-md` in `globals.css`, change this value too: `test/styles/tokens.test.ts` fails when they differ.
 *
 * `rem` follows the browser's font size setting like Tailwind's breakpoints do; a px value (e.g. 768px) would not.
 */
export const MOBILE_MEDIA_QUERY = '(width < 48rem)'
