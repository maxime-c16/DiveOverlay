/**
 * Module-level storage for non-serializable DOM objects (HTMLVideoElement, ImageBitmap).
 * Keeps these out of Zustand reactive state to prevent unnecessary re-renders.
 *
 * Uses window.__mediaStore as the backing store to guarantee a single shared instance
 * even if Vite's dev server creates multiple module instances during HMR.
 */

export type MediaKey = 'colorA' | 'maskA' | 'colorB' | 'maskB' | 'background';

function getMediaStore(): Map<MediaKey, HTMLVideoElement | ImageBitmap> {
  if (typeof window !== 'undefined') {
    if (!window.__mediaStore) {
      window.__mediaStore = new Map<MediaKey, HTMLVideoElement | ImageBitmap>();
    }
    return window.__mediaStore;
  }
  // SSR fallback (never used in this app)
  return new Map<MediaKey, HTMLVideoElement | ImageBitmap>();
}

const mediaStore = getMediaStore();

export const mediaRefs = {
  get: (key: MediaKey) => mediaStore.get(key) as HTMLVideoElement | undefined,
  getBackground: () => mediaStore.get('background') as ImageBitmap | undefined,

  set: (key: MediaKey, value: HTMLVideoElement | ImageBitmap) => {
    mediaStore.set(key, value);
  },

  remove: (key: MediaKey) => {
    mediaStore.delete(key);
  },

  /** Release a video element's decoder resources */
  releaseVideo: (key: MediaKey) => {
    const video = mediaStore.get(key);
    if (video && video instanceof HTMLVideoElement) {
      video.pause();
      video.removeAttribute('src');
      video.load();
    }
    mediaStore.delete(key);
  },

  /** Close an ImageBitmap */
  releaseBackground: () => {
    const bg = mediaStore.get('background');
    if (bg && 'close' in bg) {
      (bg as ImageBitmap).close();
    }
    mediaStore.delete('background');
  },

  /** Release all resources */
  releaseAll: () => {
    for (const key of ['colorA', 'maskA', 'colorB', 'maskB'] as MediaKey[]) {
      mediaRefs.releaseVideo(key);
    }
    mediaRefs.releaseBackground();
  },

  /** Get a video element for a layer */
  getLayerVideo: (layerId: 'A' | 'B', type: 'color' | 'mask'): HTMLVideoElement | undefined => {
    return mediaStore.get(`${type}${layerId}` as MediaKey) as HTMLVideoElement | undefined;
  },
};
