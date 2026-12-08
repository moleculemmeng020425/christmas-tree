import { useEffect, useRef, useState } from 'react'
import { poseLabels } from '../gestures/handGestures'
import type { HandPose } from '../gestures/handGestures'
import type { GalleryItem } from '../types'

interface MediaDialogProps {
  item: GalleryItem
  index: number
  total: number
  activePose: HandPose
  togglePlaySignal: number
  onClose: () => void
  onPrev: () => void
  onNext: () => void
}

export function MediaDialog({
  item,
  index,
  total,
  activePose,
  togglePlaySignal,
  onClose,
  onPrev,
  onNext,
}: MediaDialogProps) {
  const dialogRef = useRef<HTMLDialogElement>(null)
  const videoRef = useRef<HTMLVideoElement>(null)
  const [failed, setFailed] = useState(false)
  const lastSignalRef = useRef(togglePlaySignal)

  useEffect(() => {
    const dialog = dialogRef.current!
    if (!dialog.open) dialog.showModal()
    const video = videoRef.current
    void video?.play().catch(() => { /* Native controls remain available when autoplay is blocked. */ })
    return () => {
      video?.pause()
      if (dialog.open) dialog.close()
    }
  }, [item.id])

  useEffect(() => {
    setFailed(false)
  }, [item.id])

  useEffect(() => {
    if (togglePlaySignal === lastSignalRef.current) return
    lastSignalRef.current = togglePlaySignal
    const video = videoRef.current
    if (!video) return
    if (video.paused) void video.play().catch(() => {})
    else video.pause()
  }, [togglePlaySignal])

  useEffect(() => {
    function onKeyDown(event: KeyboardEvent) {
      if (event.key === 'ArrowRight') onNext()
      else if (event.key === 'ArrowLeft') onPrev()
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [onNext, onPrev])

  return (
    <dialog
      className="media-dialog"
      ref={dialogRef}
      aria-labelledby="memory-title"
      aria-describedby="memory-description"
      onCancel={(event) => { event.preventDefault(); onClose() }}
      onClick={(event) => { if (event.target === event.currentTarget) onClose() }}
    >
      <article className="media-card">
        <button type="button" className="close-memory" autoFocus aria-label="关闭回忆" onClick={onClose}>×</button>
        {total > 1 && (
          <>
            <button type="button" className="media-nav media-nav--prev" aria-label="上一张回忆" onClick={onPrev}>‹</button>
            <button type="button" className="media-nav media-nav--next" aria-label="下一张回忆" onClick={onNext}>›</button>
          </>
        )}
        {failed ? (
          <div className="media-error" role="status">这段回忆暂时无法加载。</div>
        ) : item.type === 'video' ? (
          <video
            key={item.src}
            ref={videoRef}
            className="memory-content"
            src={item.src}
            poster={item.poster}
            autoPlay
            controls
            playsInline
            onError={() => setFailed(true)}
          />
        ) : (
          <img
            key={item.src}
            className="memory-content"
            src={item.src}
            alt={item.description}
            onError={() => setFailed(true)}
          />
        )}
        <div className="memory-notes">
          <div className="memory-header-row">
            <div>
              <h2 id="memory-title">{item.title}</h2>
              <p id="memory-description">{item.description}</p>
            </div>
            <span className="memory-counter" aria-label={`第 ${index + 1} 张，共 ${total} 张`}>
              {index + 1} / {total}
            </span>
          </div>
          <div className="dialog-gesture-bar" aria-label="手势关闭与控制提示">
            <span className="dialog-gesture-hint">
              <strong>✊ 握拳</strong> 或 <strong>👎 拇指向下</strong> 关闭
              <span className="hint-sep" aria-hidden="true">·</span>
              <strong>👍 点赞</strong> 下一张
              {item.type === 'video' && (
                <>
                  <span className="hint-sep" aria-hidden="true">·</span>
                  <strong>✌️ 剪刀手</strong> 播放/暂停
                </>
              )}
            </span>
            {activePose !== 'neutral' && (
              <span className="dialog-live-pose">{poseLabels[activePose]}</span>
            )}
          </div>
        </div>
      </article>
    </dialog>
  )
}
