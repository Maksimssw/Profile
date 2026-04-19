import * as THREE from 'three'
import gsap from 'gsap'

// Mouse-driven tilt only — the model never translates, so it stays perfectly
// anchored. Idle spin owns rotation.y, so we only touch rotation.x and .z.
export function enableParallax(model: THREE.Group) {
  const baseRotX = model.rotation.x
  const baseRotZ = model.rotation.z

  const onMove = (e: MouseEvent) => {
    const nx = (e.clientX / window.innerWidth) * 2 - 1   // -1 .. 1
    const ny = (e.clientY / window.innerHeight) * 2 - 1  // -1 .. 1

    gsap.to(model.rotation, {
      x: baseRotX + ny * 0.1,
      z: baseRotZ + nx * 0.06,
      duration: 1.4,
      ease: 'power2.out',
      overwrite: 'auto',
    })
  }

  window.addEventListener('mousemove', onMove)
}
