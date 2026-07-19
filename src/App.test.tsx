import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import App from './App'

vi.mock('./scene/DesignCanvas', () => ({
  DesignCanvas: () => <div data-testid="design-canvas">3D studio</div>,
}))

beforeEach(() => window.localStorage.clear())

afterEach(() => {
  cleanup()
  vi.restoreAllMocks()
})

describe('App', () => {
  it('renders the initial M0 study', async () => {
    render(<App />)
    expect(screen.getByText(/set the structure, compare repeatable arrangements/i)).toBeInTheDocument()
    expect(await screen.findByTestId('design-canvas')).toBeInTheDocument()
    expect(screen.getAllByText('99').length).toBeGreaterThan(0)
  })

  it('updates the end-user composition controls', () => {
    render(<App />)
    const length = screen.getByLabelText('Arch length')
    fireEvent.change(length, { target: { value: '12' } })
    expect(screen.getByText('12 ft')).toBeInTheDocument()

    expect(screen.queryByRole('button', { name: /extra large|standard/i })).not.toBeInTheDocument()
  })

  it('browses repeatable variations from the live preview', () => {
    render(<App />)
    expect(screen.getAllByText('Variation 01').length).toBeGreaterThan(0)

    fireEvent.click(screen.getByRole('button', { name: /next variation/i }))

    expect(screen.getAllByText('Variation 02').length).toBeGreaterThan(0)
    expect(screen.getByRole('button', { name: /select variation 2/i })).toHaveAttribute('aria-pressed', 'true')
  })

  it('creates and selects a custom brand palette', () => {
    render(<App />)
    fireEvent.click(screen.getByRole('button', { name: /add brand colors/i }))
    fireEvent.change(screen.getByLabelText('Import HEX values'), {
      target: { value: '#0057B8, #FFB81C' },
    })
    fireEvent.click(screen.getByRole('button', { name: /import pasted/i }))
    fireEvent.click(screen.getByRole('button', { name: /use brand palette/i }))

    expect(screen.getByRole('button', { name: /my brand/i })).toHaveAttribute('aria-pressed', 'true')
    expect(screen.getByText('67 · 33')).toBeInTheDocument()
  })

  it('opens a counted build plan', () => {
    render(<App />)
    fireEvent.click(screen.getByRole('button', { name: /build plan/i }))

    expect(screen.getByRole('dialog')).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: /sunset atelier arch/i })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /download csv/i })).toBeInTheDocument()
  })
})
