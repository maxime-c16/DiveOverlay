import { useCallback } from 'react';
import { useStore } from '../store/useStore';
import { mediaRefs } from '../store/mediaRefs';

export const useStrobeCapture = (
  canvasRef: React.RefObject<HTMLCanvasElement | null>
) => {
  const captureStrobe = useCallback(async () => {
    const mainCanvas = canvasRef.current;
    if (!mainCanvas) return;

    const vA = mediaRefs.get('colorA');
    if (!vA) return;

    const store = useStore.getState();
    store.setPlaying(false);

    const strobeCanvas = document.createElement('canvas');
    strobeCanvas.width = mainCanvas.width;
    strobeCanvas.height = mainCanvas.height;
    const strobeCtx = strobeCanvas.getContext('2d')!;

    // Draw background once
    const background = mediaRefs.getBackground();
    if (background) {
      strobeCtx.drawImage(background, 0, 0, strobeCanvas.width, strobeCanvas.height);
    } else {
      strobeCtx.fillStyle = '#1a1a2e';
      strobeCtx.fillRect(0, 0, strobeCanvas.width, strobeCanvas.height);
    }

    const totalDuration = vA.duration;
    const intervalSec = store.strobeFrameInterval / 1000;
    const times: number[] = [];
    for (let t = 0; t < totalDuration; t += intervalSec) {
      times.push(t);
    }

    for (const t of times) {
      vA.currentTime = t;
      await new Promise<void>((resolve) => {
        let resolved = false;
        const handler = () => {
          if (resolved) return;
          resolved = true;
          vA.removeEventListener('seeked', handler);
          resolve();
        };
        vA.addEventListener('seeked', handler);
        setTimeout(() => {
          if (!resolved) {
            resolved = true;
            vA.removeEventListener('seeked', handler);
            resolve();
          }
        }, 200);
      });

      // Wait a frame for rendering
      await new Promise((r) => setTimeout(r, 50));

      // Draw current main canvas state onto strobe canvas
      strobeCtx.globalAlpha = 0.9;
      strobeCtx.globalCompositeOperation = 'source-over';
      strobeCtx.drawImage(mainCanvas, 0, 0);
    }

    // Export
    strobeCanvas.toBlob((blob) => {
      if (!blob) return;
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `strobe_${Date.now()}.png`;
      a.click();
      URL.revokeObjectURL(url);
    }, 'image/png');
  }, [canvasRef]);

  return { captureStrobe };
};
