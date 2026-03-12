/**
 * DESIGN 1: "BROADCAST" — Cinematic / Olympic Broadcast Inspired
 *
 * Think NBC Olympics coverage meets ESPN sport science.
 * Dramatic gradients, motion graphics feel, gold accents,
 * broadcast-style lower thirds and scoreboard aesthetics.
 */
import { useRef, useState, useCallback, type DragEvent } from 'react';
import { useStore } from '../../store/useStore';
import { useCanvasRenderer } from '../../hooks/useCanvasRenderer';
import { useFileLoader } from '../../hooks/useFileLoader';
import { useVideoSync } from '../../hooks/useVideoSync';
import { useStrobeCapture } from '../../hooks/useStrobeCapture';
import { useKeyboardShortcuts } from '../../hooks/useKeyboardShortcuts';
import { PreprocessPanel } from '../../components/PreprocessPanel';
import { FILE_SLOTS } from '../../types';

const formatTime = (s: number) => {
  const m = Math.floor(s / 60);
  const sec = (s % 60).toFixed(1);
  return `${m}:${sec.padStart(4, '0')}`;
};

/* ── Drop Zone ─────────────────────────────────────────── */
function DropZone({
  slot,
  onFile,
  loaded,
  loading,
  error,
  accentColor,
}: {
  slot: (typeof FILE_SLOTS)[number];
  onFile: (f: File) => void;
  loaded: boolean;
  loading?: boolean;
  error?: string | null;
  accentColor: string;
}) {
  const [over, setOver] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  const handleDrop = (e: DragEvent) => {
    e.preventDefault();
    setOver(false);
    const file = e.dataTransfer.files[0];
    if (file) onFile(file);
  };

  const borderColor = error
    ? 'rgba(239,68,68,0.5)'
    : loaded
    ? accentColor + '60'
    : over
    ? accentColor + '40'
    : 'rgba(255,255,255,0.06)';

  return (
    <div
      onDragOver={(e) => {
        e.preventDefault();
        setOver(true);
      }}
      onDragLeave={() => setOver(false)}
      onDrop={handleDrop}
      onClick={() => inputRef.current?.click()}
      className="relative cursor-pointer group"
      style={{
        background: error
          ? 'rgba(239,68,68,0.06)'
          : loaded
          ? `linear-gradient(135deg, ${accentColor}18, ${accentColor}08)`
          : over
          ? 'rgba(255,255,255,0.04)'
          : 'rgba(255,255,255,0.015)',
        border: `1px solid ${borderColor}`,
        borderRadius: '4px',
        padding: '10px 14px',
        transition: 'all 0.2s',
      }}
    >
      <input
        ref={inputRef}
        type="file"
        accept={slot.accept}
        className="hidden"
        onChange={(e) => e.target.files?.[0] && onFile(e.target.files[0])}
      />
      <div className="flex items-center gap-2">
        <div
          className="w-2 h-2 rounded-full shrink-0"
          style={{
            background: error ? '#ef4444' : loading ? accentColor + '60' : loaded ? accentColor : 'rgba(255,255,255,0.15)',
            boxShadow: loaded ? `0 0 8px ${accentColor}80` : 'none',
            animation: loading ? 'pulse 1s infinite' : 'none',
          }}
        />
        <span
          className="text-xs tracking-wider uppercase"
          style={{
            color: error ? '#ef4444' : loaded ? accentColor : 'rgba(255,255,255,0.35)',
            fontFamily: "'DM Mono', monospace",
          }}
        >
          {slot.label}
        </span>
        <span className="ml-auto text-[9px] tracking-widest uppercase opacity-50" style={{ color: error ? '#ef4444' : accentColor }}>
          {error ? 'ERROR' : loading ? 'LOADING' : loaded ? 'READY' : ''}
        </span>
      </div>
      {error && (
        <div className="mt-1 text-[9px]" style={{ color: 'rgba(239,68,68,0.7)', fontFamily: "'DM Mono', monospace" }}>
          {error}
        </div>
      )}
    </div>
  );
}

