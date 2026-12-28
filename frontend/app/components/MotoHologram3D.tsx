'use client'

import { useEffect, useRef } from 'react'
import * as THREE from 'three'

interface MotoHologram3DProps {
  yawAngle: number
  autoRotate: boolean
  onYawChange: (angle: number) => void
  onStopAutoRotate: () => void
  selectedParts: Record<string, string>
}

export function MotoHologram3D({
  yawAngle,
  autoRotate,
  onYawChange,
  onStopAutoRotate,
  selectedParts,
}: MotoHologram3DProps) {
  const containerRef = useRef<HTMLDivElement | null>(null)
  const bikeGroupRef = useRef<THREE.Group | null>(null)
  const yawRef = useRef(yawAngle)
  const autoRotateRef = useRef(autoRotate)
  const isDraggingRef = useRef(false)
  const lastXRef = useRef(0)

  yawRef.current = yawAngle
  autoRotateRef.current = autoRotate

  const wheelScale =
    selectedParts.wheels === '19" Performance'
      ? 1.07
      : selectedParts.wheels === '17" Alloy'
      ? 1.03
      : 1
  const suspensionDropY =
    selectedParts.suspension === 'Lowered'
      ? -0.09
      : selectedParts.suspension === 'Sport'
      ? -0.04
      : 0

  useEffect(() => {
    const container = containerRef.current
    if (!container) return

    const width = container.clientWidth || 640
    const height = container.clientHeight || 360

    const scene = new THREE.Scene()

    const camera = new THREE.PerspectiveCamera(42, width / height, 0.1, 100)
    camera.position.set(0, 1.35, 4.4)
    camera.lookAt(0, 0.72, 0)

    const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true })
    renderer.setSize(width, height)
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2))
    container.innerHTML = ''
    container.appendChild(renderer.domElement)

    const ambient = new THREE.AmbientLight(0x67e8f9, 0.9)
    scene.add(ambient)

    const keyLight = new THREE.DirectionalLight(0x22d3ee, 2.2)
    keyLight.position.set(3.5, 5, 4)
    scene.add(keyLight)

    const rimLight = new THREE.PointLight(0x38bdf8, 2.5, 14)
    rimLight.position.set(-3.5, 2.2, -3)
    scene.add(rimLight)

    const gridHelper = new THREE.GridHelper(6.5, 18, 0x22d3ee, 0x0e7490)
    gridHelper.position.y = 0
    const gridMat = gridHelper.material as THREE.Material
    gridMat.transparent = true
    gridMat.opacity = 0.28
    scene.add(gridHelper)

    const outerRingGeo = new THREE.RingGeometry(1.75, 1.8, 64)
    const outerRingMat = new THREE.MeshBasicMaterial({
      color: 0x22d3ee,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.75,
    })
    const outerRing = new THREE.Mesh(outerRingGeo, outerRingMat)
    outerRing.rotation.x = -Math.PI / 2
    outerRing.position.y = 0.01
    scene.add(outerRing)

    const innerRingGeo = new THREE.RingGeometry(1.25, 1.28, 64)
    const innerRingMat = new THREE.MeshBasicMaterial({
      color: 0x67e8f9,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.45,
    })
    const innerRing = new THREE.Mesh(innerRingGeo, innerRingMat)
    innerRing.rotation.x = -Math.PI / 2
    innerRing.position.y = 0.015
    scene.add(innerRing)

    const holoShellMat = new THREE.MeshStandardMaterial({
      color: 0x22d3ee,
      emissive: 0x0891b2,
      emissiveIntensity: 0.45,
      roughness: 0.25,
      metalness: 0.65,
      transparent: true,
      opacity: 0.72,
    })

    const holoFrameMat = new THREE.MeshStandardMaterial({
      color: 0xa5f3fc,
      emissive: 0x22d3ee,
      emissiveIntensity: 0.35,
      roughness: 0.3,
      metalness: 0.8,
      transparent: true,
      opacity: 0.88,
    })

    const tireMat = new THREE.MeshStandardMaterial({
      color: 0x0f172a,
      emissive: 0x0e7490,
      emissiveIntensity: 0.22,
      roughness: 0.6,
      metalness: 0.3,
    })

    const bikeGroup = new THREE.Group()
    bikeGroupRef.current = bikeGroup
    scene.add(bikeGroup)

    const createWheel3D = () => {
      const wheel = new THREE.Group()

      const tire = new THREE.Mesh(new THREE.TorusGeometry(0.42, 0.12, 16, 36), tireMat)
      wheel.add(tire)

      const rim = new THREE.Mesh(new THREE.TorusGeometry(0.3, 0.03, 12, 32), holoFrameMat)
      wheel.add(rim)

      const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 0.18, 16), holoFrameMat)
      hub.rotation.x = Math.PI / 2
      wheel.add(hub)

      for (let i = 0; i < 6; i++) {
        const spoke = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.025, 0.025), holoFrameMat)
        spoke.rotation.z = (i * Math.PI) / 6
        wheel.add(spoke)
      }

      return wheel
    }

    const frontWheel = createWheel3D()
    frontWheel.position.set(1.08, 0.42, 0)
    bikeGroup.add(frontWheel)

    const rearWheel = createWheel3D()
    rearWheel.position.set(-1.08, 0.42, 0)
    bikeGroup.add(rearWheel)

    const engine = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.44, 0.38), holoFrameMat)
    engine.position.set(0.05, 0.64, 0)
    bikeGroup.add(engine)

    const tank = new THREE.Mesh(new THREE.CapsuleGeometry(0.24, 0.56, 12, 20), holoShellMat)
    tank.rotation.z = Math.PI / 2.15
    tank.position.set(0.24, 1.05, 0)
    bikeGroup.add(tank)

    const seat = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.14, 0.34), holoShellMat)
    seat.position.set(-0.56, 0.96, 0)
    seat.rotation.z = -0.08
    bikeGroup.add(seat)

    const tail = new THREE.Mesh(new THREE.BoxGeometry(0.52, 0.16, 0.28), holoShellMat)
    tail.position.set(-1.06, 1.02, 0)
    tail.rotation.z = 0.16
    bikeGroup.add(tail)

    const swingarm = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.06, 0.34), holoFrameMat)
    swingarm.position.set(-0.62, 0.54, 0)
    swingarm.rotation.z = -0.22
    bikeGroup.add(swingarm)

    const forkGroup = new THREE.Group()
    forkGroup.position.set(0.84, 0.85, 0)
    forkGroup.rotation.z = 0.34

    const leftFork = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 1.05, 12), holoFrameMat)
    leftFork.position.set(0, -0.1, 0.14)
    forkGroup.add(leftFork)

    const rightFork = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 1.05, 12), holoFrameMat)
    rightFork.position.set(0, -0.1, -0.14)
    forkGroup.add(rightFork)

    const handlebar = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.88, 12), holoFrameMat)
    handlebar.rotation.x = Math.PI / 2
    handlebar.position.set(-0.08, 0.36, 0)
    forkGroup.add(handlebar)

    const headlight = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.12, 16), holoFrameMat)
    headlight.rotation.z = Math.PI / 2
    headlight.position.set(0.14, 0.24, 0)
    forkGroup.add(headlight)

    bikeGroup.add(forkGroup)

    const exhaust = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.065, 0.86, 14), holoFrameMat)
    exhaust.rotation.z = Math.PI / 2 - 0.14
    exhaust.position.set(-0.82, 0.52, 0.24)
    bikeGroup.add(exhaust)

    const handleResize = () => {
      if (!container) return
      const w = container.clientWidth || 640
      const h = container.clientHeight || 360
      camera.aspect = w / h
      camera.updateProjectionMatrix()
      renderer.setSize(w, h)
    }

    window.addEventListener('resize', handleResize)

    let frameId = 0
    const animate = () => {
      frameId = requestAnimationFrame(animate)
      bikeGroup.rotation.y = THREE.MathUtils.degToRad(yawRef.current)
      outerRing.rotation.z += 0.004
      renderer.render(scene, camera)
    }
    animate()

    return () => {
      cancelAnimationFrame(frameId)
      window.removeEventListener('resize', handleResize)
      renderer.dispose()
    }
  }, [])

  useEffect(() => {
    const bike = bikeGroupRef.current
    if (!bike) return
    bike.position.y = suspensionDropY
    bike.children.forEach((child, index) => {
      if (index === 0 || index === 1) {
        child.scale.setScalar(wheelScale)
      }
    })
  }, [wheelScale, suspensionDropY])

  return (
    <div
      ref={containerRef}
      onPointerDown={(e) => {
        isDraggingRef.current = true
        lastXRef.current = e.clientX
        onStopAutoRotate()
        e.currentTarget.setPointerCapture(e.pointerId)
      }}
      onPointerMove={(e) => {
        if (!isDraggingRef.current) return
        const deltaX = e.clientX - lastXRef.current
        lastXRef.current = e.clientX
        let next = yawRef.current + deltaX * 0.7
        if (next > 180) next -= 360
        if (next < -180) next += 360
        onYawChange(next)
      }}
      onPointerUp={() => {
        isDraggingRef.current = false
      }}
      onPointerCancel={() => {
        isDraggingRef.current = false
      }}
      className="w-full h-[360px] cursor-grab active:cursor-grabbing touch-none"
    />
  )
}