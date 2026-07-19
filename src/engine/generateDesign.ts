import { createRandom } from './random'
import type {
  BalloonSize,
  BalloonSlot,
  Design,
  DesignParams,
  PaletteEntry,
  PresetColor,
} from './types'

type Vector3 = [number, number, number]

interface CurveSample {
  point: Vector3
  tangent: Vector3
  normal: Vector3
  binormal: Vector3
  arcLengthFeet: number
}

interface Rosette {
  core: Vector3
  sample: CurveSample
  slots: BalloonSlot[]
}

const SIZE_RADII: Record<BalloonSize, number> = { 5: 0.14, 11: 0.25, 18: 0.36 }
const ROSETTE_OVERLAP = 0.93
const FILLER_OVERLAP = 0.94
const GOLDEN_ANGLE = 137.5 * (Math.PI / 180)
const TAU = Math.PI * 2
const SIZE_VARIATION_WAVELENGTH_FEET = 2
const round = (value: number) => Number(value.toFixed(6))
const add = (first: Vector3, second: Vector3): Vector3 => [
  first[0] + second[0], first[1] + second[1], first[2] + second[2],
]
const subtract = (first: Vector3, second: Vector3): Vector3 => [
  first[0] - second[0], first[1] - second[1], first[2] - second[2],
]
const scale = (value: Vector3, amount: number): Vector3 => [
  value[0] * amount, value[1] * amount, value[2] * amount,
]
const dot = (first: Vector3, second: Vector3) =>
  first[0] * second[0] + first[1] * second[1] + first[2] * second[2]
const length = (value: Vector3) => Math.hypot(value[0], value[1], value[2])
const normalize = (value: Vector3): Vector3 => {
  const magnitude = length(value) || 1
  return scale(value, 1 / magnitude)
}
const cross = (first: Vector3, second: Vector3): Vector3 => [
  first[1] * second[2] - first[2] * second[1],
  first[2] * second[0] - first[0] * second[2],
  first[0] * second[1] - first[1] * second[0],
]
const distance = (first: Vector3, second: Vector3) => length(subtract(first, second))
const wrapAngle = (value: number) => ((value % TAU) + TAU) % TAU
const angularDistance = (first: number, second: number) => {
  const difference = Math.abs(wrapAngle(first) - wrapAngle(second))
  return Math.min(difference, TAU - difference)
}

function normalizeRatios(palette: PaletteEntry[]) {
  const total = palette.reduce((sum, entry) => sum + Math.max(0, entry.ratio), 0)
  return palette.map((entry) => ({
    ...entry,
    ratio: total > 0 ? Math.max(0, entry.ratio) / total : 1 / palette.length,
  }))
}

function catmullRom(points: Vector3[], t: number): Vector3 {
  const segmentCount = points.length - 1
  const scaled = Math.min(t, 0.999999) * segmentCount
  const index = Math.floor(scaled)
  const local = scaled - index
  const p0 = points[Math.max(0, index - 1)]
  const p1 = points[index]
  const p2 = points[Math.min(points.length - 1, index + 1)]
  const p3 = points[Math.min(points.length - 1, index + 2)]
  const local2 = local * local
  const local3 = local2 * local

  return [0, 1, 2].map((axis) => 0.5 * (
    2 * p1[axis] +
    (-p0[axis] + p2[axis]) * local +
    (2 * p0[axis] - 5 * p1[axis] + 4 * p2[axis] - p3[axis]) * local2 +
    (-p0[axis] + 3 * p1[axis] - 3 * p2[axis] + p3[axis]) * local3
  )) as Vector3
}

function rotateAroundAxis(value: Vector3, axis: Vector3, angle: number): Vector3 {
  const cosine = Math.cos(angle)
  const sine = Math.sin(angle)
  return add(
    add(scale(value, cosine), scale(cross(axis, value), sine)),
    scale(axis, dot(axis, value) * (1 - cosine)),
  )
}

