/**
 * DESIGN 3: "EDITORIAL" — Minimal / Swiss Design / Editorial
 *
 * Think Dieter Rams meets Helvetica documentary meets
 * high-end architectural photography portfolio.
 * Maximum whitespace (on dark), extreme typographic precision,
 * hairline rules, restrained color, elegant motion.
 * The canvas IS the page; controls are whisper-quiet.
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

const fmtTime = (s: number) => {
  const m = Math.floor(s / 60);
  const sec = s % 60;
  return `${m}:${sec.toFixed(1).padStart(4, '0')}`;
};

/* ── Minimal File Slot ─────────────────────────────────── */
function MinimalSlot({
  slot,
  onFile,
  loaded,
  loading,
  error,
}: {
  slot: (typeof FILE_SLOTS)[number];
  onFile: (f: File) => void;
  loaded: boolean;
  loading?: boolean;
  error?: string | null;
}) {
  const [over, setOver] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  const handleDrop = (e: DragEvent) => {
    e.preventDefault();
    setOver(false);
    const file = e.dataTransfer.files[0];
    if (file) onFile(file);
  };

  return (
    <div
      onDragOver={(e) => {
        e.preventDefault();
        setOver(true);
      }}
      onDragLeave={() => setOver(false)}
      onDrop={handleDrop}
      onClick={() => inputRef.current?.click()}
      className="cursor-pointer group"
      style={{
        padding: '12px 0',
        borderBottom: '0.5px solid rgba(255,255,255,0.06)',
        transition: 'all 0.3s cubic-bezier(0.16, 1, 0.3, 1)',
        background: over ? 'rgba(255,255,255,0.02)' : 'transparent',
      }}
    >
      <input
        ref={inputRef}
        type="file"
        accept={slot.accept}
        className="hidden"
        onChange={(e) => e.target.files?.[0] && onFile(e.target.files[0])}
      />
      <div className="flex items-center justify-between">
        <span
          style={{
            fontSize: '12px',
            fontFamily: "'Cormorant Garamond', serif",
            fontWeight: 400,
            letterSpacing: '0.04em',
            color: error ? 'rgba(239,68,68,0.7)' : loaded ? 'rgba(255,255,255,0.9)' : 'rgba(255,255,255,0.2)',
            fontStyle: loaded ? 'normal' : 'italic',
            transition: 'color 0.3s',
          }}
        >
          {slot.label.replace('—', '/')}
        </span>
        <span
          style={{
            width: '6px',
            height: '6px',
            borderRadius: '50%',
            background: error ? 'rgba(239,68,68,0.7)' : loading ? 'rgba(255,255,255,0.3)' : loaded ? 'rgba(255,255,255,0.7)' : 'transparent',
            border: loaded || error ? 'none' : '0.5px solid rgba(255,255,255,0.15)',
            transition: 'all 0.3s',
            animation: loading ? 'pulse 1s infinite' : 'none',
          }}
        />
      </div>
    </div>
  );
}

/* ── Slider with Label ─────────────────────────────────── */
function EditorialSlider({
  label,
  value,
  min,
  max,
  step,
  onChange,
  displayValue,
}: {
  label: string;
  value: number;
  min: number;
  max: number;
  step: number;
  onChange: (v: number) => void;
  displayValue: string;
}) {
  return (
    <div style={{ marginBottom: '16px' }}>
      <div className="flex justify-between mb-2">
        <span
          style={{
            fontSize: '9px',
            letterSpacing: '0.15em',
            textTransform: 'uppercase',
            color: 'rgba(255,255,255,0.25)',
            fontFamily: "'Cormorant Garamond', serif",
            fontWeight: 600,
          }}
        >
          {label}
        </span>
        <span
          style={{
            fontSize: '11px',
            color: 'rgba(255,255,255,0.5)',
            fontFamily: "'Tabular', 'SF Mono', monospace",
            fontVariantNumeric: 'tabular-nums',
          }}
        >
          {displayValue}
        </span>
      </div>
      <input
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(e) => onChange(+e.target.value)}
        className="w-full"
        style={{ height: '1px', opacity: 0.5 }}
      />
    </div>
  );
}

