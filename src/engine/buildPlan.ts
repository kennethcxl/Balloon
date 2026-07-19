import type { BalloonSize, Design, PaletteEntry } from './types'

export interface BuildPlanRow {
  colorName: string
  hex: string
  size: BalloonSize
  designQuantity: number
  orderQuantity: number
}

export interface BuildPlan {
  rows: BuildPlanRow[]
  designTotal: number
  orderTotal: number
  spareRate: number
}

const DEFAULT_SPARE_RATE = 0.1

export function createBuildPlan(design: Design, spareRate = DEFAULT_SPARE_RATE): BuildPlan {
  const grouped = new Map<string, Omit<BuildPlanRow, 'orderQuantity'>>()

  design.slots.forEach((slot) => {
    const key = `${slot.color.hex}-${slot.size}`
    const current = grouped.get(key)
    if (current) {
      current.designQuantity += 1
      return
    }
    grouped.set(key, {
      colorName: slot.color.name,
      hex: slot.color.hex,
      size: slot.size,
      designQuantity: 1,
    })
  })

  const rows = Array.from(grouped.values())
    .map((row) => ({
      ...row,
      orderQuantity: Math.ceil(row.designQuantity * (1 + spareRate)),
    }))
    .sort((first, second) =>
      first.colorName.localeCompare(second.colorName) || second.size - first.size,
    )

  return {
    rows,
    designTotal: design.slots.length,
    orderTotal: rows.reduce((total, row) => total + row.orderQuantity, 0),
    spareRate,
  }
}

export function formatPaletteRatio(palette: PaletteEntry[]) {
  return palette.map((entry) => `${Math.round(entry.ratio * 100)}`).join(' · ')
}

export function buildPlanCsv(plan: BuildPlan) {
  const header = 'Color,HEX,Size (in),Design quantity,Order quantity'
  const rows = plan.rows.map((row) =>
    [row.colorName, row.hex, row.size, row.designQuantity, row.orderQuantity]
      .map((value) => `"${String(value).replace(/"/g, '""')}"`)
      .join(','),
  )
  return [header, ...rows].join('\n')
}
