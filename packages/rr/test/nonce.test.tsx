import { render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it } from 'vitest'

import { CSP_NONCE_META_PROPERTY, getDocumentNonce, NonceContextProvider, useNonceContext } from '../src/nonce'

function NonceConsumer(): React.JSX.Element {
  const nonce = useNonceContext()
  return <span data-testid="nonce">{nonce}</span>
}

afterEach(() => {
  document.head.innerHTML = ''
})

describe('NonceContextProvider and useNonceContext', () => {
  it('provides the nonce value to descendant components', () => {
    render(
      <NonceContextProvider nonce="abc123">
        <NonceConsumer />
      </NonceContextProvider>,
    )

    expect(screen.getByTestId('nonce')).toHaveTextContent('abc123')
  })

  it('returns an empty string outside a provider', () => {
    render(<NonceConsumer />)

    expect(screen.getByTestId('nonce')).toHaveTextContent('')
  })
})

describe('getDocumentNonce', () => {
  it('reads the nonce property from the <meta property="csp-nonce"> tag', () => {
    const meta = document.createElement('meta')
    meta.setAttribute('property', CSP_NONCE_META_PROPERTY)
    meta.nonce = 'test-nonce-value'
    document.head.appendChild(meta)

    expect(getDocumentNonce()).toBe('test-nonce-value')
  })

  it('returns an empty string when no csp-nonce meta tag exists', () => {
    expect(getDocumentNonce()).toBe('')
  })
})
