import type { PalettePreset } from './types'

const WEIGHTS: Record<number, number[]> = {
  1: [1],
  2: [0.67, 0.33],
  3: [0.6, 0.3, 0.1],
  4: [0.5, 0.25, 0.15, 0.1],
  5: [0.45, 0.25, 0.15, 0.1, 0.05],
}

export function normalizeHex(value: string) {
  const match = value.trim().match(/^#?([0-9a-f]{3}|[0-9a-f]{6})$/i)
  if (!match) return null
  const hex = match[1].length === 3
    ? match[1].split('').map((character) => character.repeat(2)).join('')
    : match[1]
  return `#${hex.toUpperCase()}`
}

export function extractHexColors(value: string) {
  const matches = value.match(/#(?:[0-9a-f]{6}|[0-9a-f]{3})\b/gi) ?? []
  return [...new Set(matches.map(normalizeHex).filter((color): color is string => Boolean(color)))].slice(0, 5)
}

export function createBrandPalette(hexes: string[]): PalettePreset {
  const normalized = [...new Set(hexes.map(normalizeHex).filter((color): color is string => Boolean(color)))].slice(0, 5)
  if (normalized.length === 0) throw new Error('A brand palette needs at least one valid color.')
  const weights = WEIGHTS[normalized.length]

  return {
    id: 'brand-palette',
    name: 'My brand',
    description: normalized.join(', '),
    colors: normalized.map((hex, index) => ({
      color: {
        name: `Brand ${index + 1}`,
        hex,
        finishes: ['matte', 'gloss', 'metallic', 'pearl'],
      },
      ratio: weights[index],
    })),
  }
}
