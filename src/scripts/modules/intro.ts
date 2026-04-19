import * as THREE from 'three'
import gsap from 'gsap'
import { enableParallax } from './parallax.ts'

export function playGalaxyIntro(model: THREE.Group, camera: THREE.Camera) {
  // Gather point materials so we can fade them in together.
  const materials: THREE.PointsMaterial[] = []
  model.traverse((obj) => {
    if ((obj as THREE.Points).isPoints) {
      const m = (obj as THREE.Points).material as THREE.PointsMaterial
      m.transparent = true
      m.opacity = 0
      materials.push(m)
    }
  })

  // --- Initial state ---
  camera.position.set(1, 1, 100)
  camera.lookAt(0, 0, 0)

  const tl = gsap.timeline({
    delay: 0, // let loader fade out first
    onComplete: () => {
      startIdleSpin(model)
      enableParallax(model)
    },
  })

  // 1. Galaxy fades in smoothly
  tl.to(materials, {
    opacity: 1,
    duration: 0.4,
    ease: 'power2.out',
  }, 0)

  // 2. Camera flies from (1,1,100) to (1,1,-1) in 1s.
  //    Because we keep looking at the galaxy center, passing through it
  //    sweeps the view 180° — reads as the galaxy spinning dramatically.
  tl.to(camera.position, {
    x: 1, y: -1, z: 0,
    duration: 2.0,
    ease: 'power2.out',
    onUpdate: () => camera.lookAt(0, 1, 0),
  }, 0.8)

  return tl
}

// Slow, continuous life-like spin on the galactic plane.
// Driven by gsap.ticker (per-frame increment) so it cannot be killed by
// parallax tweens, cannot "unwind" between repeats, and never translates
// the model — rotation.y is kept bounded to [0, 2π) to avoid float drift.
const TWO_PI = Math.PI * 2
const SPIN_SPEED = TWO_PI / 80 // radians per second — ~80s per full revolution

function startIdleSpin(model: THREE.Group) {
  const tick = (_time: number, deltaTime: number) => {
    model.rotation.y = (model.rotation.y + SPIN_SPEED * deltaTime / 1000) % TWO_PI
  }
  gsap.ticker.add(tick)
}