function createParallelTransportSampler(points: Vector3[], lengthFeet: number) {
  const sampleCount = 320
  const entries: {
    point: Vector3
    tangent: Vector3
    normal: Vector3
    binormal: Vector3
    distance: number
  }[] = []
  const pointsAlongCurve = Array.from({ length: sampleCount + 1 }, (_, index) =>
    catmullRom(points, index / sampleCount),
  )
  const tangents = pointsAlongCurve.map((_, index) => {
    const before = pointsAlongCurve[Math.max(0, index - 1)]
    const after = pointsAlongCurve[Math.min(sampleCount, index + 1)]
    return normalize(subtract(after, before))
  })
  let travelled = 0
  let normal: Vector3 = [0, 0, 1]

  pointsAlongCurve.forEach((point, index) => {
    if (index > 0) {
      travelled += distance(point, pointsAlongCurve[index - 1])
      const previousTangent = tangents[index - 1]
      const currentTangent = tangents[index]
      const rotationAxis = cross(previousTangent, currentTangent)
      const axisLength = length(rotationAxis)
      if (axisLength > 0.000001) {
        const axis = scale(rotationAxis, 1 / axisLength)
        const angle = Math.atan2(axisLength, Math.max(-1, Math.min(1, dot(previousTangent, currentTangent))))
        normal = rotateAroundAxis(normal, axis, angle)
      }
      normal = normalize(subtract(normal, scale(currentTangent, dot(normal, currentTangent))))
    }
    entries.push({
      point,
      tangent: tangents[index],
      normal,
      binormal: normalize(cross(tangents[index], normal)),
      distance: travelled,
    })
  })

  return (progress: number): CurveSample => {
    const clamped = Math.min(1, Math.max(0, progress))
    const target = travelled * clamped
    const upperIndex = Math.max(1, entries.findIndex((entry) => entry.distance >= target))
    const lower = entries[upperIndex - 1]
    const upper = entries[upperIndex]
    const span = Math.max(upper.distance - lower.distance, Number.EPSILON)
    const mix = (target - lower.distance) / span
    const interpolate = (first: Vector3, second: Vector3) => first.map(
      (value, axis) => value + (second[axis] - value) * mix,
    ) as Vector3
    const tangent = normalize(interpolate(lower.tangent, upper.tangent))
    const transportedNormal = normalize(interpolate(lower.normal, upper.normal))

    return {
      point: interpolate(lower.point, upper.point),
      tangent,
      normal: transportedNormal,
      binormal: normalize(cross(tangent, transportedNormal)),
      arcLengthFeet: clamped * lengthFeet,
    }
  }
}

function halton(index: number, base: number) {
  let result = 0
  let fraction = 1 / base
  let current = index
  while (current > 0) {
    result += fraction * (current % base)
    current = Math.floor(current / base)
    fraction /= base
  }
  return result
}

function lowDiscrepancyColors(count: number, palette: PaletteEntry[], seed: number) {
  const result: PresetColor[] = []
  const offset = (seed % 997) + 1
  const cumulative = palette.map((_, index) =>
    palette.slice(0, index + 1).reduce((sum, entry) => sum + entry.ratio, 0),
  )

  for (let index = 0; index < count; index += 1) {
    const value = halton(index + offset, 2)
    let selected = cumulative.findIndex((threshold) => value <= threshold)
    if (selected < 0) selected = palette.length - 1
    if (
      result.length >= 2 &&
      result[result.length - 1].name === palette[selected].color.name &&
      result[result.length - 2].name === palette[selected].color.name
    ) {
      const step = 1 + Math.floor(halton(index + offset, 3) * (palette.length - 1))
      selected = (selected + step) % palette.length
    }
    result.push(palette[selected].color)
  }
  return result
}

