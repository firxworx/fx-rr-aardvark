import { fireEvent, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'

import { Button, buttonVariants } from '../../src/components/button'
import { buttonVariants as variantsModuleButtonVariants } from '../../src/variants/button.variants'

// pnpm --filter @workspace/ui test test/components/button.test.tsx

afterEach(() => {
  vi.restoreAllMocks()
})

describe('Button', () => {
  it('renders a native button with type="button"', () => {
    render(<Button>Save</Button>)

    const button = screen.getByRole('button', { name: 'Save' })
    expect(button.tagName).toBe('BUTTON')
    expect(button).toHaveAttribute('type', 'button')
    expect(button).toHaveAttribute('data-slot', 'button')
    expect(button).toBeEnabled()
  })

  it('disables the button and shows the loading indicator while loading', () => {
    render(<Button loading>Save</Button>)

    const button = screen.getByRole('button', { name: /save/i })
    expect(button).toBeDisabled()
    expect(button).toHaveAttribute('aria-disabled', 'true')
    expect(button).toHaveAttribute('data-loading')
    expect(screen.getByRole('status', { name: /loading/i })).toHaveAttribute('data-slot', 'button-loading-indicator')
  })

  it('keeps the label visible without the loading state when showSpinner is false', () => {
    render(
      <Button loading showSpinner={false}>
        Save
      </Button>,
    )

    // `data-loading` hides the label (`data-loading:text-transparent`): it must not be set without the indicator
    const button = screen.getByRole('button', { name: 'Save' })
    expect(button).toBeDisabled()
    expect(button).toHaveAttribute('aria-disabled', 'true')
    expect(button).not.toHaveAttribute('data-loading')
    expect(screen.queryByRole('status')).not.toBeInTheDocument()
  })

  it('renders a link without type="button" when render is set (coss-ui usage)', () => {
    render(<Button render={<a href="/docs" />}>Docs</Button>)

    const link = screen.getByRole('link', { name: 'Docs' })
    expect(link).not.toHaveAttribute('type')
    expect(link).not.toHaveAttribute('role')
    expect(link).toHaveAttribute('data-slot', 'button')
  })

  it('accepts nativeButton={false} without passing it to the element (shadcn/ui usage)', () => {
    const consoleError = vi.spyOn(console, 'error').mockImplementation(() => {})

    render(
      <Button nativeButton={false} render={<a href="/page/2" />}>
        2
      </Button>,
    )

    const link = screen.getByRole('link', { name: '2' })
    expect(link).not.toHaveAttribute('type')
    expect(link).not.toHaveAttribute('nativebutton')
    expect(consoleError).not.toHaveBeenCalled()
  })

  it('sets type="button" with render when nativeButton is true', () => {
    render(<Button nativeButton render={<button type="submit" />} />)

    // props passed to Button win over the defaults; the render element's own props win over both
    expect(screen.getByRole('button')).toHaveAttribute('type', 'submit')
  })

  it('composes event handlers from props and the render element', () => {
    const onPropClick = vi.fn()
    const onRenderClick = vi.fn()

    render(
      <Button onClick={onPropClick} render={<button type="button" onClick={onRenderClick} />}>
        Save
      </Button>,
    )
    fireEvent.click(screen.getByRole('button', { name: 'Save' }))

    expect(onPropClick).toHaveBeenCalledOnce()
    expect(onRenderClick).toHaveBeenCalledOnce()
  })

  it('re-exports buttonVariants for components that import it from the button module', () => {
    expect(buttonVariants).toBe(variantsModuleButtonVariants)
  })
})
