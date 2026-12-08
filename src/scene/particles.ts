import * as THREE from 'three'
import type { ColorTheme } from '../types'

export const treeBottom = -5.25
export const treeHeight = 10.1
export const heartY = treeBottom + treeHeight + 0.62
const tau = Math.PI * 2

export const colorThemeConfig: Record<ColorTheme, {
  label: string
  mix: number
  primary: THREE.Color
  secondary: THREE.Color
  accent: THREE.Color
}> = {
  rose: {
    label: '粉金星梦',
    mix: 0,
    primary: new THREE.Color('#fbc3e1'),
    secondary: new THREE.Color('#dfbbff'),
    accent: new THREE.Color('#ffdfb0'),
  },
  gold: {
    label: '鎏金暖夜',
    mix: 0.85,
    primary: new THREE.Color('#ffe29a'),
    secondary: new THREE.Color('#ffb969'),
    accent: new THREE.Color('#fff6dc'),
  },
  aurora: {
    label: '极光冰蓝',
    mix: 0.88,
    primary: new THREE.Color('#9be7ff'),
    secondary: new THREE.Color('#c8b6ff'),
    accent: new THREE.Color('#eefaff'),
  },
  crimson: {
    label: '圣诞绯红',
    mix: 0.84,
    primary: new THREE.Color('#ff5d8f'),
    secondary: new THREE.Color('#ffd380'),
    accent: new THREE.Color('#ffe5ef'),
  },
}

export function treeRadius(t: number) {
  return 0.07 + 4.12 * Math.pow(1 - t, 1.05)
}

export function spiralPosition(t: number, out: THREE.Vector3) {
  const angle = 1 + t * tau * 3.08
  const radius = treeRadius(t) + 0.14
  return out.set(Math.sin(angle) * radius, treeBottom + t * treeHeight, Math.cos(angle) * radius)
}

function sampleHeartOutline(u: number) {
  const s = Math.sin(u)
  const x = 16 * s * s * s
  const y = 13 * Math.cos(u) - 5 * Math.cos(2 * u) - 2 * Math.cos(3 * u) - Math.cos(4 * u)
  return { x: x * 0.245, y: y * 0.245 + 0.52 }
}

function sampleHeartPoint(kind: ParticleKind, t: number, seed: number, angle: number, out: THREE.Vector3) {
  if (kind === 'tree') {
    const u = Math.random() * tau
    const rim = sampleHeartOutline(u)
    const centerY = 0.58
    const layer = Math.random()
    let r: number
    let z: number
    if (layer < 0.24) {
      // Crisp sparkling heart silhouette
      r = 0.94 + Math.random() * 0.07
      z = (Math.random() - 0.5) * 0.42
    } else if (layer < 0.78) {
      // Volumetric front & back sculpted shell
      r = 0.22 + 0.76 * Math.pow(Math.random(), 0.52)
      const bulge = Math.sqrt(Math.max(0.02, 1 - r * r * 0.94))
      const side = Math.random() < 0.5 ? 1 : -1
      z = side * bulge * (1.72 + Math.random() * 0.24)
    } else {
      // Soft glowing inner stardust volume
      r = Math.sqrt(Math.random()) * 0.88
      const bulge = Math.sqrt(Math.max(0.02, 1 - r * r))
      z = (Math.random() - 0.5) * 2.1 * bulge
    }
    out.set(rim.x * r, centerY + (rim.y - centerY) * r, z)
    return out
  }

  if (kind === 'ribbon') {
    const loop = seed < 0.5 ? 1 : -1
    const theta = t * tau * 2.0 + (loop < 0 ? Math.PI * 0.5 : 0)
    const rx = 4.95 + (Math.random() - 0.5) * 0.22
    const rz = 3.25 + (Math.random() - 0.5) * 0.22
    const x0 = Math.cos(theta) * rx
    const y0 = Math.sin(theta) * 1.15
    const z0 = Math.sin(theta) * rz
    const tilt = loop * 0.46
    const ct = Math.cos(tilt)
    const st = Math.sin(tilt)
    out.set(x0 * ct - y0 * st, x0 * st + y0 * ct + 0.35, z0)
    return out
  }

  // Floor particles form a gentle glowing base & romantic bokeh around the heart
  const ring = seed < 0.45
  const radius = ring ? 3.5 + t * 2.8 : 4.2 + Math.random() * 4.5
  out.set(
    Math.sin(angle) * radius,
    ring ? -4.35 + (Math.random() - 0.5) * 0.35 : -3.4 + (Math.random() - 0.3) * 5.2,
    Math.cos(angle) * radius * 0.72,
  )
  return out
}

