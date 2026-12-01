'use client'

/**
 * Customized `Button` and `ButtonProps` interface for use with other button-like components; an expansion of coss-ui's
 * button component that also covers the API of shadcn/ui's button (Base UI `Button`), so components and blocks from
 * either registry can use it as their `button` dependency without changes.
 *
 * Customization vs. stock coss-ui:
 * - `showSpinner` escape hatch: when `false`, a loading button disables without entering the visual loading state
 *   (no `data-loading`, label remains visible).
 * - `nativeButton` from shadcn/ui (Base UI `Button`): only decides whether to set `type="button"`; it does not add
 *   `role="button"`, so a link rendered with `render` stays a link.
 * - `buttonVariants` is re-exported here because components from both registries import it from the button module.
 *
 * Props are merged with Base UI `mergeProps()`, so event handlers are composed, not overwritten.
 *
 * @module
 */

import { mergeProps } from '@base-ui/react/merge-props'
import { useRender } from '@base-ui/react/use-render'
import type { VariantProps } from 'class-variance-authority'

import { Spinner } from '@workspace/ui/components/spinner'
import { cn } from '@workspace/ui/lib/style'
import { buttonVariants } from '@workspace/ui/variants/button.variants'

/** @public */
export { buttonVariants }

export interface ButtonProps extends useRender.ComponentProps<'button'>, VariantProps<typeof buttonVariants> {
  /**
   * Loading state (coss-ui): disables the button and, unless `showSpinner` is `false`, applies `data-loading` and
   * renders the loading indicator over the hidden label.
   */
  loading?: boolean

  /**
   * Set `false` to keep the label visible while loading (button still disables).
   *
   * @default true
   */
  showSpinner?: boolean

  /**
   * Whether the rendered element is a native `<button>` (shadcn/ui API): when `true` the button sets `type="button"`.
   * Set `false` with a `render` element that is not a `<button>` (e.g. a link).
   *
   * @default true, or `false` when `render` is set
   */
  nativeButton?: boolean
}

export function Button({
  className,
  variant,
  size,
  render,
  children,
  loading = false,
  showSpinner = true,
  nativeButton,
  disabled: disabledProp,
  ...props
}: ButtonProps): React.ReactElement {
  const isDisabled: boolean = Boolean(loading || disabledProp)
  const isLoadingIndicatorShown: boolean = loading && showSpinner
  const isNativeButton: boolean = nativeButton ?? render === undefined
  const typeValue: React.ButtonHTMLAttributes<HTMLButtonElement>['type'] = isNativeButton ? 'button' : undefined
  const defaultProps = {
    children: (
      <>
        {children}
        {isLoadingIndicatorShown && (
          <Spinner className="pointer-events-none absolute" data-slot="button-loading-indicator" />
        )}
      </>
    ),
    className: cn(buttonVariants({ className, size, variant })),
    'aria-disabled': loading || undefined,
    'data-loading': isLoadingIndicatorShown ? '' : undefined,
    'data-slot': 'button',
    disabled: isDisabled,
    type: typeValue,
  }
  return useRender({
    defaultTagName: 'button',
    props: mergeProps<'button'>(defaultProps, props),
    render,
  })
}
