import { useEffect, useRef, useState } from 'react'
import type { GestureRecognizer } from '@mediapipe/tasks-vision'
import visionLoader from '../../node_modules/@mediapipe/tasks-vision/wasm/vision_wasm_internal.js?url'
import visionWasm from '../../node_modules/@mediapipe/tasks-vision/wasm/vision_wasm_internal.wasm?url'
import scalarLoader from '../../node_modules/@mediapipe/tasks-vision/wasm/vision_wasm_nosimd_internal.js?url'
import scalarWasm from '../../node_modules/@mediapipe/tasks-vision/wasm/vision_wasm_nosimd_internal.wasm?url'
import { createHandGestures, poseLabels } from '../gestures/handGestures'
import type { HandEvent, HandPose } from '../gestures/handGestures'
import type { CameraStatus } from '../types'

const modelUrl = 'https://storage.googleapis.com/mediapipe-models/gesture_recognizer/gesture_recognizer/float16/1/gesture_recognizer.task'

const statusText: Record<CameraStatus, string> = {
  initializing: '手势摄像头初始化中',
  active: '手势识别已开启',
  error: '摄像头未就绪',
}

function cameraError(error: unknown) {
  if (error instanceof DOMException) {
    if (error.name === 'NotAllowedError') return '请在浏览器设置中允许摄像头权限后重试。'
    if (error.name === 'NotFoundError') return '未检测到摄像头，您仍可用鼠标或触屏互动。'
    if (error.name === 'NotReadableError') return '摄像头被其他应用占用，关闭后可重试。'
  }
  return error instanceof Error ? error.message : '手势识别启动失败，请使用底部按钮交互。'
}

export function GestureCamera({
  onHand,
  activePose = 'neutral',
}: {
  onHand: (event: HandEvent | null) => void
  activePose?: HandPose
}) {
  const videoRef = useRef<HTMLVideoElement>(null)
  const [status, setStatus] = useState<CameraStatus>('initializing')
  const [detail, setDetail] = useState('')
  const [preview, setPreview] = useState(false)
  const [attempt, setAttempt] = useState(0)

  useEffect(() => {
    const video = videoRef.current!
    const abort = new AbortController()
    const gesture = createHandGestures()
    let recognizer: GestureRecognizer | undefined
    let stream: MediaStream | undefined
    let request = 0
    let lastFrameTime = -1
    let lastInference = -Infinity
    let running = false

    function release() {
      cancelAnimationFrame(request)
      stream?.getTracks().forEach((track) => {
        track.removeEventListener('ended', ended)
        track.stop()
      })
      video.pause()
      video.srcObject = null
      recognizer?.close()
      recognizer = undefined
    }

    function fail(error: unknown) {
      release()
      abort.abort()
      onHand(null)
      setDetail(cameraError(error))
      setStatus('error')
    }

    function ended() {
      fail(new Error('Camera disconnected. Reconnect it and retry.'))
    }

    function predict(now: number) {
      if (!recognizer || abort.signal.aborted) return
      if (video.readyState >= HTMLMediaElement.HAVE_CURRENT_DATA && video.videoWidth > 0
        && video.currentTime !== lastFrameTime && now - lastInference >= 41) {
        lastFrameTime = video.currentTime
        lastInference = now
        try {
          const result = recognizer.recognizeForVideo(video, now)
          if (!running) {
            running = true
            setStatus('active')
          }
          onHand(gesture.update(
            result.landmarks,
            result.gestures.map((list) => list?.[0]),
            video.videoWidth / video.videoHeight,
            now,
          ))
        } catch (error) {
          fail(error)
          return
        }
      }
      request = requestAnimationFrame(predict)
    }

    async function start() {
      try {
        if (!navigator.mediaDevices?.getUserMedia) {
          throw new Error('Camera access requires HTTPS or localhost. Mouse and touch controls are available.')
        }
        const camera = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: 'user', width: { ideal: 640 }, height: { ideal: 480 } },
          audio: false,
        })
        if (abort.signal.aborted) {
          camera.getTracks().forEach((track) => track.stop())
          return
        }
        stream = camera
        stream.getVideoTracks().forEach((track) => track.addEventListener('ended', ended))
        video.srcObject = stream
        await video.play()

        const [{ GestureRecognizer, FilesetResolver }, response] = await Promise.all([
          import('@mediapipe/tasks-vision'),
          fetch(modelUrl, { signal: abort.signal }),
        ])
        if (!response.ok) throw new Error('The hand tracking model could not load. Check your connection and retry.')
        const modelAssetBuffer = new Uint8Array(await response.arrayBuffer())
        const simd = await FilesetResolver.isSimdSupported()
        if (abort.signal.aborted) return
        recognizer = await GestureRecognizer.createFromOptions({
          wasmLoaderPath: simd ? visionLoader : scalarLoader,
          wasmBinaryPath: simd ? visionWasm : scalarWasm,
        }, {
          baseOptions: { modelAssetBuffer, delegate: 'CPU' },
          runningMode: 'VIDEO',
          numHands: 2,
          minHandDetectionConfidence: 0.5,
          minHandPresenceConfidence: 0.5,
          minTrackingConfidence: 0.55,
        })
        if (abort.signal.aborted) recognizer.close()
        else request = requestAnimationFrame(predict)
      } catch (error) {
        if (!abort.signal.aborted) fail(error)
      }
    }

    queueMicrotask(() => { if (!abort.signal.aborted) void start() })
    return () => {
      abort.abort()
      release()
      onHand(null)
    }
  }, [attempt, onHand])

  return (
    <aside className="camera-ui" aria-label="Hand tracking camera">
      {status === 'active' && activePose !== 'neutral' && (
        <span className="live-pose-pill" aria-live="polite">{poseLabels[activePose]}</span>
      )}
      <div className={`camera-status camera-status--${status}`} role="status">
        <span className="camera-dot" />{statusText[status]}
      </div>
      <button
        className="camera-button"
        type="button"
        aria-pressed={preview && status === 'active'}
        aria-label={status === 'error' ? 'Retry camera' : 'Toggle camera preview'}
        disabled={status === 'initializing'}
        onClick={() => {
          if (status === 'error') {
            setStatus('initializing')
            setDetail('')
            setAttempt(attempt + 1)
          } else setPreview(!preview)
        }}
      >
        <span className={status === 'error' ? 'retry-symbol' : 'camera-symbol'} aria-hidden="true" />
      </button>
      <video
        className={`camera-preview${preview && status === 'active' ? ' is-visible' : ''}`}
        ref={videoRef}
        playsInline
        muted
        aria-hidden="true"
      />
      {detail && <p className="camera-error">{detail}</p>}
    </aside>
  )
}
