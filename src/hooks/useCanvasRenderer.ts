import { useEffect, useRef } from 'react';
import { useStore } from '../store/useStore';
import { mediaRefs } from '../store/mediaRefs';
import { sync } from './useVideoSync';

const applyTint = (data: Uint8ClampedArray, hexColor: string, strength: number) => {
  const r = parseInt(hexColor.slice(1, 3), 16);
  const g = parseInt(hexColor.slice(3, 5), 16);
  const b = parseInt(hexColor.slice(5, 7), 16);
  const inv = 1 - strength;

  for (let i = 0; i < data.length; i += 4) {
    if (data[i + 3] > 0) {
      data[i] = (data[i] * inv + r * strength) | 0;
      data[i + 1] = (data[i + 1] * inv + g * strength) | 0;
      data[i + 2] = (data[i + 2] * inv + b * strength) | 0;
    }
  }
};

export const useCanvasRenderer = (
  canvasRef: React.RefObject<HTMLCanvasElement | null>
) => {
  const rafIdRef = useRef<number>(0);

  // Cached offscreen canvases
  const offscreenARef = useRef<HTMLCanvasElement | null>(null);
  const offscreenBRef = useRef<HTMLCanvasElement | null>(null);
  const maskCanvasRef = useRef<HTMLCanvasElement | null>(null);

  // Cached 2D contexts
  const mainCtxRef = useRef<CanvasRenderingContext2D | null>(null);
  const offCtxARef = useRef<CanvasRenderingContext2D | null>(null);
  const offCtxBRef = useRef<CanvasRenderingContext2D | null>(null);
  const maskCtxRef = useRef<CanvasRenderingContext2D | null>(null);

  // Pre-allocated processing size tracking
  const procSizeRef = useRef({ w: 0, h: 0 });

  // Dirty-check refs
  const lastTimeARef = useRef(-1);
  const lastTimeBRef = useRef(-1);
  const lastOpacityARef = useRef(-1);
  const lastOpacityBRef = useRef(-1);
  const lastVisibleARef = useRef(true);
  const lastVisibleBRef = useRef(true);
  const lastTintARef = useRef('');
  const lastTintBRef = useRef('');
  const lastBgUrlRef = useRef<string | null>(null);

  const ensureOffscreen = (width: number, height: number) => {
    if (!offscreenARef.current) {
      offscreenARef.current = document.createElement('canvas');
    }
    if (!offscreenBRef.current) {
      offscreenBRef.current = document.createElement('canvas');
    }
    if (!maskCanvasRef.current) {
      maskCanvasRef.current = document.createElement('canvas');
    }

    const canvases = [offscreenARef.current, offscreenBRef.current, maskCanvasRef.current];
    let sizeChanged = false;
    for (const c of canvases) {
      if (c.width !== width || c.height !== height) {
        c.width = width;
        c.height = height;
        sizeChanged = true;
      }
    }

    // Re-acquire contexts after size change (canvas resize clears context state)
    if (sizeChanged || !offCtxARef.current) {
      offCtxARef.current = offscreenARef.current.getContext('2d', { willReadFrequently: true })!;
      offCtxBRef.current = offscreenBRef.current.getContext('2d', { willReadFrequently: true })!;
      maskCtxRef.current = maskCanvasRef.current.getContext('2d', { willReadFrequently: true })!;
    }

    procSizeRef.current = { w: width, h: height };
  };

  useEffect(() => {
    const renderFrame = () => {
      const canvas = canvasRef.current;
      if (!canvas) {
        rafIdRef.current = requestAnimationFrame(renderFrame);
        return;
      }

      const store = useStore.getState();

      if (store.isPlaying) {
        sync();
      }

      // Cache main context
      if (!mainCtxRef.current) {
        mainCtxRef.current = canvas.getContext('2d')!;
      }
      const ctx = mainCtxRef.current;
      const { width, height } = canvas;

      // Use half-resolution for processing
      const procW = Math.round(width / 2);
      const procH = Math.round(height / 2);

      // Get video elements from mediaRefs
      const vAColor = mediaRefs.get('colorA');
      const vAMask = mediaRefs.get('maskA');
      const vBColor = mediaRefs.get('colorB');
      const vBMask = mediaRefs.get('maskB');
      const background = mediaRefs.getBackground();

      // Dirty check: skip rendering if nothing changed
      const layerA = store.layers.A;
      const layerB = store.layers.B;
      const timeA = vAColor?.currentTime ?? -1;
      const timeB = vBColor?.currentTime ?? -1;
      const tintKeyA = `${layerA.tintColor}:${layerA.tintStrength}`;
      const tintKeyB = `${layerB.tintColor}:${layerB.tintStrength}`;

      const isDirty =
        timeA !== lastTimeARef.current ||
        timeB !== lastTimeBRef.current ||
        layerA.opacity !== lastOpacityARef.current ||
        layerB.opacity !== lastOpacityBRef.current ||
        layerA.visible !== lastVisibleARef.current ||
        layerB.visible !== lastVisibleBRef.current ||
        tintKeyA !== lastTintARef.current ||
        tintKeyB !== lastTintBRef.current ||
        store.backgroundUrl !== lastBgUrlRef.current;

      if (!isDirty) {
        rafIdRef.current = requestAnimationFrame(renderFrame);
        return;
      }

      // Update dirty-check refs
      lastTimeARef.current = timeA;
      lastTimeBRef.current = timeB;
      lastOpacityARef.current = layerA.opacity;
      lastOpacityBRef.current = layerB.opacity;
      lastVisibleARef.current = layerA.visible;
      lastVisibleBRef.current = layerB.visible;
      lastTintARef.current = tintKeyA;
      lastTintBRef.current = tintKeyB;
      lastBgUrlRef.current = store.backgroundUrl;

      ensureOffscreen(procW, procH);

      // Step 1: Draw background
      if (background) {
        ctx.drawImage(background, 0, 0, width, height);
      } else {
        ctx.fillStyle = '#1a1a2e';
        ctx.fillRect(0, 0, width, height);
      }

      // Step 2: For each visible layer
      const layerConfigs: {
        id: 'A' | 'B';
        colorVideo: HTMLVideoElement | undefined;
        maskVideo: HTMLVideoElement | undefined;
        offCtx: CanvasRenderingContext2D | null;
        offCanvas: HTMLCanvasElement | null;
      }[] = [
        { id: 'A', colorVideo: vAColor, maskVideo: vAMask, offCtx: offCtxARef.current, offCanvas: offscreenARef.current },
        { id: 'B', colorVideo: vBColor, maskVideo: vBMask, offCtx: offCtxBRef.current, offCanvas: offscreenBRef.current },
      ];

      for (const { id, colorVideo, maskVideo, offCtx, offCanvas } of layerConfigs) {
        const layer = store.layers[id];
        if (!layer.visible || !colorVideo || !maskVideo || !offCtx || !offCanvas)
          continue;

        const maskCtx = maskCtxRef.current!;

        // Draw color frame to offscreen
        offCtx.drawImage(colorVideo, 0, 0, procW, procH);
        const colorData = offCtx.getImageData(0, 0, procW, procH);

        // Draw mask to mask canvas
        maskCtx.drawImage(maskVideo, 0, 0, procW, procH);
        const maskData = maskCtx.getImageData(0, 0, procW, procH);

        // Apply mask as alpha channel
        const cd = colorData.data;
        const md = maskData.data;
        for (let i = 0; i < cd.length; i += 4) {
          cd[i + 3] = md[i]; // red channel of greyscale mask as alpha
        }

        // Optional: apply tint
        if (layer.tintColor && layer.tintStrength > 0) {
          applyTint(cd, layer.tintColor, layer.tintStrength);
        }

        offCtx.putImageData(colorData, 0, 0);

        // Composite onto main canvas (upscale from half-res)
        ctx.globalAlpha = layer.opacity;
        ctx.drawImage(offCanvas, 0, 0, procW, procH, 0, 0, width, height);
        ctx.globalAlpha = 1.0;
      }

      rafIdRef.current = requestAnimationFrame(renderFrame);
    };

    rafIdRef.current = requestAnimationFrame(renderFrame);

    return () => {
      cancelAnimationFrame(rafIdRef.current);
    };
  }, [canvasRef]);
};
