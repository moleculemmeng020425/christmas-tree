# Merry Christmas · Winter Memories

用 Three.js 渲染的粉白粒子圣诞树。首次进入时，光点沿螺旋上行，星尘由下向上成树，最后点亮树顶爱心。相册相框悬挂在树上，可通过手势、鼠标或触屏打开。

## 本地运行

```bash
npm install
npm run dev
```

打开 Vite 输出的本地地址，默认是 `http://localhost:5173`。摄像头需要浏览器授权，并通过 `localhost` 或 HTTPS 访问。右上角的按钮可开关镜像预览，摄像头出错时可重试。MediaPipe 在浏览器内处理画面，首次启用需要下载手势模型。

```bash
npm run build
npm run preview
```

## 操作

| 手势 | 效果 |
| --- | --- |
| 张开手掌 | 树体和螺旋光带爆散成漂浮的星尘 |
| 握拳 | 聚合圣诞树。媒体打开时也会关闭媒体 |
| 单独伸出食指 | 移动屏幕上的指针，让 3D 相框高亮并显示标题 |
| 拇指与食指捏合 | 相框高亮后，轻捏一次打开照片或视频 |

也可以点击或轻触树上相框、底部缩略图与 Scatter / Gather 按钮。用关闭按钮、点媒体弹层外部或按 Esc 返回。

## 替换照片与视频

1. 把照片和视频封面放到 `public/gallery/`，把视频放到 `public/media/`。推荐为视频提供 H.264 编码的 MP4 文件，以及 JPG、PNG 或 WebP 封面。
2. 在 `src/data/gallery.ts` 修改对应条目的 `id`、`title`、`description`、`type`、`src` 和 `poster`。用 `asset()` 生成相对于 Vite 部署路径的资源地址。照片的 `src` 和 `poster` 可以指向同一文件。

将 `reference-demo.mp4` 放入 `public/media/` 后，可直接将示例视频条目改为以下配置。Vite 会将 `public/` 下的资源复制到构建输出。

```ts
{
  id: 'reference-demo',
  title: 'A Christmas Memory',
  description: 'Our Christmas video.',
  type: 'video',
  src: asset('media/reference-demo.mp4'),
  poster: asset('gallery/by-candlelight.webp'),
}
```

默认包含三张生成的冬日示例照片，以及一段以蜡烛封面制作的八秒演示视频。原有 `public/photos/` 中的图片也可用 `asset('photos/1.jpg')` 等路径接入。
