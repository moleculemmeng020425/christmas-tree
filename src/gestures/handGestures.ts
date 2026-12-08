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
  heart: '🫶 比心',
  victory: '✌️ 剪刀手',
  thumb_up: '👍 点赞',
  thumb_down: '👎 拇指向下',
}

interface Joint extends ScreenPoint { z: number }
interface Category { categoryName: string; score: number }

function jointDistance(a: Joint, b: Joint, aspect: number) {
  return Math.hypot((a.x - b.x) * aspect, a.y - b.y, (a.z - b.z) * aspect * 0.35)
}

function isTwoHandHeart(first: Joint[], second: Joint[], aspect: number) {
  const palmA = jointDistance(first[0], first[9], aspect)
  const palmB = jointDistance(second[0], second[9], aspect)
  const scale = Math.max(0.04, (palmA + palmB) * 0.5)
  const indexGap = jointDistance(first[8], second[8], aspect)
  const thumbGap = jointDistance(first[4], second[4], aspect)
  const avgIndexY = (first[8].y + second[8].y) * 0.5
  const avgThumbY = (first[4].y + second[4].y) * 0.5
  const wristSpread = jointDistance(first[0], second[0], aspect)
  // Index tips meet on top, thumb tips meet below, wrists stay separated to form the two lobes.
  return indexGap < scale * 1.12
    && thumbGap < scale * 1.15
    && avgIndexY < avgThumbY - scale * 0.1
    && wristSpread > scale * 0.65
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

      if (validHands.length >= 2 && isTwoHandHeart(validHands[0], validHands[1], aspect)) {
        raw = 'heart'
        pinching = false
        const cx = 1 - (validHands[0][9].x + validHands[1][9].x) * 0.5
        const cy = (validHands[0][9].y + validHands[1][9].y) * 0.5
        const smooth = panReady ? 0.25 : 1
        pan.x += (Math.max(0, Math.min(1, cx)) - pan.x) * smooth
        pan.y += (Math.max(0, Math.min(1, cy)) - pan.y) * smooth
        panReady = true
      } else if (validHands.length >= 1) {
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
        const thumbExtended = distance(4, 17) > width * 1.18 && distance(4, 2) > palmLength * 0.36
        const allFourCurled = !idx && !mid && !ring && !pinky
        const name = category && category.score > 0.52 ? category.categoryName : ''

        const thumbUp = name === 'Thumb_Up'
          || (allFourCurled && joints[4].y < joints[2].y - palmLength * 0.28 && distance(4, 5) > palmLength * 0.44)
        const thumbDown = name === 'Thumb_Down'
          || (allFourCurled && joints[4].y > joints[2].y + palmLength * 0.28 && distance(4, 5) > palmLength * 0.44)
        const fist = !thumbUp && !thumbDown
          && (name === 'Closed_Fist' || (allFourCurled && distance(0, 8) < palmLength * 1.17))
        const iLoveYou = name === 'ILoveYou'
          || (thumbExtended && idx && !mid && !ring && pinky)
        const victory = !iLoveYou && (name === 'Victory' || (idx && mid && !ring && !pinky))
        const pointing = !iLoveYou && !victory
          && (name === 'Pointing_Up' || (idx && !mid && !ring && !pinky))

        const pinchRatio = distance(4, 8) / Math.max(0.025, width, palmLength * 0.72)
        if (pinchRatio > 0.41) pinchArmed = true
        pinching = !fist && !thumbUp && !thumbDown && pinchRatio < (pinching ? 0.41 : 0.29)
          && (pointing || stable === 'point' || candidate === 'point' || pinching)

        if (thumbDown) raw = 'thumb_down'
        else if (thumbUp) raw = 'thumb_up'
        else if (fist) raw = 'fist'
        else if (iLoveYou) raw = 'heart'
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
