import type { ScreenPoint } from '../types'

export type HandPose = 'neutral' | 'palm' | 'fist' | 'point' | 'pinch'

interface Joint extends ScreenPoint { z: number }
interface Category { categoryName: string; score: number }

export function createHandGestures() {
  let candidate: HandPose = 'neutral'
  let stable: HandPose = 'neutral'
  let since = 0
  let lastPinch = -Infinity
  let pinching = false
  let pinchArmed = true
  let cursorReady = false
  const point = { x: 0.5, y: 0.5 }
  const event = { pose: stable as HandPose, changed: false, open: false, point: null as ScreenPoint | null }

  return {
    update(joints: Joint[] | undefined, category: Category | undefined, aspect: number, time: number) {
      let raw: HandPose = 'neutral'
      if (joints && joints.length >= 21) {
        // MediaPipe x and y are normalized against different image dimensions.
        const distance = (a: number, b: number) => Math.hypot(
          (joints[a].x - joints[b].x) * aspect,
          joints[a].y - joints[b].y,
          (joints[a].z - joints[b].z) * aspect * 0.35,
        )
        const extended = (base: number) => {
          const tip = base + 3
          return distance(0, tip) > distance(0, base + 1) * 1.12
            && distance(base, tip) > distance(base, base + 2) * 1.16
        }
        const name = category && category.score > 0.52 ? category.categoryName : ''
        const pointing = name === 'Pointing_Up' || (extended(5) && !extended(9) && !extended(13) && !extended(17))
        const width = distance(5, 17)
        const palmLength = distance(0, 9)
        const pinchRatio = distance(4, 8) / Math.max(0.025, width, palmLength * 0.72)
        const fist = name === 'Closed_Fist' || (![5, 9, 13, 17].some(extended) && distance(0, 8) < palmLength * 1.17)
        if (pinchRatio > 0.41) pinchArmed = true
        pinching = !fist && pinchRatio < (pinching ? 0.41 : 0.29)
          && (pointing || stable === 'point' || candidate === 'point' || pinching)

        if (fist) raw = 'fist'
        else if (pinching) raw = 'pinch'
        else if (name === 'Open_Palm' || [5, 9, 13, 17].every(extended)) raw = 'palm'
        else if (pointing) raw = 'point'

        if (raw === 'point') {
          const amount = cursorReady ? 0.38 : 1
          point.x += (Math.max(0, Math.min(1, 1 - joints[8].x)) - point.x) * amount
          point.y += (Math.max(0, Math.min(1, joints[8].y)) - point.y) * amount
          cursorReady = true
        }
      } else {
        pinching = false
        cursorReady = false
      }

      if (raw !== candidate) {
        candidate = raw
        since = time
      }
      const hold = raw === 'pinch' ? 75 : raw === 'point' ? 65 : 115
      event.changed = candidate !== stable && time - since >= hold
      if (event.changed) stable = candidate
      event.pose = stable
      event.point = cursorReady && (raw === 'point' || raw === 'pinch') ? point : null
      event.open = event.changed && stable === 'pinch' && pinchArmed && time - lastPinch > 800
      if (event.open) {
        pinchArmed = false
        lastPinch = time
      }
      return event
    },
  }
}

export type HandEvent = ReturnType<ReturnType<typeof createHandGestures>['update']>
