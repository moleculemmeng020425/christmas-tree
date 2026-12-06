import type { GalleryItem } from '../types'

const asset = (path: string) => `${import.meta.env.BASE_URL}${path}`

export const gallery = [
  {
    id: 'snowfall',
    title: 'First Snow',
    description: 'A quiet cabin at the edge of a winter wood.',
    type: 'image',
    src: asset('gallery/first-snow.webp'),
    poster: asset('gallery/first-snow.webp'),
  },
  {
    id: 'ornament',
    title: 'Little Wonders',
    description: 'Glass ornaments and the soft glow of Christmas lights.',
    type: 'image',
    src: asset('gallery/little-wonders.webp'),
    poster: asset('gallery/little-wonders.webp'),
  },
  {
    id: 'winter-morning',
    title: 'Winter Morning',
    description: 'The first light falling across fresh snow.',
    type: 'image',
    src: asset('gallery/winter-morning.webp'),
    poster: asset('gallery/winter-morning.webp'),
  },
  {
    id: 'candlelight',
    title: 'By Candlelight',
    description: 'A small Christmas light to keep through the winter.',
    type: 'video',
    src: asset('media/by-candlelight.mp4'),
    poster: asset('gallery/by-candlelight.webp'),
  },
] satisfies GalleryItem[]