const starVertices: { x: number; y: number }[] = []
for (let i = 0; i < 10; i++) {
  const a = Math.PI * 0.5 + (i * Math.PI) / 5
  const r = i % 2 === 0 ? 4.55 : 1.88
  starVertices.push({ x: Math.cos(a) * r, y: Math.sin(a) * r + 0.45 })
}

function sampleStarPoint(kind: ParticleKind, t: number, seed: number, angle: number, out: THREE.Vector3) {
  if (kind === 'tree') {
    const sector = Math.floor(Math.random() * 10)
    const v1 = starVertices[sector]
    const v2 = starVertices[(sector + 1) % 10]
    const side = Math.random() < 0.5 ? 1 : -1
    const apexZ = side * 1.65
    const ridgeBias = Math.random()

    let w0: number
    let w1: number
    let w2: number
    if (ridgeBias < 0.28) {
      // Gleaming star outline and facet ridges
      const edge = Math.random()
      const which = Math.random()
      if (which < 0.52) {
        w0 = 0.02
        w1 = edge
        w2 = 1 - edge
      } else {
        w0 = edge
        w1 = 1 - edge
        w2 = 0.02
      }
    } else {
      let a = Math.random()
      let b = Math.random()
      if (a + b > 1) {
        a = 1 - a
        b = 1 - b
      }
      w0 = a
      w1 = b
      w2 = 1 - a - b
    }

    const jitter = (Math.random() - 0.5) * 0.14
    out.set(
      w1 * v1.x + w2 * v2.x + jitter,
      w0 * 0.45 + w1 * v1.y + w2 * v2.y + jitter,
      w0 * apexZ + (Math.random() - 0.5) * 0.16,
    )
    return out
  }

  if (kind === 'ribbon') {
    const theta = t * tau * 2.0
    const r = 4.65 + (Math.random() - 0.5) * 0.28
    const tilt = seed < 0.5 ? 0.52 : -0.52
    const x0 = Math.cos(theta) * r
    const y0 = Math.sin(theta) * r * 0.35
    const z0 = Math.sin(theta) * r * 0.85
    const ct = Math.cos(tilt)
    const st = Math.sin(tilt)
    out.set(x0 * ct - y0 * st, x0 * st + y0 * ct + 0.45, z0)
    return out
  }

  const radius = 4.5 + t * 4.2
  out.set(Math.sin(angle) * radius, -4.35 + (Math.random() - 0.5) * 0.6, Math.cos(angle) * radius)
  return out
}

