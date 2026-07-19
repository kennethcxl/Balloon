import type { PalettePreset, PresetColor } from './types'

export const PRESET_COLORS: PresetColor[] = [
  { name: 'Ivory', hex: '#F6EEDC', finishes: ['matte', 'pearl'] },
  { name: 'White', hex: '#FFFDFC', finishes: ['matte', 'gloss', 'pearl'] },
  { name: 'Blush', hex: '#E8B7AF', finishes: ['matte', 'pearl'] },
  { name: 'Rose', hex: '#C96F78', finishes: ['matte', 'gloss'] },
  { name: 'Coral', hex: '#EE806F', finishes: ['matte', 'gloss'] },
  { name: 'Terracotta', hex: '#B85F45', finishes: ['matte'] },
  { name: 'Burgundy', hex: '#71313A', finishes: ['matte', 'gloss'] },
  { name: 'Peach', hex: '#F3BE98', finishes: ['matte', 'pearl'] },
  { name: 'Butter', hex: '#F2D889', finishes: ['matte'] },
  { name: 'Gold', hex: '#C7A34B', finishes: ['metallic', 'gloss'] },
  { name: 'Sage', hex: '#9FAE91', finishes: ['matte'] },
  { name: 'Olive', hex: '#667253', finishes: ['matte'] },
  { name: 'Forest', hex: '#284B3B', finishes: ['matte', 'gloss'] },
  { name: 'Mint', hex: '#B9DDCB', finishes: ['matte', 'pearl'] },
  { name: 'Sky', hex: '#A7CDE1', finishes: ['matte', 'pearl'] },
  { name: 'Cobalt', hex: '#315AA6', finishes: ['matte', 'gloss'] },
  { name: 'Navy', hex: '#25344F', finishes: ['matte', 'gloss'] },
  { name: 'Lavender', hex: '#B8A7CF', finishes: ['matte', 'pearl'] },
  { name: 'Plum', hex: '#67445F', finishes: ['matte', 'gloss'] },
  { name: 'Charcoal', hex: '#3A3A3C', finishes: ['matte', 'metallic'] },
]

const color = (name: string) => {
  const match = PRESET_COLORS.find((item) => item.name === name)
  if (!match) throw new Error(`Unknown preset color: ${name}`)
  return match
}

const makePalette = (
  id: string,
  name: string,
  description: string,
  names: [string, string, string],
): PalettePreset => ({
  id,
  name,
  description,
  colors: [
    { color: color(names[0]), ratio: 0.6 },
    { color: color(names[1]), ratio: 0.3 },
    { color: color(names[2]), ratio: 0.1 },
  ],
})

export const PALETTES: PalettePreset[] = [
  makePalette('sunset-atelier', 'Sunset atelier', 'Blush, terracotta & ivory', [
    'Blush',
    'Terracotta',
    'Ivory',
  ]),
  makePalette('garden-vow', 'Garden vow', 'Ivory, sage & forest', [
    'Ivory',
    'Sage',
    'Forest',
  ]),
  makePalette('blue-hour', 'Blue hour', 'Sky, navy & white', ['Sky', 'Navy', 'White']),
  makePalette('modern-romance', 'Modern romance', 'Rose, burgundy & blush', [
    'Rose',
    'Burgundy',
    'Blush',
  ]),
  makePalette('gilded-neutral', 'Gilded neutral', 'Ivory, gold & charcoal', [
    'Ivory',
    'Gold',
    'Charcoal',
  ]),
  makePalette('soft-play', 'Soft play', 'Lavender, mint & butter', [
    'Lavender',
    'Mint',
    'Butter',
  ]),
]
