import { useEffect, useRef, useState } from 'react'
import type { GestureRecognizer } from '@mediapipe/tasks-vision'
import visionLoader from '../../node_modules/@mediapipe/tasks-vision/wasm/vision_wasm_internal.js?url'
import visionWasm from '../../node_modules/@mediapipe/tasks-vision/wasm/vision_wasm_internal.wasm?url'
import scalarLoader from '../../node_modules/@mediapipe/tasks-vision/wasm/vision_wasm_nosimd_internal.js?url'
import scalarWasm from '../../node_modules/@mediapipe/tasks-vision/wasm/vision_wasm_nosimd_internal.wasm?url'
import { createHandGestures } from '../gestures/handGestures'
import type { HandEvent } from '../gestures/handGestures'
import type { CameraStatus } from '../types'

const modelUrl = 'https://storage.googleapis.com/mediapipe-models/gesture_recognizer/gesture_recognizer/float16/1/gesture_recognizer.task'

const statusText: Record<CameraStatus, string> = {
  initializing: 'Camera Initializing',
  active: 'Camera Active',
  error: 'Camera Error',
}

function cameraError(error: unknown) {
  if (error instanceof DOMException) {
    if (error.name === 'NotAllowedError') return 'Allow camera access in site settings, then retry.'
    if (error.name === 'NotFoundError') return 'No camera found. You can still interact with the tree by mouse or touch.'
    if (error.name === 'NotReadableError') return 'The camera is unavailable. Close other apps using it, then retry.'
  }
  return error instanceof Error ? error.message : 'Hand tracking could not start.'
}

export function GestureCamera({ onHand }: { onHand: (event: HandEvent | null) => void }) {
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
          onHand(gesture.update(result.landmarks[0], result.gestures[0]?.[0], video.videoWidth / video.videoHeight, now))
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
          numHands: 1,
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
