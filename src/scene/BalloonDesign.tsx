import { memo, useLayoutEffect, useMemo, useRef } from 'react'
import * as THREE from 'three'
import type { BalloonSlot, Design } from '../engine/types'

interface BalloonDesignProps {
  design: Design
  ellipsoid: boolean
  position?: [number, number, number]
  scale?: number
  onSelect?: () => void
  shadows?: boolean
}

interface BalloonBatchProps {
  slots: BalloonSlot[]
  color: string
  ellipsoid: boolean
  geometry: THREE.BufferGeometry
  shadows: boolean
}

const neckAxis = new THREE.Vector3(0, -1, 0)

function createBalloonGeometry() {
  const profile = [
    new THREE.Vector2(0.015, -1.23),
    new THREE.Vector2(0.105, -1.18),
    new THREE.Vector2(0.125, -1.105),
    new THREE.Vector2(0.065, -1.065),
    new THREE.Vector2(0.28, -0.94),
    new THREE.Vector2(0.68, -0.7),
    new THREE.Vector2(0.94, -0.32),
    new THREE.Vector2(1, 0.08),
    new THREE.Vector2(0.91, 0.52),
    new THREE.Vector2(0.68, 0.88),
    new THREE.Vector2(0.3, 1.1),
    new THREE.Vector2(0.06, 1.16),
    new THREE.Vector2(0, 1.16),
  ]
  const geometry = new THREE.LatheGeometry(profile, 28)
  geometry.computeVertexNormals()
  return geometry
}

const sharedBalloonGeometry = createBalloonGeometry()

function BalloonBatch({ slots, color, ellipsoid, geometry, shadows }: BalloonBatchProps) {
  const mesh = useRef<THREE.InstancedMesh>(null)

  useLayoutEffect(() => {
    if (!mesh.current) return
    const helper = new THREE.Object3D()

    slots.forEach((slot, index) => {
      helper.position.set(...slot.position)
      const inward = new THREE.Vector3(...slot.inward).normalize()
      helper.quaternion.setFromUnitVectors(neckAxis, inward)
      helper.scale.set(
        slot.radius * (ellipsoid ? 1 : 1.02),
        slot.radius * (ellipsoid ? 1 : 0.96),
        slot.radius * (ellipsoid ? 1 : 1.02),
      )
      helper.updateMatrix()
      mesh.current?.setMatrixAt(index, helper.matrix)
    })

    mesh.current.instanceMatrix.needsUpdate = true
    mesh.current.computeBoundingSphere()
  }, [ellipsoid, slots])

  return (
    <instancedMesh
      ref={mesh}
      args={[geometry, undefined, slots.length]}
      castShadow={shadows}
      receiveShadow={shadows}
      dispose={null}
    >
      <meshPhysicalMaterial
        color={color}
        roughness={0.43}
        metalness={0}
        clearcoat={0.28}
        clearcoatRoughness={0.58}
        ior={1.42}
        specularIntensity={0.58}
        envMapIntensity={0.34}
      />
    </instancedMesh>
  )
}

export const BalloonDesign = memo(function BalloonDesign({
  design,
  ellipsoid,
  position = [0, 0, 0],
  scale = 1,
  onSelect,
  shadows = true,
}: BalloonDesignProps) {
  const batches = useMemo(() => {
    const grouped = new Map<string, { color: string; slots: BalloonSlot[] }>()
    design.slots.forEach((slot) => {
      const current = grouped.get(slot.color.name)
      if (current) current.slots.push(slot)
      else grouped.set(slot.color.name, { color: slot.color.hex, slots: [slot] })
    })
    return Array.from(grouped.values())
  }, [design])

  return (
    <group position={position} scale={scale} onClick={onSelect}>
      {batches.map((batch) => (
        <BalloonBatch
          key={batch.color}
          slots={batch.slots}
          color={batch.color}
          ellipsoid={ellipsoid}
          geometry={sharedBalloonGeometry}
          shadows={shadows}
        />
      ))}
    </group>
  )
})
