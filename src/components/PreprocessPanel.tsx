import { useState, useRef, useCallback, useEffect } from 'react';

interface PreprocessOptions {
  threshold: number;
  dilate: number;
  blur: number;
  scale: number;
}

interface ProgressLine {
  id: number;
  message: string;
}

const SERVER_URL = 'http://localhost:8787';

export function PreprocessPanel({
  onClose,
  accentColor = 'rgba(255,255,255,0.5)',
  fontFamily = 'inherit',
}: {
  onClose: () => void;
  accentColor?: string;
  fontFamily?: string;
}) {
  const [video1, setVideo1] = useState('');
  const [video2, setVideo2] = useState('');
  const [background, setBackground] = useState('');
  const [output, setOutput] = useState('./processed');
  const [options, setOptions] = useState<PreprocessOptions>({
    threshold: 25,
    dilate: 2,
    blur: 5,
    scale: 1.0,
  });
  const [serverAvailable, setServerAvailable] = useState<boolean | null>(null);
  const [processing, setProcessing] = useState(false);
  const [progress, setProgress] = useState<ProgressLine[]>([]);
  const [complete, setComplete] = useState<{ success: boolean; error?: string; files?: string[] } | null>(null);
  const progressRef = useRef<HTMLDivElement>(null);
  const lineIdRef = useRef(0);

  // Check server availability on mount
  useEffect(() => {
    fetch(`${SERVER_URL}/status`)
      .then(r => r.json())
      .then(() => setServerAvailable(true))
      .catch(() => setServerAvailable(false));
  }, []);

  const addProgress = useCallback((msg: string) => {
    const id = ++lineIdRef.current;
    setProgress(prev => [...prev, { id, message: msg }]);
    // Auto-scroll
    setTimeout(() => {
      progressRef.current?.scrollTo({ top: progressRef.current.scrollHeight });
    }, 0);
  }, []);

  const startProcessing = useCallback(async () => {
    if (!video1 || !background) return;

    setProcessing(true);
    setProgress([]);
    setComplete(null);
    addProgress('Starting preprocessing...');

    try {
      const response = await fetch(`${SERVER_URL}/preprocess`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          video1,
          video2: video2 || undefined,
          background,
          output,
          options,
        }),
      });

      const reader = response.body?.getReader();
      const decoder = new TextDecoder();

      if (!reader) {
        addProgress('ERROR: No response stream');
        setProcessing(false);
        return;
      }

      let buffer = '';
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;

        buffer += decoder.decode(value, { stream: true });

        // Parse SSE events
        const events = buffer.split('\n\n');
        buffer = events.pop() || '';

        for (const event of events) {
          const lines = event.split('\n');
          let eventType = '';
          let eventData = '';

          for (const line of lines) {
            if (line.startsWith('event: ')) eventType = line.slice(7);
            if (line.startsWith('data: ')) eventData = line.slice(6);
          }

          if (!eventData) continue;

          try {
            const parsed = JSON.parse(eventData);

            switch (eventType) {
              case 'start':
                addProgress(`Command: ${parsed.command}`);
                break;
              case 'progress':
                addProgress(parsed.message);
                break;
              case 'complete':
                if (parsed.success) {
                  addProgress('Processing complete!');
                  setComplete({ success: true, files: parsed.files });
                } else {
                  addProgress(`ERROR: ${parsed.error}`);
                  setComplete({ success: false, error: parsed.error });
                }
                break;
              case 'error':
                addProgress(`ERROR: ${parsed.error}`);
                setComplete({ success: false, error: parsed.error });
                break;
            }
          } catch {
            // Skip unparseable events
          }
        }
      }
    } catch (e) {
      addProgress(`Connection error: ${e instanceof Error ? e.message : 'Unknown error'}`);
      setComplete({ success: false, error: 'Failed to connect to server' });
    }

    setProcessing(false);
  }, [video1, video2, background, output, options, addProgress]);

  const inputStyle: React.CSSProperties = {
    width: '100%',
    padding: '6px 10px',
    fontSize: '12px',
    fontFamily,
    background: 'rgba(255,255,255,0.04)',
    border: '1px solid rgba(255,255,255,0.08)',
    borderRadius: '3px',
    color: 'rgba(255,255,255,0.8)',
    outline: 'none',
  };

  const labelStyle: React.CSSProperties = {
    fontSize: '10px',
    letterSpacing: '0.1em',
    textTransform: 'uppercase' as const,
    color: 'rgba(255,255,255,0.3)',
    marginBottom: '4px',
    display: 'block',
    fontFamily,
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center"
      style={{ background: 'rgba(0,0,0,0.7)', backdropFilter: 'blur(4px)' }}
      onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}
    >
      <div
        style={{
          width: '520px',
          maxHeight: '80vh',
          background: '#111118',
          border: '1px solid rgba(255,255,255,0.08)',
          borderRadius: '6px',
          overflow: 'hidden',
          display: 'flex',
          flexDirection: 'column',
        }}
      >
        {/* Header */}
        <div
          className="flex items-center justify-between px-5 py-3"
          style={{ borderBottom: '1px solid rgba(255,255,255,0.06)' }}
        >
          <span style={{ fontSize: '12px', letterSpacing: '0.15em', textTransform: 'uppercase', color: accentColor, fontFamily }}>
            Preprocess
          </span>
          <button
            onClick={onClose}
            style={{ fontSize: '18px', color: 'rgba(255,255,255,0.3)', background: 'none', border: 'none', cursor: 'pointer', lineHeight: 1 }}
          >
            x
          </button>
        </div>

        {/* Body */}
        <div className="overflow-y-auto" style={{ padding: '20px', flex: 1 }}>
          {/* Server status */}
          {serverAvailable === false && (
            <div
              style={{
                padding: '10px 14px',
                marginBottom: '16px',
                background: 'rgba(239,68,68,0.08)',
                border: '1px solid rgba(239,68,68,0.2)',
                borderRadius: '4px',
                fontSize: '11px',
                color: 'rgba(239,68,68,0.8)',
                fontFamily,
              }}
            >
              Server not running. Start it with:
              <code style={{ display: 'block', marginTop: '6px', color: 'rgba(255,255,255,0.5)' }}>
                python tools/server.py
              </code>
            </div>
          )}

          {/* File inputs */}
          <div style={{ marginBottom: '12px' }}>
            <label style={labelStyle}>Video 1 (required)</label>
            <input
              type="text"
              value={video1}
              onChange={(e) => setVideo1(e.target.value)}
              placeholder="/path/to/session1.mp4"
              style={inputStyle}
            />
          </div>

          <div style={{ marginBottom: '12px' }}>
            <label style={labelStyle}>Video 2 (optional)</label>
            <input
              type="text"
              value={video2}
              onChange={(e) => setVideo2(e.target.value)}
              placeholder="/path/to/session2.mp4"
              style={inputStyle}
            />
          </div>

          <div style={{ marginBottom: '12px' }}>
            <label style={labelStyle}>Background Image (required)</label>
            <input
              type="text"
              value={background}
              onChange={(e) => setBackground(e.target.value)}
              placeholder="/path/to/background.jpg"
              style={inputStyle}
            />
          </div>

          <div style={{ marginBottom: '16px' }}>
            <label style={labelStyle}>Output Directory</label>
            <input
              type="text"
              value={output}
              onChange={(e) => setOutput(e.target.value)}
              style={inputStyle}
            />
          </div>

          {/* Options */}
          <div style={{ marginBottom: '16px' }}>
            <label style={labelStyle}>Options</label>
            <div className="grid grid-cols-2 gap-3">
              {([
                { key: 'threshold', label: 'Threshold', min: 5, max: 100, step: 1 },
                { key: 'dilate', label: 'Dilate', min: 0, max: 10, step: 1 },
                { key: 'blur', label: 'Blur', min: 1, max: 21, step: 2 },
                { key: 'scale', label: 'Scale', min: 0.25, max: 1, step: 0.25 },
              ] as const).map(({ key, label, min, max, step }) => (
                <div key={key} className="flex items-center gap-2">
                  <span style={{ fontSize: '10px', color: 'rgba(255,255,255,0.3)', width: '60px', fontFamily }}>
                    {label}
                  </span>
                  <input
                    type="range"
                    min={min}
                    max={max}
                    step={step}
                    value={options[key]}
                    onChange={(e) => setOptions({ ...options, [key]: +e.target.value })}
                    className="flex-1"
                    style={{ height: '2px' }}
                  />
                  <span style={{ fontSize: '11px', color: 'rgba(255,255,255,0.5)', width: '30px', textAlign: 'right', fontFamily }}>
                    {options[key]}
                  </span>
                </div>
              ))}
            </div>
          </div>

          {/* Progress log */}
          {progress.length > 0 && (
            <div
              ref={progressRef}
              style={{
                maxHeight: '200px',
                overflow: 'auto',
                padding: '10px',
                background: 'rgba(0,0,0,0.3)',
                border: '1px solid rgba(255,255,255,0.04)',
                borderRadius: '4px',
                marginBottom: '16px',
                fontSize: '10px',
                fontFamily: 'monospace',
                color: 'rgba(255,255,255,0.5)',
                lineHeight: 1.6,
              }}
            >
              {progress.map((line) => (
                <div key={line.id}>{line.message}</div>
              ))}
            </div>
          )}

          {/* Complete status */}
          {complete && (
            <div
              style={{
                padding: '10px 14px',
                marginBottom: '16px',
                background: complete.success ? 'rgba(34,197,94,0.08)' : 'rgba(239,68,68,0.08)',
                border: `1px solid ${complete.success ? 'rgba(34,197,94,0.2)' : 'rgba(239,68,68,0.2)'}`,
                borderRadius: '4px',
                fontSize: '11px',
                color: complete.success ? 'rgba(34,197,94,0.8)' : 'rgba(239,68,68,0.8)',
                fontFamily,
              }}
            >
              {complete.success
                ? `Done! ${complete.files?.length ?? 0} files in ${output}`
                : `Error: ${complete.error}`
              }
            </div>
          )}
        </div>

        {/* Footer */}
        <div
          className="flex justify-end gap-3 px-5 py-3"
          style={{ borderTop: '1px solid rgba(255,255,255,0.06)' }}
        >
          <button
            onClick={onClose}
            style={{
              padding: '6px 16px',
              fontSize: '11px',
              letterSpacing: '0.1em',
              color: 'rgba(255,255,255,0.4)',
              background: 'transparent',
              border: '1px solid rgba(255,255,255,0.08)',
              borderRadius: '3px',
              cursor: 'pointer',
              fontFamily,
            }}
          >
            Close
          </button>
          <button
            onClick={startProcessing}
            disabled={processing || !video1 || !background || serverAvailable === false}
            style={{
              padding: '6px 16px',
              fontSize: '11px',
              letterSpacing: '0.1em',
              color: processing ? 'rgba(255,255,255,0.3)' : '#000',
              background: processing ? 'rgba(255,255,255,0.05)' : accentColor,
              border: 'none',
              borderRadius: '3px',
              cursor: processing ? 'not-allowed' : 'pointer',
              fontFamily,
              fontWeight: 600,
            }}
          >
            {processing ? 'Processing...' : 'Start Processing'}
          </button>
        </div>
      </div>
    </div>
  );
}
