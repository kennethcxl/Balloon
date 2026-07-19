import { describe, expect, it } from 'vitest'
import { PALETTES } from './colors'
import { generateDesign } from './generateDesign'
import { createRandom } from './random'
import type { DesignParams } from './types'

const params: DesignParams = {
  lengthFeet: 10,
  density: 0.5,
  seed: 2847,
  palette: PALETTES[0].colors,
  patternMode: 'random-organic',
  placementMode: 'rosette',
  sizeWave: false,
  pitchFeet: 2,
  bandWidthFeet: 2,
  waveAmplitude: 0.65,
}

describe('seeded random', () => {
  it('replays the same sequence for the same seed', () => {
    const first = createRandom(42)
    const second = createRandom(42)
    expect(Array.from({ length: 8 }, first.next)).toEqual(Array.from({ length: 8 }, second.next))
  })
})

describe('generateDesign', () => {
  it('is byte-for-byte deterministic for identical params', () => {
    expect(generateDesign(params)).toEqual(generateDesign(params))
  })

  it('changes the composition when the seed changes', () => {
    const first = generateDesign(params)
    const second = generateDesign({ ...params, seed: params.seed + 1 })
    expect(second.slots.map((slot) => slot.position)).not.toEqual(
      first.slots.map((slot) => slot.position),
    )
  })

  it('targets roughly one hundred balloons for the default ten-foot arch', () => {
    expect(generateDesign(params).slots).toHaveLength(99)
  })

  it('enforces a full-garland density floor', () => {
    const design = generateDesign({ ...params, density: 0 })
    expect(design.params.density).toBe(0.4)
    expect(design.slots.length).toBeGreaterThanOrEqual(90)
  })

  it('uses all three balloon size tiers', () => {
    const sizes = new Set(generateDesign(params).slots.map((slot) => slot.size))
    expect(sizes).toEqual(new Set([5, 11, 18]))
  })

  it('only emits colors from the selected palette', () => {
    const allowed = new Set(params.palette.map((entry) => entry.color.name))
    expect(generateDesign(params).slots.every((slot) => allowed.has(slot.color.name))).toBe(true)
  })

  it('emits finite coordinates inside declared bounds', () => {
    const design = generateDesign(params)
    design.slots.forEach((slot) => {
      expect(slot.position.every(Number.isFinite)).toBe(true)
      expect(Math.abs(slot.position[0])).toBeLessThan(design.bounds.width / 2)
      expect(slot.position[1]).toBeGreaterThan(-0.5)
      expect(slot.position[1]).toBeLessThan(design.bounds.height)
      expect(Math.abs(slot.position[2])).toBeLessThan(design.bounds.depth / 2)
    })
  })

  it('packs every balloon against at least two neighbors', () => {
    const design = generateDesign(params)
    design.slots.forEach((slot, slotIndex) => {
      const neighbors = design.slots.filter((candidate, candidateIndex) => {
        if (candidateIndex === slotIndex) return false
        const distance = Math.hypot(
          candidate.position[0] - slot.position[0],
          candidate.position[1] - slot.position[1],
          candidate.position[2] - slot.position[2],
        )
        return distance <= (candidate.radius + slot.radius) * 1.01
      })
      expect(neighbors.length, slot.id).toBeGreaterThanOrEqual(2)
    })
  })

  it('builds four-balloon rosettes and fills their gaps with five-inch balloons', () => {
    const design = generateDesign(params)
    const rosettes = new Map<number, typeof design.slots>()
    design.slots
      .filter((slot) => slot.role === 'rosette')
      .forEach((slot) => {
        const rosette = rosettes.get(slot.clusterId) ?? []
        rosette.push(slot)
        rosettes.set(slot.clusterId, rosette)
      })

    rosettes.forEach((slots) => {
      expect(slots).toHaveLength(4)
      expect(slots.every((slot) => slot.size === 11 || slot.size === 18)).toBe(true)
      expect(slots.some((slot) => slot.size === 18)).toBe(true)
    })
    expect(
      design.slots
        .filter((slot) => slot.role === 'gap-fill')
        .every((slot) => slot.size === 5),
    ).toBe(true)
  })

  it('points every balloon neck inward with a normalized direction', () => {
    generateDesign(params).slots.forEach((slot) => {
      expect(Math.hypot(...slot.inward)).toBeCloseTo(1, 5)
    })
  })

  it('uses a low-discrepancy organic sequence without three repeated colors', () => {
    const colors = generateDesign(params).slots.map((slot) => slot.color.name)
    colors.forEach((color, index) => {
      if (index < 2) return
      expect(color === colors[index - 1] && color === colors[index - 2]).toBe(false)
    })
  })

  it('creates clean wavelength-based color bands', () => {
    const design = generateDesign({ ...params, patternMode: 'banded', bandWidthFeet: 1 })
    const firstBand = design.slots.filter(
      (slot) => slot.role === 'rosette' && slot.arcLengthFeet < 1,
    )
    expect(new Set(firstBand.map((slot) => slot.color.name)).size).toBe(1)
  })

  it('creates two opposing palette strands in helix mode', () => {
    const design = generateDesign({ ...params, patternMode: 'helix', pitchFeet: 2 })
    const firstRosette = design.slots.filter(
      (slot) => slot.role === 'rosette' && slot.clusterId === 0,
    )
    const counts = new Map<string, number>()
    firstRosette.forEach((slot) => counts.set(slot.color.name, (counts.get(slot.color.name) ?? 0) + 1))
    expect([...counts.values()].sort()).toEqual([1, 1, 2])
  })

  it('places phyllotaxis balloons at successive golden angles', () => {
    const design = generateDesign({ ...params, placementMode: 'phyllotaxis' })
    const first = design.slots[0].angle
    const second = design.slots[1].angle
    const delta = (second - first + Math.PI * 2) % (Math.PI * 2)
    expect(delta).toBeCloseTo(137.5 * Math.PI / 180, 5)
  })

  it('applies the sinusoidal size wave independently of color mode', () => {
    const design = generateDesign({
      ...params,
      patternMode: 'banded',
      sizeWave: true,
      bandWidthFeet: 2,
      waveAmplitude: 1,
    })
    const radii = design.slots.filter((slot) => slot.role === 'rosette').map((slot) => slot.radius)
    expect(Math.max(...radii) - Math.min(...radii)).toBeGreaterThan(0.1)
  })

})
