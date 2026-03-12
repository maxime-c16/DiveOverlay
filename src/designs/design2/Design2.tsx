/**
 * DESIGN 2: "ENGINEER" — Technical / Engineering HUD
 *
 * Think aerospace telemetry + scientific instrumentation.
 * Wireframe grid overlays, monospaced everything, phosphor-green
 * on near-black, numeric readouts, angular geometry.
 * Brutalist engineering aesthetic.
 */
import { useRef, useState, useEffect, useCallback, type DragEvent } from 'react';
import { useStore } from '../../store/useStore';
import { useCanvasRenderer } from '../../hooks/useCanvasRenderer';
import { useFileLoader } from '../../hooks/useFileLoader';
import { useVideoSync } from '../../hooks/useVideoSync';
import { useStrobeCapture } from '../../hooks/useStrobeCapture';
import { useKeyboardShortcuts } from '../../hooks/useKeyboardShortcuts';
import { PreprocessPanel } from '../../components/PreprocessPanel';
import { FILE_SLOTS } from '../../types';

const fmt = (n: number, d = 3) => n.toFixed(d);
const fmtTime = (s: number) => {
  const m = Math.floor(s / 60);
  const sec = s % 60;
  return `${String(m).padStart(2, '0')}:${sec.toFixed(2).padStart(5, '0')}`;
};

const PHOSPHOR = '#00ff88';
const PHOSPHOR_DIM = '#00ff8840';
const WARN = '#ff3344';
const CYAN = '#00ddff';

/* ── Technical Drop Zone ───────────────────────────────── */
function TechDropZone({
  slot,
  onFile,
  loaded,
  loading,
  error,
  index,
}: {
  slot: (typeof FILE_SLOTS)[number];
  onFile: (f: File) => void;
  loaded: boolean;
  loading?: boolean;
  error?: string | null;
  index: number;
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
      className="cursor-pointer flex items-center gap-3 transition-colors"
      style={{
        padding: '6px 10px',
        background: over ? 'rgba(0,255,136,0.04)' : 'transparent',
        borderBottom: '1px solid rgba(0,255,136,0.06)',
      }}
    >
      <input
        ref={inputRef}
        type="file"
        accept={slot.accept}
        className="hidden"
        onChange={(e) => e.target.files?.[0] && onFile(e.target.files[0])}
      />
      <span style={{ color: PHOSPHOR_DIM, fontSize: '10px' }}>
        [{String(index).padStart(2, '0')}]
      </span>
      <span
        style={{
          color: loaded ? PHOSPHOR : 'rgba(0,255,136,0.2)',
          fontSize: '11px',
          fontFamily: "'JetBrains Mono', monospace",
          letterSpacing: '0.05em',
        }}
      >
        {slot.label.toUpperCase().replace(/—/g, '::').replace(/ /g, '_')}
      </span>
      <span
        className="ml-auto text-[9px]"
        style={{
          color: error ? WARN : loaded ? PHOSPHOR : 'rgba(0,255,136,0.1)',
          fontFamily: "'JetBrains Mono', monospace",
        }}
      >
        {error ? '[ERROR]' : loading ? '[LOAD.]' : loaded ? '[LOADED]' : '[EMPTY_]'}
      </span>
    </div>
  );
}

/* ── Data Readout ──────────────────────────────────────── */
function Readout({
  label,
  value,
  unit,
  warn,
  color,
}: {
  label: string;
  value: string;
  unit?: string;
  warn?: boolean;
  color?: string;
}) {
  const c = warn ? WARN : color || PHOSPHOR;
  return (
    <div className="flex items-baseline justify-between" style={{ padding: '3px 0' }}>
      <span
        style={{
          fontSize: '9px',
          letterSpacing: '0.1em',
          color: 'rgba(0,255,136,0.3)',
          fontFamily: "'JetBrains Mono', monospace",
        }}
      >
        {label}
      </span>
      <div className="flex items-baseline gap-1">
        <span
          style={{
            fontSize: '13px',
            color: c,
            fontFamily: "'JetBrains Mono', monospace",
            fontWeight: 500,
            textShadow: `0 0 8px ${c}40`,
          }}
        >
          {value}
        </span>
        {unit && (
          <span
            style={{
              fontSize: '8px',
              color: `${c}80`,
              fontFamily: "'JetBrains Mono', monospace",
            }}
          >
            {unit}
          </span>
        )}
      </div>
    </div>
  );
}

