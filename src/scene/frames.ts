import * as THREE from 'three'
import type { GalleryItem } from '../types'
import { treeBottom, treeHeight, treeRadius } from './particles'

const frameWidth = 1.56
const frameHeight = 1.08

const giftPalettes = [
  { box: '#cf4d7a', emissive: '#591632', ribbon: '#ffe2a6', ribbonGlow: '#ffb960', trim: '#ffdfab' },
  { box: '#c99754', emissive: '#4d3210', ribbon: '#ffd5ea', ribbonGlow: '#f68ec4', trim: '#ffe6f5' },
  { box: '#964c8f', emissive: '#3c163d', ribbon: '#ffe9b8', ribbonGlow: '#f5bf72', trim: '#ffdfab' },
  { box: '#d64560', emissive: '#5a1324', ribbon: '#fff1d4', ribbonGlow: '#ffd08a', trim: '#ffe6f5' },
]

function computeTreeAnchor(i: number, total: number) {
  const level = 0.14 + (i / Math.max(1, total - 1)) * 0.52
  const side = i % 2 === 0 ? -1 : 1
  const angle = side * (0.76 - level * 0.22)
  const radius = treeRadius(level) * 0.96 + 0.16
  return {
    level,
    anchor: new THREE.Vector3(
      Math.sin(angle) * radius,
      treeBottom + level * treeHeight,
      Math.cos(angle) * radius,
    ),
  }
}

function computeScatterAnchor(i: number, total: number) {
  if (total === 4) {
    const presets: [number, number, number][] = [
      [-1.95, 1.55, 1.85],
      [2.05, 1.3, 1.55],
      [-1.78, -1.2, 2.05],
      [1.98, -1.38, 1.75],
    ]
    const [x, y, z] = presets[i]
    return new THREE.Vector3(x, y, z)
  }
  const cols = Math.ceil(Math.sqrt(total))
  const rows = Math.ceil(total / cols)
  const col = i % cols
  const row = Math.floor(i / cols)
  const x = (col - (cols - 1) * 0.5) * 2.45
  const y = ((rows - 1) * 0.5 - row) * 1.95 + (col % 2 === 0 ? 0.18 : -0.18)
  const z = 1.7 + (i % 2) * 0.25
  return new THREE.Vector3(x, y, z)
}

function computeOrbitAnchor(i: number, total: number, rx: number, ry: number, yOffset: number) {
  const presets: [number, number][] = [
    [-0.95, 0.56],
    [0.98, 0.48],
    [-0.86, -0.58],
    [0.9, -0.52],
  ]
  if (total === 4) {
    const [nx, ny] = presets[i]
    return new THREE.Vector3(nx * rx, ny * ry + yOffset, 1.45 + (i % 2) * 0.28)
  }
  const angle = (i / total) * Math.PI * 2 + 0.4
  return new THREE.Vector3(Math.cos(angle) * rx, Math.sin(angle) * ry + yOffset, 1.5)
}

