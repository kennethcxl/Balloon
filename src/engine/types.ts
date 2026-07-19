export type BalloonSize = 5 | 11 | 18

export type Finish = 'matte' | 'gloss' | 'metallic' | 'pearl'

export type PatternMode = 'random-organic' | 'helix' | 'banded'

export type PlacementMode = 'rosette' | 'phyllotaxis'

export interface PresetColor {
  name: string
  hex: string
  finishes: Finish[]
}

export interface PaletteEntry {
  color: PresetColor
  ratio: number
}

export interface DesignParams {
  lengthFeet: number
  palette: PaletteEntry[]
  patternMode: PatternMode
  placementMode: PlacementMode
  sizeWave: boolean
  pitchFeet: number
  bandWidthFeet: number
  waveAmplitude: number
  density: number
  seed: number
}

export interface BalloonSlot {
  id: string
  clusterId: number
  role: 'rosette' | 'gap-fill'
  arcLengthFeet: number
  angle: number
  position: [number, number, number]
  inward: [number, number, number]
  radius: number
  size: BalloonSize
  color: PresetColor
  finish: Finish
}

export interface Design {
  params: DesignParams
  slots: BalloonSlot[]
  bounds: {
    width: number
    height: number
    depth: number
  }
}

export interface PalettePreset {
  id: string
  name: string
  description: string
  colors: PaletteEntry[]
}