/* ── Layer Module ──────────────────────────────────────── */
function LayerModule({
  layerId,
  color,
}: {
  layerId: 'A' | 'B';
  color: string;
}) {
  const layer = useStore((s) => s.layers[layerId]);
  const setOpacity = useStore((s) => s.setLayerOpacity);
  const setVisible = useStore((s) => s.setLayerVisible);
  const setTint = useStore((s) => s.setLayerTint);
  const setOffset = useStore((s) => s.setLayerOffset);

  return (
    <div
      style={{
        border: `1px solid ${color}30`,
        background: `${color}06`,
      }}
    >
      {/* Module header */}
      <div
        className="flex items-center justify-between px-3 py-1.5"
        style={{
          borderBottom: `1px solid ${color}20`,
          background: `${color}0a`,
        }}
      >
        <span
          style={{
            fontSize: '10px',
            letterSpacing: '0.15em',
            color,
            fontFamily: "'JetBrains Mono', monospace",
            fontWeight: 700,
          }}
        >
          LAYER_{layerId}
        </span>
        <button
          onClick={() => setVisible(layerId, !layer.visible)}
          style={{
            fontSize: '9px',
            fontFamily: "'JetBrains Mono', monospace",
            color: layer.visible ? color : `${color}40`,
            background: layer.visible ? `${color}15` : 'transparent',
            border: `1px solid ${layer.visible ? `${color}40` : `${color}15`}`,
            padding: '1px 6px',
            cursor: 'pointer',
          }}
        >
          {layer.visible ? 'ACTIVE' : 'HIDDEN'}
        </button>
      </div>

      <div className="px-3 py-2 space-y-1">
        <div className="flex items-center gap-2">
          <span style={{ fontSize: '9px', color: `${color}60`, fontFamily: "'JetBrains Mono', monospace", width: '50px' }}>
            OPAC
          </span>
          <input
            type="range"
            min="0"
            max="1"
            step="0.01"
            value={layer.opacity}
            onChange={(e) => setOpacity(layerId, +e.target.value)}
            className="flex-1 h-0.5"
          />
          <span style={{ fontSize: '11px', color, fontFamily: "'JetBrains Mono', monospace", width: '40px', textAlign: 'right' }}>
            {(layer.opacity * 100).toFixed(0)}%
          </span>
        </div>

        <div className="flex items-center gap-2">
          <span style={{ fontSize: '9px', color: `${color}60`, fontFamily: "'JetBrains Mono', monospace", width: '50px' }}>
            TINT
          </span>
          <input
            type="color"
            value={layer.tintColor || color}
            onChange={(e) => setTint(layerId, e.target.value, layer.tintStrength)}
            className="w-5 h-5 border-0 bg-transparent cursor-pointer"
          />
          <input
            type="range"
            min="0"
            max="1"
            step="0.05"
            value={layer.tintStrength}
            onChange={(e) => setTint(layerId, layer.tintColor, +e.target.value)}
            className="flex-1 h-0.5"
          />
          <span style={{ fontSize: '11px', color, fontFamily: "'JetBrains Mono', monospace", width: '40px', textAlign: 'right' }}>
            {(layer.tintStrength * 100).toFixed(0)}%
          </span>
        </div>

        <div className="flex items-center gap-2">
          <span style={{ fontSize: '9px', color: `${color}60`, fontFamily: "'JetBrains Mono', monospace", width: '50px' }}>
            T_OFF
          </span>
          <button
            onClick={() => setOffset(layerId, layer.timeOffset - 0.033)}
            style={{ fontSize: '10px', color, background: `${color}10`, border: `1px solid ${color}20`, padding: '0 4px', cursor: 'pointer' }}
          >
            ◄
          </button>
          <span
            className="flex-1 text-center"
            style={{ fontSize: '11px', color, fontFamily: "'JetBrains Mono', monospace" }}
          >
            {layer.timeOffset >= 0 ? '+' : ''}{fmt(layer.timeOffset)}s
          </span>
          <button
            onClick={() => setOffset(layerId, layer.timeOffset + 0.033)}
            style={{ fontSize: '10px', color, background: `${color}10`, border: `1px solid ${color}20`, padding: '0 4px', cursor: 'pointer' }}
          >
            ►
          </button>
        </div>
      </div>
    </div>
  );
}