const vertexShader = /* glsl */ `
  uniform float uTime, uIntro, uLead, uSpread, uSwirl, uPixels, uFocus, uOpacity;
  uniform float uHeart, uStar, uMorphSwirl, uBurst, uThemeMix;
  uniform vec3 uAnchor, uThemePrimary, uThemeSecondary, uThemeAccent;
  attribute vec3 aTint;
  attribute vec4 aStyle;
  attribute vec4 aMotion;
  attribute vec3 aHeart;
  attribute vec3 aStar;
  varying vec3 vTint;
  varying float vAlpha, vSpark, vPower;

  mat2 rotate(float angle) {
    float s = sin(angle), c = cos(angle);
    return mat2(c, -s, s, c);
  }

  void main() {
    float t = aMotion.w;
    float seed = aStyle.z;
    float shimmer = 0.75 + 0.19 * sin(uTime * (1.0 + seed * 2.5) + seed * 58.0)
      + 0.12 * sin(uTime * 4.4 + seed * 191.0);
    vec3 p = position;
    float alpha = aStyle.y;
    float scale = aStyle.x;
    float power = 1.0;

    #ifdef TREE_PARTICLES
      float start = 0.9 + 2.05 * t + seed * 0.32;
      float gather = smoothstep(start, start + 0.92, uIntro);
      float flight = 1.0 - gather;
      p += aMotion.xyz * flight * (0.35 + 0.13 * sin(seed * 70.0));
      p.xz = rotate(flight * (0.6 + t)) * p.xz;
      p.y -= sin(flight * 2.65) * (0.46 + t * 1.8);
      p.xz *= 1.0 + 0.014 * sin(uTime * 1.07 - t * 6.0);
      p += vec3(sin(seed * 99.0 + uTime), cos(seed * 55.0 + uTime * 1.2), sin(seed * 40.0 - uTime)) * 0.035;
      float front = (uIntro - start - 0.6) * 2.35;
      float wave = exp(-front * front);
      alpha *= (0.08 + 0.92 * smoothstep(start - 0.14, start + 0.4, uIntro)) * (1.0 + 0.8 * wave);
      power += wave * 0.62;
    #endif

    #ifdef RIBBON_PARTICLES
      float lit = smoothstep(t - 0.002, t + 0.009, uLead);
      float streak = exp(-abs(uLead - t) * 16.0) * (1.0 - smoothstep(2.4, 3.8, uIntro));
      float wave = pow(0.5 + 0.5 * cos(t * 47.0 - uTime * 3.8 + 0.5 * seed), 6.0);
      float pulse = pow(0.5 + 0.5 * cos(t * 82.0 - uTime * 5.7), 16.0);
      alpha *= lit * (0.34 + 0.42 * wave + 0.21 * pulse + 0.85 * streak) * (1.0 - 0.68 * smoothstep(0.83, 1.0, t) * (1.0 - max(uHeart, uStar)));
      power += wave * 0.65 + pulse * 0.65 + streak;
      p.y += sin(uTime * 1.2 + seed * 51.0) * mix(0.013, 0.065, seed);
    #endif

    #if defined(TREE_PARTICLES) || defined(RIBBON_PARTICLES) || defined(FLOOR_PARTICLES)
      // Heartbeat volumetric pulse when in Heart formation
      float beatPhase = fract(uTime * 0.72);
      float beat = exp(-pow((beatPhase - 0.14) * 13.0, 2.0)) * 0.062
        + exp(-pow((beatPhase - 0.30) * 15.0, 2.0)) * 0.038;
      vec3 heartPos = aHeart;
      heartPos.xy *= 1.0 + beat;
      heartPos.z *= 1.0 + beat * 1.35;
      heartPos += vec3(sin(seed * 41.0 + uTime * 1.3), cos(seed * 67.0 + uTime * 1.1), sin(seed * 29.0 - uTime)) * 0.04;

      vec3 starPos = aStar;
      starPos.xy *= 1.0 + 0.025 * sin(uTime * 2.1 + seed * 8.0);
      starPos += vec3(sin(seed * 53.0 + uTime * 1.5), cos(seed * 37.0 + uTime * 1.4), sin(seed * 23.0 - uTime)) * 0.035;

      float treeWeight = max(0.0, 1.0 - uHeart - uStar);
      p = p * treeWeight + heartPos * uHeart + starPos * uStar;

      // Swirling stardust spiral during shape morph transitions
      if (uMorphSwirl > 0.001) {
        p.xz = rotate(uMorphSwirl * (0.85 + seed * 1.45)) * p.xz;
        p.y += sin(seed * 19.0 + uTime * 2.0) * uMorphSwirl * 0.45;
      }

      // Focus glow pull toward highlighted gift box or frame
      #ifdef TREE_PARTICLES
        vec3 toFrame = uAnchor - p;
        float influence = exp(-dot(toFrame, toFrame) * 1.8) * uFocus;
        p += toFrame * influence * 0.24;
        power += influence * 1.8;
      #endif

      // Scatter nebula burst
      p += aMotion.xyz * uSpread;
      p.xz = rotate(uSwirl * (seed * 0.65 + 0.4) + uSpread * 0.34) * p.xz;
      p += uSpread * vec3(sin(seed * 79.0 + uTime * 0.52), cos(seed * 61.0 + uTime * 0.6), sin(seed * 23.0 - uTime * 0.41)) * 0.5;

      // Thumbs-up wish firework wave
      if (uBurst > 0.001) {
        float dist = length(p.xy);
        float shell = exp(-pow(dist - (1.0 - uBurst) * 9.5, 2.0) * 0.45);
        p += normalize(p + vec3(0.001, 0.25, 0.001)) * uBurst * (0.65 + seed * 1.15);
        p.y += uBurst * 0.45 * seed;
        power += (shell * 1.65 + uBurst * 0.75);
        scale *= 1.0 + shell * 0.48 + uBurst * 0.22;
      }

      power += uHeart * (0.14 + beat * 3.8) + uStar * 0.22;
    #endif

    #ifdef STAR_PARTICLES
      p.x += sin(uTime * 0.17 + seed * 51.0) * 0.85;
      p.y += cos(uTime * 0.15 + seed * 112.0) * 0.45;
      alpha *= 0.42 + 0.58 * smoothstep(0.2, 2.2, uIntro);
    #endif

    #ifdef FLOOR_PARTICLES
      alpha *= smoothstep(0.7 + seed * 0.44, 2.3 + seed * 0.33, uIntro);
      p.xz = rotate(uTime * (0.062 + t * 0.038)) * p.xz;
    #endif

    #ifdef HEART_PARTICLES
      p.xz = rotate(uTime * (0.39 + t * 0.48)) * p.xz;
      p.y += sin(uTime * 2.0 + seed * 60.0) * 0.11;
    #endif

    vec4 mv = modelViewMatrix * vec4(p, 1.0);
    gl_Position = projectionMatrix * mv;
    gl_PointSize = clamp(scale * uPixels / max(0.2, -mv.z), 1.0, 94.0);

    // Theme palette blending + romantic rosy warmth in Heart mode
    vec3 themed = mix(uThemePrimary, uThemeSecondary, smoothstep(0.15, 0.85, seed));
    themed = mix(themed, uThemeAccent, smoothstep(0.75, 0.99, fract(seed * 7.13)));
    float baseLum = max(0.7, length(aTint) * 0.65);
    vec3 finalTint = mix(aTint, themed * baseLum, uThemeMix);
    finalTint = mix(finalTint, finalTint * vec3(1.16, 0.84, 0.96) + vec3(0.16, 0.02, 0.07), uHeart * 0.55);
    finalTint = mix(finalTint, finalTint * vec3(1.06, 1.03, 0.92) + vec3(0.08, 0.06, 0.01), uStar * 0.35);

    vTint = finalTint;
    vAlpha = max(0.0, alpha * shimmer * uOpacity);
    vSpark = aStyle.w + uBurst * 0.55 + uStar * 0.18;
    vPower = power;
  }
`

