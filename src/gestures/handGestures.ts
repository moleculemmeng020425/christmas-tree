import type { ScreenPoint } from '../types'

export type HandPose =
  | 'neutral'
  | 'palm'
  | 'fist'
  | 'point'
  | 'pinch'
  | 'heart'
  | 'victory'
  | 'thumb_up'
  | 'thumb_down'

export const poseLabels: Record<HandPose, string> = {
  neutral: '等待手势',
  palm: '🖐️ 张开手掌',
  fist: '✊ 握拳',
  point: '☝️ 单指指向',
  pinch: '🤏 捏合打开',
  heart: '🫰 单手C形比心',
  victory: '✌️ 剪刀手',
  thumb_up: '👍 点赞',
  thumb_down: '👎 拇指向下',
}

interface Joint extends ScreenPoint { z: number }
interface Category { categoryName: string; score: number }

function jointDistance(a: Joint, b: Joint, aspect: number) {
  return Math.hypot((a.x - b.x) * aspect, a.y - b.y, (a.z - b.z) * aspect * 0.35)
}

/**
 * Detects the single-hand C-shape / half-heart gesture:
 * Index finger arches horizontally across the top, thumb reaches horizontally
 * below in the same direction with a clear open C-shaped gap between thumb tip
 * and index tip (distinguished cleanly from tight pinch and vertical pointing).
 */
function isSingleHandCHeart(
  joints: Joint[],
  aspect: number,
  palmLength: number,
  ringExtended: boolean,
  pinkyExtended: boolean,
  midExtended: boolean,
) {
  const dxIndex = (joints[8].x - joints[5].x) * aspect
  const dyIndex = joints[8].y - joints[5].y
  const dxThumb = (joints[4].x - joints[2].x) * aspect
  const dyGap = joints[4].y - joints[8].y // thumb tip sits below index tip
  const tipAlignX = Math.abs(joints[8].x - joints[4].x) * aspect
  const tipGap = jointDistance(joints[4], joints[8], aspect)

  const sameSide = dxIndex * dxThumb > 0
  const horizontalIndex = Math.abs(dxIndex) > palmLength * 0.4 && Math.abs(dxIndex) > Math.abs(dyIndex) * 0.62
  const horizontalThumb = Math.abs(dxThumb) > palmLength * 0.2
  const verticalMouth = dyGap > palmLength * 0.24 && dyGap < palmLength * 1.48
  const cOpening = tipGap > palmLength * 0.34 && tipGap < palmLength * 1.52 && tipAlignX < palmLength * 0.96
  const lowerFingersTucked = (!ringExtended && !pinkyExtended)
    || (midExtended && !pinkyExtended && jointDistance(joints[8], joints[12], aspect) < palmLength * 0.58)

  return sameSide && horizontalIndex && horizontalThumb && verticalMouth && cOpening && lowerFingersTucked
}

export function createHandGestures() {
  let candidate: HandPose = 'neutral'
  let stable: HandPose = 'neutral'
  let since = 0
  let lastPinch = -Infinity
  let pinching = false
  let pinchArmed = true
  let cursorReady = false
  let panReady = false
  const point = { x: 0.5, y: 0.5 }
  const pan = { x: 0.5, y: 0.5 }
  const event = {
    pose: stable as HandPose,
    changed: false,
    open: false,
    point: null as ScreenPoint | null,
    pan: null as ScreenPoint | null,
    handCount: 0,
  }

  return {
    update(
      hands: Joint[][] | undefined,
      categories: (Category | undefined)[] | undefined,
      aspect: number,
      time: number,
    ) {
      let raw: HandPose = 'neutral'
      const validHands = (hands ?? []).filter((hand) => hand && hand.length >= 21)
      event.handCount = validHands.length

      if (validHands.length >= 1) {
        const joints = validHands[0]
        const category = categories?.[0]
        const distance = (a: number, b: number) => jointDistance(joints[a], joints[b], aspect)
        const extended = (base: number) => {
          const tip = base + 3
          return distance(0, tip) > distance(0, base + 1) * 1.12
            && distance(base, tip) > distance(base, base + 2) * 1.16
        }

        const idx = extended(5)
        const mid = extended(9)
        const ring = extended(13)
        const pinky = extended(17)
        const width = distance(5, 17)
        const palmLength = Math.max(0.025, distance(0, 9))
        const allFourCurled = !idx && !mid && !ring && !pinky
        const name = category && category.score > 0.52 ? category.categoryName : ''

        const thumbUp = name === 'Thumb_Up'
          || (allFourCurled && joints[4].y < joints[2].y - palmLength * 0.28 && distance(4, 5) > palmLength * 0.44)
        const thumbDown = name === 'Thumb_Down'
          || (allFourCurled && joints[4].y > joints[2].y + palmLength * 0.28 && distance(4, 5) > palmLength * 0.44)
        const fist = !thumbUp && !thumbDown
          && (name === 'Closed_Fist' || (allFourCurled && distance(0, 8) < palmLength * 1.17))

        const cHeart = !fist && !thumbUp && !thumbDown
          && name !== 'Open_Palm' && name !== 'Victory' && name !== 'Pointing_Up'
          && isSingleHandCHeart(joints, aspect, palmLength, ring, pinky, mid)

        const victory = !cHeart && (name === 'Victory' || (idx && mid && !ring && !pinky))
        const pointing = !cHeart && !victory
          && (name === 'Pointing_Up' || (idx && !mid && !ring && !pinky))

        const pinchRatio = distance(4, 8) / Math.max(0.025, width, palmLength * 0.72)
        if (pinchRatio > 0.41) pinchArmed = true
        pinching = !fist && !thumbUp && !thumbDown && !cHeart && pinchRatio < (pinching ? 0.41 : 0.29)
          && (pointing || stable === 'point' || candidate === 'point' || pinching)

        if (thumbDown) raw = 'thumb_down'
        else if (thumbUp) raw = 'thumb_up'
        else if (fist) raw = 'fist'
        else if (cHeart || name === 'ILoveYou') raw = 'heart'
        else if (pinching) raw = 'pinch'
        else if (victory) raw = 'victory'
        else if (name === 'Open_Palm' || (idx && mid && ring && pinky)) raw = 'palm'
        else if (pointing) raw = 'point'

        if (raw === 'point') {
          const amount = cursorReady ? 0.38 : 1
          point.x += (Math.max(0, Math.min(1, 1 - joints[8].x)) - point.x) * amount
          point.y += (Math.max(0, Math.min(1, joints[8].y)) - point.y) * amount
          cursorReady = true
        }

        if (raw === 'palm' || raw === 'heart' || raw === 'victory') {
          const smooth = panReady ? 0.24 : 1
          pan.x += (Math.max(0, Math.min(1, 1 - joints[9].x)) - pan.x) * smooth
          pan.y += (Math.max(0, Math.min(1, joints[9].y)) - pan.y) * smooth
          panReady = true
        } else {
          panReady = false
        }
      } else {
        pinching = false
        cursorReady = false
        panReady = false
      }

      if (raw !== candidate) {
        candidate = raw
        since = time
      }
      const hold = raw === 'pinch'
        ? 75
        : raw === 'point'
          ? 65
          : (raw === 'heart' || raw === 'victory' || raw === 'thumb_up' || raw === 'thumb_down')
            ? 135
            : 115

      event.changed = candidate !== stable && time - since >= hold
      if (event.changed) stable = candidate
      event.pose = stable
      event.point = cursorReady && (raw === 'point' || raw === 'pinch') ? point : null
      event.pan = panReady ? pan : null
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
