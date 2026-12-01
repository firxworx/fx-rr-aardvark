'use client'

/**
 * Customized `Button` and `ButtonProps` interface for use with other button-like components. Built on Base UI `Button`
 * with its full API, plus coss-ui's `loading` prop, so components and blocks from Base UI, coss-ui, and shadcn/ui can
 * use it as their `button` dependency without changes.
 *
 * Customization vs. Base UI `Button`:
 * - `loading` (coss-ui): disables the button and renders a spinner over the hidden label; the button stays focusable
 *   (`focusableWhenDisabled`) so keyboard focus is not lost, as the Base UI docs advise for loading states.
 * - `showSpinner` escape hatch: when `false`, a loading button disables without entering the visual loading state
 *   (no `data-loading`, label remains visible).
 * - `render` with an element that is not a `<button>` (e.g. coss-ui's `render={<Link />}`) and no `nativeButton` prop
 *   renders it the coss-ui way: a link stays a link instead of getting `role="button"`, which the Base UI docs advise
 *   against. When disabled it gets `aria-disabled`, leaves the tab order, and ignores clicks. Set `nativeButton` to use
 *   Base UI `Button` semantics with such an element (e.g. `nativeButton={false}` with a `<div>`).
 * - `buttonVariants` is re-exported here because components from coss-ui and shadcn/ui import it from the button module.
 *
 * Use `ButtonLink` for links that look like buttons in app code.
 *
 * @module
 */

import { isValidElement } from 'react'
import { Button as ButtonPrimitive } from '@base-ui/react/button'
import { mergeProps } from '@base-ui/react/merge-props'
import { useRender } from '@base-ui/react/use-render'
import type { VariantProps } from 'class-variance-authority'

import { Spinner } from '@workspace/ui/components/spinner'
import { cn } from '@workspace/ui/lib/style'
import { buttonVariants } from '@workspace/ui/variants/button.variants'

/** @public */
export { buttonVariants }

export interface ButtonProps extends ButtonPrimitive.Props, VariantProps<typeof buttonVariants> {
  /**
   * Loading state (coss-ui): disables the button and, unless `showSpinner` is `false`, applies `data-loading` and
   * renders the loading indicator over the hidden label. The button stays focusable unless `focusableWhenDisabled` is
   * `false`.
   */
  loading?: boolean

  /**
   * Set `false` to keep the label visible while loading (button still disables).
   *
   * @default true
   */
  showSpinner?: boolean
}

type ButtonState = ButtonPrimitive.State

interface ElementButtonProps extends Omit<useRender.ComponentProps<'button'>, 'className' | 'style' | 'render'> {
  render: React.ReactElement
  disabled: boolean
  className: string
  style: React.CSSProperties | undefined
}

/**
 * Return `true` if `render` is an element other than a `<button>` (e.g. `<a>` or a router `Link`).
 */
function isNonButtonElement(render: ButtonProps['render']): render is React.ReactElement {
  return isValidElement(render) && render.type !== 'button'
}

function preventDisabledClick(event: React.MouseEvent & { preventBaseUIHandler: () => void }): void {
  event.preventDefault()
  event.preventBaseUIHandler()
}

/**
 * Render an element that is not a `<button>` (e.g. a link) without button semantics, as coss-ui's button does.
 */
function ElementButton({ render, disabled, ...props }: ElementButtonProps): React.ReactElement {
  const disabledProps = disabled
    ? { 'aria-disabled': true, 'data-disabled': '', tabIndex: -1, onClick: preventDisabledClick }
    : undefined

  return useRender({
    render,
    props: mergeProps<'button'>(props, disabledProps),
  })
}

export function Button({
  className,
  style,
  variant,
  size,
  render,
  children,
  loading = false,
  showSpinner = true,
  disabled = false,
  focusableWhenDisabled,
  nativeButton,
  ...props
}: ButtonProps): React.ReactElement {
  const isDisabled: boolean = loading || disabled
  const isLoadingIndicatorShown: boolean = loading && showSpinner
  const state: ButtonState = { disabled: isDisabled }

  const getClassName = (buttonState: ButtonState): string =>
    cn(
      buttonVariants({
        variant,
        size,
        className: typeof className === 'function' ? className(buttonState) : className,
      }),
    )

  const content = (
    <>
      {children}
      {isLoadingIndicatorShown && (
        <Spinner className="pointer-events-none absolute" data-slot="button-loading-indicator" />
      )}
    </>
  )

  if (nativeButton === undefined && isNonButtonElement(render)) {
    return (
      <ElementButton
        data-slot="button"
        data-loading={isLoadingIndicatorShown ? '' : undefined}
        {...props}
        render={render}
        disabled={isDisabled}
        className={getClassName(state)}
        style={typeof style === 'function' ? style(state) : style}
      >
        {content}
      </ElementButton>
    )
  }

  return (
    <ButtonPrimitive
      data-slot="button"
      data-loading={isLoadingIndicatorShown ? '' : undefined}
      {...props}
      render={render}
      nativeButton={nativeButton}
      disabled={isDisabled}
      focusableWhenDisabled={focusableWhenDisabled ?? loading}
      className={getClassName}
      style={style}
    >
      {content}
    </ButtonPrimitive>
  )
}
