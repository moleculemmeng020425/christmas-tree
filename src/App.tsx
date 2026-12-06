import { useCallback, useEffect, useRef, useState } from 'react'
import type { MouseEvent } from 'react'
import { GestureCamera } from './components/GestureCamera'
import { MediaDialog } from './components/MediaDialog'
import { gallery } from './data/gallery'
import type { HandEvent } from './gestures/handGestures'
import { createTreeScene } from './scene/createTreeScene'
import type { TreeScene } from './scene/createTreeScene'
import type { ScreenPoint, TreeMode } from './types'
import './App.css'

type SelectionSource = 'hand' | 'pointer' | 'gallery'

export default function App() {
  const stageRef = useRef<HTMLDivElement>(null)
  const labelRef = useRef<HTMLDivElement>(null)
  const aimRef = useRef<HTMLDivElement>(null)
  const sceneRef = useRef<TreeScene | null>(null)
  const selection = useRef<{ index: number | null; source: SelectionSource }>({ index: null, source: 'pointer' })
  const recentPoint = useRef({ index: -1, time: -Infinity })
  const openRef = useRef<number | null>(null)
  const openTimer = useRef(0)
  const modeRef = useRef<TreeMode>('gathered')
  const [mode, setMode] = useState<TreeMode>('gathered')
  const [opening, setOpening] = useState(false)
  const [open, setOpen] = useState<number | null>(null)
  const [active, setActive] = useState<number | null>(null)
  const [unavailable, setUnavailable] = useState(false)

  useEffect(() => {
    let scene: TreeScene
    try {
      scene = createTreeScene(stageRef.current!, gallery, labelRef.current!, () => setUnavailable(true))
      sceneRef.current = scene
    } catch (error) {
      console.error('Unable to start the WebGL scene', error)
      queueMicrotask(() => setUnavailable(true))
      return
    }
    return () => {
      window.clearTimeout(openTimer.current)
      sceneRef.current = null
      scene.dispose()
    }
  }, [])

  const select = useCallback((index: number | null, source: SelectionSource) => {
    if (index === null && selection.current.source !== source) return
    const previous = selection.current.index
    selection.current = { index, source }
    if (previous === index) return
    sceneRef.current?.select(index)
    setActive(index)
  }, [])

  const clearHand = useCallback(() => {
    const aim = aimRef.current
    if (aim) aim.hidden = true
    recentPoint.current.index = -1
    select(null, 'hand')
  }, [select])

  const changeMode = useCallback((next: TreeMode) => {
    if (modeRef.current === next) return
    modeRef.current = next
    setMode(next)
    sceneRef.current?.setMode(next)
    clearHand()
    select(null, selection.current.source)
  }, [clearHand, select])

  const openMemory = useCallback((index: number) => {
    if (openRef.current !== null) return
    openRef.current = index
    clearHand()
    select(null, selection.current.source)
    sceneRef.current?.feature(index)
    setOpening(true)
    const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches
    openTimer.current = window.setTimeout(() => setOpen(index), sceneRef.current && !reduced ? 470 : 0)
  }, [clearHand, select])

  const closeMemory = useCallback(() => {
    if (openRef.current === null) return
    window.clearTimeout(openTimer.current)
    openRef.current = null
    sceneRef.current?.feature(null)
    setOpen(null)
    setOpening(false)
  }, [])

  const onHand = useCallback((event: HandEvent | null) => {
    const aim = aimRef.current
    if (!event) {
      clearHand()
      return
    }
    if (event.changed && event.pose === 'fist') {
      closeMemory()
      changeMode('gathered')
      clearHand()
      return
    }
    if (openRef.current !== null) return
    if (event.changed && event.pose === 'palm') changeMode('scattered')
    const now = performance.now()
    const point = event.point

    if (event.open && recentPoint.current.index >= 0 && now - recentPoint.current.time < 600) {
      openMemory(recentPoint.current.index)
      return
    }
    if (!point || (event.pose !== 'point' && event.pose !== 'pinch') || modeRef.current === 'scattered') {
      if (aim) aim.hidden = true
      if (now - recentPoint.current.time > 240) select(null, 'hand')
      return
    }
    if (aim) {
      aim.hidden = false
      aim.style.setProperty('--aim-x', `${point.x * 100}%`)
      aim.style.setProperty('--aim-y', `${point.y * 100}%`)
    }
    if (event.pose !== 'point') return
    const hit = sceneRef.current?.hit(point) ?? null
    if (hit !== null) {
      recentPoint.current.index = hit
      recentPoint.current.time = now
      select(hit, 'hand')
    } else if (now - recentPoint.current.time > 170) select(null, 'hand')
  }, [changeMode, clearHand, closeMemory, openMemory, select])

  function screenPoint(event: MouseEvent<HTMLDivElement>): ScreenPoint {
    const rect = event.currentTarget.getBoundingClientRect()
    return { x: (event.clientX - rect.left) / rect.width, y: (event.clientY - rect.top) / rect.height }
  }

  return (
    <main className={`experience${opening ? ' is-opening' : ''}`}>
      <div
        className={`stage${active !== null ? ' has-selection' : ''}`}
        ref={stageRef}
        onPointerMove={(event) => {
          if (event.pointerType === 'touch' || openRef.current !== null) return
          clearHand()
          select(sceneRef.current?.hit(screenPoint(event)) ?? null, 'pointer')
        }}
        onPointerLeave={() => select(null, 'pointer')}
        onClick={(event) => {
          const picked = sceneRef.current?.hit(screenPoint(event))
          if (picked !== null && picked !== undefined) openMemory(picked)
        }}
      >
        <div className="frame-label" ref={labelRef} hidden />
        <div className="hand-cursor" ref={aimRef} hidden />
        {unavailable && <p className="scene-error" role="status">WebGL is unavailable. You can still open the memories below.</p>}
      </div>

      <header className="greeting">
        <span className="greeting-star" aria-hidden="true">✧</span>
        <h1>Merry <em>Christmas</em></h1>
        <p>May your nights be bright<br className="desktop-break" /> and your memories warm.</p>
      </header>

      <GestureCamera onHand={onHand} />

      <footer className="lower-ui">
        <section className="gestures" aria-label="Gesture controls">
          <button type="button" className="gesture-key" onClick={() => changeMode('scattered')} aria-label="Scatter particles" aria-pressed={mode === 'scattered'} disabled={unavailable}>
            <span className="gesture-symbol scatter-symbol" aria-hidden="true">✧</span>
            <span><span className="gesture-name">Open Palm</span><span className="gesture-action">Scatter</span></span>
          </button>
          <button type="button" className="gesture-key" onClick={() => changeMode('gathered')} aria-label="Gather particles" aria-pressed={mode === 'gathered'} disabled={unavailable}>
            <span className="gesture-symbol gather-symbol" aria-hidden="true">✦</span>
            <span><span className="gesture-name">Fist</span><span className="gesture-action">Gather</span></span>
          </button>
          <div className="gesture-key">
            <span className="gesture-symbol point-symbol" aria-hidden="true" />
            <span><span className="gesture-name">Point</span><span className="gesture-action">Select</span></span>
          </div>
          <div className="gesture-key">
            <span className="gesture-symbol pinch-symbol" aria-hidden="true" />
            <span><span className="gesture-name">Pinch</span><span className="gesture-action">Open Memory</span></span>
          </div>
        </section>

        <nav className="memory-index" aria-label="Memories">
          <span className="memory-caption" aria-hidden="true">Memories</span>
          <div className="memory-list">
            {gallery.map((item, index) => (
              <button
                key={item.id}
                className={`memory-thumb${active === index ? ' is-selected' : ''}`}
                type="button"
                aria-label={`Open ${item.title}${item.type === 'video' ? ' video' : ' image'}`}
                title={item.title}
                onClick={() => openMemory(index)}
                onFocus={() => { if (openRef.current === null) select(index, 'gallery') }}
                onBlur={() => select(null, 'gallery')}
                onPointerEnter={(event) => { if (event.pointerType !== 'touch' && openRef.current === null) select(index, 'gallery') }}
                onPointerLeave={() => select(null, 'gallery')}
              >
                <img src={item.poster} alt="" />
                {item.type === 'video' && <span className="thumb-play" aria-hidden="true" />}
              </button>
            ))}
          </div>
        </nav>
      </footer>

      {open !== null && <MediaDialog key={gallery[open].id} item={gallery[open]} onClose={closeMemory} />}
    </main>
  )
}