function radiusAt(arcLengthFeet: number, params: DesignParams, fallbackSize: BalloonSize) {
  if (!params.sizeWave) return { radius: SIZE_RADII[fallbackSize], size: fallbackSize }
  const wavelength = SIZE_VARIATION_WAVELENGTH_FEET
  const base = 0.29
  const amplitude = 0.075 * Math.min(1, Math.max(0, params.waveAmplitude))
  const radius = base + amplitude * Math.sin(TAU * arcLengthFeet / wavelength)
  return { radius, size: radius >= 0.305 ? 18 as const : 11 as const }
}

function radialDirection(sample: CurveSample, angle: number) {
  return normalize(add(scale(sample.normal, Math.cos(angle)), scale(sample.binormal, Math.sin(angle))))
}

function createColorSelector(params: DesignParams, palette: PaletteEntry[], totalCount: number) {
  const organic = lowDiscrepancyColors(totalCount, palette, params.seed)
  const ranked = [...palette].sort((first, second) => second.ratio - first.ratio)
  const neutral = ranked[2]?.color ?? ranked[ranked.length - 1].color

  return (index: number, arcLengthFeet: number, angle: number, isGapFill = false) => {
    if (params.patternMode === 'random-organic') return organic[index]
    if (params.patternMode === 'banded') {
      const wavelength = Math.max(0.5, params.bandWidthFeet)
      return ranked[Math.floor(arcLengthFeet / wavelength) % ranked.length].color
    }
    if (isGapFill) return neutral
    const pitch = Math.max(0.5, params.pitchFeet)
    const strandAngle = TAU * arcLengthFeet / pitch
    const firstDistance = angularDistance(angle, strandAngle)
    const secondDistance = angularDistance(angle, strandAngle + Math.PI)
    if (firstDistance <= Math.PI / 4) return ranked[0].color
    if (secondDistance <= Math.PI / 4) return ranked[1]?.color ?? ranked[0].color
    return neutral
  }
}

function createRosette(
  clusterIndex: number,
  sample: CurveSample,
  params: DesignParams,
  colorAt: (index: number, arc: number, angle: number, isGap?: boolean) => PresetColor,
  slotOffset: number,
  random: ReturnType<typeof createRandom>,
) {
  const core: Vector3 = [sample.point[0], sample.point[1] + 0.48, sample.point[2]]
  const helixAngle = TAU * sample.arcLengthFeet / Math.max(0.5, params.pitchFeet)
  const twist = params.patternMode === 'helix'
    ? helixAngle
    : (clusterIndex % 4) * (Math.PI / 4) + random.between(-0.06, 0.06)
  const featuredMember = clusterIndex % 4
  const slots: BalloonSlot[] = []

  for (let memberIndex = 0; memberIndex < 4; memberIndex += 1) {
    const fallbackSize: BalloonSize =
      memberIndex === featuredMember ? 18 : 11
    const { radius, size } = radiusAt(sample.arcLengthFeet, params, fallbackSize)
    const angle = twist + memberIndex * (Math.PI / 2)
    const direction = radialDirection(sample, angle)
    const radialDistance = radius * Math.SQRT2 * ROSETTE_OVERLAP
    const position = add(
      add(core, scale(direction, radialDistance)),
      scale(sample.tangent, random.between(-0.008, 0.008)),
    )
    const color = colorAt(slotOffset + memberIndex, sample.arcLengthFeet, angle)
    slots.push({
      id: `cluster-${clusterIndex}-${memberIndex}`,
      clusterId: clusterIndex,
      role: 'rosette',
      arcLengthFeet: round(sample.arcLengthFeet),
      angle: round(wrapAngle(angle)),
      position: position.map(round) as Vector3,
      inward: normalize(subtract(core, position)).map(round) as Vector3,
      radius: round(radius),
      size,
      color,
      finish: color.finishes[0],
    })
  }

  const lowestBottom = Math.min(...slots.map((slot) => slot.position[1] - slot.radius * 1.16))
  if (lowestBottom < 0) {
    const lift = -lowestBottom
    core[1] += lift
    slots.forEach((slot) => { slot.position[1] = round(slot.position[1] + lift) })
  }
  return { core, sample, slots } satisfies Rosette
}

