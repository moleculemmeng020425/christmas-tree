import { useCallback, useEffect, useRef, useState } from 'react'
import type { MouseEvent } from 'react'
import { GestureCamera } from './components/GestureCamera'
import { MediaDialog } from './components/MediaDialog'
import { gallery } from './data/gallery'
import type { HandEvent, HandPose } from './gestures/handGestures'
import { createTreeScene } from './scene/createTreeScene'
import type { TreeScene } from './scene/createTreeScene'
import { colorThemeConfig } from './scene/particles'
import type { ColorTheme, ScreenPoint, TreeMode } from './types'
import './App.css'

type SelectionSource = 'hand' | 'pointer' | 'gallery'

const themeOrder: ColorTheme[] = ['rose', 'gold', 'aurora', 'crimson']

const modeMessages: Record<TreeMode, string> = {
  gathered: '✦ 圣诞树已聚合 · 点击或指捏圣诞礼物盒开启回忆',
  scattered: '✧ 星云已散开 · 圣诞礼物盒已展开为回忆相框',
  heart: '♥ 璀璨爱心形态 · 比心手势已触发',
  star: '★ 圣诞许愿星形态 · 剪刀手势已触发',
}

export default function App() {
  const stageRef = useRef<HTMLDivElement>(null)
  const labelRef = useRef<HTMLDivElement>(null)
  const aimRef = useRef<HTMLDivElement>(null)
  const sceneRef = useRef<TreeScene | null>(null)
  const selection = useRef<{ index: number | null; source: SelectionSource }>({ index: null, source: 'pointer' })
  const recentPoint = useRef({ index: -1, time: -Infinity })
  const openRef = useRef<number | null>(null)
  const openedAtRef = useRef<number>(-Infinity)
  const openTimer = useRef(0)
  const toastTimer = useRef(0)
  const modeRef = useRef<TreeMode>('gathered')
  const themeRef = useRef<ColorTheme>('rose')
  const poseRef = useRef<HandPose>('neutral')

  const [mode, setMode] = useState<TreeMode>('gathered')
  const [theme, setTheme] = useState<ColorTheme>('rose')
  const [activePose, setActivePose] = useState<HandPose>('neutral')
  const [toast, setToast] = useState('')
  const [opening, setOpening] = useState(false)
  const [open, setOpen] = useState<number | null>(null)
  const [active, setActive] = useState<number | null>(null)
  const [unavailable, setUnavailable] = useState(false)
  const [togglePlaySignal, setTogglePlaySignal] = useState(0)

  const showToast = useCallback((message: string) => {
    window.clearTimeout(toastTimer.current)
    setToast(message)
    toastTimer.current = window.setTimeout(() => setToast(''), 2600)
  }, [])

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
      window.clearTimeout(toastTimer.current)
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
    sceneRef.current?.setHandOrbit(null)
    select(null, 'hand')
  }, [select])

  const changeMode = useCallback((next: TreeMode, announce = true) => {
    if (modeRef.current === next) return
    modeRef.current = next
    setMode(next)
    sceneRef.current?.setMode(next)
    clearHand()
    select(null, selection.current.source)
    if (announce) showToast(modeMessages[next])
  }, [clearHand, select, showToast])

  const triggerWish = useCallback(() => {
    const nextTheme = themeOrder[(themeOrder.indexOf(themeRef.current) + 1) % themeOrder.length]
    themeRef.current = nextTheme
    setTheme(nextTheme)
    sceneRef.current?.setTheme(nextTheme)
    sceneRef.current?.triggerBurst()
    showToast(`✨ 星光烟花绽放 · 配色切换为「${colorThemeConfig[nextTheme].label}」`)
  }, [showToast])

  const openMemory = useCallback((index: number) => {
    if (openRef.current !== null) return
    openRef.current = index
    openedAtRef.current = performance.now()
    clearHand()
    select(null, selection.current.source)
    sceneRef.current?.feature(index)
    setOpening(true)
    const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches
    openTimer.current = window.setTimeout(() => setOpen(index), sceneRef.current && !reduced ? 470 : 0)
  }, [clearHand, select])

  const closeMemory = useCallback((byGesture = false) => {
    if (openRef.current === null) return
    window.clearTimeout(openTimer.current)
    openRef.current = null
    sceneRef.current?.feature(null)
    setOpen(null)
    setOpening(false)
    if (byGesture) showToast('已通过手势关闭回忆')
  }, [showToast])

  const stepMemory = useCallback((delta: number) => {
    if (openRef.current === null) return
    const next = (openRef.current + delta + gallery.length) % gallery.length
    openRef.current = next
    setOpen(next)
    sceneRef.current?.feature(next)
  }, [])

  const onHand = useCallback((event: HandEvent | null) => {
    const aim = aimRef.current
    const nextPose: HandPose = event ? event.pose : 'neutral'
    if (poseRef.current !== nextPose) {
      poseRef.current = nextPose
      setActivePose(nextPose)
    }

    if (!event) {
      clearHand()
      return
    }

    const now = performance.now()

    // Dedicated gesture controls while a photo or video modal is open
    if (openRef.current !== null) {
      sceneRef.current?.setHandOrbit(null)
      if (aim) aim.hidden = true
      if (now - openedAtRef.current < 550) return
      if (event.changed && (event.pose === 'fist' || event.pose === 'thumb_down')) {
        closeMemory(true)
        clearHand()
        return
      }
      if (event.changed && event.pose === 'thumb_up') {
        stepMemory(1)
        showToast('👍 已切换下一张回忆')
        return
      }
      if (event.changed && event.pose === 'victory') {
        const currentItem = gallery[openRef.current]
        if (currentItem.type === 'video') {
          setTogglePlaySignal((n) => n + 1)
          showToast('✌️ 切换视频播放 / 暂停')
        } else {
          stepMemory(1)
          showToast('✌️ 已切换下一张回忆')
        }
      }
      return
    }

    // Scene-level gesture commands
    if (event.changed) {
      if (event.pose === 'fist') {
        changeMode('gathered')
        return
      }
      if (event.pose === 'palm') {
        changeMode('scattered')
      } else if (event.pose === 'heart') {
        changeMode('heart')
        return
      } else if (event.pose === 'victory') {
        changeMode('star')
        return
      } else if (event.pose === 'thumb_up') {
        triggerWish()
        return
      }
    }

    sceneRef.current?.setHandOrbit(event.pan)

    const point = event.point
    if (event.open && recentPoint.current.index >= 0 && now - recentPoint.current.time < 650) {
      openMemory(recentPoint.current.index)
      return
    }
    if (!point || (event.pose !== 'point' && event.pose !== 'pinch')) {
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
    } else if (now - recentPoint.current.time > 170) {
      select(null, 'hand')
    }
  }, [changeMode, clearHand, closeMemory, openMemory, select, showToast, stepMemory, triggerWish])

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
        {unavailable && <p className="scene-error" role="status">WebGL 暂不可用，您仍可点击下方回忆缩略图查看内容。</p>}
      </div>

      <header className="greeting">
        <span className="greeting-star" aria-hidden="true">✧</span>
        <h1>Merry <em>Christmas</em></h1>
        <p>May your nights be bright<br className="desktop-break" /> and your memories warm.</p>
      </header>

      {toast && (
        <div className="gesture-toast" role="status" aria-live="polite">
          {toast}
        </div>
      )}

      <GestureCamera onHand={onHand} activePose={activePose} />

      <footer className="lower-ui">
        <section className="gestures" aria-label="手势控制">
          <button
            type="button"
            className="gesture-key"
            onClick={() => changeMode('gathered')}
            aria-label="聚合成圣诞树礼物盒"
            aria-pressed={mode === 'gathered'}
            disabled={unavailable}
          >
            <span className="gesture-symbol" aria-hidden="true">✊</span>
            <span>
              <span className="gesture-name">握拳</span>
              <span className="gesture-action">圣诞树 / 关闭</span>
            </span>
          </button>

          <button
            type="button"
            className="gesture-key"
            onClick={() => changeMode('scattered')}
            aria-label="散开星云并展开相框"
            aria-pressed={mode === 'scattered'}
            disabled={unavailable}
          >
            <span className="gesture-symbol" aria-hidden="true">🖐️</span>
            <span>
              <span className="gesture-name">张开手掌</span>
              <span className="gesture-action">散开相框</span>
            </span>
          </button>

          <button
            type="button"
            className="gesture-key"
            onClick={() => changeMode('heart')}
            aria-label="变身璀璨爱心"
            aria-pressed={mode === 'heart'}
            disabled={unavailable}
          >
            <span className="gesture-symbol heart-symbol" aria-hidden="true">♥</span>
            <span>
              <span className="gesture-name">比心 🤟🫶</span>
              <span className="gesture-action">变身爱心</span>
            </span>
          </button>

          <button
            type="button"
            className="gesture-key"
            onClick={() => changeMode('star')}
            aria-label="变身圣诞许愿星"
            aria-pressed={mode === 'star'}
            disabled={unavailable}
          >
            <span className="gesture-symbol" aria-hidden="true">✌️</span>
            <span>
              <span className="gesture-name">剪刀手</span>
              <span className="gesture-action">许愿星</span>
            </span>
          </button>

          <button
            type="button"
            className="gesture-key"
            onClick={triggerWish}
            aria-label="星光烟花与切换配色"
            disabled={unavailable}
          >
            <span className="gesture-symbol" aria-hidden="true">👍</span>
            <span>
              <span className="gesture-name">点赞</span>
              <span className="gesture-action">{colorThemeConfig[theme].label}</span>
            </span>
          </button>

          <div className="gesture-key gesture-key--hint">
            <span className="gesture-symbol" aria-hidden="true">☝️</span>
            <span>
              <span className="gesture-name">指向 + 捏合</span>
              <span className="gesture-action">开启礼物/相框</span>
            </span>
          </div>

          <div className="gesture-key gesture-key--hint">
            <span className="gesture-symbol" aria-hidden="true">👎</span>
            <span>
              <span className="gesture-name">拇指向下 / 握拳</span>
              <span className="gesture-action">关闭图片视频</span>
            </span>
          </div>
        </section>

        <nav className="memory-index" aria-label="回忆列表">
          <span className="memory-caption" aria-hidden="true">Memories</span>
          <div className="memory-list">
            {gallery.map((item, index) => (
              <button
                key={item.id}
                className={`memory-thumb${active === index ? ' is-selected' : ''}`}
                type="button"
                aria-label={`打开 ${item.title}${item.type === 'video' ? ' 视频' : ' 图片'}`}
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

      {open !== null && (
        <MediaDialog
          item={gallery[open]}
          index={open}
          total={gallery.length}
          activePose={activePose}
          togglePlaySignal={togglePlaySignal}
          onClose={() => closeMemory(false)}
          onPrev={() => stepMemory(-1)}
          onNext={() => stepMemory(1)}
        />
      )}
    </main>
  )
}
