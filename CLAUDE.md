# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project Overview

DiveOverlay is a professional sports analysis web dashboard for comparing two synchronized diving videos side-by-side on a single composited canvas. It uses background subtraction and pixel masking to isolate divers from their pool backgrounds, overlaying them transparently over a shared reference background (similar to Olympic diving broadcast coverage). Videos are pre-aligned via homography before loading into the dashboard.

**Key constraint:** This is a fully client-side, browser-only tool with no backend. Files are loaded via drag-and-drop or file picker directly from disk.

## Tech Stack

- **Runtime:** Bun (not Node/npm)
- **Bundler:** Vite
- **Framework:** React 18 + TypeScript
- **Styling:** Tailwind CSS v4
- **State:** Zustand
- **Canvas:** Native Canvas API + Web Workers
- **Video:** HTML5 `<video>` elements (no external player libs)

## Development Commands

```bash
# Bootstrap new project
bun create vite dive-overlay --template react-ts
cd dive-overlay
bun add tailwindcss zustand
bun add -d @types/react @types/react-dom
bun run dev

# Development
bun run dev          # Start dev server at http://localhost:5173

# Build
bun run build        # Production bundle

# Preview
bun run preview      # Preview production build locally
```

## Architecture Overview

### Data Flow
1. **User loads 5 files** via drag-and-drop: `background.jpg`, `colorA.mp4`, `maskA.mp4`, `colorB.mp4`, `maskB.mp4`
2. **Zustand store** holds all app state: loaded files, playback state, layer properties, canvas dimensions
3. **Video sync hook** (`useVideoSync`) keeps video A as master clock; video B follows with user-defined time offset
4. **Render loop** (`useCanvasRenderer`) uses `requestAnimationFrame` to composite the canvas every frame

### Canvas Rendering (Critical: Read Carefully)

The rendering uses **two hidden offscreen canvas elements** (one per layer) to apply masks before compositing onto the main visible canvas. This avoids the unsupported `offsetcanvas` API:

```
[Hidden Canvas A] ← drawImage(colorVideo_A) + mask applied
[Hidden Canvas B] ← drawImage(colorVideo_B) + mask applied
[MAIN CANVAS]    ← background + hidden_A + hidden_B composited
```

**Do NOT use `ctx.globalAlpha` with `putImageData()`** — this is unreliable. Instead:
1. Draw color frame to offscreen canvas
2. Get pixel data
3. Apply mask as alpha channel (use red channel of greyscale mask)
4. Apply optional tint overlay
5. Put modified pixel data back onto offscreen canvas
6. Composite offscreen canvas to main canvas with `globalAlpha`

### File & Component Structure

```
src/
├── main.tsx                 # Entry point
├── App.tsx                  # Top-level layout
├── index.css                # Global styles
├── components/
│   ├── VideoCanvas.tsx      # Main composited output canvas
│   ├── VideoLoader.tsx      # Drag-and-drop + file picker zones
│   ├── PlaybackControls.tsx # Play/pause, frame step, speed, scrubber
│   ├── LayerControls.tsx    # Per-layer opacity, tint, time offset
│   ├── StrobeCapture.tsx    # Olympic-style multi-frame export
│   └── StatusBar.tsx        # File load state, sync drift indicator
├── hooks/
│   ├── useVideoSync.ts      # Keeps A/B videos frame-locked
│   ├── useCanvasRenderer.ts # rAF loop + composite rendering
│   └── useFileLoader.ts     # Loads and validates all 5 files
├── workers/
│   └── maskApply.worker.ts  # Offloads pixel masking to Web Worker
├── store/
│   └── useStore.ts          # Zustand store with app state
├── types/
│   └── index.ts             # Shared TypeScript interfaces
└── utils/ (if needed)
```

### Core State Model (Zustand Store)

