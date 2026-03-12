# DiveOverlay

DiveOverlay is a browser-based analysis tool for comparing two diving clips on a single composited canvas. It combines synchronized color and mask videos over a shared background so coaches and athletes can inspect alignment, timing, posture, and trajectory from multiple visual treatments.

The app currently ships with three UI directions:

- `Broadcast`: cinematic, TV-style presentation
- `Engineer`: telemetry/HUD-focused interface
- `Editorial`: minimal, print-inspired layout

## Stack

- React 19 + TypeScript
- Vite
- Zustand
- Tailwind CSS v4
- Playwright for end-to-end coverage
- Python tooling for preprocessing raw media

## Quick start

```bash
bun install
bun run dev
```

Open `http://localhost:5173` and choose one of the three designs.

## Available scripts

```bash
bun run dev           # start Vite dev server
bun run build         # type-check and build production assets
bun run preview       # preview the production build
bun run lint          # run ESLint
bun run test:prepare  # generate processed fixtures from local source media
bun run test:e2e      # run Playwright tests
bun run test          # prepare fixtures, then run end-to-end tests
```

## How the workflow fits together

1. Start with raw diving recordings plus a clean background image.
2. Use the Python preprocessing pipeline to generate color and mask video pairs.
3. Load the processed assets into the web UI through the file inputs.
4. Scrub, sync, layer, and export strobe captures in the browser.

## Preprocessing

The repository includes two Python utilities in [`tools/`](./tools):

- `preprocess.py`: command-line processor for background subtraction and optional homography alignment
- `server.py`: local HTTP bridge that exposes preprocessing to the UI

Install Python dependencies before using them:

```bash
python3 -m pip install opencv-python numpy
```

Example CLI run:

```bash
python3 tools/preprocess.py \
  --video /path/to/session-a.mp4 \
  --video2 /path/to/session-b.mp4 \
  --background /path/to/background.jpg \
  --output ./processed
```

To use the in-app preprocessing panel, run:

```bash
python3 tools/server.py
```

## Local fixtures and tests

Large media files are intentionally excluded from git. If you want to run the end-to-end suite locally, place the source fixtures in [`fixtures/`](./fixtures) with these filenames:

- `IMG_7138.MOV`
- `IMG_7138 2.MOV`
- `Afficher les photos récentes.png`

Then generate derived fixtures with:

```bash
bun run test:prepare
```

This creates processed assets under `tests/e2e/fixtures-processed/`, which are also ignored.

## Project structure

```text
src/
  components/     React UI pieces
  designs/        the three visual design variants
  hooks/          playback, loading, rendering, and capture hooks
  store/          Zustand state
  workers/        mask processing worker
tools/            Python preprocessing scripts
tests/e2e/        Playwright coverage and test helpers
```

## License

MIT. See [`LICENSE`](./LICENSE).
