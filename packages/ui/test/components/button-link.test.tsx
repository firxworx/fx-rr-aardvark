import { createMemoryRouter, RouterProvider } from 'react-router'
import { fireEvent, render, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'

import { ButtonLink } from '../../src/components/button-link'

// pnpm --filter @workspace/ui test test/components/button-link.test.tsx

/**
 * Render `element` at `/` in a memory router with a `/next` route to navigate to.
 */
function renderInRouter(element: React.ReactElement) {
  const router = createMemoryRouter(
    [
      { path: '/', element },
      { path: '/next', element: <p>Next page</p> },
    ],
    { initialEntries: ['/'] },
  )
  render(<RouterProvider router={router} />)

  return router
}

describe('ButtonLink', () => {
  it('renders a link styled as a button that navigates', async () => {
    const onClick = vi.fn()
    renderInRouter(
      <ButtonLink to="/next" variant="outline" onClick={onClick}>
        Next
      </ButtonLink>,
    )

    const link = screen.getByRole('link', { name: 'Next' })
    expect(link).toHaveAttribute('href', '/next')
    expect(link).toHaveAttribute('data-slot', 'button')
    expect(link).not.toHaveAttribute('role')
    expect(link).toHaveClass('border-input')

    fireEvent.click(link)

    expect(await screen.findByText('Next page')).toBeInTheDocument()
    expect(onClick).toHaveBeenCalledOnce()
  })

  it('does not navigate when disabled', () => {
    const onClick = vi.fn()
    const router = renderInRouter(
      <ButtonLink to="/next" disabled onClick={onClick}>
        Next
      </ButtonLink>,
    )

    const link = screen.getByRole('link', { name: 'Next' })
    expect(link).toHaveAttribute('aria-disabled', 'true')
    expect(link).toHaveAttribute('tabindex', '-1')

    fireEvent.click(link)

    expect(router.state.location.pathname).toBe('/')
    expect(onClick).not.toHaveBeenCalled()
  })

  it('shows the loading indicator and does not navigate while loading', () => {
    const router = renderInRouter(
      <ButtonLink to="/next" loading>
        Next
      </ButtonLink>,
    )

    const link = screen.getByRole('link', { name: /next/i })
    expect(link).toHaveAttribute('aria-disabled', 'true')
    expect(link).toHaveAttribute('data-loading')
    expect(screen.getByRole('status', { name: /loading/i })).toBeInTheDocument()

    fireEvent.click(link)

    expect(router.state.location.pathname).toBe('/')
  })

  it('keeps the label visible while loading when showSpinner is false', () => {
    renderInRouter(
      <ButtonLink to="/next" loading showSpinner={false}>
        Next
      </ButtonLink>,
    )

    const link = screen.getByRole('link', { name: 'Next' })
    expect(link).toHaveAttribute('aria-disabled', 'true')
    expect(link).not.toHaveAttribute('data-loading')
    expect(screen.queryByRole('status')).not.toBeInTheDocument()
  })
})