```typescript
interface VideoLayer {
  id: 'A' | 'B';
  colorVideo: HTMLVideoElement | null;
  maskVideo: HTMLVideoElement | null;
  opacity: number;              // 0–1, default 0.85
  tintColor: string | null;     // CSS color or null
  tintStrength: number;         // 0–1, default 0.2
  timeOffset: number;           // seconds, to align dive start times
  visible: boolean;
}

interface AppState {
  background: ImageBitmap | null;
  layers: { A: VideoLayer; B: VideoLayer };
  isPlaying: boolean;
  playbackRate: number;         // 0.25, 0.5, 1, 2
  currentTime: number;          // driven by video A as master
  duration: number;
  canvasSize: { width: number; height: number };
  strobeMode: boolean;          // accumulate frames for stroboscopic effect
  strobeFrameInterval: number;  // ms between strobe samples

  // Actions
  setBackground: (img: ImageBitmap) => void;
  setLayerVideo: (id, color, mask) => void;
  setLayerOpacity: (id, value) => void;
  setLayerTint: (id, color, strength) => void;
  setLayerOffset: (id, seconds) => void;
  setLayerVisible: (id, visible) => void;
  setPlaying: (playing) => void;
  setPlaybackRate: (rate) => void;
  seekTo: (time) => void;
}
```

## Implementation Notes

### Canvas Compositing
- **Rendering strategy:** Process at 1920×1080, then draw upscaled to main canvas for performance (approach 1 from handoff)
- **Pixel loop performance:** At 1080p, ~8M operations per frame; at 30fps may drop below 60fps on slower machines
- **Mitigation strategies** (implement if needed):
  1. Half-resolution processing canvas with upscaled output
  2. Move pixel loop to Web Worker using `transferable` ImageData
  3. Use CSS blend modes instead of pixel iteration (less precise but faster)

### Video Synchronization
- Video A is the **master clock** — drives `currentTime` for all renders
- Video B's target time = A's currentTime + B's timeOffset
- Only snap B if drift exceeds 33ms (1 frame at 30fps)
- Both mask videos must stay in sync with their color counterparts; seek both immediately when seeking color

### Key Gotchas

1. **CORS/Local File Security:** `URL.createObjectURL(file)` sidesteps CORS for local files. Never use `<input type="file">` with path strings — always use the File API object.

2. **Canvas Taint:** If images are loaded by URL (not blob), the canvas becomes "tainted" and `getImageData()` will throw. Always enforce `URL.createObjectURL()`.

3. **Video Seeking Latency:** Setting `video.currentTime` is asynchronous. After seeking, wait for the `seeked` event before reading frame data. Critical for the strobe capture loop.

4. **Portrait Video (9:16):** iPhone videos are portrait. Detect from video metadata and set canvas `aspect-ratio: 9/16` accordingly.

5. **Mask/Color Sync:** Whenever you seek the color video, immediately seek the mask video to the same time. Treat them as a pair.

6. **Memory Leaks:** Always call `URL.revokeObjectURL(url)` when replacing a video layer. Always cancel `requestAnimationFrame` loop when component unmounts.

## UI Layout Guidelines

- **Dark theme:** Use `bg-gray-950` (near black) for background, better contrast for pool environment
- **Color accents:** Layer A = `blue-500`, Layer B = `red-500`
- **Controls:** Compact, rounded buttons; no excessive padding
- **Canvas area:** Should fill available space; use CSS `aspect-ratio: 9/16` for portrait videos
- **Controls panel:** Right sidebar with layer opacity sliders, tint color picker, time offset input

## Performance Notes

- At 1920×1080, pixel iteration is ~8M operations per frame (30fps = 240M ops/sec)
- Slower machines may drop below 60fps; consider half-resolution processing canvas as fallback
- Web Worker (`maskApply.worker.ts`) can offload pixel masking if needed
- For stroboscopic capture, sampling frames at 100ms intervals is reasonable

## Python Preprocessing (Separate Tool)

A separate Python CLI tool (`preprocess.py` in `tools/`) handles pre-processing before loading into the dashboard:
- Homography alignment (camera position correction between sessions)
- Background subtraction
- Output: 5 files (background.jpg, colorA.mp4, maskA.mp4, colorB.mp4, maskB.mp4)

Users run this manually before loading into the React app. The dashboard does NOT call it.

## Implementation Priorities

1. Project bootstrap + dark theme shell + basic layout
2. VideoLoader component with 5 drop zones
3. Static canvas rendering (background only)
4. Single layer rendering with masking
5. Second layer + compositing
6. PlaybackControls (play/pause, scrub, frame step, speed)
7. Video sync hook + drift indicator
8. LayerControls (opacity, tint, time offset)
9. Stroboscopic capture feature
10. Polish, error handling, README
