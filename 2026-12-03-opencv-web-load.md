# Most efficient OpenCV web load

Date: 2026-12-03

## TL;DR
Never bundle `opencv.js` (~8MB WASM) in main chunk. Lazy `dynamic import()` on-demand as separate static asset + `onRuntimeInitialized` gate + Worker if heavy.

## Pattern (Vite/Webpack-safe)
```js
// do NOT: import cv from '@techstark/opencv-js' at top-level
async function getCv() {
  const mod = await import('@techstark/opencv-js'); // split chunk, fetched only when needed
  const cv = mod.default instanceof Promise ? await mod.default : mod.default;
  if (!cv.Mat) await new Promise(r => cv.onRuntimeInitialized = r);
  return cv;
}
// call getCv() on route/feature trigger, not on page load
```

Why: upstream `opencv.js` UMD tries `require('fs'/'path'/'crypto')` -> Vite/SvelteKit hangs/needs alias hacks. See vitejs/vite#6710 (`has workaround` + `wontfix`). Workaround consensus: don't bundle, serve from `public/`/CDN as async script.

Alt plain-script (zero bundler risk):
```html
<script async src="/opencv.js"></script>
<script>cv.onRuntimeInitialized = () => /* enable UI */</script>
```

## WASM / threads
- Default single-thread WASM: no special headers, fastest to first-paint.
- Threaded (`-pthread` / `SharedArrayBuffer`) build only if you control headers:
  `Cross-Origin-Opener-Policy: same-origin` + `Cross-Origin-Embedder-Policy: require-corp`, serve `.wasm` with `application/wasm` + `Cache-Control: immutable`.
- Otherwise threaded build just fails to instantiate.

## Size trim (biggest win)
Custom `build_js.py --cmake_option="-DBUILD_LIST=core,imgproc,objdetect,features2d"` cuts full ~8MB -> 2-4MB if you only need e.g. Haar/cascade + imgproc. No runtime perf loss.

## Runtime
- Heavy loops in Worker + OffscreenCanvas, post `ImageData` back. Keeps main thread 60fps.
- `prefetch` (not `preload`) the chunk on idle if CV feature is likely next: `<link rel=prefetch href=/assets/opencv-*.js>`.
- Long-cache `.js/.wasm` immutable, version filename.

## Sources
- https://github.com/TechStark/opencv-js (Basic Usage async gate)
- https://github.com/vitejs/vite/issues/6710 (do-not-bundle, fs/path/crypto hang)
- https://cloudinary.com/guides/front-end-development/javascript-image-recognition (browser-side <img>/<canvas>/<video> -> model pattern, crossOrigin pixel rule)
