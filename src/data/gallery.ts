import type { GalleryItem } from '../types'

const asset = (path: string) => `${import.meta.env.BASE_URL}${path}`

export const gallery: GalleryItem[] = [
  {
    id: 'snowfall',
    title: 'First Snow',
    description: 'A quiet cabin at the edge of a winter wood.',
    type: 'image',
    src: asset('gallery/first-snow.webp'),
    poster: asset('gallery/first-snow.webp'),
  },
  {
    id: 'corgi',
    title: 'Warm Companion',
    description: 'Bright eyes and gentle warmth in the quiet woods.',
    type: 'image',
    src: asset('gallery/corgi.jpg'),
    poster: asset('gallery/corgi.jpg'),
  },
  {
    id: 'santa-dino',
    title: 'Christmas Cheer',
    description: 'A sweet candy cane and a little holiday magic.',
    type: 'image',
    src: asset('gallery/santa-dino.jpg'),
    poster: asset('gallery/santa-dino.jpg'),
  },
  {
    id: 'mountain-lake',
    title: 'Mirror Lake',
    description: 'Golden pines and quiet peaks reflected in still water.',
    type: 'image',
    src: asset('gallery/mountain-lake.jpg'),
    poster: asset('gallery/mountain-lake.jpg'),
  },
]
