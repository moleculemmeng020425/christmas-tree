export interface GalleryItem {
  id: string
  title: string
  description: string
  type: 'image' | 'video'
  src: string
  poster: string
}

export type CameraStatus = 'initializing' | 'active' | 'error'
export type TreeMode = 'gathered' | 'scattered' | 'heart' | 'star'
export type ColorTheme = 'rose' | 'gold' | 'aurora' | 'crimson'
export type ScreenPoint = { x: number; y: number }