/* ── Layer Controls ────────────────────────────────────── */
function LayerPanel({
  layerId,
  accent,
  label,
}: {
  layerId: 'A' | 'B';
  accent: string;
  label: string;
}) {
  const layer = useStore((s) => s.layers[layerId]);
  const setOpacity = useStore((s) => s.setLayerOpacity);
  const setVisible = useStore((s) => s.setLayerVisible);
  const setTint = useStore((s) => s.setLayerTint);
  const setOffset = useStore((s) => s.setLayerOffset);

  return (
    <div
      className="relative overflow-hidden"
      style={{
        background: `linear-gradient(135deg, rgba(0,0,0,0.6), rgba(0,0,0,0.3))`,
        borderLeft: `3px solid ${accent}`,
        borderRadius: '0 6px 6px 0',
        padding: '16px 18px',
      }}
    >
      {/* Broadcast-style label bar */}
      <div className="flex items-center justify-between mb-4">
        <div className="flex items-center gap-3">
          <div
            className="px-3 py-1 text-xs font-bold tracking-[0.2em] uppercase"
            style={{
              background: `linear-gradient(135deg, ${accent}, ${accent}cc)`,
              color: '#000',
              borderRadius: '2px',
              fontFamily: "'Oswald', sans-serif",
            }}
          >
            {label}
          </div>
          <button
            onClick={() => setVisible(layerId, !layer.visible)}
            className="text-xs tracking-wider uppercase transition-opacity"
            style={{
              opacity: layer.visible ? 1 : 0.3,
              color: accent,
              fontFamily: "'DM Mono', monospace",
            }}
          >
            {layer.visible ? 'ON AIR' : 'OFF'}
          </button>
        </div>
      </div>

      {/* Controls grid */}
      <div className="space-y-3">
        <div>
          <div className="flex justify-between mb-1">
            <span className="text-[10px] tracking-[0.15em] uppercase text-white/40" style={{ fontFamily: "'DM Mono', monospace" }}>
              Opacity
            </span>
            <span className="text-[11px] tabular-nums" style={{ color: accent, fontFamily: "'DM Mono', monospace" }}>
              {Math.round(layer.opacity * 100)}%
            </span>
          </div>
          <input
            type="range"
            min="0"
            max="1"
            step="0.01"
            value={layer.opacity}
            onChange={(e) => setOpacity(layerId, +e.target.value)}
            className="w-full h-1"
            style={
              {
                '--tw-accent': accent,
              } as React.CSSProperties
            }
          />
        </div>

        <div className="flex gap-3">
          <div className="flex-1">
            <span className="text-[10px] tracking-[0.15em] uppercase text-white/40 block mb-1" style={{ fontFamily: "'DM Mono', monospace" }}>
              Tint
            </span>
            <div className="flex items-center gap-2">
              <input
                type="color"
                value={layer.tintColor || accent}
                onChange={(e) => setTint(layerId, e.target.value, layer.tintStrength)}
                className="w-6 h-6 rounded border-0 cursor-pointer bg-transparent"
              />
              <input
                type="range"
                min="0"
                max="1"
                step="0.05"
                value={layer.tintStrength}
                onChange={(e) =>
                  setTint(layerId, layer.tintColor, +e.target.value)
                }
                className="flex-1 h-1"
              />
            </div>
          </div>
        </div>

        <div>
          <span className="text-[10px] tracking-[0.15em] uppercase text-white/40 block mb-1" style={{ fontFamily: "'DM Mono', monospace" }}>
            Time Offset
          </span>
          <div className="flex items-center gap-2">
            <button
              onClick={() => setOffset(layerId, layer.timeOffset - 0.033)}
              className="px-2 py-0.5 text-xs rounded"
              style={{ background: 'rgba(255,255,255,0.06)', color: accent }}
            >
              -
            </button>
            <span className="text-xs tabular-nums flex-1 text-center" style={{ fontFamily: "'DM Mono', monospace", color: accent }}>
              {layer.timeOffset >= 0 ? '+' : ''}
              {layer.timeOffset.toFixed(3)}s
            </span>
            <button
              onClick={() => setOffset(layerId, layer.timeOffset + 0.033)}
              className="px-2 py-0.5 text-xs rounded"
              style={{ background: 'rgba(255,255,255,0.06)', color: accent }}
            >
              +
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

/* ── Main Design ───────────────────────────────────────── */
export default function Design1() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const { handleFileDrop } = useFileLoader();
  const { stepFrame } = useVideoSync();
  const { captureStrobe } = useStrobeCapture(canvasRef);
  const [showPreprocess, setShowPreprocess] = useState(false);

  const isPlaying = useStore(s => s.isPlaying);
  const currentTime = useStore(s => s.currentTime);
  const duration = useStore(s => s.duration);
  const playbackRate = useStore(s => s.playbackRate);
  const syncDrift = useStore(s => s.syncDrift);
  const filesLoaded = useStore(s => s.filesLoaded);
  const canvasSize = useStore(s => s.canvasSize);
  const strobeFrameInterval = useStore(s => s.strobeFrameInterval);
  const setPlaying = useStore(s => s.setPlaying);
  const setPlaybackRate = useStore(s => s.setPlaybackRate);
  const seekTo = useStore(s => s.seekTo);
  const setStrobeInterval = useStore(s => s.setStrobeInterval);
  const filesError = useStore(s => s.filesError);
  const filesLoading = useStore(s => s.filesLoading);

  useCanvasRenderer(canvasRef);
  useKeyboardShortcuts();

  const allLoaded = Object.values(filesLoaded).every(Boolean);

  const handleScrub = useCallback(
    (e: React.ChangeEvent<HTMLInputElement>) => {
      seekTo(+e.target.value);
    },
    [seekTo]
  );

  const getSlotColor = (slotId: string) => {
    if (slotId.includes('A')) return '#f6c944';
    if (slotId.includes('B')) return '#e84855';
    return '#888';
  };

  return (
    <div
      className="w-full h-full flex flex-col"
      style={{
        background: 'linear-gradient(180deg, #08080f 0%, #0c0c18 50%, #0a0a12 100%)',
        fontFamily: "'DM Sans', sans-serif",
      }}
    >
      {/* Google Fonts */}
      <link
        href="https://fonts.googleapis.com/css2?family=Oswald:wght@400;500;600;700&family=DM+Sans:wght@400;500;600;700&family=DM+Mono:wght@400;500&display=swap"
        rel="stylesheet"
      />

      {/* ── Top Bar: Broadcast Header ── */}
      <header
        className="shrink-0 flex items-center justify-between px-6"
        style={{
          height: '56px',
          background: 'linear-gradient(90deg, rgba(246,201,68,0.08), transparent 40%, transparent 60%, rgba(232,72,85,0.08))',
          borderBottom: '1px solid rgba(246,201,68,0.15)',
        }}
      >
        <div className="flex items-center gap-4">
          <div className="flex items-center gap-2">
            <div
              className="w-8 h-8 flex items-center justify-center rounded"
              style={{
                background: 'linear-gradient(135deg, #f6c944, #e84855)',
              }}
            >
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#000" strokeWidth="2.5">
                <path d="M12 2L2 7l10 5 10-5-10-5zM2 17l10 5 10-5M2 12l10 5 10-5" />
              </svg>
            </div>
            <span
              className="text-sm font-bold tracking-[0.3em] uppercase"
              style={{ fontFamily: "'Oswald', sans-serif", color: '#f6c944' }}
            >
              DiveOverlay
            </span>
          </div>
          <div className="h-4 w-px bg-white/10" />
          <span className="text-[10px] tracking-[0.2em] uppercase text-white/30" style={{ fontFamily: "'DM Mono', monospace" }}>
            ANALYSIS SUITE
          </span>
        </div>

        {/* Live indicator */}
        <div className="flex items-center gap-4">
          <button
            onClick={() => setShowPreprocess(true)}
            className="px-3 py-1 text-[10px] tracking-[0.15em] uppercase rounded cursor-pointer transition-colors"
            style={{
              background: 'rgba(255,255,255,0.04)',
              color: 'rgba(255,255,255,0.4)',
              border: '1px solid rgba(255,255,255,0.08)',
              fontFamily: "'DM Mono', monospace",
            }}
          >
            PREPROCESS
          </button>
          {isPlaying && (
            <div className="flex items-center gap-2">
              <div className="w-2 h-2 rounded-full bg-red-500 animate-pulse" />
              <span className="text-[10px] tracking-[0.2em] uppercase text-red-400" style={{ fontFamily: "'DM Mono', monospace" }}>
                PLAYING
              </span>
            </div>
          )}
          <div
            className="px-3 py-1 text-[10px] tracking-[0.15em] uppercase rounded"
            style={{
              background: syncDrift < 33 ? 'rgba(34,197,94,0.15)' : 'rgba(239,68,68,0.15)',
              color: syncDrift < 33 ? '#22c55e' : '#ef4444',
              border: `1px solid ${syncDrift < 33 ? 'rgba(34,197,94,0.3)' : 'rgba(239,68,68,0.3)'}`,
              fontFamily: "'DM Mono', monospace",
            }}
          >
            DRIFT {syncDrift.toFixed(0)}ms
          </div>
        </div>
      </header>

      {/* ── Main Content ── */}
      <div className="flex-1 flex overflow-hidden">
        {/* Canvas Area */}
        <div className="flex-1 flex flex-col items-center justify-center p-4 relative">
          {/* Canvas Container */}
          <div
            className="relative flex items-center justify-center"
            style={{
              width: '100%',
              height: '100%',
              maxHeight: 'calc(100vh - 200px)',
            }}
          >
            <canvas
              ref={canvasRef}
              width={canvasSize.width}
              height={canvasSize.height}
              className="max-w-full max-h-full object-contain"
              style={{
                aspectRatio: `${canvasSize.width}/${canvasSize.height}`,
                border: '1px solid rgba(246,201,68,0.12)',
                borderRadius: '4px',
                boxShadow: '0 0 60px rgba(0,0,0,0.5), 0 0 120px rgba(246,201,68,0.03)',
              }}
            />

            {/* Broadcast-style corner marks */}
            {allLoaded && (
              <>
                <div className="absolute top-2 left-2 w-5 h-5 border-t-2 border-l-2 border-yellow-400/30 rounded-tl" />
                <div className="absolute top-2 right-2 w-5 h-5 border-t-2 border-r-2 border-yellow-400/30 rounded-tr" />
                <div className="absolute bottom-2 left-2 w-5 h-5 border-b-2 border-l-2 border-yellow-400/30 rounded-bl" />
                <div className="absolute bottom-2 right-2 w-5 h-5 border-b-2 border-r-2 border-yellow-400/30 rounded-br" />
              </>
            )}

            {/* Empty state */}
            {!allLoaded && (
              <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
                <div className="text-center">
                  <div className="text-6xl mb-4 opacity-10">🤿</div>
                  <p
                    className="text-xs tracking-[0.3em] uppercase text-white/20"
                    style={{ fontFamily: "'Oswald', sans-serif" }}
                  >
                    Load all five files to begin analysis
                  </p>
                </div>
              </div>
            )}
          </div>

          {/* ── Transport Bar (Broadcast-style lower third) ── */}
          <div
            className="shrink-0 w-full mt-3"
            style={{
              background: 'linear-gradient(90deg, rgba(246,201,68,0.06), rgba(0,0,0,0.6) 20%, rgba(0,0,0,0.6) 80%, rgba(232,72,85,0.06))',
              border: '1px solid rgba(255,255,255,0.04)',
              borderRadius: '6px',
              padding: '12px 20px',
            }}
          >
            {/* Scrubber */}
            <div className="mb-3">
              <input
                type="range"
                min="0"
                max={duration || 1}
                step="0.001"
                value={currentTime}
                onChange={handleScrub}
                className="w-full"
                style={{ accentColor: '#f6c944' }}
              />
            </div>

            <div className="flex items-center justify-between">
              {/* Left: Transport Controls */}
              <div className="flex items-center gap-1">
                {/* Skip back */}
                <button
                  onClick={() => seekTo(currentTime - 5)}
                  className="w-8 h-8 flex items-center justify-center rounded text-white/50 hover:text-white/80 hover:bg-white/5 transition-colors"
                  title="Skip -5s"
                >
                  <svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor">
                    <path d="M11 18V6l-8.5 6 8.5 6zm.5-6l8.5 6V6l-8.5 6z" />
                  </svg>
                </button>
                {/* Frame back */}
                <button
                  onClick={() => stepFrame(-1)}
                  className="w-8 h-8 flex items-center justify-center rounded text-white/50 hover:text-white/80 hover:bg-white/5 transition-colors"
                  title="Frame -1"
                >
                  <svg width="12" height="12" viewBox="0 0 24 24" fill="currentColor">
                    <path d="M6 6h2v12H6zm3.5 6l8.5 6V6z" />
                  </svg>
                </button>
                {/* Play/Pause */}
                <button
                  onClick={() => setPlaying(!isPlaying)}
                  className="w-10 h-10 flex items-center justify-center rounded-full mx-1 transition-all"
                  style={{
                    background: 'linear-gradient(135deg, #f6c944, #e8a832)',
                    color: '#000',
                    boxShadow: isPlaying ? '0 0 20px rgba(246,201,68,0.3)' : 'none',
                  }}
                >
                  {isPlaying ? (
                    <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor">
                      <path d="M6 4h4v16H6zM14 4h4v16h-4z" />
                    </svg>
                  ) : (
                    <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor">
                      <path d="M8 5v14l11-7z" />
                    </svg>
                  )}
                </button>
                {/* Frame forward */}
                <button
                  onClick={() => stepFrame(1)}
                  className="w-8 h-8 flex items-center justify-center rounded text-white/50 hover:text-white/80 hover:bg-white/5 transition-colors"
                  title="Frame +1"
                >
                  <svg width="12" height="12" viewBox="0 0 24 24" fill="currentColor">
                    <path d="M16 18h2V6h-2zM5.5 12l8.5 6V6z" transform="scale(-1,1) translate(-24,0)" />
                  </svg>
                </button>
                {/* Skip forward */}
                <button
                  onClick={() => seekTo(currentTime + 5)}
                  className="w-8 h-8 flex items-center justify-center rounded text-white/50 hover:text-white/80 hover:bg-white/5 transition-colors"
                  title="Skip +5s"
                >
                  <svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor">
                    <path d="M4 18l8.5-6L4 6v12zm9-12v12l8.5-6L13 6z" />
                  </svg>
                </button>
              </div>

              {/* Center: Timecode */}
              <div className="flex items-center gap-3">
                <span
                  className="text-lg tabular-nums tracking-wider"
                  style={{
                    fontFamily: "'DM Mono', monospace",
                    color: '#f6c944',
                    textShadow: '0 0 20px rgba(246,201,68,0.3)',
                  }}
                >
                  {formatTime(currentTime)}
                </span>
                <span className="text-white/20 text-xs">/</span>
                <span
                  className="text-sm tabular-nums tracking-wider text-white/40"
                  style={{ fontFamily: "'DM Mono', monospace" }}
                >
                  {formatTime(duration)}
                </span>
              </div>

              {/* Right: Speed + Strobe */}
              <div className="flex items-center gap-2">
                {[0.25, 0.5, 1, 2].map((r) => (
                  <button
                    key={r}
                    onClick={() => setPlaybackRate(r)}
                    className="px-2 py-1 text-[10px] tracking-wider rounded transition-all"
                    style={{
                      fontFamily: "'DM Mono', monospace",
                      background:
                        playbackRate === r
                          ? 'rgba(246,201,68,0.2)'
                          : 'rgba(255,255,255,0.03)',
                      color: playbackRate === r ? '#f6c944' : 'rgba(255,255,255,0.4)',
                      border: `1px solid ${playbackRate === r ? 'rgba(246,201,68,0.3)' : 'rgba(255,255,255,0.05)'}`,
                    }}
                  >
                    {r}x
                  </button>
                ))}
              </div>
            </div>
          </div>
        </div>

        {/* ── Right Sidebar ── */}
        <aside
          className="shrink-0 flex flex-col gap-3 overflow-y-auto"
          style={{
            width: '280px',
            padding: '16px',
            borderLeft: '1px solid rgba(246,201,68,0.08)',
            background: 'rgba(0,0,0,0.2)',
          }}
        >
          {/* File Slots */}
          <div>
            <div
              className="text-[10px] tracking-[0.25em] uppercase mb-3 text-white/30"
              style={{ fontFamily: "'Oswald', sans-serif" }}
            >
              SOURCE FILES
            </div>
            <div className="space-y-2">
              {FILE_SLOTS.map((slot) => (
                <DropZone
                  key={slot.id}
                  slot={slot}
                  loaded={filesLoaded[slot.id]}
                  loading={filesLoading[slot.id]}
                  error={filesError[slot.id]}
                  accentColor={getSlotColor(slot.id)}
                  onFile={(f) => handleFileDrop(f, slot.id)}
                />
              ))}
            </div>
          </div>

          <div className="h-px bg-white/5 my-1" />

          {/* Layer Controls */}
          <div>
            <div
              className="text-[10px] tracking-[0.25em] uppercase mb-3 text-white/30"
              style={{ fontFamily: "'Oswald', sans-serif" }}
            >
              DIVER LAYERS
            </div>
            <div className="space-y-3">
              <LayerPanel layerId="A" accent="#f6c944" label="DIVER A" />
              <LayerPanel layerId="B" accent="#e84855" label="DIVER B" />
            </div>
          </div>

          <div className="h-px bg-white/5 my-1" />

          {/* Strobe Capture */}
          <div>
            <div
              className="text-[10px] tracking-[0.25em] uppercase mb-3 text-white/30"
              style={{ fontFamily: "'Oswald', sans-serif" }}
            >
              STROBOSCOPIC CAPTURE
            </div>
            <div
              className="p-4 rounded"
              style={{
                background: 'rgba(255,255,255,0.02)',
                border: '1px solid rgba(255,255,255,0.05)',
              }}
            >
              <div className="mb-3">
                <span className="text-[10px] tracking-[0.15em] uppercase text-white/40 block mb-1" style={{ fontFamily: "'DM Mono', monospace" }}>
                  Interval
                </span>
                <div className="flex items-center gap-2">
                  <input
                    type="range"
                    min="50"
                    max="500"
                    step="10"
                    value={strobeFrameInterval}
                    onChange={(e) => setStrobeInterval(+e.target.value)}
                    className="flex-1"
                  />
                  <span className="text-xs tabular-nums text-white/50" style={{ fontFamily: "'DM Mono', monospace" }}>
                    {strobeFrameInterval}ms
                  </span>
                </div>
              </div>
              <button
                onClick={captureStrobe}
                className="w-full py-2 text-xs tracking-[0.2em] uppercase font-semibold rounded transition-all"
                style={{
                  fontFamily: "'Oswald', sans-serif",
                  background: 'linear-gradient(135deg, #f6c944, #e8a832)',
                  color: '#000',
                  boxShadow: '0 0 20px rgba(246,201,68,0.15)',
                }}
              >
                CAPTURE STROBE
              </button>
            </div>
          </div>
        </aside>
      </div>

      {showPreprocess && (
        <PreprocessPanel
          onClose={() => setShowPreprocess(false)}
          accentColor="#f6c944"
          fontFamily="'DM Mono', monospace"
        />
      )}
    </div>
  );
}
