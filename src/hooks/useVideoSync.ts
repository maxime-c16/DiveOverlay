import { useStore } from '../store/useStore';
import { mediaRefs } from '../store/mediaRefs';

/** Sync video B to video A's clock. Call from rAF loop. */
export const sync = () => {
  const state = useStore.getState();
  const vA = mediaRefs.get('colorA');
  const vB = mediaRefs.get('colorB');
  if (!vA) return;

  state.setCurrentTime(vA.currentTime);

  if (vB) {
    const targetTimeB = vA.currentTime + state.layers.B.timeOffset;
    const drift = Math.abs(vB.currentTime - targetTimeB);
    state.setSyncDrift(drift * 1000); // ms

    if (drift > 0.033) {
      vB.currentTime = Math.max(0, targetTimeB);
    }
  }

  // Sync mask videos to their color counterparts
  const maskA = mediaRefs.get('maskA');
  if (maskA) {
    maskA.currentTime = vA.currentTime;
  }
  const maskB = mediaRefs.get('maskB');
  if (maskB && vB) {
    maskB.currentTime = vB.currentTime;
  }
};

/** Step one frame forward or backward. */
export const stepFrame = (direction: 1 | -1) => {
  const state = useStore.getState();
  const vA = mediaRefs.get('colorA');
  if (!vA) return;
  const fps = 30;
  const step = direction / fps;
  const newTime = Math.max(0, vA.currentTime + step);
  state.seekTo(newTime);
};

/** Hook for components that need sync/stepFrame — no reactive subscription. */
export const useVideoSync = () => {
  return { sync, stepFrame };
};
