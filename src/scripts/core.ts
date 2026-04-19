// core.ts
import * as THREE from 'three'
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js'
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js'
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js'
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js'
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js'

// Scene
export const scene = new THREE.Scene()
scene.background = new THREE.Color(0x03040a) // deep navy, not pure black

// Camera
export const camera = new THREE.PerspectiveCamera(
  100,
  window.innerWidth / window.innerHeight,
  0.1,
  10000
)
camera.position.set(1, 1, 100)

// Renderer
export const renderer = new THREE.WebGLRenderer({ antialias: true })
renderer.setSize(window.innerWidth, window.innerHeight)
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2))

renderer.outputColorSpace = THREE.SRGBColorSpace
renderer.toneMapping = THREE.ACESFilmicToneMapping
renderer.toneMappingExposure = 1.15

document.body.appendChild(renderer.domElement)

const light = new THREE.AmbientLight(0xffffff, 1)
scene.add(light)

// Postprocessing
export const composer = new EffectComposer(renderer)
composer.setPixelRatio(Math.min(window.devicePixelRatio, 2))
composer.setSize(window.innerWidth, window.innerHeight)

composer.addPass(new RenderPass(scene, camera))

export const bloomPass = new UnrealBloomPass(
  new THREE.Vector2(window.innerWidth, window.innerHeight),
  0.5,  // strength — pushes halo energy outward
  0.15, // radius — wide soft blue halo
  0.45  // threshold — let galaxy mids bloom, not just the hot core
)
composer.addPass(bloomPass)

// Cosmic color pass — boosts saturation so blue/yellow/orange stars read distinctly,
// lets the hot core stay white, adds just a hint of cool cast in the darkest voids.
const CosmicColorShader = {
  uniforms: {
    tDiffuse: { value: null },
    saturation: { value: 1.35 },       // >1 pushes vertex hues out (orange, yellow, blue)
    coolShadowTint: { value: new THREE.Color(0x101830) }, // subtle deep-space cool cast
    coolShadowAmount: { value: 0.25 },
  },
  vertexShader: /* glsl */ `
    varying vec2 vUv;
    void main() {
      vUv = uv;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }
  `,
  fragmentShader: /* glsl */ `
    uniform sampler2D tDiffuse;
    uniform float saturation;
    uniform vec3 coolShadowTint;
    uniform float coolShadowAmount;
    varying vec2 vUv;

    void main() {
      vec4 src = texture2D(tDiffuse, vUv);
      vec3 col = src.rgb;
      float lum = dot(col, vec3(0.299, 0.587, 0.114));

      // Saturation boost around luminance — keeps core white, pushes mids colorful
      vec3 gray = vec3(lum);
      float hotMask = 1.0 - smoothstep(0.85, 1.2, lum); // dampen on hot core
      vec3 saturated = mix(gray, col, saturation);
      col = mix(col, saturated, hotMask);

      // Cool cast only in the deep shadows — adds space feel without tinting stars
      float shadowMask = 1.0 - smoothstep(0.0, 0.08, lum);
      col = mix(col, col + coolShadowTint, shadowMask * coolShadowAmount);

      gl_FragColor = vec4(col, src.a);
    }
  `,
}
const cosmicColorPass = new ShaderPass(CosmicColorShader)
composer.addPass(cosmicColorPass)

composer.addPass(new OutputPass())

// Resize
window.addEventListener('resize', () => {
  const w = window.innerWidth
  const h = window.innerHeight
  camera.aspect = w / h
  camera.updateProjectionMatrix()
  renderer.setSize(w, h)
  composer.setSize(w, h)
  bloomPass.setSize(w, h)
})

// Render loop
export function start() {
  function animate() {
    requestAnimationFrame(animate)
    composer.render()
  }
  animate()
}
