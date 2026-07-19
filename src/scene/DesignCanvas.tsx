import { Environment, Lightformer, OrbitControls, PerformanceMonitor } from '@react-three/drei'
import { Canvas, useThree } from '@react-three/fiber'
import { memo, useEffect, useState } from 'react'
import * as THREE from 'three'
import type { Design } from '../engine/types'
import { BalloonDesign } from './BalloonDesign'

export type ViewMode = 'focus' | 'gallery'
export type CameraPreset = 'front' | 'side' | 'three-quarter'

interface DesignCanvasProps {
  designs: Design[]
  selectedIndex: number
  viewMode: ViewMode
  cameraPreset: CameraPreset
  ellipsoid: boolean
  onSelect: (index: number) => void
}

function CameraRig({ mode, preset }: { mode: ViewMode; preset: CameraPreset }) {
  const { camera, invalidate, size } = useThree()

  useEffect(() => {
    const aspect = size.width / Math.max(size.height, 1)
    if (mode === 'gallery') {
      camera.position.set(0, 2.2, aspect < 0.9 ? 27 : 20)
      camera.lookAt(0, 1.3, 0)
    } else {
      const positions: Record<CameraPreset, [number, number, number]> = {
        front: [0, 2.7, 9],
        side: [8.5, 2.5, 0.2],
        'three-quarter': [6.1, 3.2, 6.4],
      }
      camera.position.set(...positions[preset])
      camera.lookAt(0, 1.6, 0)
    }
    camera.updateProjectionMatrix()
    invalidate()
  }, [camera, invalidate, mode, preset, size.height, size.width])

  return null
}

function Studio({ mode }: { mode: ViewMode }) {
  return (
    <>
      <color attach="background" args={['#dfe6e6']} />
      <fog attach="fog" args={['#dfe6e6', 13, 28]} />
      <ambientLight intensity={1.25} />
      <hemisphereLight args={['#f7fbff', '#667d87', 1.4]} />
      <directionalLight
        castShadow={mode === 'focus'}
        position={[-5, 9, 7]}
        intensity={1.75}
        color="#f7fbff"
        shadow-mapSize={[1024, 1024]}
        shadow-bias={-0.0004}
      />
      <spotLight position={[7, 7, 6]} intensity={12} angle={0.62} penumbra={1} color="#d9eff7" />
      <Environment resolution={64} environmentIntensity={0.22}>
        <Lightformer
          form="rect"
          intensity={1.8}
          color="#f7fbff"
          position={[-4, 5, 4]}
          scale={[5, 5, 1]}
        />
        <Lightformer form="rect" intensity={0.8} color="#b9d9e5" position={[5, 3, 2]} scale={4} />
      </Environment>
      {mode === 'focus' && (
        <mesh position={[0, -1.5, 0]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
          <planeGeometry args={[30, 20]} />
          <meshStandardMaterial color="#cbd4d2" roughness={0.95} />
        </mesh>
      )}
    </>
  )
}

function Gallery({
  designs,
  ellipsoid,
  onSelect,
}: Pick<DesignCanvasProps, 'designs' | 'ellipsoid' | 'onSelect'>) {
  const columns = 4
  const { size } = useThree()
  const compact = size.width < 720

  return (
    <group position={[0, 0.9, 0]}>
      {designs.map((design, index) => {
        const column = index % columns
        const row = Math.floor(index / columns)
        const spacingX = compact ? 3.15 : 3.75
        return (
          <BalloonDesign
            key={design.params.seed}
            design={design}
            ellipsoid={ellipsoid}
            scale={compact ? 0.38 : 0.43}
            position={[
              (column - 1.5) * spacingX,
              (1 - row) * 3.5 - 1.45,
              0,
            ]}
            onSelect={() => onSelect(index)}
            shadows={false}
          />
        )
      })}
    </group>
  )
}

function SceneContent(props: DesignCanvasProps) {
  return (
    <>
      <CameraRig mode={props.viewMode} preset={props.cameraPreset} />
      <Studio mode={props.viewMode} />
      {props.viewMode === 'gallery' ? (
        <Gallery designs={props.designs} ellipsoid={props.ellipsoid} onSelect={props.onSelect} />
      ) : (
        <BalloonDesign
          design={props.designs[props.selectedIndex]}
          ellipsoid={props.ellipsoid}
          position={[0, -1.5, 0]}
          shadows
        />
      )}
      {props.viewMode === 'focus' && (
        <OrbitControls
          makeDefault
          enablePan={false}
          target={[0, 1.5, 0]}
          minDistance={5}
          maxDistance={13}
          minPolarAngle={Math.PI * 0.18}
          maxPolarAngle={Math.PI * 0.57}
          dampingFactor={0.08}
        />
      )}
    </>
  )
}

export const DesignCanvas = memo(function DesignCanvas(props: DesignCanvasProps) {
  const [pixelRatio, setPixelRatio] = useState(1.6)

  return (
    <Canvas
      shadows={props.viewMode === 'focus'}
      dpr={[1, pixelRatio]}
      camera={{ position: [0, 2.7, 9], fov: 42, near: 0.1, far: 60 }}
      gl={{ antialias: true, alpha: false, powerPreference: 'high-performance' }}
      frameloop="demand"
      onCreated={({ gl }) => {
        gl.outputColorSpace = THREE.SRGBColorSpace
        gl.toneMapping = THREE.ACESFilmicToneMapping
        gl.toneMappingExposure = 1.08
      }}
    >
      <PerformanceMonitor onDecline={() => setPixelRatio(1)} onIncline={() => setPixelRatio(1.6)}>
        <SceneContent {...props} />
      </PerformanceMonitor>
    </Canvas>
  )
})
