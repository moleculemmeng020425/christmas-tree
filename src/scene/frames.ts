import * as THREE from 'three'
import type { GalleryItem } from '../types'
import { spiralPosition } from './particles'

const levels = [0.072, 0.207, 0.345, 0.51, 0.658, 0.755]
const frameWidth = 1.29
const frameHeight = 0.89

export function createFrames(tree: THREE.Group, gallery: readonly GalleryItem[]) {
  const width = frameWidth + 0.068
  const height = frameHeight + 0.068
  const horizontal = new THREE.BoxGeometry(width, 0.029, 0.065)
  const vertical = new THREE.BoxGeometry(0.029, height, 0.065)
  const backing = new THREE.BoxGeometry(width, height, 0.045)
  const photo = new THREE.PlaneGeometry(frameWidth, frameHeight)
  const target = new THREE.PlaneGeometry(width + 0.21, height + 0.19)
  const hitMaterial = new THREE.MeshBasicMaterial({ visible: false, side: THREE.DoubleSide })
  const textureLoader = new THREE.TextureLoader()
  let disposed = false

  const frames = gallery.map((item, i) => {
    const level = levels[i % levels.length]
    const anchor = spiralPosition(level, new THREE.Vector3())
    anchor.x *= 0.9
    anchor.z += 0.43
    const group = new THREE.Group()
    const tint = new THREE.Color(i % 2 === 0 ? '#ffdfab' : '#ffe6f5')
    const trim = new THREE.MeshBasicMaterial({ color: tint, transparent: true })
    const back = new THREE.MeshBasicMaterial({ color: '#261626', transparent: true })
    const imageMaterial = new THREE.MeshBasicMaterial({ color: '#755165', transparent: true })
    const imageMesh = new THREE.Mesh(photo, imageMaterial)
    imageMesh.position.z = 0.028
    const hit = new THREE.Mesh(target, hitMaterial)
    hit.position.z = 0.055
    hit.userData.frameIndex = i

    const map = textureLoader.load(item.poster, (texture) => {
      if (disposed) return
      const image = texture.image as HTMLImageElement
      const aspect = image.naturalWidth / image.naturalHeight
      const expected = frameWidth / frameHeight
      texture.repeat.set(Math.min(1, expected / aspect), Math.min(1, aspect / expected))
      texture.offset.set((1 - texture.repeat.x) * 0.5, (1 - texture.repeat.y) * 0.5)
      imageMaterial.color.set('white')
      imageMaterial.map = texture
      imageMaterial.needsUpdate = true
    })
    map.colorSpace = THREE.SRGBColorSpace

    group.add(new THREE.Mesh(backing, back), imageMesh, hit)
    for (const side of [-1, 1]) {
      const top = new THREE.Mesh(horizontal, trim)
      const edge = new THREE.Mesh(vertical, trim)
      top.position.y = side * height * 0.5
      edge.position.x = side * width * 0.5
      group.add(top, edge)
    }
    group.visible = false
    tree.add(group)
    return { group, anchor, hit, tint, trim, back, imageMaterial, map, highlight: 0, level }
  })

  return {
    frames,
    targets: frames.map((frame) => frame.hit),
    dispose() {
      disposed = true
      for (const geometry of [horizontal, vertical, backing, photo, target]) geometry.dispose()
      hitMaterial.dispose()
      for (const frame of frames) {
        frame.trim.dispose()
        frame.back.dispose()
        frame.imageMaterial.dispose()
        frame.map.dispose()
      }
    },
  }
}
