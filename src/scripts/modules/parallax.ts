import * as THREE from 'three'
import gsap from 'gsap'

// Mouse-driven drift on the model. Idle spin keeps mutating rotation.y,
// so we only touch rotation.x (tilt) and position — no conflict.
export function enableParallax(model: THREE.Group) {
  const baseRotX = model.rotation.x
  const baseX = model.position.x
  const baseY = model.position.y

  const onMove = (e: MouseEvent) => {
    const nx = (e.clientX / window.innerWidth) * 2 - 1   // -1 .. 1
    const ny = (e.clientY / window.innerHeight) * 2 - 1  // -1 .. 1

    gsap.to(model.rotation, {
      x: baseRotX + ny * 0.1,
      duration: 1.4,
      ease: 'power2.out',
      overwrite: 'auto',
    })

    gsap.to(model.position, {
      x: baseX + nx * 0.4,
      y: baseY - ny * 0.3,
      duration: 1.4,
      ease: 'power2.out',
      overwrite: 'auto',
    })
  }

  window.addEventListener('mousemove', onMove)
}
