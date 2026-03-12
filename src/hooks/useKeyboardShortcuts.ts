import { useEffect } from 'react';
import { useStore } from '../store/useStore';
import { stepFrame } from './useVideoSync';

const RATES = [0.25, 0.5, 1, 2];

export const useKeyboardShortcuts = () => {
  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      // Don't capture if user is typing in an input
      const tag = (e.target as HTMLElement).tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;

      const state = useStore.getState();

      switch (e.code) {
        case 'Space':
          e.preventDefault();
          state.setPlaying(!state.isPlaying);
          break;

        case 'ArrowLeft':
          e.preventDefault();
          if (e.shiftKey) {
            state.seekTo(state.currentTime - 5);
          } else {
            stepFrame(-1);
          }
          break;

        case 'ArrowRight':
          e.preventDefault();
          if (e.shiftKey) {
            state.seekTo(state.currentTime + 5);
          } else {
            stepFrame(1);
          }
          break;

        case 'BracketLeft': {
          // Decrease playback rate
          const idx = RATES.indexOf(state.playbackRate);
          if (idx > 0) {
            state.setPlaybackRate(RATES[idx - 1]);
          }
          break;
        }

        case 'BracketRight': {
          // Increase playback rate
          const idx = RATES.indexOf(state.playbackRate);
          if (idx < RATES.length - 1) {
            state.setPlaybackRate(RATES[idx + 1]);
          }
          break;
        }

        case 'Digit1':
          if (!e.ctrlKey && !e.metaKey) {
            state.setLayerVisible('A', !state.layers.A.visible);
          }
          break;

        case 'Digit2':
          if (!e.ctrlKey && !e.metaKey) {
            state.setLayerVisible('B', !state.layers.B.visible);
          }
          break;
      }
    };

    window.addEventListener('keydown', handler);
    return () => window.removeEventListener('keydown', handler);
  }, []);
};
