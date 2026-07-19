import { describe, expect, it } from 'vitest'
import { createBrandPalette, extractHexColors, normalizeHex } from './customPalette'

describe('brand palette import', () => {
  it('normalizes short and long HEX values', () => {
    expect(normalizeHex('#abc')).toBe('#AABBCC')
    expect(normalizeHex('0057b8')).toBe('#0057B8')
    expect(normalizeHex('not-a-color')).toBeNull()
  })

  it('extracts unique colors from CSS, JSON, or plain text', () => {
    expect(extractHexColors('{"primary":"#0057B8"} color: #ffb81c; #0057B8')).toEqual([
      '#0057B8',
      '#FFB81C',
    ])
  })

  it('creates engine-ready ratios from imported brand colors', () => {
    const palette = createBrandPalette(['#0057B8', '#FFB81C', '#FFFFFF'])
    expect(palette.colors.map((entry) => entry.ratio)).toEqual([0.6, 0.3, 0.1])
    expect(palette.colors.map((entry) => entry.color.hex)).toEqual([
      '#0057B8',
      '#FFB81C',
      '#FFFFFF',
    ])
  })
})
