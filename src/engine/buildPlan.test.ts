import { describe, expect, it } from 'vitest'
import { buildPlanCsv, createBuildPlan, formatPaletteRatio } from './buildPlan'
import type { Design, PaletteEntry } from './types'

const palette: PaletteEntry[] = [
  { color: { name: 'Blue', hex: '#123456', finishes: ['matte'] }, ratio: 0.67 },
  { color: { name: 'Gold', hex: '#FEDCBA', finishes: ['metallic'] }, ratio: 0.33 },
]

const design = {
  params: {
    lengthFeet: 10,
    palette,
    patternMode: 'random-organic',
    placementMode: 'rosette',
    sizeWave: false,
    pitchFeet: 2,
    bandWidthFeet: 2,
    waveAmplitude: 0.65,
    density: 0.5,
    seed: 1,
  },
  slots: Array.from({ length: 10 }, (_, index) => ({
    id: `${index}`,
    clusterId: 0,
    role: 'rosette' as const,
    arcLengthFeet: 0,
    angle: 0,
    position: [0, 0, 0] as [number, number, number],
    inward: [0, 1, 0] as [number, number, number],
    radius: 1,
    size: index < 7 ? 11 as const : 18 as const,
    color: index < 7 ? palette[0].color : palette[1].color,
    finish: 'matte' as const,
  })),
  bounds: { width: 1, height: 1, depth: 1 },
} satisfies Design

describe('build plan', () => {
  it('groups stock and rounds replacement quantities up', () => {
    const plan = createBuildPlan(design)
    expect(plan.designTotal).toBe(10)
    expect(plan.orderTotal).toBe(12)
    expect(plan.rows.map((row) => row.orderQuantity)).toEqual([8, 4])
  })

  it('formats actual ratios and exports CSV rows', () => {
    expect(formatPaletteRatio(palette)).toBe('67 · 33')
    expect(buildPlanCsv(createBuildPlan(design))).toContain('"Blue","#123456","11","7","8"')
  })
})