const fragmentShader = /* glsl */ `
  varying vec3 vTint;
  varying float vAlpha, vSpark, vPower;

  void main() {
    vec2 uv = abs(gl_PointCoord * 2.0 - 1.0);
    float radius = length(uv);
    float edge = 1.0 - smoothstep(0.76, 1.0, radius);
    float core = exp(-radius * radius * 11.0);
    float halo = exp(-radius * radius * 4.8) * 0.27;
    float glint = (exp(-uv.x * 40.0 - uv.y * 5.5) + exp(-uv.y * 40.0 - uv.x * 5.5)) * vSpark;
    gl_FragColor = vec4(vTint * vPower, (core + halo + glint) * edge * vAlpha);
  }
`

type ParticleKind = 'tree' | 'ribbon' | 'star' | 'floor' | 'heart' | 'comet'

export function createParticles(kind: ParticleKind, count: number) {
  const positions = new Float32Array(count * 3)
  const heartPositions = new Float32Array(count * 3)
  const starPositions = new Float32Array(count * 3)
  const colors = new Float32Array(count * 3)
  const styles = new Float32Array(count * 4)
  const motion = new Float32Array(count * 4)
  const pale = new THREE.Color('#ffe8f4')
  const palette = ['#fff0fa', '#fbc3e1', '#f98ac2', '#dfbbff', '#ffdfb0'].map((color) => new THREE.Color(color))
  const uniforms = {
    uTime: { value: 0 },
    uIntro: { value: 0 },
    uLead: { value: 0 },
    uSpread: { value: 0 },
    uSwirl: { value: 0 },
    uPixels: { value: 1 },
    uFocus: { value: 0 },
    uAnchor: { value: new THREE.Vector3() },
    uOpacity: { value: 1 },
    uHeart: { value: 0 },
    uStar: { value: 0 },
    uMorphSwirl: { value: 0 },
    uBurst: { value: 0 },
    uThemeMix: { value: 0 },
    uThemePrimary: { value: colorThemeConfig.rose.primary.clone() },
    uThemeSecondary: { value: colorThemeConfig.rose.secondary.clone() },
    uThemeAccent: { value: colorThemeConfig.rose.accent.clone() },
  }
  const material = new THREE.ShaderMaterial({
    uniforms,
    vertexShader,
    fragmentShader,
    defines: { [`${kind.toUpperCase()}_PARTICLES`]: 1 },
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  })
  const sample = new THREE.Vector3()
  const morphSample = new THREE.Vector3()
  const morphable = kind === 'tree' || kind === 'ribbon' || kind === 'floor'

  for (let i = 0; i < count; i++) {
    const seed = Math.random()
    const angle = Math.random() * tau
    const flicker = Math.random()
    let t = Math.random()
    let tint = palette[Math.floor(Math.random() * 4.25)]
    let size = 0.035 + seed * 0.028
    let alpha = 0.13 + flicker * 0.32
    let intensity = 1.15
    let sparkle = 0
    let speed = 4 + Math.random() * 13
    let loft = (Math.random() - 0.5) * 10

    if (kind === 'tree') {
      t = 1 - Math.pow(1 - t, 0.64)
      const tier = (t * 6.2 + 0.042 * Math.sin(angle * 4)) % 1
      const needles = 0.78 + 0.22 * Math.exp(-tier * 2.55)
      const outline = treeRadius(t) * needles * (1 + 0.09 * Math.sin(angle * 7 + t * 20))
      const shell = seed < 0.57 ? 0.76 + Math.random() * 0.24 : Math.sqrt(Math.random()) * 0.92
      const radius = outline * shell
      sample.set(Math.sin(angle) * radius, treeBottom + t * treeHeight - (shell - 0.54) * 0.33, Math.cos(angle) * radius)
      size = 0.027 + Math.pow(flicker, 3) * 0.048
      alpha = (0.10 + Math.pow(flicker, 1.6) * 0.31) * (shell > 0.88 ? 1.18 : 0.85)
      if (flicker > 0.987) {
        size = 0.083 + seed * 0.093
        alpha = 0.56 + seed * 0.3
        intensity = 1.75
        sparkle = 0.82
      }
    } else if (kind === 'ribbon') {
      t = (i + t) / count
      spiralPosition(t, sample)
      const core = seed < 0.57
      const width = core ? 0.036 : 0.44 * Math.pow(flicker, 1.52)
      sample.x += Math.sin(angle) * width
      sample.y += Math.cos(angle) * width * 0.45
      sample.z += Math.cos(angle) * width
      tint = core ? pale : tint
      size = core ? 0.039 + seed * 0.05 : 0.027 + seed * 0.045
      alpha = core ? 0.18 + flicker * 0.52 : 0.16 + flicker * 0.34
      intensity = core ? 1.62 : 1.22
      speed += 2
      if (flicker > 0.975) {
        size = 0.13 + seed * 0.09
        sparkle = 1.15
      }
    } else if (kind === 'star') {
      const near = seed > 0.969
      const distance = near ? 1 : 1.3 + t * 1.5
      sample.set((Math.random() - 0.5) * 64 * distance, (Math.random() - 0.5) * 38 * distance, near ? 7 - t * 12 : -4 - t * 39)
      size = near ? 0.14 + flicker * 0.32 : 0.049 + flicker * flicker * 0.16
      alpha = near ? 0.045 + flicker * 0.09 : 0.08 + flicker * flicker * 0.28
      if (flicker > 0.986) {
        size *= 2.2
        sparkle = 0.8
      }
      intensity = 0.92
    } else if (kind === 'floor') {
      const ring = seed < 0.34
      const radius = ring ? 4.3 + Math.floor(t * 2.99) * 0.75 + (flicker - 0.5) * 0.18 : 0.32 + 8.5 * Math.pow(t, 0.73)
      sample.set(Math.sin(angle) * radius, treeBottom - 0.29 + (flicker - 0.5) * (ring ? 0.025 : 0.51), Math.cos(angle) * radius)
      size = 0.037 + flicker * flicker * 0.049
      alpha = (ring ? 0.2 : 0.125) * (0.55 + 0.45 * Math.sin(angle * 3 + t * 4))
      speed *= 0.55
      loft = (Math.random() - 0.31) * 6
    } else if (kind === 'heart') {
      const radius = 0.44 + t * 0.78
      sample.set(Math.sin(angle) * radius, (flicker - 0.5) * 1.3, Math.cos(angle) * radius)
      size = 0.031 + flicker * flicker * 0.087
      alpha = 0.27 + t * 0.29
      sparkle = flicker > 0.96 ? 0.87 : 0
    } else {
      sample.set(0, 0, 0)
      tint = pale
      size = 0.89
      alpha = 1
      intensity = 3.4
      sparkle = 1.8
    }

    positions.set([sample.x, sample.y, sample.z], i * 3)
    if (morphable) {
      sampleHeartPoint(kind, t, seed, angle, morphSample)
      heartPositions.set([morphSample.x, morphSample.y, morphSample.z], i * 3)
      sampleStarPoint(kind, t, seed, angle, morphSample)
      starPositions.set([morphSample.x, morphSample.y, morphSample.z], i * 3)
    } else {
      heartPositions.set([sample.x, sample.y, sample.z], i * 3)
      starPositions.set([sample.x, sample.y, sample.z], i * 3)
    }

    colors.set([tint.r * intensity, tint.g * intensity, tint.b * intensity], i * 3)
    styles.set([size, alpha, seed, sparkle], i * 4)
    const heading = Math.atan2(sample.x, sample.z) + (Math.random() - 0.5) * 1.6
    motion.set([Math.sin(heading) * speed, loft, Math.cos(heading) * speed * 0.67, t], i * 4)
  }

  const geometry = new THREE.BufferGeometry()
  geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3))
  geometry.setAttribute('aHeart', new THREE.BufferAttribute(heartPositions, 3))
  geometry.setAttribute('aStar', new THREE.BufferAttribute(starPositions, 3))
  geometry.setAttribute('aTint', new THREE.BufferAttribute(colors, 3))
  geometry.setAttribute('aStyle', new THREE.BufferAttribute(styles, 4))
  geometry.setAttribute('aMotion', new THREE.BufferAttribute(motion, 4))
  const points = new THREE.Points(geometry, material)
  points.frustumCulled = false
  return { points, uniforms }
}