/* ── Layer Card ────────────────────────────────────────── */
function LayerCard({
  layerId,
  number,
}: {
  layerId: 'A' | 'B';
  number: string;
}) {
  const layer = useStore((s) => s.layers[layerId]);
  const setOpacity = useStore((s) => s.setLayerOpacity);
  const setVisible = useStore((s) => s.setLayerVisible);
  const setTint = useStore((s) => s.setLayerTint);
  const setOffset = useStore((s) => s.setLayerOffset);

  return (
    <div>
      {/* Elegant section heading */}
      <div className="flex items-baseline justify-between mb-4">
        <div className="flex items-baseline gap-3">
          <span
            style={{
              fontSize: '32px',
              fontFamily: "'Cormorant Garamond', serif",
              fontWeight: 300,
              color: 'rgba(255,255,255,0.08)',
              lineHeight: 1,
            }}
          >
            {number}
          </span>
          <span
            style={{
              fontSize: '11px',
              letterSpacing: '0.2em',
              textTransform: 'uppercase',
              color: 'rgba(255,255,255,0.4)',
              fontFamily: "'Cormorant Garamond', serif",
              fontWeight: 600,
            }}
          >
            Diver {layerId}
          </span>
        </div>
        <button
          onClick={() => setVisible(layerId, !layer.visible)}
          style={{
            fontSize: '10px',
            letterSpacing: '0.1em',
            color: layer.visible ? 'rgba(255,255,255,0.5)' : 'rgba(255,255,255,0.15)',
            background: 'none',
            border: 'none',
            cursor: 'pointer',
            fontFamily: "'Cormorant Garamond', serif",
            fontStyle: 'italic',
            transition: 'color 0.3s',
          }}
        >
          {layer.visible ? 'visible' : 'hidden'}
        </button>
      </div>

      <EditorialSlider
        label="Opacity"
        value={layer.opacity}
        min={0}
        max={1}
        step={0.01}
        onChange={(v) => setOpacity(layerId, v)}
        displayValue={`${Math.round(layer.opacity * 100)}`}
      />

      <div className="flex items-center gap-3 mb-4">
        <span
          style={{
            fontSize: '9px',
            letterSpacing: '0.15em',
            textTransform: 'uppercase',
            color: 'rgba(255,255,255,0.25)',
            fontFamily: "'Cormorant Garamond', serif",
            fontWeight: 600,
          }}
        >
          Tint
        </span>
        <input
          type="color"
          value={layer.tintColor || (layerId === 'A' ? '#3b82f6' : '#ef4444')}
          onChange={(e) => setTint(layerId, e.target.value, layer.tintStrength)}
          className="w-5 h-5 border-0 bg-transparent cursor-pointer"
          style={{ opacity: 0.6 }}
        />
        <input
          type="range"
          min="0"
          max="1"
          step="0.05"
          value={layer.tintStrength}
          onChange={(e) => setTint(layerId, layer.tintColor, +e.target.value)}
          className="flex-1"
          style={{ height: '1px', opacity: 0.5 }}
        />
      </div>

      <div className="flex items-center justify-between">
        <span
          style={{
            fontSize: '9px',
            letterSpacing: '0.15em',
            textTransform: 'uppercase',
            color: 'rgba(255,255,255,0.25)',
            fontFamily: "'Cormorant Garamond', serif",
            fontWeight: 600,
          }}
        >
          Offset
        </span>
        <div className="flex items-center gap-2">
          <button
            onClick={() => setOffset(layerId, layer.timeOffset - 0.033)}
            style={{
              fontSize: '14px',
              color: 'rgba(255,255,255,0.2)',
              background: 'none',
              border: 'none',
              cursor: 'pointer',
              lineHeight: 1,
            }}
          >
            −
          </button>
          <span
            style={{
              fontSize: '12px',
              color: 'rgba(255,255,255,0.5)',
              fontVariantNumeric: 'tabular-nums',
              minWidth: '60px',
              textAlign: 'center',
            }}
          >
            {layer.timeOffset >= 0 ? '+' : ''}{layer.timeOffset.toFixed(3)}s
          </span>
          <button
            onClick={() => setOffset(layerId, layer.timeOffset + 0.033)}
            style={{
              fontSize: '14px',
              color: 'rgba(255,255,255,0.2)',
              background: 'none',
              border: 'none',
              cursor: 'pointer',
              lineHeight: 1,
            }}
          >
            +
          </button>
        </div>
      </div>
    </div>
  );
}