function gapFillPosition(first: Rosette, second: Rosette, radius: number) {
  const core = scale(add(first.core, second.core), 0.5)
  const tangent = normalize(add(first.sample.tangent, second.sample.tangent))
  const adjacentSlots = [...first.slots, ...second.slots]
  let best: { position: Vector3; score: number } | undefined

  for (const firstSlot of first.slots) {
    for (const secondSlot of second.slots) {
      const line = subtract(secondSlot.position, firstSlot.position)
      const span = length(line)
      const firstContact = (firstSlot.radius + radius) * FILLER_OVERLAP
      const secondContact = (secondSlot.radius + radius) * FILLER_OVERLAP
      if (span <= Math.abs(firstContact - secondContact) || span >= firstContact + secondContact) continue
      const direction = scale(line, 1 / span)
      const along = (firstContact ** 2 - secondContact ** 2 + span ** 2) / (2 * span)
      const height = Math.sqrt(Math.max(0, firstContact ** 2 - along ** 2))
      let perpendicular = normalize(cross(direction, tangent))
      if (length(perpendicular) < 0.5) perpendicular = normalize(cross(direction, [0, 0, 1]))

      for (const side of [-1, 1]) {
        const position = add(
          add(firstSlot.position, scale(direction, along)),
          scale(perpendicular, height * side),
        )
        const ratios = adjacentSlots.map((slot) => distance(position, slot.position) / (slot.radius + radius))
        const contacts = ratios.filter((ratio) => ratio <= 1 && ratio >= 0.84).length
        const deep = ratios.filter((ratio) => ratio < 0.84).length
        const score = contacts * 25 - deep * 60 - distance(position, core)
        if (!best || score > best.score) best = { position, score }
      }
    }
  }
  if (best) return { position: best.position, core }
  const firstSlot = first.slots[0]
  const secondSlot = second.slots[0]
  return { position: scale(add(firstSlot.position, secondSlot.position), 0.5), core }
}

function createRosetteLayout(
  clusterCount: number,
  sampleCurve: (progress: number) => CurveSample,
  params: DesignParams,
  colorAt: (index: number, arc: number, angle: number, isGap?: boolean) => PresetColor,
  random: ReturnType<typeof createRandom>,
) {
  const rosettes: Rosette[] = []
  for (let clusterIndex = 0; clusterIndex < clusterCount; clusterIndex += 1) {
    const progress = clusterIndex / (clusterCount - 1)
    rosettes.push(createRosette(clusterIndex, sampleCurve(progress), params, colorAt, clusterIndex * 4, random))
  }
  const slots = rosettes.flatMap((rosette) => rosette.slots)
  for (let gapIndex = 0; gapIndex < rosettes.length - 1; gapIndex += 1) {
    const radius = SIZE_RADII[5]
    const first = rosettes[gapIndex]
    const second = rosettes[gapIndex + 1]
    const { position, core } = gapFillPosition(first, second, radius)
    const arc = (first.sample.arcLengthFeet + second.sample.arcLengthFeet) / 2
    const sample = sampleCurve(arc / params.lengthFeet)
    const direction = normalize(subtract(position, core))
    const angle = Math.atan2(dot(direction, sample.binormal), dot(direction, sample.normal))
    const colorIndex = clusterCount * 4 + gapIndex
    const color = colorAt(colorIndex, arc, angle, true)
    slots.push({
      id: `gap-${gapIndex}`,
      clusterId: gapIndex,
      role: 'gap-fill',
      arcLengthFeet: round(arc),
      angle: round(wrapAngle(angle)),
      position: position.map(round) as Vector3,
      inward: normalize(subtract(core, position)).map(round) as Vector3,
      radius,
      size: 5,
      color,
      finish: color.finishes[0],
    })
  }
  return slots
}

