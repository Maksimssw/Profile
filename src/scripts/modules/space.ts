import * as THREE from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import modelUrl from '../../assets/models/space.glb?url'
import { scene, camera } from '../core.ts'
import { playGalaxyIntro } from './intro.ts'

export function loadModel(onReady?: () => void) {
  const loader = new GLTFLoader()

  loader.load(modelUrl, (gltf) => {
    const model = gltf.scene

    model.traverse((obj) => {
      if ((obj as THREE.Points).isPoints) {
        const points = obj as THREE.Points
        const src = points.material as THREE.PointsMaterial

        points.material = new THREE.PointsMaterial({
          size: src.size ?? 1,
          sizeAttenuation: src.sizeAttenuation ?? true,
          map: src.map ?? null,
          alphaMap: src.alphaMap ?? null,
          vertexColors: true,
          transparent: true,
          depthWrite: false,
          blending: THREE.AdditiveBlending,
          toneMapped: false,
        })

        colorizeGalaxy(points)
      }
    })

    // Pin the galaxy's visual center to the rotation pivot so idle spin
    // rotates it in place instead of orbiting an off-center origin.
    model.updateMatrixWorld(true)
    const bbox = new THREE.Box3().setFromObject(model)
    const center = new THREE.Vector3()
    bbox.getCenter(center)
    model.position.sub(center)

    const pivot = new THREE.Group()
    pivot.add(model)
    scene.add(pivot)

    onReady?.()
    playGalaxyIntro(pivot, camera)
  })
}

// --- Color remapping: paint warm core, blue arms, red/pink nebulae, dust lanes ---

function hash(x: number, y: number, z: number): number {
  const s = Math.sin(x * 12.9898 + y * 78.233 + z * 37.719) * 43758.5453
  return s - Math.floor(s)
}

function smoothstep(a: number, b: number, x: number): number {
  const t = Math.max(0, Math.min(1, (x - a) / (b - a)))
  return t * t * (3 - 2 * t)
}

function colorizeGalaxy(points: THREE.Points) {
  const geom = points.geometry as THREE.BufferGeometry
  const positions = geom.getAttribute('position') as THREE.BufferAttribute
  const count = positions.count

  let colors = geom.getAttribute('color') as THREE.BufferAttribute | undefined
  const hadOriginal = !!colors
  if (!colors) {
    colors = new THREE.BufferAttribute(new Float32Array(count * 3), 3)
    geom.setAttribute('color', colors)
  }

  // Detect disk plane: thinnest axis is the disk normal
  geom.computeBoundingBox()
  const bb = geom.boundingBox!
  const sx = bb.max.x - bb.min.x
  const sy = bb.max.y - bb.min.y
  const sz = bb.max.z - bb.min.z
  const normalAxis = sx <= sy && sx <= sz ? 0 : sy <= sz ? 1 : 2 // 0=x,1=y,2=z
  const cx = (bb.max.x + bb.min.x) / 2
  const cy = (bb.max.y + bb.min.y) / 2
  const cz = (bb.max.z + bb.min.z) / 2

  // Max radius in the disk plane (for normalization)
  let maxR = 0
  for (let i = 0; i < count; i++) {
    const dx = positions.getX(i) - cx
    const dy = positions.getY(i) - cy
    const dz = positions.getZ(i) - cz
    const r = normalAxis === 2 ? Math.hypot(dx, dy)
            : normalAxis === 1 ? Math.hypot(dx, dz)
            :                    Math.hypot(dy, dz)
    if (r > maxR) maxR = r
  }
  maxR = maxR || 1

  // Palette
  const CORE  = [1.00, 0.92, 0.68] // white-yellow hot core
  const ARM   = [0.55, 0.78, 1.00] // blue young-star arms
  const HALO  = [0.82, 0.86, 1.00] // cool outer halo
  const NEBULA = [1.00, 0.45, 0.58] // red/pink HII regions

  for (let i = 0; i < count; i++) {
    const x = positions.getX(i) - cx
    const y = positions.getY(i) - cy
    const z = positions.getZ(i) - cz

    // Disk-plane radius & thickness
    const rDisk = normalAxis === 2 ? Math.hypot(x, y)
                : normalAxis === 1 ? Math.hypot(x, z)
                :                    Math.hypot(y, z)
    const thick = Math.abs(normalAxis === 2 ? z : normalAxis === 1 ? y : x)
    const rN = Math.min(1, rDisk / maxR)
    const tN = Math.min(1, thick / maxR)

    // Angle in the disk plane — used for spiral-shaped dust lanes
    const angle = normalAxis === 2 ? Math.atan2(y, x)
                : normalAxis === 1 ? Math.atan2(z, x)
                :                    Math.atan2(z, y)

    // Zone weights (sum will be renormalized)
    const wCore = 1 - smoothstep(0.00, 0.18, rN)
    const wArm  = smoothstep(0.10, 0.28, rN) * (1 - smoothstep(0.55, 0.85, rN))
    const wHalo = smoothstep(0.60, 1.00, rN)

    let r = CORE[0] * wCore + ARM[0] * wArm + HALO[0] * wHalo
    let g = CORE[1] * wCore + ARM[1] * wArm + HALO[1] * wHalo
    let b = CORE[2] * wCore + ARM[2] * wArm + HALO[2] * wHalo
    const wSum = wCore + wArm + wHalo
    if (wSum > 0.01) { r /= wSum; g /= wSum; b /= wSum }

    // Red/pink nebulae — sparse clusters in the arm zone
    const n = hash(x, y, z)
    if (n > 0.93 && rN > 0.15 && rN < 0.55 && tN < 0.25) {
      const k = smoothstep(0.93, 1.0, n) * 0.85
      r = r * (1 - k) + NEBULA[0] * k
      g = g * (1 - k) + NEBULA[1] * k
      b = b * (1 - k) + NEBULA[2] * k
    }

    // Dust lanes — 3-arm spiral band + noise, only on the thin disk
    const spiral = 0.5 + 0.5 * Math.sin(angle * 3 + rN * 10)
    const dust = smoothstep(0.82, 1.0, spiral)
               * (1 - smoothstep(0.55, 0.85, rN))
               * (1 - smoothstep(0.10, 0.28, tN))
               * (0.6 + 0.4 * n)
    const darken = 1 - dust * 0.75
    r *= darken; g *= darken; b *= darken

    // Preserve per-point brightness from the original vertex color, if any
    if (hadOriginal) {
      const oLum = 0.299 * colors.getX(i) + 0.587 * colors.getY(i) + 0.114 * colors.getZ(i)
      const bright = Math.max(0.35, Math.min(1.5, oLum))
      r *= bright; g *= bright; b *= bright
    }

    colors.setXYZ(i, r, g, b)
  }
  colors.needsUpdate = true
}
