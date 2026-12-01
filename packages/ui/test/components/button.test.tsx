import { act, fireEvent, render, screen } from '@testing-library/react'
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

  it('lets props override data-slot (shadcn/ui components set their own)', () => {
    render(<Button data-slot="carousel-next">Next</Button>)

    expect(screen.getByRole('button', { name: 'Next' })).toHaveAttribute('data-slot', 'carousel-next')
  })

  it('disables a native button with the disabled attribute', () => {
    const onClick = vi.fn()
    render(
      <Button disabled onClick={onClick}>
        Save
      </Button>,
    )

    const button = screen.getByRole('button', { name: 'Save' })
    expect(button).toBeDisabled()
    expect(button).toHaveAttribute('data-disabled')
    fireEvent.click(button)
    expect(onClick).not.toHaveBeenCalled()
  })

  it('stays focusable while loading, shows the indicator, and ignores clicks', () => {
    const onClick = vi.fn()
    render(
      <Button loading onClick={onClick}>
        Save
      </Button>,
    )

    const button = screen.getByRole('button', { name: /save/i })
    expect(button).not.toHaveAttribute('disabled')
    expect(button).toHaveAttribute('aria-disabled', 'true')
    expect(button).toHaveAttribute('data-disabled')
    expect(button).toHaveAttribute('data-loading')
    expect(screen.getByRole('status', { name: /loading/i })).toHaveAttribute('data-slot', 'button-loading-indicator')

    fireEvent.click(button)
    expect(onClick).not.toHaveBeenCalled()
  })

  it('stays focusable when it starts loading', () => {
    const { rerender } = render(<Button>Save</Button>)
    const button = screen.getByRole('button', { name: 'Save' })

    rerender(<Button loading>Save</Button>)

    // jsdom keeps focus on a button that becomes disabled, but a disabled button cannot receive focus again
    act(() => {
      button.blur()
      button.focus()
    })
    expect(button).toHaveFocus()
  })

  it('uses the disabled attribute while loading when focusableWhenDisabled is false', () => {
    render(
      <Button loading focusableWhenDisabled={false}>
        Save
      </Button>,
    )

    expect(screen.getByRole('button', { name: /save/i })).toBeDisabled()
  })

  it('keeps the label visible without the loading state when showSpinner is false', () => {
    render(
      <Button loading showSpinner={false}>
        Save
      </Button>,
    )

    // `data-loading` hides the label (`data-loading:text-transparent`): it must not be set without the indicator
    const button = screen.getByRole('button', { name: 'Save' })
    expect(button).toHaveAttribute('aria-disabled', 'true')
    expect(button).not.toHaveAttribute('data-loading')
    expect(screen.queryByRole('status')).not.toBeInTheDocument()
  })

  it('passes the state to className and style functions (Base UI API)', () => {
    render(
      <Button
        disabled
        className={(state) => (state.disabled ? 'is-disabled' : 'is-enabled')}
        style={(state) => ({ opacity: state.disabled ? 0.25 : 1 })}
      >
        Save
      </Button>,
    )

    const button = screen.getByRole('button', { name: 'Save' })
    expect(button).toHaveClass('is-disabled')
    expect(button).toHaveStyle({ opacity: '0.25' })
  })

  describe('render with an element that is not a button (coss-ui usage)', () => {
    it('keeps link semantics without type or role', () => {
      const consoleError = vi.spyOn(console, 'error').mockImplementation(() => {})
      render(<Button render={<a href="/docs" />}>Docs</Button>)

      const link = screen.getByRole('link', { name: 'Docs' })
      expect(link).not.toHaveAttribute('type')
      expect(link).not.toHaveAttribute('role')
      expect(link).toHaveAttribute('data-slot', 'button')
      expect(consoleError).not.toHaveBeenCalled()
    })

    it('disables the link: aria-disabled, out of the tab order, and clicks are ignored', () => {
      const onClick = vi.fn()
      render(
        <Button disabled onClick={onClick} render={<a href="/docs" />}>
          Docs
        </Button>,
      )

      const link = screen.getByRole('link', { name: 'Docs' })
      expect(link).toHaveAttribute('aria-disabled', 'true')
      expect(link).toHaveAttribute('data-disabled')
      expect(link).toHaveAttribute('tabindex', '-1')
      expect(link).not.toHaveAttribute('disabled')

      // `fireEvent` returns false when the default action (navigation) was prevented
      expect(fireEvent.click(link)).toBe(false)
      expect(onClick).not.toHaveBeenCalled()
    })

    it('disables the link while loading', () => {
      render(
        <Button loading render={<a href="/docs" />}>
          Docs
        </Button>,
      )

      const link = screen.getByRole('link', { name: /docs/i })
      expect(link).toHaveAttribute('aria-disabled', 'true')
      expect(link).toHaveAttribute('data-loading')
      expect(fireEvent.click(link)).toBe(false)
    })
  })

  it('applies Base UI button semantics to a non-button element with nativeButton={false}', () => {
    const consoleError = vi.spyOn(console, 'error').mockImplementation(() => {})
    render(
      <Button nativeButton={false} render={<div />}>
        Menu
      </Button>,
    )

    const button = screen.getByRole('button', { name: 'Menu' })
    expect(button.tagName).toBe('DIV')
    expect(button).not.toHaveAttribute('nativebutton')
    expect(consoleError).not.toHaveBeenCalled()
  })

  it('renders a button element from render with Base UI semantics', () => {
    render(<Button render={<button type="submit" />}>Send</Button>)

    expect(screen.getByRole('button', { name: 'Send' })).toHaveAttribute('type', 'submit')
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
