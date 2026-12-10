import { createRoutesStub } from 'react-router'
import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'

import { DEFAULT_THEME_MODE, useTheme } from '../src/theme'

function ThemeDisplay(): React.JSX.Element {
  const theme = useTheme()
  return <span data-testid="theme">{theme}</span>
}

describe('useTheme', () => {
  it('returns the theme from the root route loader data', async () => {
    const Stub = createRoutesStub([
      {
        id: 'root',
        path: '/',
        loader: () => ({ theme: 'dark' as const }),
        HydrateFallback: () => null,
        Component: ThemeDisplay,
      },
    ])

    render(<Stub initialEntries={['/']} />)

    expect(await screen.findByTestId('theme')).toHaveTextContent('dark')
  })

  it('falls back to DEFAULT_THEME_MODE without throwing when root loader data is undefined', async () => {
    const Stub = createRoutesStub([
      {
        id: 'root',
        path: '/',
        loader: () => null,
        HydrateFallback: () => null,
        Component: ThemeDisplay,
      },
    ])

    render(<Stub initialEntries={['/']} />)

    expect(await screen.findByTestId('theme')).toHaveTextContent(DEFAULT_THEME_MODE)
  })

  it('falls back to DEFAULT_THEME_MODE without throwing when no root route id exists', async () => {
    const Stub = createRoutesStub([
      {
        id: 'other',
        path: '/',
        Component: ThemeDisplay,
      },
    ])

    render(<Stub initialEntries={['/']} />)

    expect(await screen.findByTestId('theme')).toHaveTextContent(DEFAULT_THEME_MODE)
  })
})
