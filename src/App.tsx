import { lazy, Suspense, useCallback, useEffect, useMemo, useState } from 'react'
import './App.css'
import { BuildPlanDialog } from './components/BuildPlanDialog'
import { createBuildPlan, formatPaletteRatio } from './engine/buildPlan'
import { PALETTES } from './engine/colors'
import { createBrandPalette, extractHexColors, normalizeHex } from './engine/customPalette'
import { generateDesign } from './engine/generateDesign'
import type { DesignParams, PatternMode, PlacementMode } from './engine/types'
import type { CameraPreset, ViewMode } from './scene/DesignCanvas'

const DesignCanvas = lazy(() =>
  import('./scene/DesignCanvas').then((module) => ({ default: module.DesignCanvas })),
)

const DEFAULTS = {
  lengthFeet: 10,
  density: 0.5,
  seed: 2847,
  paletteId: PALETTES[0].id,
  patternMode: 'random-organic' as PatternMode,
  placementMode: 'rosette' as PlacementMode,
  sizeWave: false,
  pitchFeet: 2,
  bandWidthFeet: 2,
  waveAmplitude: 0.65,
}

const seedForVariation = (seed: number, index: number) =>
  (seed + Math.imul(index, 7919)) >>> 0

const BRAND_STORAGE_KEY = 'balloon-study-brand-colors'
const DEFAULT_BRAND_COLORS = ['#1F3A5F', '#F0B44D', '#F7F3EA']

const loadBrandColors = () => {
  if (typeof window === 'undefined') return []
  try {
    const stored = JSON.parse(window.localStorage.getItem(BRAND_STORAGE_KEY) ?? '[]')
    return Array.isArray(stored)
      ? stored.map(String).map(normalizeHex).filter((color): color is string => Boolean(color)).slice(0, 5)
      : []
  } catch {
    return []
  }
}

