import { lazy, Suspense, useState, useEffect, useCallback } from 'react';

const Design1 = lazy(() => import('./designs/design1/Design1'));
const Design2 = lazy(() => import('./designs/design2/Design2'));
const Design3 = lazy(() => import('./designs/design3/Design3'));

function getDesign(): number | null {
  const path = window.location.pathname;
  if (path === '/1') return 1;
  if (path === '/2') return 2;
  if (path === '/3') return 3;
  return null;
}

function LoadingFallback() {
  return (
    <div
      className="w-full h-full flex items-center justify-center"
      style={{ background: '#0a0a0f' }}
    >
      <div className="text-center">
        <div
          className="w-8 h-8 border-2 border-white/10 border-t-white/40 rounded-full mx-auto mb-4"
          style={{ animation: 'spin 0.8s linear infinite' }}
        />
        <style>{`@keyframes spin { to { transform: rotate(360deg); } }`}</style>
        <p className="text-xs text-white/20 tracking-[0.2em] uppercase">Loading</p>
      </div>
    </div>
  );
}

function NavLink({ to, children, ...rest }: { to: string; children: React.ReactNode } & React.AnchorHTMLAttributes<HTMLAnchorElement>) {
  const handleClick = useCallback((e: React.MouseEvent<HTMLAnchorElement>) => {
    e.preventDefault();
    window.history.pushState({}, '', to);
    window.dispatchEvent(new PopStateEvent('popstate'));
  }, [to]);

  return <a href={to} onClick={handleClick} {...rest}>{children}</a>;
}

function DesignSelector() {
  return (
    <div
      className="w-full h-full flex items-center justify-center"
      style={{
        background: 'radial-gradient(ellipse at 50% 30%, #12121e, #08080c)',
      }}
    >
      <link
        href="https://fonts.googleapis.com/css2?family=Cormorant+Garamond:wght@300;400;600&family=DM+Mono:wght@400&display=swap"
        rel="stylesheet"
      />

      <div className="text-center" style={{ maxWidth: '680px', padding: '40px' }}>
        {/* Title */}
        <h1
          style={{
            fontSize: '42px',
            fontWeight: 300,
            letterSpacing: '0.25em',
            textTransform: 'uppercase',
            color: 'rgba(255,255,255,0.85)',
            fontFamily: "'Cormorant Garamond', serif",
            marginBottom: '8px',
          }}
        >
          DiveOverlay
        </h1>
        <p
          style={{
            fontSize: '13px',
            fontStyle: 'italic',
            color: 'rgba(255,255,255,0.2)',
            fontFamily: "'Cormorant Garamond', serif",
            fontWeight: 300,
            marginBottom: '60px',
            letterSpacing: '0.08em',
          }}
        >
          Comparative diving analysis — three perspectives
        </p>

        {/* Cards */}
        <div className="grid grid-cols-3 gap-6">
          {[
            {
              path: '/1',
              name: 'Broadcast',
              desc: 'Cinematic, Olympic coverage inspired. Gold & crimson accents with dramatic broadcast-style lower thirds.',
              gradient: 'linear-gradient(135deg, #f6c94420, #e8485520)',
              border: '#f6c94430',
              accent: '#f6c944',
            },
            {
              path: '/2',
              name: 'Engineer',
              desc: 'Aerospace telemetry HUD. Phosphor-green on black with grid overlays and numeric readouts.',
              gradient: 'linear-gradient(135deg, #00ff8815, #00ddff10)',
              border: '#00ff8825',
              accent: '#00ff88',
            },
            {
              path: '/3',
              name: 'Editorial',
              desc: 'Swiss design minimalism. Whisper-quiet controls, elegant serif typography, restrained palette.',
              gradient: 'linear-gradient(135deg, #ffffff08, #ffffff04)',
              border: '#ffffff15',
              accent: '#ffffff',
            },
          ].map((d) => (
            <NavLink
              key={d.path}
              to={d.path}
              className="group block text-left transition-all duration-300"
              style={{
                background: d.gradient,
                border: `0.5px solid ${d.border}`,
                padding: '28px 24px',
                textDecoration: 'none',
              }}
              onMouseEnter={(e) => {
                e.currentTarget.style.transform = 'translateY(-4px)';
                e.currentTarget.style.boxShadow = `0 20px 60px ${d.accent}10`;
              }}
              onMouseLeave={(e) => {
                e.currentTarget.style.transform = 'translateY(0)';
                e.currentTarget.style.boxShadow = 'none';
              }}
            >
              <div
                style={{
                  fontSize: '48px',
                  fontWeight: 300,
                  color: `${d.accent}15`,
                  fontFamily: "'Cormorant Garamond', serif",
                  lineHeight: 1,
                  marginBottom: '12px',
                }}
              >
                {d.path.slice(1)}
              </div>
              <div
                style={{
                  fontSize: '13px',
                  fontWeight: 600,
                  letterSpacing: '0.15em',
                  textTransform: 'uppercase',
                  color: `${d.accent}cc`,
                  fontFamily: "'Cormorant Garamond', serif",
                  marginBottom: '12px',
                }}
              >
                {d.name}
              </div>
              <p
                style={{
                  fontSize: '11px',
                  lineHeight: 1.7,
                  color: 'rgba(255,255,255,0.3)',
                  fontFamily: "'DM Mono', monospace",
                }}
              >
                {d.desc}
              </p>
            </NavLink>
          ))}
        </div>

        <p
          style={{
            marginTop: '48px',
            fontSize: '10px',
            color: 'rgba(255,255,255,0.1)',
            fontFamily: "'DM Mono', monospace",
            letterSpacing: '0.1em',
          }}
        >
          Each design shares the same underlying compositor engine
        </p>
      </div>
    </div>
  );
}

export default function App() {
  const [design, setDesign] = useState<number | null>(getDesign);

  useEffect(() => {
    const onNav = () => setDesign(getDesign());
    window.addEventListener('popstate', onNav);
    return () => window.removeEventListener('popstate', onNav);
  }, []);

  if (design === null) return <DesignSelector />;

  return (
    <Suspense fallback={<LoadingFallback />}>
      {design === 1 && <Design1 />}
      {design === 2 && <Design2 />}
      {design === 3 && <Design3 />}
    </Suspense>
  );
}