export function createFrames(tree: THREE.Group, gallery: readonly GalleryItem[]) {
  // Shared photo frame geometries
  const outerW = frameWidth + 0.14
  const outerH = frameHeight + 0.14
  const horizontal = new THREE.BoxGeometry(outerW, 0.042, 0.075)
  const vertical = new THREE.BoxGeometry(0.042, outerH, 0.075)
  const matHorizontal = new THREE.BoxGeometry(frameWidth + 0.06, 0.018, 0.056)
  const matVertical = new THREE.BoxGeometry(0.018, frameHeight + 0.06, 0.056)
  const backing = new THREE.BoxGeometry(outerW - 0.02, outerH - 0.02, 0.048)
  const photo = new THREE.PlaneGeometry(frameWidth, frameHeight)
  const hitGeometry = new THREE.PlaneGeometry(1, 1)
  const hitMaterial = new THREE.MeshBasicMaterial({ visible: false, side: THREE.DoubleSide })

  // Shared video play badge geometry
  const playShape = new THREE.Shape()
  playShape.moveTo(-0.07, -0.09)
  playShape.lineTo(0.1, 0)
  playShape.lineTo(-0.07, 0.09)
  playShape.closePath()
  const playTriangleGeo = new THREE.ShapeGeometry(playShape)
  const playRingGeo = new THREE.RingGeometry(0.15, 0.175, 28)

  // Shared 3D Christmas gift box geometries (compact & festive!)
  const boxBaseGeo = new THREE.BoxGeometry(0.46, 0.36, 0.46)
  const boxLidGeo = new THREE.BoxGeometry(0.51, 0.11, 0.51)
  const bandXGeo = new THREE.BoxGeometry(0.474, 0.366, 0.082)
  const bandZGeo = new THREE.BoxGeometry(0.082, 0.366, 0.474)
  const lidBandXGeo = new THREE.BoxGeometry(0.524, 0.116, 0.084)
  const lidBandZGeo = new THREE.BoxGeometry(0.084, 0.116, 0.524)
  const bowLoopGeo = new THREE.TorusGeometry(0.082, 0.024, 10, 20)
  const bowKnotGeo = new THREE.SphereGeometry(0.036, 10, 10)
  const bowTailGeo = new THREE.BoxGeometry(0.042, 0.12, 0.018)

  const textureLoader = new THREE.TextureLoader()
  let disposed = false

  const frames = gallery.map((item, i) => {
    const palette = giftPalettes[i % giftPalettes.length]
    const { level, anchor } = computeTreeAnchor(i, gallery.length)
    const scatterAnchor = computeScatterAnchor(i, gallery.length)
    const heartAnchor = computeOrbitAnchor(i, gallery.length, 4.35, 2.75, 0.4)
    const starAnchor = computeOrbitAnchor(i, gallery.length, 4.4, 2.8, 0.45)

    const group = new THREE.Group()

    // --- 1. 3D Christmas Gift Box ---
    const giftGroup = new THREE.Group()
    const boxMaterial = new THREE.MeshStandardMaterial({
      color: palette.box,
      emissive: palette.emissive,
      emissiveIntensity: 0.72,
      roughness: 0.34,
      metalness: 0.22,
      transparent: true,
      opacity: 1,
    })
    const ribbonMaterial = new THREE.MeshStandardMaterial({
      color: palette.ribbon,
      emissive: palette.ribbonGlow,
      emissiveIntensity: 0.78,
      roughness: 0.22,
      metalness: 0.45,
      transparent: true,
      opacity: 1,
    })

    const baseMesh = new THREE.Mesh(boxBaseGeo, boxMaterial)
    const bandX = new THREE.Mesh(bandXGeo, ribbonMaterial)
    const bandZ = new THREE.Mesh(bandZGeo, ribbonMaterial)
    giftGroup.add(baseMesh, bandX, bandZ)

    const lidGroup = new THREE.Group()
    lidGroup.position.y = 0.21
    const lidMesh = new THREE.Mesh(boxLidGeo, boxMaterial)
    const lidBandX = new THREE.Mesh(lidBandXGeo, ribbonMaterial)
    const lidBandZ = new THREE.Mesh(lidBandZGeo, ribbonMaterial)

    const bowLeft = new THREE.Mesh(bowLoopGeo, ribbonMaterial)
    bowLeft.position.set(-0.068, 0.095, 0)
    bowLeft.rotation.set(0.28, 0.25, 0.42)
    const bowRight = new THREE.Mesh(bowLoopGeo, ribbonMaterial)
    bowRight.position.set(0.068, 0.095, 0)
    bowRight.rotation.set(-0.28, -0.25, -0.42)
    const bowKnot = new THREE.Mesh(bowKnotGeo, ribbonMaterial)
    bowKnot.position.set(0, 0.072, 0)
    const tailLeft = new THREE.Mesh(bowTailGeo, ribbonMaterial)
    tailLeft.position.set(-0.055, 0.055, 0.048)
    tailLeft.rotation.set(0.32, 0, 0.45)
    const tailRight = new THREE.Mesh(bowTailGeo, ribbonMaterial)
    tailRight.position.set(0.055, 0.055, 0.048)
    tailRight.rotation.set(0.32, 0, -0.45)

    lidGroup.add(lidMesh, lidBandX, lidBandZ, bowLeft, bowRight, bowKnot, tailLeft, tailRight)
    giftGroup.add(lidGroup)

    // --- 2. Glowing Photo Frame (emerges when scattered / opening) ---
    const frameGroup = new THREE.Group()
    const tint = new THREE.Color(palette.trim)
    const trim = new THREE.MeshBasicMaterial({ color: tint, transparent: true, opacity: 0 })
    const matTrim = new THREE.MeshBasicMaterial({ color: '#fff4fa', transparent: true, opacity: 0 })
    const back = new THREE.MeshBasicMaterial({ color: '#211322', transparent: true, opacity: 0 })
    const imageMaterial = new THREE.MeshBasicMaterial({ color: '#755165', transparent: true, opacity: 0 })
    const imageMesh = new THREE.Mesh(photo, imageMaterial)
    imageMesh.position.z = 0.032

    const map = textureLoader.load(item.poster, (texture) => {
      if (disposed) return
      const image = texture.image as HTMLImageElement
      const aspect = image.naturalWidth / image.naturalHeight
      const expected = frameWidth / frameHeight
      texture.repeat.set(Math.min(1, expected / aspect), Math.min(1, aspect / expected))
      texture.offset.set((1 - texture.repeat.x) * 0.5, (1 - texture.repeat.y) * 0.5)
      imageMaterial.color.set('#b8b0b8')
      imageMaterial.map = texture
      imageMaterial.needsUpdate = true
    })
    map.colorSpace = THREE.SRGBColorSpace

    frameGroup.add(new THREE.Mesh(backing, back), imageMesh)
    for (const side of [-1, 1]) {
      const top = new THREE.Mesh(horizontal, trim)
      const edge = new THREE.Mesh(vertical, trim)
      top.position.y = side * outerH * 0.5
      edge.position.x = side * outerW * 0.5
      const innerTop = new THREE.Mesh(matHorizontal, matTrim)
      const innerEdge = new THREE.Mesh(matVertical, matTrim)
      innerTop.position.set(0, side * (frameHeight * 0.5 + 0.025), 0.012)
      innerEdge.position.set(side * (frameWidth * 0.5 + 0.025), 0, 0.012)
      frameGroup.add(top, edge, innerTop, innerEdge)
    }

    let playMaterial: THREE.MeshBasicMaterial | null = null
    if (item.type === 'video') {
      playMaterial = new THREE.MeshBasicMaterial({
        color: '#fff2fa',
        transparent: true,
        opacity: 0,
        side: THREE.DoubleSide,
      })
      const badge = new THREE.Group()
      badge.position.set(0, 0, 0.05)
      badge.add(new THREE.Mesh(playRingGeo, playMaterial), new THREE.Mesh(playTriangleGeo, playMaterial))
      frameGroup.add(badge)
    }

    frameGroup.visible = false

    // Hit proxy plane dynamically scaled to whichever form is active
    const hit = new THREE.Mesh(hitGeometry, hitMaterial)
    hit.position.z = 0.32
    hit.scale.set(0.95, 0.95, 1)
    hit.userData.frameIndex = i

    group.add(giftGroup, frameGroup, hit)
    group.visible = false
    tree.add(group)

    return {
      group,
      giftGroup,
      lidGroup,
      frameGroup,
      anchor,
      scatterAnchor,
      heartAnchor,
      starAnchor,
      hit,
      tint,
      trim,
      matTrim,
      back,
      imageMaterial,
      playMaterial,
      boxMaterial,
      ribbonMaterial,
      map,
      highlight: 0,
      level,
    }
  })

  return {
    frames,
    targets: frames.map((frame) => frame.hit),
    dispose() {
      disposed = true
      for (const geometry of [
        horizontal, vertical, matHorizontal, matVertical, backing, photo, hitGeometry,
        playTriangleGeo, playRingGeo,
        boxBaseGeo, boxLidGeo, bandXGeo, bandZGeo, lidBandXGeo, lidBandZGeo,
        bowLoopGeo, bowKnotGeo, bowTailGeo,
      ]) {
        geometry.dispose()
      }
      hitMaterial.dispose()
      for (const frame of frames) {
        frame.trim.dispose()
        frame.matTrim.dispose()
        frame.back.dispose()
        frame.imageMaterial.dispose()
        frame.playMaterial?.dispose()
        frame.boxMaterial.dispose()
        frame.ribbonMaterial.dispose()
        frame.map.dispose()
      }
    },
  }
}