function App() {
  const [lengthFeet, setLengthFeet] = useState(DEFAULTS.lengthFeet)
  const [density, setDensity] = useState(DEFAULTS.density)
  const [seed, setSeed] = useState(DEFAULTS.seed)
  const [paletteId, setPaletteId] = useState(DEFAULTS.paletteId)
  const [patternMode, setPatternMode] = useState<PatternMode>(DEFAULTS.patternMode)
  const [placementMode, setPlacementMode] = useState<PlacementMode>(DEFAULTS.placementMode)
  const [sizeWave, setSizeWave] = useState(DEFAULTS.sizeWave)
  const [pitchFeet, setPitchFeet] = useState(DEFAULTS.pitchFeet)
  const [bandWidthFeet, setBandWidthFeet] = useState(DEFAULTS.bandWidthFeet)
  const [viewMode, setViewMode] = useState<ViewMode>('focus')
  const [cameraPreset, setCameraPreset] = useState<CameraPreset>('three-quarter')
  const [ellipsoid, setEllipsoid] = useState(true)
  const [selectedIndex, setSelectedIndex] = useState(0)
  const [savedBrandColors, setSavedBrandColors] = useState<string[]>(loadBrandColors)
  const [draftBrandColors, setDraftBrandColors] = useState<string[]>(() => {
    const saved = loadBrandColors()
    return saved.length > 0 ? saved : DEFAULT_BRAND_COLORS
  })
  const [brandEditorOpen, setBrandEditorOpen] = useState(false)
  const [brandImportText, setBrandImportText] = useState('')
  const [brandError, setBrandError] = useState('')
  const [buildPlanOpen, setBuildPlanOpen] = useState(false)

  const brandPalette = useMemo(
    () => savedBrandColors.length > 0 ? createBrandPalette(savedBrandColors) : null,
    [savedBrandColors],
  )
  const availablePalettes = useMemo(
    () => brandPalette ? [...PALETTES, brandPalette] : PALETTES,
    [brandPalette],
  )
  const palette = availablePalettes.find((item) => item.id === paletteId) ?? PALETTES[0]

  useEffect(() => {
    if (savedBrandColors.length > 0) {
      window.localStorage.setItem(BRAND_STORAGE_KEY, JSON.stringify(savedBrandColors))
    } else {
      window.localStorage.removeItem(BRAND_STORAGE_KEY)
    }
  }, [savedBrandColors])
  const baseParams: DesignParams = useMemo(
    () => ({
      lengthFeet,
      density,
      seed,
      palette: palette.colors,
      patternMode,
      placementMode,
      sizeWave,
      pitchFeet,
      bandWidthFeet,
      waveAmplitude: DEFAULTS.waveAmplitude,
    }),
    [bandWidthFeet, density, lengthFeet, palette.colors, patternMode, pitchFeet, placementMode, seed, sizeWave],
  )
  const designs = useMemo(
    () =>
      Array.from({ length: 12 }, (_, index) =>
        generateDesign({ ...baseParams, seed: seedForVariation(seed, index) }),
      ),
    [baseParams, seed],
  )
  const selectedDesign = designs[selectedIndex]
  const selectedBuildPlan = useMemo(() => createBuildPlan(selectedDesign), [selectedDesign])
  const paletteRatio = useMemo(() => formatPaletteRatio(palette.colors), [palette.colors])
  const estimatedClusters = new Set(
    selectedDesign.slots
      .filter((slot) => slot.role === 'rosette')
      .map((slot) => slot.clusterId),
  ).size

  const shuffle = () => {
    setSeed((current) => (Math.imul(current, 1664525) + 1013904223) >>> 0)
    setSelectedIndex(0)
  }

  const reset = () => {
    setLengthFeet(DEFAULTS.lengthFeet)
    setDensity(DEFAULTS.density)
    setSeed(DEFAULTS.seed)
    setPaletteId(DEFAULTS.paletteId)
    setPatternMode(DEFAULTS.patternMode)
    setPlacementMode(DEFAULTS.placementMode)
    setSizeWave(DEFAULTS.sizeWave)
    setPitchFeet(DEFAULTS.pitchFeet)
    setBandWidthFeet(DEFAULTS.bandWidthFeet)
    setViewMode('focus')
    setCameraPreset('three-quarter')
    setEllipsoid(true)
    setSelectedIndex(0)
  }

  const selectVariation = useCallback((index: number) => {
    setSelectedIndex(index)
    setViewMode('focus')
  }, [])

  const updateBrandColor = (index: number, value: string) => {
    const color = normalizeHex(value)
    if (!color) {
      setBrandError('Use a valid HEX color such as #0057B8.')
      return
    }
    setDraftBrandColors((current) => current.map((item, itemIndex) => itemIndex === index ? color : item))
    setBrandError('')
  }

  const importBrandColors = (value: string) => {
    const colors = extractHexColors(value)
    if (colors.length < 2) {
      setBrandError('Import at least two HEX colors, such as #0057B8 and #FFB81C.')
      return
    }
    setDraftBrandColors(colors)
    setBrandImportText('')
    setBrandError('')
  }

  const applyBrandPalette = () => {
    const colors = draftBrandColors.map(normalizeHex).filter((color): color is string => Boolean(color))
    if (colors.length < 2) {
      setBrandError('Add at least two brand colors.')
      return
    }
    setSavedBrandColors(colors)
    setPaletteId('brand-palette')
    setBrandEditorOpen(false)
    setBrandError('')
  }

  return (
    <main className="app-shell">
      <header className="topbar">
        <a className="brand" href="#top" aria-label="Balloon Study home">
          <span className="brand-mark" aria-hidden="true">B</span>
          <span>
            <strong>Balloon Study</strong>
            <small>Build planning studio</small>
          </span>
        </a>
        <div className="project-status" aria-label="Current study">
          <span>Working study</span>
          <strong>{palette.name} · Seed {selectedDesign.params.seed}</strong>
        </div>
        <div className="topbar-actions">
          <div className="status-pill">
            <span aria-hidden="true" />
            Build ready
          </div>
          <button className="text-button" type="button" onClick={reset}>Reset</button>
        </div>
      </header>

      <section className="workspace" id="top">
        <aside className="control-panel" aria-label="Design controls">
          <div className="control-panel-heading">

            <h1>Shape the moment.</h1>
          </div>
          <p className="intro">
            Set the structure, compare repeatable arrangements, then take a counted build plan to the job.
          </p>
          <div className="section-heading"><span>Structure</span><small>Size + volume</small></div>
          <div className="control-group">
            <div className="label-row">
              <label htmlFor="length">Arch length</label>
              <output htmlFor="length">{lengthFeet} ft</output>
            </div>
            <input
              id="length"
              type="range"
              min="6"
              max="16"
              step="1"
              value={lengthFeet}
              onChange={(event) => setLengthFeet(Number(event.target.value))}
            />
            <div className="range-notes"><span>6 ft</span><span>16 ft</span></div>
          </div>

          <div className="section-heading"><span>Colour</span><small>Palette + flow</small></div>
          <div className="control-group first-in-section">
            <span className="control-label">Palette</span>
            <div className="palette-list">
              {availablePalettes.map((item) => (
                <button
                  className={`palette-option ${item.id === paletteId ? 'is-selected' : ''}`}
                  key={item.id}
                  type="button"
                  onClick={() => setPaletteId(item.id)}
                  aria-pressed={item.id === paletteId}
                  title={item.description}
                >
                  <span className="swatches" aria-hidden="true">
                    {item.colors.map((entry) => (
                      <i key={entry.color.name} style={{ backgroundColor: entry.color.hex }} />
                    ))}
                  </span>
                  <span>{item.name}</span>
                </button>
              ))}
            </div>
            <button
              className="brand-palette-trigger"
              type="button"
              onClick={() => {
                setBrandEditorOpen((current) => !current)
                setBrandError('')
              }}
              aria-expanded={brandEditorOpen}
            >
              <span aria-hidden="true">＋</span>
              {brandPalette ? 'Edit brand colors' : 'Add brand colors'}
            </button>

            {brandEditorOpen && (
              <div className="brand-editor">
                <div className="brand-editor-heading">
                  <strong>Brand palette</strong>
                  <span>2–5 colors</span>
                </div>
                <div className="brand-color-list">
                  {draftBrandColors.map((hex, index) => (
                    <div className="brand-color-row" key={index}>
                      <input
                        type="color"
                        value={normalizeHex(hex) ?? '#000000'}
                        onChange={(event) => updateBrandColor(index, event.target.value)}
                        aria-label={`Brand color ${index + 1}`}
                      />
                      <input
                        type="text"
                        value={hex}
                        onChange={(event) => {
                          const value = event.target.value
                          setDraftBrandColors((current) => current.map(
                            (item, itemIndex) => itemIndex === index ? value : item,
                          ))
                        }}
                        onBlur={(event) => updateBrandColor(index, event.target.value)}
                        aria-label={`Brand color ${index + 1} HEX`}
                        maxLength={7}
                      />
                      <button
                        type="button"
                        onClick={() => setDraftBrandColors((current) => current.filter((_, itemIndex) => itemIndex !== index))}
                        aria-label={`Remove brand color ${index + 1}`}
                        disabled={draftBrandColors.length <= 2}
                      >×</button>
                    </div>
                  ))}
                </div>
                {draftBrandColors.length < 5 && (
                  <button
                    className="add-color-button"
                    type="button"
                    onClick={() => setDraftBrandColors((current) => [...current, '#A7CDE1'])}
                  >Add another color</button>
                )}

                <div className="brand-import">
                  <label htmlFor="brand-import-text">Import HEX values</label>
                  <textarea
                    id="brand-import-text"
                    value={brandImportText}
                    onChange={(event) => setBrandImportText(event.target.value)}
                    placeholder="#0057B8, #FFB81C, #FFFFFF"
                    rows={2}
                  />
                  <div className="brand-import-actions">
                    <button
                      type="button"
                      onClick={() => importBrandColors(brandImportText)}
                      disabled={!brandImportText.trim()}
                    >Import pasted</button>
                    <label className="file-import-button">
                      Upload file
                      <input
                        type="file"
                        accept=".txt,.css,.json,text/plain,text/css,application/json"
                        onChange={async (event) => {
                          const file = event.target.files?.[0]
                          if (file) importBrandColors(await file.text())
                          event.target.value = ''
                        }}
                      />
                    </label>
                  </div>
                </div>

                {brandError && <p className="brand-error" role="alert">{brandError}</p>}
                <div className="brand-editor-footer">
                  {brandPalette && (
                    <button
                      type="button"
                      className="remove-brand-button"
                      onClick={() => {
                        setSavedBrandColors([])
                        setDraftBrandColors(DEFAULT_BRAND_COLORS)
                        if (paletteId === 'brand-palette') setPaletteId(DEFAULTS.paletteId)
                      }}
                    >Remove saved</button>
                  )}
                  <button className="apply-brand-button" type="button" onClick={applyBrandPalette}>
                    Use brand palette
                  </button>
                </div>
              </div>
            )}
          </div>

          <div className="control-group rhythm-control">
            <span className="control-label">Color flow</span>
            <div className="segmented" role="group" aria-label="Color flow">
              <button
                type="button"
                className={patternMode === 'random-organic' ? 'is-active' : ''}
                onClick={() => setPatternMode('random-organic')}
                aria-pressed={patternMode === 'random-organic'}
              >Blended</button>
              <button
                type="button"
                className={patternMode === 'helix' ? 'is-active' : ''}
                onClick={() => setPatternMode('helix')}
                aria-pressed={patternMode === 'helix'}
              >Spiral</button>
              <button
                type="button"
                className={patternMode === 'banded' ? 'is-active' : ''}
                onClick={() => setPatternMode('banded')}
                aria-pressed={patternMode === 'banded'}
              >Color bands</button>
            </div>
          </div>

          <div className="section-heading"><span>Construction</span><small>Method + rhythm</small></div>
          <div className="control-group math-options first-in-section">
            <div className="option-row">
              <span className="control-label">Build style</span>
              <div className="segmented" role="group" aria-label="Build style">
                <button
                  type="button"
                  className={placementMode === 'rosette' ? 'is-active' : ''}
                  onClick={() => setPlacementMode('rosette')}
                  aria-pressed={placementMode === 'rosette'}
                >Clustered</button>
                <button
                  type="button"
                  className={placementMode === 'phyllotaxis' ? 'is-active' : ''}
                  onClick={() => setPlacementMode('phyllotaxis')}
                  aria-pressed={placementMode === 'phyllotaxis'}
                >Spiral spread</button>
              </div>
            </div>
            <div className="option-row">
              <span className="control-label">Balloon sizes</span>
              <button
                type="button"
                className={`wave-toggle ${sizeWave ? 'is-active' : ''}`}
                onClick={() => setSizeWave((current) => !current)}
                aria-pressed={sizeWave}
              >{sizeWave ? 'Varied sizes' : 'Even sizes'}</button>
            </div>
          </div>

          {(patternMode === 'helix' || patternMode === 'banded' || sizeWave) && (
            <div className="control-group">
              {patternMode === 'helix' && (
                <>
                  <div className="label-row">
                    <label htmlFor="spiral-spacing">Spiral spacing</label>
                    <output htmlFor="spiral-spacing">{pitchFeet.toFixed(1)} ft</output>
                  </div>
                  <input
                    id="spiral-spacing"
                    type="range"
                    min="0.5"
                    max="5"
                    step="0.25"
                    value={pitchFeet}
                    onChange={(event) => setPitchFeet(Number(event.target.value))}
                  />
                  <div className="range-notes"><span>Tight</span><span>Open</span></div>
                </>
              )}
              {patternMode === 'banded' && (
                <>
                  <div className="label-row">
                    <label htmlFor="band-width">Color band width</label>
                    <output htmlFor="band-width">{bandWidthFeet.toFixed(1)} ft</output>
                  </div>
                  <input
                    id="band-width"
                    type="range"
                    min="0.5"
                    max="5"
                    step="0.25"
                    value={bandWidthFeet}
                    onChange={(event) => setBandWidthFeet(Number(event.target.value))}
                  />
                  <div className="range-notes"><span>Narrow</span><span>Wide</span></div>
                </>
              )}
            </div>
          )}

          <div className="control-group">
            <div className="label-row">
              <label htmlFor="density">Density</label>
              <output htmlFor="density">{Math.round(density * 100)}%</output>
            </div>
            <input
              id="density"
              type="range"
              min="0.4"
              max="1"
              step="0.05"
              value={density}
              onChange={(event) => setDensity(Number(event.target.value))}
            />
            <div className="range-notes"><span>Relaxed</span><span>Full</span></div>
          </div>

          <button className="shuffle-button" type="button" onClick={shuffle}>
            <span aria-hidden="true">↻</span>
            Shuffle composition
          </button>
          <p className="determinism-note">Shuffle explores a fresh, repeatable arrangement.</p>
        </aside>

        <section className="stage-panel" aria-label="3D balloon arch visualizer">
          <div className="stage-toolbar">
            <div className="stage-title">
              <span>Live build preview</span>
              <strong>Variation {String(selectedIndex + 1).padStart(2, '0')}</strong>
            </div>
            <div className="view-tabs" role="group" aria-label="Display mode">
              <button
                type="button"
                className={viewMode === 'focus' ? 'is-active' : ''}
                onClick={() => setViewMode('focus')}
                aria-pressed={viewMode === 'focus'}
              >Single view</button>
              <button
                type="button"
                className={viewMode === 'gallery' ? 'is-active' : ''}
                onClick={() => setViewMode('gallery')}
                aria-pressed={viewMode === 'gallery'}
              >Compare 12</button>
            </div>
            <div className="shape-toggle">
              <span>Shape</span>
              <button
                type="button"
                className={!ellipsoid ? 'is-active' : ''}
                onClick={() => setEllipsoid(false)}
                aria-pressed={!ellipsoid}
              >Classic</button>
              <button
                type="button"
                className={ellipsoid ? 'is-active' : ''}
                onClick={() => setEllipsoid(true)}
                aria-pressed={ellipsoid}
              >Organic</button>
            </div>
          </div>

          <div className="canvas-wrap">
            <Suspense fallback={<div className="canvas-loader">Preparing the studio…</div>}>
              <DesignCanvas
                designs={designs}
                selectedIndex={selectedIndex}
                viewMode={viewMode}
                cameraPreset={cameraPreset}
                ellipsoid={ellipsoid}
                onSelect={selectVariation}
              />
            </Suspense>

            {viewMode === 'focus' && (
              <>
                <div className="study-label">
                  <span>Variation {String(selectedIndex + 1).padStart(2, '0')}</span>
                  <strong>{palette.name}</strong>
                </div>
                <div className="camera-controls" role="group" aria-label="Camera angle">
                  {(['front', 'three-quarter', 'side'] as CameraPreset[]).map((preset) => (
                    <button
                      key={preset}
                      type="button"
                      className={cameraPreset === preset ? 'is-active' : ''}
                      onClick={() => setCameraPreset(preset)}
                      aria-pressed={cameraPreset === preset}
                    >{preset === 'three-quarter' ? '3/4' : preset}</button>
                  ))}
                </div>
                <div className="orbit-hint">Drag to inspect · Scroll to zoom</div>
                <div className="variation-rail" aria-label="Browse design variations">
                  <button
                    className="variation-arrow"
                    type="button"
                    onClick={() => selectVariation((selectedIndex + designs.length - 1) % designs.length)}
                    aria-label="Previous variation"
                  >←</button>
                  <div className="variation-dots">
                    {designs.map((design, index) => (
                      <button
                        key={design.params.seed}
                        type="button"
                        className={selectedIndex === index ? 'is-active' : ''}
                        onClick={() => selectVariation(index)}
                        aria-label={`Select variation ${index + 1}`}
                        aria-pressed={selectedIndex === index}
                      />
                    ))}
                  </div>
                  <button
                    className="variation-arrow"
                    type="button"
                    onClick={() => selectVariation((selectedIndex + 1) % designs.length)}
                    aria-label="Next variation"
                  >→</button>
                </div>
              </>
            )}

            {viewMode === 'gallery' && (
              <div className="gallery-index" aria-label="Select a design variation">
                {designs.map((design, index) => (
                  <button
                    key={design.params.seed}
                    type="button"
                    onClick={() => selectVariation(index)}
                    aria-label={`Open study ${index + 1}`}
                  >{String(index + 1).padStart(2, '0')}</button>
                ))}
              </div>
            )}
          </div>

          <footer className="stage-footer">
            <div><span>Balloons</span><strong>{selectedDesign.slots.length}</strong></div>
            <div><span>Clusters</span><strong>{estimatedClusters}</strong></div>
            <div><span>Palette ratio</span><strong>{paletteRatio}</strong></div>
            <div>
              <span>Build style</span>
              <strong>{placementMode === 'rosette' ? 'Clustered' : 'Spiral spread'}</strong>
            </div>
            <button
              className="build-plan-trigger"
              type="button"
              onClick={() => setBuildPlanOpen(true)}
              aria-label={`Open build plan — order ${selectedBuildPlan.orderTotal} balloons`}
            >
              <span>Ready to build</span>
              <strong>Order {selectedBuildPlan.orderTotal} balloons <i aria-hidden="true">→</i></strong>
            </button>
          </footer>
        </section>
      </section>
      <BuildPlanDialog
        design={selectedDesign}
        open={buildPlanOpen}
        paletteName={palette.name}
        onClose={() => setBuildPlanOpen(false)}
      />
    </main>
  )
}

export default App