function createPhyllotaxisLayout(
  mainCount: number,
  sampleCurve: (progress: number) => CurveSample,
  params: DesignParams,
  colorAt: (index: number, arc: number, angle: number, isGap?: boolean) => PresetColor,
) {
  const slots: BalloonSlot[] = []
  for (let index = 0; index < mainCount; index += 1) {
    const progress = index / (mainCount - 1)
    const sample = sampleCurve(progress)
    const fallbackSize: BalloonSize = index % 5 === 0 ? 18 : 11
    const { radius, size } = radiusAt(sample.arcLengthFeet, params, fallbackSize)
    const angle = index * GOLDEN_ANGLE
    const core: Vector3 = [sample.point[0], sample.point[1] + 0.48, sample.point[2]]
    const position = add(core, scale(radialDirection(sample, angle), radius * ROSETTE_OVERLAP))
    const color = colorAt(index, sample.arcLengthFeet, angle)
    slots.push({
      id: `phyllotaxis-${index}`,
      clusterId: Math.floor(index / 4),
      role: 'rosette',
      arcLengthFeet: round(sample.arcLengthFeet),
      angle: round(wrapAngle(angle)),
      position: position.map(round) as Vector3,
      inward: normalize(subtract(core, position)).map(round) as Vector3,
      radius: round(radius),
      size,
      color,
      finish: color.finishes[0],
    })
  }
  const lowestBottom = Math.min(...slots.map((slot) => slot.position[1] - slot.radius * 1.16))
  if (lowestBottom < 0) {
    const lift = -lowestBottom
    slots.forEach((slot) => { slot.position[1] = round(slot.position[1] + lift) })
  }
  return slots
}

export function generateDesign(params: DesignParams): Design {
  const palette = normalizeRatios(params.palette)
  const density = Math.min(1, Math.max(0.4, params.density))
  const lengthFeet = Math.min(16, Math.max(6, params.lengthFeet))
  const normalizedParams = {
    ...params,
    palette,
    density,
    lengthFeet,
    pitchFeet: Math.max(0.5, params.pitchFeet),
    bandWidthFeet: Math.max(0.5, params.bandWidthFeet),
  }
  const clusterCount = Math.max(10, Math.round(lengthFeet * (1.5 + density)))
  const mainCount = clusterCount * 4
  const totalCount = params.placementMode === 'rosette' ? mainCount + clusterCount - 1 : mainCount
  const width = 4.6 + (lengthFeet - 6) * 0.28
  const height = width * 0.58
  const controlPoints: Vector3[] = [
    [-width / 2, 0, 0], [-width * 0.49, height * 0.55, 0],
    [-width * 0.28, height * 0.96, 0], [0, height * 1.06, 0],
    [width * 0.28, height * 0.96, 0], [width * 0.49, height * 0.55, 0],
    [width / 2, 0, 0],
  ]
  const sampleCurve = createParallelTransportSampler(controlPoints, lengthFeet)
  const colorAt = createColorSelector(normalizedParams, palette, totalCount)
  const random = createRandom(params.seed)
  const slots = params.placementMode === 'phyllotaxis'
    ? createPhyllotaxisLayout(mainCount, sampleCurve, normalizedParams, colorAt)
    : createRosetteLayout(clusterCount, sampleCurve, normalizedParams, colorAt, random)
  const halfWidth = Math.max(...slots.map((slot) => Math.abs(slot.position[0]) + slot.radius))
  const packedHeight = Math.max(...slots.map((slot) => slot.position[1] + slot.radius * 1.16))
  const halfDepth = Math.max(...slots.map((slot) => Math.abs(slot.position[2]) + slot.radius))

  return {
    params: normalizedParams,
    slots,
    bounds: { width: round(halfWidth * 2), height: round(packedHeight), depth: round(halfDepth * 2) },
  }
}
