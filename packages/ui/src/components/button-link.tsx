'use client'

/**
 * `ButtonLink`: a react-router `Link` styled like a `Button` that supports the same `variant`, `size`, `loading`,
 * `showSpinner`, and `disabled` props.
 *
 * Use for navigation links styled like a button: it keeps link semantics (no `role="button"`), as the Base UI
 * docs advise.
 *
 * When in disabled or loading state it gets `aria-disabled`, leaves the tab order, and does not navigate.
 *
 * @module
 */

import { Link, type LinkProps } from 'react-router'
import type { VariantProps } from 'class-variance-authority'

import { Button } from '@workspace/ui/components/button'
import type { buttonVariants } from '@workspace/ui/variants/button.variants'

export interface ButtonLinkProps extends LinkProps, VariantProps<typeof buttonVariants> {
  /**
   * Loading state: disables the link and, unless `showSpinner` is `false`, renders the loading indicator over the
   * hidden label.
   */
  loading?: boolean

  /**
   * Set `false` to keep the label visible while loading (link still disables).
   *
   * @default true
   */
  showSpinner?: boolean

  /**
   * Disable the link: it gets `aria-disabled`, leaves the tab order, and does not navigate.
   */
  disabled?: boolean
}

export function ButtonLink({
  variant,
  size,
  loading = false,
  showSpinner = true,
  disabled = false,
  className,
  style,
  onClick,
  children,
  ...linkProps
}: ButtonLinkProps): React.ReactElement {
  const isDisabled: boolean = loading || disabled

  return (
    <Button
      render={<Link {...linkProps} onClick={isDisabled ? undefined : onClick} />}
      variant={variant}
      size={size}
      loading={loading}
      showSpinner={showSpinner}
      disabled={disabled}
      className={className}
      style={style}
    >
      {children}
    </Button>
  )
}