/* ── Main Design ───────────────────────────────────────── */
export default function Design2() {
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

  const [sysTime, setSysTime] = useState(() => new Date().toLocaleTimeString('en', { hour12: false }));

  useCanvasRenderer(canvasRef);
  useKeyboardShortcuts();

  // Update clock every second instead of every render
  useEffect(() => {
    const id = setInterval(() => {
      setSysTime(new Date().toLocaleTimeString('en', { hour12: false }));
    }, 1000);
    return () => clearInterval(id);
  }, []);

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
        background: '#050508',
        fontFamily: "'JetBrains Mono', monospace",
        color: PHOSPHOR,
      }}
    >
      <link
        href="https://fonts.googleapis.com/css2?family=JetBrains+Mono:wght@300;400;500;600;700&display=swap"
        rel="stylesheet"
      />

      {/* ── Status Bar ── */}
      <div
        className="shrink-0 flex items-center justify-between px-4"
        style={{
          height: '36px',
          borderBottom: `1px solid ${PHOSPHOR}15`,
          background: `linear-gradient(90deg, ${PHOSPHOR}04, transparent)`,
        }}
      >
        <div className="flex items-center gap-4">
          <span style={{ fontSize: '11px', letterSpacing: '0.2em', fontWeight: 700 }}>
            DIVE::OVERLAY
          </span>
          <span style={{ fontSize: '9px', color: `${PHOSPHOR}40` }}>
            v1.0.0
          </span>
          <span style={{ fontSize: '9px', color: `${PHOSPHOR}30` }}>│</span>
          <span style={{ fontSize: '9px', color: `${PHOSPHOR}40` }}>
            {canvasSize.width}×{canvasSize.height}
          </span>
        </div>
        <div className="flex items-center gap-4">
          <button
            onClick={() => setShowPreprocess(true)}
            style={{
              fontSize: '9px',
              color: `${PHOSPHOR}60`,
              background: `${PHOSPHOR}08`,
              border: `1px solid ${PHOSPHOR}20`,
              padding: '1px 8px',
              cursor: 'pointer',
              fontFamily: "'JetBrains Mono', monospace",
            }}
          >
            PREPROCESS
          </button>
          <span style={{ fontSize: '9px', color: `${PHOSPHOR}40` }}>
            SYS_TIME {sysTime}
          </span>
          <span
            style={{
              fontSize: '9px',
              color: isPlaying ? WARN : `${PHOSPHOR}40`,
              textShadow: isPlaying ? `0 0 6px ${WARN}60` : 'none',
            }}
          >
            {isPlaying ? '● REC' : '○ IDLE'}
          </span>
        </div>
      </div>

      {/* ── Main Grid ── */}
      <div className="flex-1 flex overflow-hidden">
        {/* Left Panel: Data & Controls */}
        <div
          className="shrink-0 flex flex-col overflow-y-auto"
          style={{
            width: '260px',
            borderRight: `1px solid ${PHOSPHOR}10`,
          }}
        >
          {/* Input Matrix */}
          <div style={{ borderBottom: `1px solid ${PHOSPHOR}10` }}>
            <div
              className="px-3 py-1.5"
              style={{
                fontSize: '9px',
                letterSpacing: '0.2em',
                color: `${PHOSPHOR}50`,
                borderBottom: `1px solid ${PHOSPHOR}08`,
                background: `${PHOSPHOR}04`,
              }}
            >
              INPUT_MATRIX
            </div>
            {FILE_SLOTS.map((slot, i) => (
              <TechDropZone
                key={slot.id}
                slot={slot}
                loaded={filesLoaded[slot.id]}
                loading={filesLoading[slot.id]}
                error={filesError[slot.id]}
                index={i}
                onFile={(f) => handleFileDrop(f, slot.id)}
              />
            ))}
          </div>

          {/* Telemetry */}
          <div style={{ borderBottom: `1px solid ${PHOSPHOR}10`, padding: '10px 12px' }}>
            <div
              className="mb-2"
              style={{
                fontSize: '9px',
                letterSpacing: '0.2em',
                color: `${PHOSPHOR}50`,
              }}
            >
              TELEMETRY
            </div>
            <Readout label="T_CURR" value={fmtTime(currentTime)} unit="s" />
            <Readout label="T_DURA" value={fmtTime(duration)} unit="s" />
            <Readout label="RATE" value={`${playbackRate}x`} />
            <Readout
              label="DRIFT"
              value={fmt(syncDrift, 1)}
              unit="ms"
              warn={syncDrift > 33}
            />
            <Readout label="FPS" value="30" unit="Hz" color={CYAN} />
            <Readout
              label="STATUS"
              value={allLoaded ? 'NOMINAL' : 'STANDBY'}
              color={allLoaded ? PHOSPHOR : `${PHOSPHOR}40`}
            />
          </div>

          {/* Layer Modules */}
          <div className="px-3 py-3 space-y-2" style={{ borderBottom: `1px solid ${PHOSPHOR}10` }}>
            <div
              style={{
                fontSize: '9px',
                letterSpacing: '0.2em',
                color: `${PHOSPHOR}50`,
              }}
            >
              LAYER_MODULES
            </div>
            <LayerModule layerId="A" color={CYAN} />
            <LayerModule layerId="B" color="#ff6644" />
          </div>

          {/* Strobe */}
          <div className="px-3 py-3">
            <div
              className="mb-2"
              style={{
                fontSize: '9px',
                letterSpacing: '0.2em',
                color: `${PHOSPHOR}50`,
              }}
            >
              STROBE_CAPTURE
            </div>
            <div className="flex items-center gap-2 mb-2">
              <span style={{ fontSize: '9px', color: `${PHOSPHOR}50`, width: '50px' }}>
                INT_MS
              </span>
              <input
                type="range"
                min="50"
                max="500"
                step="10"
                value={strobeFrameInterval}
                onChange={(e) => setStrobeInterval(+e.target.value)}
                className="flex-1 h-0.5"
              />
              <span style={{ fontSize: '11px', width: '40px', textAlign: 'right' }}>
                {strobeFrameInterval}
              </span>
            </div>
            <button
              onClick={captureStrobe}
              className="w-full py-1.5 cursor-pointer transition-all"
              style={{
                fontSize: '10px',
                letterSpacing: '0.15em',
                background: `${PHOSPHOR}15`,
                border: `1px solid ${PHOSPHOR}40`,
                color: PHOSPHOR,
                textShadow: `0 0 8px ${PHOSPHOR}40`,
              }}
            >
              ▶ EXECUTE_CAPTURE
            </button>
          </div>
        </div>

        {/* Center: Canvas */}
        <div className="flex-1 flex flex-col relative">
          {/* Grid overlay for engineering feel */}
          <div
            className="absolute inset-0 pointer-events-none opacity-[0.03]"
            style={{
              backgroundImage: `
                linear-gradient(${PHOSPHOR} 1px, transparent 1px),
                linear-gradient(90deg, ${PHOSPHOR} 1px, transparent 1px)
              `,
              backgroundSize: '50px 50px',
            }}
          />

          <div className="flex-1 flex items-center justify-center p-6 relative">
            <div className="relative">
              <canvas
                ref={canvasRef}
                width={canvasSize.width}
                height={canvasSize.height}
                className="max-w-full max-h-full object-contain"
                style={{
                  maxHeight: 'calc(100vh - 160px)',
                  aspectRatio: `${canvasSize.width}/${canvasSize.height}`,
                  border: `1px solid ${PHOSPHOR}20`,
                  boxShadow: `0 0 40px ${PHOSPHOR}08, inset 0 0 40px rgba(0,0,0,0.5)`,
                }}
              />

              {/* Corner data overlays */}
              <div
                className="absolute top-1 left-1 px-2 py-0.5"
                style={{
                  fontSize: '8px',
                  color: `${PHOSPHOR}60`,
                  background: 'rgba(5,5,8,0.8)',
                  border: `1px solid ${PHOSPHOR}15`,
                }}
              >
                {canvasSize.width}×{canvasSize.height} @ {playbackRate}x
              </div>
              <div
                className="absolute top-1 right-1 px-2 py-0.5"
                style={{
                  fontSize: '8px',
                  color: syncDrift < 33 ? `${PHOSPHOR}60` : WARN,
                  background: 'rgba(5,5,8,0.8)',
                  border: `1px solid ${syncDrift < 33 ? `${PHOSPHOR}15` : `${WARN}30`}`,
                }}
              >
                Δ{syncDrift.toFixed(1)}ms
              </div>

              {/* Empty state */}
              {!allLoaded && (
                <div className="absolute inset-0 flex items-center justify-center" style={{ background: 'rgba(5,5,8,0.7)' }}>
                  <div className="text-center">
                    <div style={{ fontSize: '14px', letterSpacing: '0.2em', marginBottom: '8px', color: `${PHOSPHOR}40` }}>
                      AWAITING_INPUT
                    </div>
                    <div style={{ fontSize: '9px', color: `${PHOSPHOR}20` }}>
                      LOAD ALL 5 FILES TO INITIALIZE RENDERER
                    </div>
                    <div className="mt-3 flex items-center justify-center gap-1">
                      {Object.entries(filesLoaded).map(([key, loaded]) => (
                        <div
                          key={key}
                          className="w-3 h-3"
                          style={{
                            background: loaded ? PHOSPHOR : `${PHOSPHOR}15`,
                            border: `1px solid ${loaded ? PHOSPHOR : `${PHOSPHOR}20`}`,
                            boxShadow: loaded ? `0 0 6px ${PHOSPHOR}40` : 'none',
                          }}
                        />
                      ))}
                    </div>
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* Transport */}
          <div
            className="shrink-0 px-4 py-3"
            style={{
              borderTop: `1px solid ${PHOSPHOR}10`,
              background: `${PHOSPHOR}03`,
            }}
          >
            {/* Scrubber */}
            <div className="mb-2 relative">
              <input
                type="range"
                min="0"
                max={duration || 1}
                step="0.001"
                value={currentTime}
                onChange={handleScrub}
                className="w-full h-0.5"
                style={{ accentColor: PHOSPHOR }}
              />
              {/* Position marker text */}
              <div className="flex justify-between mt-1">
                <span style={{ fontSize: '9px', color: `${PHOSPHOR}40` }}>00:00.00</span>
                <span style={{ fontSize: '11px', color: PHOSPHOR, textShadow: `0 0 8px ${PHOSPHOR}40` }}>
                  {fmtTime(currentTime)}
                </span>
                <span style={{ fontSize: '9px', color: `${PHOSPHOR}40` }}>{fmtTime(duration)}</span>
              </div>
            </div>

            {/* Controls row */}
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-1">
                {[
                  { label: '|◄◄', action: () => seekTo(currentTime - 5) },
                  { label: '|◄', action: () => stepFrame(-1) },
                  {
                    label: isPlaying ? '▐▐' : '▶',
                    action: () => setPlaying(!isPlaying),
                    highlight: true,
                  },
                  { label: '►|', action: () => stepFrame(1) },
                  { label: '►►|', action: () => seekTo(currentTime + 5) },
                ].map((btn, i) => (
                  <button
                    key={i}
                    onClick={btn.action}
                    className="transition-all cursor-pointer"
                    style={{
                      fontSize: '11px',
                      padding: '4px 8px',
                      color: btn.highlight ? (isPlaying ? WARN : PHOSPHOR) : `${PHOSPHOR}60`,
                      background: btn.highlight ? `${PHOSPHOR}10` : 'transparent',
                      border: `1px solid ${btn.highlight ? `${PHOSPHOR}30` : `${PHOSPHOR}10`}`,
                      textShadow: btn.highlight ? `0 0 8px ${PHOSPHOR}40` : 'none',
                      fontFamily: "'JetBrains Mono', monospace",
                    }}
                  >
                    {btn.label}
                  </button>
                ))}
              </div>

              <div className="flex items-center gap-1">
                {[0.25, 0.5, 1, 2].map((r) => (
                  <button
                    key={r}
                    onClick={() => setPlaybackRate(r)}
                    className="cursor-pointer transition-all"
                    style={{
                      fontSize: '9px',
                      padding: '3px 6px',
                      color: playbackRate === r ? PHOSPHOR : `${PHOSPHOR}30`,
                      background: playbackRate === r ? `${PHOSPHOR}15` : 'transparent',
                      border: `1px solid ${playbackRate === r ? `${PHOSPHOR}30` : `${PHOSPHOR}08`}`,
                      textShadow: playbackRate === r ? `0 0 6px ${PHOSPHOR}40` : 'none',
                    }}
                  >
                    {r}×
                  </button>
                ))}
              </div>
            </div>
          </div>
        </div>
      </div>

      {showPreprocess && (
        <PreprocessPanel
          onClose={() => setShowPreprocess(false)}
          accentColor={PHOSPHOR}
          fontFamily="'JetBrains Mono', monospace"
        />
      )}
    </div>
  );
}
