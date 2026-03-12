import { create } from 'zustand';
import type { AppState, VideoLayer } from '../types';
import { mediaRefs } from './mediaRefs';

const defaultLayer = (id: 'A' | 'B'): VideoLayer => ({
  id,
  colorUrl: null,
  maskUrl: null,
  opacity: 0.85,
  tintColor: id === 'A' ? '#3b82f6' : '#ef4444',
  tintStrength: 0.2,
  timeOffset: 0,
  visible: true,
});

const defaultFilesLoaded = () => ({ colorA: false, maskA: false, colorB: false, maskB: false, bg: false });
const defaultFilesError = () => ({ colorA: null, maskA: null, colorB: null, maskB: null, bg: null } as const);
const defaultFilesLoading = () => ({ colorA: false, maskA: false, colorB: false, maskB: false, bg: false });

export const useStore = create<AppState>((set, get) => ({
  backgroundUrl: null,
  layers: { A: defaultLayer('A'), B: defaultLayer('B') },
  isPlaying: false,
  playbackRate: 1,
  currentTime: 0,
  duration: 0,
  canvasSize: { width: 1080, height: 1920 },
  strobeMode: false,
  strobeFrameInterval: 100,
  syncDrift: 0,
  filesLoaded: defaultFilesLoaded(),
  filesError: defaultFilesError(),
  filesLoading: defaultFilesLoading(),

  setBackground: (url) => {
    const prevUrl = get().backgroundUrl;
    if (prevUrl) URL.revokeObjectURL(prevUrl);
    // Note: do NOT call mediaRefs.releaseBackground() here — the caller (useFileLoader)
    // has already set the new background in mediaRefs before calling this function.
    set({ backgroundUrl: url, filesLoaded: { ...get().filesLoaded, bg: true } });
  },

  setLayerVideo: (id, type, url, videoWidth, videoHeight, videoDuration) => {
    const layers = { ...get().layers };
    const layer = { ...layers[id] };
    const prevUrl = type === 'color' ? layer.colorUrl : layer.maskUrl;
    if (prevUrl) URL.revokeObjectURL(prevUrl);

    // Note: do NOT call mediaRefs.releaseVideo() here — the caller (useFileLoader)
    // has already set the new video in mediaRefs before calling this function.
    // Releasing here would destroy the newly-set video element.
    const mediaKey = `${type}${id}` as 'colorA' | 'maskA' | 'colorB' | 'maskB';

    if (type === 'color') {
      layer.colorUrl = url;
    } else {
      layer.maskUrl = url;
    }
    layers[id] = layer;

    const filesLoaded = { ...get().filesLoaded, [mediaKey]: true };

    // Set canvas size from first loaded video
    if (type === 'color' && videoWidth && videoHeight) {
      const current = get().canvasSize;
      if (current.width === 1080 && current.height === 1920) {
        set({ canvasSize: { width: videoWidth, height: videoHeight } });
      }
    }

    // Set duration from video A color
    if (id === 'A' && type === 'color' && videoDuration) {
      set({ duration: videoDuration });
    }

    set({ layers, filesLoaded });
  },

  setLayerOpacity: (id, value) => {
    const layers = { ...get().layers };
    layers[id] = { ...layers[id], opacity: value };
    set({ layers });
  },

  setLayerTint: (id, color, strength) => {
    const layers = { ...get().layers };
    layers[id] = { ...layers[id], tintColor: color, tintStrength: strength };
    set({ layers });
  },

  setLayerOffset: (id, seconds) => {
    const layers = { ...get().layers };
    layers[id] = { ...layers[id], timeOffset: seconds };
    set({ layers });
  },

  setLayerVisible: (id, visible) => {
    const layers = { ...get().layers };
    layers[id] = { ...layers[id], visible };
    set({ layers });
  },

  setPlaying: (playing) => {
    const rate = get().playbackRate;
    for (const key of ['colorA', 'maskA', 'colorB', 'maskB'] as const) {
      const video = mediaRefs.get(key);
      if (video) {
        if (playing) {
          video.playbackRate = rate;
          video.play().catch(() => {});
        } else {
          video.pause();
        }
      }
    }
    set({ isPlaying: playing });
  },

  setPlaybackRate: (rate) => {
    for (const key of ['colorA', 'maskA', 'colorB', 'maskB'] as const) {
      const video = mediaRefs.get(key);
      if (video) {
        video.playbackRate = rate;
      }
    }
    set({ playbackRate: rate });
  },

  seekTo: (time) => {
    const { layers } = get();
    const clampedTime = Math.max(0, time);

    const vAColor = mediaRefs.get('colorA');
    const vAMask = mediaRefs.get('maskA');
    if (vAColor) vAColor.currentTime = clampedTime;
    if (vAMask) vAMask.currentTime = clampedTime;

    const bTime = Math.max(0, clampedTime + layers.B.timeOffset);
    const vBColor = mediaRefs.get('colorB');
    const vBMask = mediaRefs.get('maskB');
    if (vBColor) vBColor.currentTime = bTime;
    if (vBMask) vBMask.currentTime = bTime;

    set({ currentTime: clampedTime });
  },

  setCurrentTime: (time) => set({ currentTime: time }),
  setDuration: (duration) => set({ duration }),
  setSyncDrift: (drift) => set({ syncDrift: drift }),
  setCanvasSize: (size) => set({ canvasSize: size }),
  setStrobeMode: (mode) => set({ strobeMode: mode }),
  setStrobeInterval: (interval) => set({ strobeFrameInterval: interval }),
  setFileError: (slotId, error) => set({ filesError: { ...get().filesError, [slotId]: error } }),
  setFileLoading: (slotId, loading) => set({ filesLoading: { ...get().filesLoading, [slotId]: loading } }),

  reset: () => {
    const state = get();
    // Revoke all URLs
    if (state.backgroundUrl) URL.revokeObjectURL(state.backgroundUrl);
    for (const layer of [state.layers.A, state.layers.B]) {
      if (layer.colorUrl) URL.revokeObjectURL(layer.colorUrl);
      if (layer.maskUrl) URL.revokeObjectURL(layer.maskUrl);
    }
    // Release all media resources
    mediaRefs.releaseAll();
    set({
      backgroundUrl: null,
      layers: { A: defaultLayer('A'), B: defaultLayer('B') },
      isPlaying: false,
      currentTime: 0,
      duration: 0,
      filesLoaded: defaultFilesLoaded(),
      filesError: defaultFilesError(),
      filesLoading: defaultFilesLoading(),
    });
  },
}));

// Expose store for E2E testing
if (typeof window !== 'undefined') {
  window.__ZUSTAND_STORE__ = useStore;
}
