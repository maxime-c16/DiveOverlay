import type { StoreApi, UseBoundStore } from 'zustand';
import type { AppState } from './index';
import type { MediaKey } from '../store/mediaRefs';

declare global {
  interface Window {
    __mediaStore?: Map<MediaKey, HTMLVideoElement | ImageBitmap>;
    __ZUSTAND_STORE__?: UseBoundStore<StoreApi<AppState>>;
  }
}

export {};