/* ── Main Design ───────────────────────────────────────── */
export default function Design3() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const { handleFileDrop } = useFileLoader();
  const { stepFrame } = useVideoSync();
  const { captureStrobe } = useStrobeCapture(canvasRef);
  const [panelOpen, setPanelOpen] = useState(true);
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

  return (
    <div
      className="w-full h-full flex flex-col"
      style={{
        background: '#0e0e0e',
        fontFamily: "'Cormorant Garamond', serif",
      }}
    >
      <link
        href="https://fonts.googleapis.com/css2?family=Cormorant+Garamond:ital,wght@0,300;0,400;0,500;0,600;0,700;1,300;1,400&display=swap"
        rel="stylesheet"
      />

      {/* ── Minimal Header ── */}
      <header
        className="shrink-0 flex items-center justify-between"
        style={{
          padding: '20px 32px 16px',
          borderBottom: '0.5px solid rgba(255,255,255,0.06)',
        }}
      >
        <div className="flex items-baseline gap-6">
          <span
            style={{
              fontSize: '18px',
              fontWeight: 300,
              letterSpacing: '0.3em',
              textTransform: 'uppercase',
              color: 'rgba(255,255,255,0.8)',
            }}
          >
            DiveOverlay
          </span>
          <span
            style={{
              fontSize: '10px',
              fontStyle: 'italic',
              color: 'rgba(255,255,255,0.2)',
              fontWeight: 300,
            }}
          >
            comparative analysis
          </span>
        </div>

        <div className="flex items-center gap-6">
          {/* Drift - whisper quiet */}
          <span
            style={{
              fontSize: '10px',
              color: syncDrift < 33 ? 'rgba(255,255,255,0.2)' : 'rgba(239,68,68,0.5)',
              fontVariantNumeric: 'tabular-nums',
              transition: 'color 0.3s',
            }}
          >
            {syncDrift.toFixed(0)}ms drift
          </span>

          {/* Preprocess */}
          <button
            onClick={() => setShowPreprocess(true)}
            style={{
              fontSize: '10px',
              letterSpacing: '0.15em',
              textTransform: 'uppercase',
              color: 'rgba(255,255,255,0.25)',
              background: 'none',
              border: 'none',
              cursor: 'pointer',
              fontFamily: "'Cormorant Garamond', serif",
              fontWeight: 600,
              transition: 'color 0.3s',
            }}
          >
            Preprocess
          </button>

          {/* Panel toggle */}
          <button
            onClick={() => setPanelOpen(!panelOpen)}
            style={{
              fontSize: '10px',
              letterSpacing: '0.15em',
              textTransform: 'uppercase',
              color: 'rgba(255,255,255,0.25)',
              background: 'none',
              border: 'none',
              cursor: 'pointer',
              fontFamily: "'Cormorant Garamond', serif",
              fontWeight: 600,
              transition: 'color 0.3s',
            }}
          >
            {panelOpen ? 'Collapse' : 'Expand'}
          </button>
        </div>
      </header>

      {/* ── Content ── */}
      <div className="flex-1 flex overflow-hidden">
        {/* Canvas — dominates */}
        <div className="flex-1 flex items-center justify-center" style={{ padding: '24px' }}>
          <div className="relative w-full h-full flex items-center justify-center">
            <canvas
              ref={canvasRef}
              width={canvasSize.width}
              height={canvasSize.height}
              className="max-w-full max-h-full object-contain"
              style={{
                maxHeight: 'calc(100vh - 180px)',
                aspectRatio: `${canvasSize.width}/${canvasSize.height}`,
                boxShadow: '0 40px 120px rgba(0,0,0,0.4)',
              }}
            />

            {/* Empty state — poetic */}
            {!allLoaded && (
              <div className="absolute inset-0 flex items-center justify-center">
                <div className="text-center" style={{ maxWidth: '280px' }}>
                  <div
                    style={{
                      fontSize: '48px',
                      fontWeight: 300,
                      color: 'rgba(255,255,255,0.04)',
                      lineHeight: 1,
                      marginBottom: '16px',
                      fontStyle: 'italic',
                    }}
                  >
                    {Object.values(filesLoaded).filter(Boolean).length}/5
                  </div>
                  <p
                    style={{
                      fontSize: '13px',
                      fontStyle: 'italic',
                      color: 'rgba(255,255,255,0.15)',
                      fontWeight: 300,
                      lineHeight: 1.8,
                    }}
                  >
                    Load your source files to begin.
                    <br />
                    Two divers, two masks, one background.
                  </p>
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Right Panel — slides in/out */}
        <aside
          className="shrink-0 overflow-y-auto transition-all duration-500"
          style={{
            width: panelOpen ? '300px' : '0px',
            opacity: panelOpen ? 1 : 0,
            borderLeft: panelOpen ? '0.5px solid rgba(255,255,255,0.06)' : 'none',
            padding: panelOpen ? '24px 28px' : '0',
            overflow: panelOpen ? 'auto' : 'hidden',
          }}
        >
          {/* Sources */}
          <div style={{ marginBottom: '36px' }}>
            <div
              style={{
                fontSize: '9px',
                letterSpacing: '0.25em',
                textTransform: 'uppercase',
                color: 'rgba(255,255,255,0.2)',
                fontWeight: 600,
                marginBottom: '8px',
              }}
            >
              Sources
            </div>
            {FILE_SLOTS.map((slot) => (
              <MinimalSlot
                key={slot.id}
                slot={slot}
                loaded={filesLoaded[slot.id]}
                loading={filesLoading[slot.id]}
                error={filesError[slot.id]}
                onFile={(f) => handleFileDrop(f, slot.id)}
              />
            ))}
          </div>

          {/* Hairline divider */}
          <div style={{ height: '0.5px', background: 'rgba(255,255,255,0.06)', margin: '0 0 32px' }} />

          {/* Layers */}
          <div style={{ marginBottom: '36px' }}>
            <LayerCard layerId="A" number="01" />
          </div>

          <div style={{ height: '0.5px', background: 'rgba(255,255,255,0.06)', margin: '0 0 32px' }} />

          <div style={{ marginBottom: '36px' }}>
            <LayerCard layerId="B" number="02" />
          </div>

          <div style={{ height: '0.5px', background: 'rgba(255,255,255,0.06)', margin: '0 0 32px' }} />

          {/* Strobe */}
          <div>
            <div className="flex items-baseline gap-3 mb-4">
              <span
                style={{
                  fontSize: '32px',
                  fontFamily: "'Cormorant Garamond', serif",
                  fontWeight: 300,
                  color: 'rgba(255,255,255,0.08)',
                  lineHeight: 1,
                }}
              >
                03
              </span>
              <span
                style={{
                  fontSize: '11px',
                  letterSpacing: '0.2em',
                  textTransform: 'uppercase',
                  color: 'rgba(255,255,255,0.4)',
                  fontFamily: "'Cormorant Garamond', serif",
                  fontWeight: 600,
                }}
              >
                Strobe
              </span>
            </div>

            <EditorialSlider
              label="Interval"
              value={strobeFrameInterval}
              min={50}
              max={500}
              step={10}
              onChange={(v) => setStrobeInterval(v)}
              displayValue={`${strobeFrameInterval}ms`}
            />

            <button
              onClick={captureStrobe}
              className="w-full cursor-pointer transition-all"
              style={{
                fontSize: '10px',
                letterSpacing: '0.2em',
                textTransform: 'uppercase',
                color: 'rgba(255,255,255,0.4)',
                background: 'rgba(255,255,255,0.03)',
                border: '0.5px solid rgba(255,255,255,0.1)',
                padding: '10px',
                fontFamily: "'Cormorant Garamond', serif",
                fontWeight: 600,
                transition: 'all 0.3s',
              }}
              onMouseEnter={(e) => {
                e.currentTarget.style.background = 'rgba(255,255,255,0.06)';
                e.currentTarget.style.color = 'rgba(255,255,255,0.7)';
              }}
              onMouseLeave={(e) => {
                e.currentTarget.style.background = 'rgba(255,255,255,0.03)';
                e.currentTarget.style.color = 'rgba(255,255,255,0.4)';
              }}
            >
              Capture Strobe
            </button>
          </div>
        </aside>
      </div>

      {/* ── Bottom Transport — clean and minimal ── */}
      <footer
        className="shrink-0"
        style={{
          padding: '16px 32px 20px',
          borderTop: '0.5px solid rgba(255,255,255,0.06)',
        }}
      >
        {/* Scrubber */}
        <div style={{ marginBottom: '12px' }}>
          <input
            type="range"
            min="0"
            max={duration || 1}
            step="0.001"
            value={currentTime}
            onChange={handleScrub}
            className="w-full"
            style={{ height: '1px', opacity: 0.4 }}
          />
        </div>

        <div className="flex items-center justify-between">
          {/* Time */}
          <div className="flex items-baseline gap-2">
            <span
              style={{
                fontSize: '20px',
                fontWeight: 300,
                color: 'rgba(255,255,255,0.6)',
                fontVariantNumeric: 'tabular-nums',
                letterSpacing: '0.05em',
              }}
            >
              {fmtTime(currentTime)}
            </span>
            <span
              style={{
                fontSize: '11px',
                fontStyle: 'italic',
                color: 'rgba(255,255,255,0.15)',
                fontWeight: 300,
              }}
            >
              of {fmtTime(duration)}
            </span>
          </div>

          {/* Transport Controls — minimal symbols */}
          <div className="flex items-center gap-4">
            <button
              onClick={() => seekTo(currentTime - 5)}
              style={{
                fontSize: '11px',
                color: 'rgba(255,255,255,0.2)',
                background: 'none',
                border: 'none',
                cursor: 'pointer',
                transition: 'color 0.2s',
              }}
              onMouseEnter={(e) => (e.currentTarget.style.color = 'rgba(255,255,255,0.6)')}
              onMouseLeave={(e) => (e.currentTarget.style.color = 'rgba(255,255,255,0.2)')}
            >
              −5s
            </button>
            <button
              onClick={() => stepFrame(-1)}
              style={{
                fontSize: '14px',
                color: 'rgba(255,255,255,0.2)',
                background: 'none',
                border: 'none',
                cursor: 'pointer',
                transition: 'color 0.2s',
              }}
              onMouseEnter={(e) => (e.currentTarget.style.color = 'rgba(255,255,255,0.6)')}
              onMouseLeave={(e) => (e.currentTarget.style.color = 'rgba(255,255,255,0.2)')}
            >
              ‹
            </button>
            <button
              onClick={() => setPlaying(!isPlaying)}
              className="transition-all"
              style={{
                width: '36px',
                height: '36px',
                borderRadius: '50%',
                border: '0.5px solid rgba(255,255,255,0.15)',
                background: isPlaying ? 'rgba(255,255,255,0.06)' : 'transparent',
                color: 'rgba(255,255,255,0.5)',
                cursor: 'pointer',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                fontSize: '14px',
                transition: 'all 0.3s',
              }}
            >
              {isPlaying ? '❚❚' : '▸'}
            </button>
            <button
              onClick={() => stepFrame(1)}
              style={{
                fontSize: '14px',
                color: 'rgba(255,255,255,0.2)',
                background: 'none',
                border: 'none',
                cursor: 'pointer',
                transition: 'color 0.2s',
              }}
              onMouseEnter={(e) => (e.currentTarget.style.color = 'rgba(255,255,255,0.6)')}
              onMouseLeave={(e) => (e.currentTarget.style.color = 'rgba(255,255,255,0.2)')}
            >
              ›
            </button>
            <button
              onClick={() => seekTo(currentTime + 5)}
              style={{
                fontSize: '11px',
                color: 'rgba(255,255,255,0.2)',
                background: 'none',
                border: 'none',
                cursor: 'pointer',
                transition: 'color 0.2s',
              }}
              onMouseEnter={(e) => (e.currentTarget.style.color = 'rgba(255,255,255,0.6)')}
              onMouseLeave={(e) => (e.currentTarget.style.color = 'rgba(255,255,255,0.2)')}
            >
              +5s
            </button>
          </div>

          {/* Speed */}
          <div className="flex items-center gap-3">
            {[0.25, 0.5, 1, 2].map((r) => (
              <button
                key={r}
                onClick={() => setPlaybackRate(r)}
                style={{
                  fontSize: '10px',
                  color:
                    playbackRate === r
                      ? 'rgba(255,255,255,0.6)'
                      : 'rgba(255,255,255,0.15)',
                  background: 'none',
                  border: 'none',
                  cursor: 'pointer',
                  fontFamily: "'Cormorant Garamond', serif",
                  fontWeight: playbackRate === r ? 600 : 300,
                  transition: 'all 0.3s',
                  letterSpacing: '0.05em',
                }}
              >
                {r}×
              </button>
            ))}
          </div>
        </div>
      </footer>

      {showPreprocess && (
        <PreprocessPanel
          onClose={() => setShowPreprocess(false)}
          accentColor="rgba(255,255,255,0.6)"
          fontFamily="'Cormorant Garamond', serif"
        />
      )}
    </div>
  );
}
