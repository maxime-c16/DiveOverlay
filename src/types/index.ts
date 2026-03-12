export interface VideoLayer {
  id: 'A' | 'B';
  colorUrl: string | null;
  maskUrl: string | null;
  opacity: number;
  tintColor: string | null;
  tintStrength: number;
  timeOffset: number;
  visible: boolean;
}

export interface FilesLoaded {
  colorA: boolean;
  maskA: boolean;
  colorB: boolean;
  maskB: boolean;
  bg: boolean;
}

export interface FilesError {
  colorA: string | null;
  maskA: string | null;
  colorB: string | null;
  maskB: string | null;
  bg: string | null;
}

export interface FilesLoading {
  colorA: boolean;
  maskA: boolean;
  colorB: boolean;
  maskB: boolean;
  bg: boolean;
}

export interface AppState {
  backgroundUrl: string | null;
  layers: { A: VideoLayer; B: VideoLayer };
  isPlaying: boolean;
  playbackRate: number;
  currentTime: number;
  duration: number;
  canvasSize: { width: number; height: number };
  strobeMode: boolean;
  strobeFrameInterval: number;
  syncDrift: number;
  filesLoaded: FilesLoaded;
  filesError: FilesError;
  filesLoading: FilesLoading;

  setBackground: (url: string) => void;
  setLayerVideo: (
    id: 'A' | 'B',
    type: 'color' | 'mask',
    url: string,
    videoWidth?: number,
    videoHeight?: number,
    duration?: number
  ) => void;
  setLayerOpacity: (id: 'A' | 'B', value: number) => void;
  setLayerTint: (id: 'A' | 'B', color: string | null, strength: number) => void;
  setLayerOffset: (id: 'A' | 'B', seconds: number) => void;
  setLayerVisible: (id: 'A' | 'B', visible: boolean) => void;
  setPlaying: (playing: boolean) => void;
  setPlaybackRate: (rate: number) => void;
  seekTo: (time: number) => void;
  setCurrentTime: (time: number) => void;
  setDuration: (duration: number) => void;
  setSyncDrift: (drift: number) => void;
  setCanvasSize: (size: { width: number; height: number }) => void;
  setStrobeMode: (mode: boolean) => void;
  setStrobeInterval: (interval: number) => void;
  setFileError: (slotId: keyof FilesError, error: string | null) => void;
  setFileLoading: (slotId: keyof FilesLoading, loading: boolean) => void;
  reset: () => void;
}

export interface FileSlot {
  id: 'colorA' | 'maskA' | 'colorB' | 'maskB' | 'bg';
  label: string;
  accept: string;
  layerId?: 'A' | 'B';
  type?: 'color' | 'mask';
}

export const FILE_SLOTS: FileSlot[] = [
  { id: 'colorA', label: 'Video A — Color', accept: 'video/*', layerId: 'A', type: 'color' },
  { id: 'maskA', label: 'Video A — Mask', accept: 'video/*', layerId: 'A', type: 'mask' },
  { id: 'colorB', label: 'Video B — Color', accept: 'video/*', layerId: 'B', type: 'color' },
  { id: 'maskB', label: 'Video B — Mask', accept: 'video/*', layerId: 'B', type: 'mask' },
  { id: 'bg', label: 'Background Image', accept: 'image/*' },
];
