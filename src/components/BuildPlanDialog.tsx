import { useEffect, useMemo, useRef } from 'react'
import { buildPlanCsv, createBuildPlan } from '../engine/buildPlan'
import type { Design } from '../engine/types'

interface BuildPlanDialogProps {
  design: Design
  open: boolean
  paletteName: string
  onClose: () => void
}

export function BuildPlanDialog({ design, open, paletteName, onClose }: BuildPlanDialogProps) {
  const dialogRef = useRef<HTMLDialogElement>(null)
  const plan = useMemo(() => createBuildPlan(design), [design])

  useEffect(() => {
    const dialog = dialogRef.current
    if (!dialog) return
    if (open && !dialog.open) {
      if (typeof dialog.showModal === 'function') dialog.showModal()
      else dialog.setAttribute('open', '')
    }
    if (!open && dialog.open) {
      if (typeof dialog.close === 'function') dialog.close()
      else dialog.removeAttribute('open')
    }
  }, [open])

  const downloadCsv = () => {
    const url = URL.createObjectURL(new Blob([buildPlanCsv(plan)], { type: 'text/csv;charset=utf-8' }))
    const link = document.createElement('a')
    link.href = url
    link.download = `balloon-build-plan-${design.params.seed}.csv`
    link.click()
    URL.revokeObjectURL(url)
  }

  return (
    <dialog className="build-plan-dialog" ref={dialogRef} onClose={onClose}>
      <div className="build-plan-heading">
        <div>
          <span className="utility-label">Build packet · Seed {design.params.seed}</span>
          <h2>{paletteName} arch</h2>
          <p>{design.params.lengthFeet} ft composition with a 10% replacement allowance.</p>
        </div>
        <button className="dialog-close" type="button" onClick={onClose} aria-label="Close build plan" autoFocus>
          ×
        </button>
      </div>

      <div className="build-plan-totals" aria-label="Build plan totals">
        <div><span>In design</span><strong>{plan.designTotal}</strong></div>
        <div><span>Order total</span><strong>{plan.orderTotal}</strong></div>
        <div><span>Extra stock</span><strong>{plan.orderTotal - plan.designTotal}</strong></div>
      </div>

      <div className="build-plan-table-wrap">
        <table>
          <thead>
            <tr><th>Color</th><th>Size</th><th>Design</th><th>Order</th></tr>
          </thead>
          <tbody>
            {plan.rows.map((row) => (
              <tr key={`${row.hex}-${row.size}`}>
                <td><i style={{ backgroundColor: row.hex }} aria-hidden="true" />{row.colorName}</td>
                <td>{row.size}&quot;</td>
                <td>{row.designQuantity}</td>
                <td><strong>{row.orderQuantity}</strong></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="build-plan-actions">
        <p>Counts are grouped by color and balloon size.</p>
        <button type="button" onClick={downloadCsv}>Download CSV</button>
      </div>
    </dialog>
  )
}
