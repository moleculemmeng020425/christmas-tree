import { useMemo } from 'react'
import { colorThemeConfig } from '../scene/particles'
import type { ColorTheme, TreeMode } from '../types'

interface AmbientCodeProps {
  mode: TreeMode
  theme: ColorTheme
  burstCount: number
  openTitle: string | null
}

interface CodeSegment {
  text: string
  tone?: 'comment' | 'kw' | 'fn' | 'str' | 'num' | 'plain'
}

interface CodeLine {
  num: string
  segments: CodeSegment[]
}

const modeCall: Record<TreeMode, { fn: string; arg: string; detail: string }> = {
  gathered: { fn: 'morph', arg: "'christmas_tree'", detail: 'gifts: 4' },
  scattered: { fn: 'unwrap', arg: "'photo_frames'", detail: 'arc: 4' },
  heart: { fn: 'morph', arg: "'3d_heart'", detail: 'pulse: 72' },
  star: { fn: 'morph', arg: "'wishing_star'", detail: 'rings: 2' },
}

export function AmbientCode({ mode, theme, burstCount, openTitle }: AmbientCodeProps) {
  const lines = useMemo<CodeLine[]>(() => {
    const call = modeCall[mode]
    const themeName = colorThemeConfig[theme].label
    const memoryLine: CodeSegment[] = openTitle
      ? [
          { text: 'memory.', tone: 'plain' },
          { text: 'inspect', tone: 'fn' },
          { text: '(', tone: 'plain' },
          { text: `'${openTitle}'`, tone: 'str' },
          { text: ')', tone: 'plain' },
        ]
      : [
          { text: 'gifts.', tone: 'plain' },
          { text: 'mount', tone: 'fn' },
          { text: '(', tone: 'plain' },
          { text: '4', tone: 'num' },
          { text: ', { ', tone: 'plain' },
          { text: 'ribbon', tone: 'plain' },
          { text: ': ', tone: 'plain' },
          { text: "'gold'", tone: 'str' },
          { text: ' })', tone: 'plain' },
        ]

    return [
      { num: '01', segments: [{ text: '// winter_memories.tsx · stardust engine', tone: 'comment' }] },
      {
        num: '02',
        segments: [
          { text: 'import ', tone: 'kw' },
          { text: '{ createField, bloom } ', tone: 'plain' },
          { text: 'from ', tone: 'kw' },
          { text: "'./scene'", tone: 'str' },
        ],
      },
      {
        num: '03',
        segments: [
          { text: 'const ', tone: 'kw' },
          { text: 'field = ', tone: 'plain' },
          { text: 'createField', tone: 'fn' },
          { text: '({ ', tone: 'plain' },
          { text: 'count: ', tone: 'plain' },
          { text: '31500', tone: 'num' },
          { text: ' })', tone: 'plain' },
        ],
      },
      {
        num: '04',
        segments: [
          { text: 'const ', tone: 'kw' },
          { text: 'ribbon = ', tone: 'plain' },
          { text: 'spiralPath', tone: 'fn' },
          { text: '({ ', tone: 'plain' },
          { text: 'turns: ', tone: 'plain' },
          { text: '3.08', tone: 'num' },
          { text: ' })', tone: 'plain' },
        ],
      },
      {
        num: '05',
        segments: [
          { text: 'await ', tone: 'kw' },
          { text: 'field.', tone: 'plain' },
          { text: call.fn, tone: 'fn' },
          { text: '(', tone: 'plain' },
          { text: call.arg, tone: 'str' },
          { text: `, { ${call.detail} })`, tone: 'plain' },
        ],
      },
      {
        num: '06',
        segments: [
          { text: 'field.', tone: 'plain' },
          { text: 'palette', tone: 'fn' },
          { text: '(', tone: 'plain' },
          { text: `'${themeName}'`, tone: 'str' },
          { text: ') ', tone: 'plain' },
          { text: `// ${mode}`, tone: 'comment' },
        ],
      },
      { num: '07', segments: memoryLine },
      {
        num: '08',
        segments: [
          { text: 'shader.', tone: 'plain' },
          { text: 'uniform', tone: 'fn' },
          { text: '(', tone: 'plain' },
          { text: "'uBloom'", tone: 'str' },
          { text: ', ', tone: 'plain' },
          { text: '0.56', tone: 'num' },
          { text: ')', tone: 'plain' },
        ],
      },
      {
        num: '09',
        segments: [
          { text: 'gestures.', tone: 'plain' },
          { text: 'bind', tone: 'fn' },
          { text: '([', tone: 'plain' },
          { text: "'fist'", tone: 'str' },
          { text: ', ', tone: 'plain' },
          { text: "'palm'", tone: 'str' },
          { text: ', ', tone: 'plain' },
          { text: "'c_heart'", tone: 'str' },
          { text: '])', tone: 'plain' },
        ],
      },
      {
        num: '10',
        segments: [
          { text: 'if ', tone: 'kw' },
          { text: '(burst > ', tone: 'plain' },
          { text: String(burstCount), tone: 'num' },
          { text: ') ', tone: 'plain' },
          { text: 'emitFireworks', tone: 'fn' },
          { text: '()', tone: 'plain' },
        ],
      },
      {
        num: '11',
        segments: [
          { text: 'camera.', tone: 'plain' },
          { text: 'orbit', tone: 'fn' },
          { text: '({ ', tone: 'plain' },
          { text: 'damp: ', tone: 'plain' },
          { text: '3.2', tone: 'num' },
          { text: ', ', tone: 'plain' },
          { text: 'fov: ', tone: 'plain' },
          { text: '39', tone: 'num' },
          { text: ' })', tone: 'plain' },
        ],
      },
      {
        num: '12',
        segments: [
          { text: 'scene.', tone: 'plain' },
          { text: 'emit', tone: 'fn' },
          { text: '(', tone: 'plain' },
          { text: "'Merry Christmas'", tone: 'str' },
          { text: ', { ', tone: 'plain' },
          { text: 'warm: ', tone: 'plain' },
          { text: 'true', tone: 'kw' },
          { text: ' })', tone: 'plain' },
        ],
      },
    ]
  }, [burstCount, mode, openTitle, theme])

  const renderLines = (prefix: string) =>
    lines.map((line) => (
      <div key={`${prefix}-${line.num}`} className="code-line">
        <span className="code-ln">{line.num}</span>
        <span className="code-text">
          {line.segments.map((seg, segIdx) => (
            <span key={segIdx} className={`code-${seg.tone ?? 'plain'}`}>
              {seg.text}
            </span>
          ))}
        </span>
      </div>
    ))

  return (
    <aside className="ambient-code" aria-hidden="true">
      <div className="ambient-code-head">
        <span className="ambient-code-dot" />
        <span>winter.runtime</span>
        <span className="ambient-code-sep">·</span>
        <span>running</span>
        <span className="code-caret" />
      </div>
      <div className="ambient-code-viewport">
        <div className="ambient-code-track">
          <div className="ambient-code-group">{renderLines('a')}</div>
          <div className="ambient-code-group">{renderLines('b')}</div>
        </div>
      </div>
    </aside>
  )
}
