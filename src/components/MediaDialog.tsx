import { useEffect, useRef, useState } from 'react'
import type { GalleryItem } from '../types'

export function MediaDialog({ item, onClose }: { item: GalleryItem; onClose: () => void }) {
  const dialogRef = useRef<HTMLDialogElement>(null)
  const videoRef = useRef<HTMLVideoElement>(null)
  const [failed, setFailed] = useState(false)

  useEffect(() => {
    const dialog = dialogRef.current!
    const video = videoRef.current
    dialog.showModal()
    void video?.play().catch(() => { /* Native controls remain available when autoplay is blocked. */ })
    return () => {
      video?.pause()
      dialog.close()
    }
  }, [])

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
        <button type="button" className="close-memory" autoFocus aria-label="Close memory" onClick={onClose}>×</button>
        {failed ? (
          <div className="media-error" role="status">This memory couldn’t load.</div>
        ) : item.type === 'video' ? (
          <video ref={videoRef} className="memory-content" src={item.src} poster={item.poster} autoPlay controls playsInline onError={() => setFailed(true)} />
        ) : (
          <img className="memory-content" src={item.src} alt={item.description} onError={() => setFailed(true)} />
        )}
        <div className="memory-notes">
          <h2 id="memory-title">{item.title}</h2>
          <p id="memory-description">{item.description}</p>
        </div>
      </article>
    </dialog>
  )
}
