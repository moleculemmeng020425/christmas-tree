import * as THREE from 'three'
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js'
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js'
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js'
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js'
import { gsap } from 'gsap'
import type { ColorTheme, GalleryItem, ScreenPoint, TreeMode } from '../types'
import { createFrames } from './frames'
import { colorThemeConfig, createParticles, heartY, spiralPosition } from './particles'

const { clamp, damp, smoothstep, lerp } = THREE.MathUtils

function createHeart() {
  const shape = new THREE.Shape()
  shape.moveTo(0, -0.47)
  shape.bezierCurveTo(-0.13, -0.31, -0.62, -0.03, -0.62, 0.24)
  shape.bezierCurveTo(-0.62, 0.58, -0.21, 0.67, 0, 0.39)
  shape.bezierCurveTo(0.21, 0.67, 0.62, 0.58, 0.62, 0.24)
  shape.bezierCurveTo(0.62, -0.03, 0.13, -0.31, 0, -0.47)
  const geometry = new THREE.ExtrudeGeometry(shape, {
    depth: 0.115, bevelEnabled: true, bevelSize: 0.066, bevelThickness: 0.058,
    bevelSegments: 4, curveSegments: 28,
  })
  geometry.translate(0, -0.035, -0.0575)
  const material = new THREE.MeshStandardMaterial({
    color: '#f8b7d7', emissive: '#ec82b5', emissiveIntensity: 0.76,
    roughness: 0.35, metalness: 0.3,
  })
  return new THREE.Mesh(geometry, material)
}

