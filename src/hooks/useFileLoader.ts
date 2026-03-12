import { useCallback } from 'react';
import { useStore } from '../store/useStore';
import { mediaRefs } from '../store/mediaRefs';
import type { MediaKey } from '../store/mediaRefs';

const VALID_VIDEO_TYPES = ['video/mp4', 'video/webm', 'video/ogg', 'video/quicktime'];
const VALID_IMAGE_TYPES = ['image/jpeg', 'image/png', 'image/webp', 'image/bmp', 'image/gif'];

export const useFileLoader = () => {
  const loadVideo = useCallback(
    (
      file: File,
      layerId: 'A' | 'B',
      type: 'color' | 'mask'
    ): Promise<HTMLVideoElement> => {
      const slotId = `${type}${layerId}` as 'colorA' | 'maskA' | 'colorB' | 'maskB';
      const store = useStore.getState();

      // Validate file type
      if (!VALID_VIDEO_TYPES.includes(file.type) && !file.type.startsWith('video/')) {
        const error = `Invalid file type: ${file.type || 'unknown'}. Expected a video file.`;
        store.setFileError(slotId, error);
        return Promise.reject(new Error(error));
      }

      store.setFileError(slotId, null);
      store.setFileLoading(slotId, true);

      // Release previous video element before loading new one
      mediaRefs.releaseVideo(slotId as MediaKey);

      return new Promise((resolve, reject) => {
        const video = document.createElement('video');
        const url = URL.createObjectURL(file);

        video.src = url;
        video.muted = true;
        video.loop = false;
        video.preload = 'auto';
        video.playsInline = true;

        video.onloadedmetadata = () => {
          const s = useStore.getState();
          // Store video in mediaRefs
          mediaRefs.set(slotId as MediaKey, video);
          s.setLayerVideo(
            layerId,
            type,
            url,
            video.videoWidth,
            video.videoHeight,
            video.duration
          );
          s.setFileLoading(slotId, false);
          resolve(video);
        };

        video.onerror = () => {
          URL.revokeObjectURL(url);
          const s = useStore.getState();
          s.setFileError(slotId, `Failed to load ${type} video for layer ${layerId}`);
          s.setFileLoading(slotId, false);
          reject(new Error(`Failed to load ${type} video for layer ${layerId}`));
        };
      });
    },
    []
  );

  const loadBackground = useCallback(
    async (file: File) => {
      const store = useStore.getState();

      // Validate file type
      if (!VALID_IMAGE_TYPES.includes(file.type) && !file.type.startsWith('image/')) {
        const error = `Invalid file type: ${file.type || 'unknown'}. Expected an image file.`;
        store.setFileError('bg', error);
        throw new Error(error);
      }

      store.setFileError('bg', null);
      store.setFileLoading('bg', true);

      // Release previous background before loading new one
      mediaRefs.releaseBackground();

      try {
        const url = URL.createObjectURL(file);
        const img = await createImageBitmap(file);
        mediaRefs.set('background', img);
        const s = useStore.getState();
        s.setBackground(url);
        s.setFileLoading('bg', false);
      } catch (e) {
        const s = useStore.getState();
        s.setFileError('bg', 'Failed to load background image');
        s.setFileLoading('bg', false);
        throw e;
      }
    },
    []
  );

  const handleFileDrop = useCallback(
    async (
      file: File,
      slotId: 'colorA' | 'maskA' | 'colorB' | 'maskB' | 'bg'
    ) => {
      if (slotId === 'bg') {
        return loadBackground(file);
      }
      const layerId = slotId.endsWith('A') ? 'A' : 'B';
      const type = slotId.startsWith('color') ? 'color' : 'mask';
      return loadVideo(file, layerId as 'A' | 'B', type);
    },
    [loadVideo, loadBackground]
  );

  return { handleFileDrop, loadVideo, loadBackground };
};
