# Web Video Compression

A browser-based video compression webapp built with [FFmpeg.wasm](https://github.com/ffmpegwasm/ffmpeg.wasm). Inspired by [addyosmani/video-compress](https://github.com/addyosmani/video-compress).

Videos are compressed entirely in your browser — nothing is uploaded to a server.

## Features

- Drag-and-drop or click-to-upload video files
- In-browser H.264 compression via FFmpeg.wasm
- Tunable quality (CRF), encoding preset, and target resolution
- Live progress bar
- Side-by-side preview of original and compressed video
- Original / compressed / saved size stats
- One-click download of the compressed file

## Run locally

```bash
npm install
npm run dev
```

Then open the URL printed by Vite. The dev server sets the `Cross-Origin-Opener-Policy` and `Cross-Origin-Embedder-Policy` headers required by `SharedArrayBuffer` (used by the multi-threaded FFmpeg core).

## Build

```bash
npm run build
npm run preview
```

When deploying the build, make sure the host serves these response headers so the multi-threaded WASM core can boot:

```
Cross-Origin-Opener-Policy: same-origin
Cross-Origin-Embedder-Policy: require-corp
```

If your host can't set those headers, the app automatically falls back to the single-threaded FFmpeg core (slower, but no special headers required).