export function createTreeScene(host: HTMLElement, gallery: readonly GalleryItem[], label: HTMLElement, onUnavailable: () => void) {
  const compact = matchMedia('(max-width: 760px), (pointer: coarse)').matches
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)').matches
  const limited = compact || (navigator.hardwareConcurrency > 0 && navigator.hardwareConcurrency <= 4)
  const renderer = new THREE.WebGLRenderer({ alpha: false, antialias: !limited, powerPreference: 'high-performance' })
  renderer.outputColorSpace = THREE.SRGBColorSpace
  renderer.domElement.setAttribute('aria-hidden', 'true')
  host.prepend(renderer.domElement)

  const scene = new THREE.Scene()
  scene.background = new THREE.Color('#050308')
  const camera = new THREE.PerspectiveCamera(39, 1, 0.3, 125)
  const composer = new EffectComposer(renderer)
  const renderPass = new RenderPass(scene, camera)
  const bloom = new UnrealBloomPass(new THREE.Vector2(1, 1), 0.56, 0.33, 0.43)
  const outputPass = new OutputPass()
  composer.addPass(renderPass)
  composer.addPass(bloom)
  composer.addPass(outputPass)

  const tree = new THREE.Group()
  scene.add(tree)
  scene.add(new THREE.AmbientLight('#fbe1ff', 0.95))
  const light = new THREE.DirectionalLight('#fff1ed', 1.45)
  light.position.set(-4, 9, 6)
  scene.add(light)
  const rimLight = new THREE.DirectionalLight('#ffb7dc', 0.65)
  rimLight.position.set(5, -2, 4)
  scene.add(rimLight)

  const body = createParticles('tree', limited ? 15500 : 31500)
  const ribbon = createParticles('ribbon', limited ? 2350 : 4300)
  const stars = createParticles('star', limited ? 3200 : 5500)
  const floor = createParticles('floor', limited ? 1950 : 3600)
  const comet = createParticles('comet', 1)
  const coronet = createParticles('heart', limited ? 96 : 170)
  const particles = [body, ribbon, stars, floor, comet, coronet]
  const heart = createHeart()
  const topper = new THREE.Group()
  topper.add(heart, coronet.points)
  tree.add(body.points, ribbon.points, floor.points, comet.points, topper)
  scene.add(stars.points)

  const frameSet = createFrames(tree, gallery)
  const ray = new THREE.Raycaster()
  const ndc = new THREE.Vector2()
  const hits: THREE.Intersection[] = []
  const relativeCamera = new THREE.Quaternion()
  const tilt = new THREE.Quaternion()
  const rocking = new THREE.Euler()
  const liftPoint = new THREE.Vector3()
  const labelPoint = new THREE.Vector3()
  const tempPos = new THREE.Vector3()
  const scatterPos = new THREE.Vector3()
  const intro = { seconds: reducedMotion ? 4.55 : 0 }
  const flyout = { amount: 0 }
  const opening = gsap.to(flyout, { amount: 1, duration: reducedMotion ? 0.15 : 0.72, ease: 'power3.inOut', paused: true })

  let introTween: gsap.core.Tween | undefined
  let width = 1
  let height = 1
  let isNarrow = false
  let selected: number | null = null
  let flown: number | null = null
  let mode: TreeMode = 'gathered'
  let theme: ColorTheme = 'rose'
  let spread = 0
  let velocity = 0
  let heartMorph = 0
  let starMorph = 0
  let morphSwirl = 0
  let burst = 0
  let swirl = 0
  let energy = 0
  let elapsed = 0
  let previous = 0
  let request = 0
  let stopped = false
  let parallax = 0
  let handOrbit = 0
  let handOrbitActive = false

  const activePrimary = colorThemeConfig.rose.primary.clone()
  const activeSecondary = colorThemeConfig.rose.secondary.clone()
  const activeAccent = colorThemeConfig.rose.accent.clone()
  let activeThemeMix = 0

  function resize() {
    width = Math.max(host.clientWidth, 1)
    height = Math.max(host.clientHeight, 1)
    const aspect = width / height
    const narrow = aspect < 0.93 || (width < 720 && height > 550)
    isNarrow = narrow
    const shortPortrait = narrow ? clamp((680 - height) / 112, 0, 1) : 0
    const ratio = Math.min(window.devicePixelRatio || 1, limited ? 1.25 : 1.65)
    const viewHeight = Math.max(narrow ? 20.8 + shortPortrait * 1.2 : 14.4, (narrow ? 9.75 : 10.2) / aspect)
    const halfFovTangent = Math.tan(THREE.MathUtils.degToRad(camera.fov * 0.5))
    const distance = viewHeight / (halfFovTangent * 2)
    camera.position.set(0, 1.95, distance)
    camera.lookAt(0, 0.12, 0)
    camera.setViewOffset(width, height, narrow ? 0 : -width * 0.112,
      height * (narrow ? 0.012 - shortPortrait * 0.037 : 0.025), width, height)
    camera.updateMatrixWorld()
    renderer.setPixelRatio(ratio)
    renderer.setSize(width, height)
    composer.setPixelRatio(ratio)
    composer.setSize(width, height)
    if (limited) bloom.setSize(width * ratio * 0.75, height * ratio * 0.75)
    for (const { uniforms } of particles) uniforms.uPixels.value = height * ratio / (2 * halfFovTangent)
  }

  const resizeObserver = new ResizeObserver(resize)
  resizeObserver.observe(host)
  resize()

  function render(now: number) {
    if (stopped) return
    const dt = previous ? Math.min((now - previous) / 1000, 0.034) : 0
    previous = now
    elapsed += dt
    const time = elapsed * (reducedMotion ? 0.32 : 1)
    const seconds = intro.seconds
    const spreadTarget = mode === 'scattered' ? 1 : 0
    const heartTarget = mode === 'heart' ? 1 : 0
    const starTarget = mode === 'star' ? 1 : 0

    // Two small spring steps keep the current position and momentum when a gesture reverses the animation.
    for (let step = 0; step < 2; step++) {
      velocity += ((spreadTarget - spread) * (spreadTarget ? 13 : 19) - velocity * (spreadTarget ? 5.1 : 6.6)) * dt * 0.5
      spread += velocity * dt * 0.5
    }

    const prevHeart = heartMorph
    const prevStar = starMorph
    heartMorph = damp(heartMorph, heartTarget, 3.6, dt)
    starMorph = damp(starMorph, starTarget, 3.6, dt)
    const morphRate = Math.abs(heartMorph - prevHeart) + Math.abs(starMorph - prevStar)
    morphSwirl = damp(morphSwirl, clamp(morphRate * 26, 0, 1.15), 4.2, dt)
    burst = damp(burst, 0, 2.7, dt)
    if (burst < 0.002) burst = 0

    // Smoothly blend color theme
    const themeSpec = colorThemeConfig[theme]
    activeThemeMix = damp(activeThemeMix, themeSpec.mix, 3.2, dt)
    const colorStep = 1 - Math.exp(-3.4 * dt)
    activePrimary.lerp(themeSpec.primary, colorStep)
    activeSecondary.lerp(themeSpec.secondary, colorStep)
    activeAccent.lerp(themeSpec.accent, colorStep)

    energy = damp(energy, spreadTarget ? 1 : 0, 3.4, dt)
    swirl += dt * energy * 0.28
    if (!spreadTarget) swirl = damp(swirl, 0, 2.25, dt)
    const cloud = spread * (reducedMotion ? 0.42 : 1)
    const lead = 1.019 * smoothstep(seconds, 0.23, 2.83)

    if (!handOrbitActive) handOrbit = damp(handOrbit, 0, 1.8, dt)
    const idleYaw = mode === 'scattered'
      ? Math.sin(time * 0.22) * 0.08
      : Math.sin(time * 0.27 - 0.4) * 0.22
    const targetYaw = idleYaw + parallax * 0.085 + handOrbit
    tree.rotation.y = damp(tree.rotation.y, targetYaw, 3.2, dt)

    for (const { uniforms } of particles) {
      uniforms.uTime.value = time
      uniforms.uIntro.value = seconds
      uniforms.uLead.value = lead
      uniforms.uSpread.value = cloud
      uniforms.uSwirl.value = swirl
      uniforms.uHeart.value = heartMorph
      uniforms.uStar.value = starMorph
      uniforms.uMorphSwirl.value = morphSwirl
      uniforms.uBurst.value = burst
      uniforms.uThemeMix.value = activeThemeMix
      uniforms.uThemePrimary.value.copy(activePrimary)
      uniforms.uThemeSecondary.value.copy(activeSecondary)
      uniforms.uThemeAccent.value.copy(activeAccent)
    }

    // Subtle bloom surge during wish bursts or heart formation
    bloom.strength = 0.56 + burst * 0.34 + heartMorph * 0.08

    const shapeHide = clamp(spread * 1.1 + heartMorph * 1.25 + starMorph * 1.25, 0, 1)
    const heartLife = smoothstep(seconds, 3.20, 4.25) * (1 - smoothstep(shapeHide, 0.12, 0.78))
    topper.visible = heartLife > 0.004
    topper.position.set(0, heartY + Math.sin(time * 1.5) * 0.043, 0)
    topper.scale.setScalar((0.8 + 0.2 * heartLife) * (1 + 0.045 * Math.sin(time * 2.1)))
    heart.scale.setScalar(Math.max(0.01, heartLife))
    heart.rotation.y = Math.sin(time * 0.46) * 0.57
    heart.material.emissiveIntensity = heartLife * (0.76 + 0.13 * Math.sin(time * 2.1))
    coronet.uniforms.uOpacity.value = heartLife

    const cometLife = (0.89 + 0.11 * smoothstep(seconds, 0.04, 0.25)) * (1 - smoothstep(seconds, 2.5, 3.06))
    comet.points.visible = cometLife > 0.001
    comet.uniforms.uOpacity.value = cometLife
    spiralPosition(Math.min(lead, 1), comet.points.position)

    tree.updateMatrixWorld(true)
    relativeCamera.copy(tree.quaternion).invert().multiply(camera.quaternion)
    liftPoint.set(0, 0, 0).unproject(camera).sub(camera.position).normalize().multiplyScalar(6.7).add(camera.position)
    tree.worldToLocal(liftPoint)

    const frameLift = flyout.amount
    const scatterBlend = smoothstep(spread, 0.02, 0.94)
    const treeWeight = Math.max(0, 1 - heartMorph - starMorph)
    const responsiveFrameScale = isNarrow ? 0.78 : 1.0
    const scatterXScale = isNarrow ? 0.72 : 1.0

    for (const [index, frame] of frameSet.frames.entries()) {
      const arrival = smoothstep(seconds, 1.95 + frame.level * 1.8, 3 + frame.level * 1.8)
      const focus = selected === index || flown === index
      frame.highlight = damp(frame.highlight, focus ? 1 : 0, 10, dt)
      const hover = frame.highlight
      const out = flown === index ? frameLift : 0

      // Reveal photo frames when scattered OR when flying forward to open!
      const frameReveal = clamp(Math.max(smoothstep(spread, 0.14, 0.92), out), 0, 1)
      const giftAlpha = arrival * (1 - smoothstep(frameReveal, 0.0, 0.48))
      const photoReveal = Math.max(arrival * smoothstep(frameReveal, 0.22, 0.96), out)
      const anyVisible = Math.max(giftAlpha, photoReveal)

      frame.group.visible = anyVisible > 0.02

      // Compute position across Tree / Heart / Star / Scatter modes
      tempPos.set(
        frame.anchor.x * treeWeight + frame.heartAnchor.x * heartMorph + frame.starAnchor.x * starMorph,
        frame.anchor.y * treeWeight + frame.heartAnchor.y * heartMorph + frame.starAnchor.y * starMorph,
        frame.anchor.z * treeWeight + frame.heartAnchor.z * heartMorph + frame.starAnchor.z * starMorph,
      )
      scatterPos.set(
        frame.scatterAnchor.x * scatterXScale,
        frame.scatterAnchor.y,
        frame.scatterAnchor.z,
      )
      tempPos.lerp(scatterPos, scatterBlend)
      tempPos.y += Math.sin(time * 1.25 + index * 1.93) * (0.075 + scatterBlend * 0.04) + hover * 0.14
      tempPos.z += hover * 0.28
      frame.group.position.copy(tempPos).lerp(liftPoint, out)

      // 1. Update 3D Christmas Gift Box (shown in tree / heart / star modes)
      frame.giftGroup.visible = giftAlpha > 0.02
      if (frame.giftGroup.visible) {
        const unwrapLift = smoothstep(frameReveal, 0.0, 0.45)
        const giftScale = (0.72 + arrival * 0.28) * (1 + hover * 0.24) * (1 - smoothstep(frameReveal, 0.1, 0.5) * 0.65)
        frame.giftGroup.scale.setScalar(Math.max(0.01, giftScale))
        frame.giftGroup.rotation.set(
          Math.sin(time * 0.85 + index * 1.7) * 0.12 + hover * 0.08,
          time * 0.55 + index * 1.45 + hover * 0.45 + unwrapLift * 1.8,
          Math.cos(time * 0.72 + index * 2.1) * 0.08,
        )
        // Lid lifts playfully on hover and pops open as the gift unwraps into a photo frame
        frame.lidGroup.position.y = 0.21 + hover * 0.09 + unwrapLift * 0.34
        frame.lidGroup.rotation.z = -hover * 0.16 - unwrapLift * 0.42
        frame.lidGroup.rotation.x = hover * 0.08 + unwrapLift * 0.18
        frame.boxMaterial.opacity = giftAlpha
        frame.ribbonMaterial.opacity = giftAlpha
        frame.boxMaterial.emissiveIntensity = 0.72 + hover * 1.05 + burst * 0.65
        frame.ribbonMaterial.emissiveIntensity = 0.82 + hover * 1.35 + burst * 0.85
      }

      // 2. Update Glowing Photo Frame (emerges when scattered or flying open)
      frame.frameGroup.visible = photoReveal > 0.02
      if (frame.frameGroup.visible) {
        const frameScale = lerp(0.18, responsiveFrameScale, photoReveal) * lerp(1 + hover * 0.13, 1.95 / responsiveFrameScale, out)
        frame.frameGroup.scale.setScalar(Math.max(0.01, frameScale))
        rocking.set(
          Math.sin(time * 0.68 + index) * 0.08 * (1 - out),
          (frame.scatterAnchor.x * 0.055 + Math.sin(time * 0.77 + index) * 0.075) * (1 - out),
          (Math.sin(index * 2.7) * 0.07 + Math.cos(time * 0.92 + index) * 0.03) * (1 - out),
        )
        frame.frameGroup.quaternion.copy(relativeCamera).multiply(tilt.setFromEuler(rocking))
        frame.trim.color.copy(frame.tint).multiplyScalar(0.74 + hover * 1.45 + out * 0.32)
        frame.trim.opacity = photoReveal
        frame.matTrim.opacity = photoReveal * 0.85
        frame.back.opacity = photoReveal
        frame.imageMaterial.opacity = photoReveal
        if (frame.playMaterial) frame.playMaterial.opacity = photoReveal * 0.92
      }

      // 3. Keep hit target facing camera & sized to whichever form is currently active
      frame.hit.quaternion.copy(relativeCamera)
      const hitW = lerp(0.96, 1.88 * responsiveFrameScale, photoReveal)
      const hitH = lerp(0.96, 1.38 * responsiveFrameScale, photoReveal)
      frame.hit.scale.set(hitW, hitH, 1)

      frame.group.updateMatrixWorld()
    }

    const active = selected === null ? undefined : frameSet.frames[selected]
    body.uniforms.uFocus.value = damp(body.uniforms.uFocus.value, active && flown === null ? 1 : 0, 8, dt)
    if (active) body.uniforms.uAnchor.value.copy(active.group.position)
    label.hidden = !(active?.group.visible && flown === null)
    if (active && !label.hidden) {
      const labelOffsetY = mode === 'scattered' ? -0.78 * responsiveFrameScale : -0.44
      labelPoint.set(0, labelOffsetY, 0).applyMatrix4(active.group.matrixWorld).project(camera)
      label.style.setProperty('--label-x', `${clamp((labelPoint.x * 0.5 + 0.5) * width, 64, width - 64)}px`)
      label.style.setProperty('--label-y', `${clamp((0.5 - labelPoint.y * 0.5) * height, 48, height - 96)}px`)
    }

    composer.render()
    request = requestAnimationFrame(render)
  }

  function onContextLost(event: Event) {
    event.preventDefault()
    stopped = true
    cancelAnimationFrame(request)
    onUnavailable()
  }

  renderer.domElement.addEventListener('webglcontextlost', onContextLost)
  request = requestAnimationFrame((now) => {
    render(now)
    if (!reducedMotion) introTween = gsap.to(intro, { seconds: 4.55, duration: 4.55, ease: 'none' })
  })

  return {
    select(index: number | null) {
      selected = index
      label.textContent = index === null ? '' : gallery[index].title
    },
    hit(point: ScreenPoint) {
      if (stopped || flown !== null) return null
      ndc.set(point.x * 2 - 1, 1 - point.y * 2)
      parallax = ndc.x
      ray.setFromCamera(ndc, camera)
      hits.length = 0
      ray.intersectObjects(frameSet.targets, false, hits)
      const hit = hits.find(({ object }) => object.parent?.visible)
      return hit ? hit.object.userData.frameIndex as number : null
    },
    setHandOrbit(pan: ScreenPoint | null) {
      if (!pan) {
        handOrbitActive = false
        return
      }
      handOrbitActive = true
      handOrbit = (pan.x - 0.5) * 1.65
    },
    setMode(next: TreeMode) {
      if (mode === next) return
      mode = next
      if (introTween?.isActive()) introTween.progress(1)
      if (next === 'scattered') {
        velocity += Math.max(0, 1 - spread) * 5.2
      } else {
        morphSwirl = Math.max(morphSwirl, 0.85)
      }
    },
    setTheme(next: ColorTheme) {
      theme = next
    },
    triggerBurst() {
      if (introTween?.isActive()) introTween.progress(1)
      burst = 1.0
    },
    feature(index: number | null) {
      if (index !== null) {
        flown = index
        opening.eventCallback('onReverseComplete', null)
        opening.play()
      } else {
        opening.eventCallback('onReverseComplete', () => { flown = null })
        if (opening.progress() === 0) flown = null
        else opening.reverse()
      }
    },
    dispose() {
      stopped = true
      cancelAnimationFrame(request)
      resizeObserver.disconnect()
      introTween?.kill()
      opening.kill()
      renderer.domElement.removeEventListener('webglcontextlost', onContextLost)
      label.hidden = true
      frameSet.dispose()
      for (const { points } of particles) {
        points.geometry.dispose()
        points.material.dispose()
      }
      heart.geometry.dispose()
      heart.material.dispose()
      bloom.dispose()
      outputPass.dispose()
      composer.dispose()
      renderer.dispose()
      renderer.forceContextLoss()
      renderer.domElement.remove()
    },
  }
}

export type TreeScene = ReturnType<typeof createTreeScene>
