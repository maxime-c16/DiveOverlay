/**
 * Web Worker for pixel-level mask application and tint overlay.
 * Receives color + mask pixel data, applies mask as alpha and optional tint,
 * returns the modified color buffer via Transferable (zero-copy).
 */

interface MaskApplyMessage {
  colorBuffer: ArrayBuffer;
  maskBuffer: ArrayBuffer;
  width: number;
  height: number;
  tintColor: string | null;
  tintStrength: number;
}

self.onmessage = (e: MessageEvent<MaskApplyMessage>) => {
  const { colorBuffer, maskBuffer, width, height, tintColor, tintStrength } = e.data;

  const cd = new Uint8ClampedArray(colorBuffer);
  const md = new Uint8ClampedArray(maskBuffer);

  // Apply mask as alpha channel (red channel of greyscale mask)
  for (let i = 0; i < cd.length; i += 4) {
    cd[i + 3] = md[i];
  }

  // Apply tint if specified
  if (tintColor && tintStrength > 0) {
    const r = parseInt(tintColor.slice(1, 3), 16);
    const g = parseInt(tintColor.slice(3, 5), 16);
    const b = parseInt(tintColor.slice(5, 7), 16);
    const inv = 1 - tintStrength;

    for (let i = 0; i < cd.length; i += 4) {
      if (cd[i + 3] > 0) {
        cd[i] = (cd[i] * inv + r * tintStrength) | 0;
        cd[i + 1] = (cd[i + 1] * inv + g * tintStrength) | 0;
        cd[i + 2] = (cd[i + 2] * inv + b * tintStrength) | 0;
      }
    }
  }

  // Transfer back — zero-copy
  (self as unknown as Worker).postMessage(
    { colorBuffer: cd.buffer, width, height },
    [cd.buffer]
  );
};
