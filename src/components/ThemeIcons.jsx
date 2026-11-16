export function ShuttleIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"
      strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M12 18c-1.8 0-3 1.2-3 2.5S10.2 23 12 23s3-1.2 3-2.5S13.8 18 12 18z" fill="currentColor" />
      <path d="M9.5 18L6 4l4 2 2-3 2 3 4-2-3.5 14M8 11h8" />
    </svg>
  );
}

export function ThemeIcon({ name }) {
  return (
    <svg className="theme-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor"
      strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      {name === 'login' && <><path d="M15 3h4a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2h-4" /><path d="m10 17 5-5-5-5M15 12H3" /></>}
      {name === 'register' && <><path d="M16 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2" /><circle cx="8.5" cy="7" r="4" /><path d="M20 8v6m3-3h-6" /></>}
      {name === 'calendar' && <><rect x="3" y="4" width="18" height="18" rx="2" /><path d="M16 2v4M8 2v4M3 10h18" /></>}
      {name === 'check' && <path d="m20 6-11 11-5-5" />}
      {name === 'close' && <path d="M18 6 6 18M6 6l12 12" />}
      {name === 'admin' && <><path d="M12 22s8-4 8-11V5l-8-3-8 3v6c0 7 8 11 8 11z" /><path d="m9 12 2 2 4-4" /></>}
      {name === 'dashboard' && <><rect x="3" y="3" width="7" height="7" rx="1" /><rect x="14" y="3" width="7" height="7" rx="1" /><rect x="3" y="14" width="7" height="7" rx="1" /><rect x="14" y="14" width="7" height="7" rx="1" /></>}
    </svg>
  );
}

export function CourtBackground() {
  return (
    <div className="court-bg" aria-hidden="true">
      <svg viewBox="0 0 1200 900" preserveAspectRatio="xMidYMid slice">
        <defs>
          <pattern id="court-texture" width="40" height="40" patternUnits="userSpaceOnUse">
            <path d="M40 0H0V40" fill="none" stroke="rgba(255,255,255,.025)" />
          </pattern>
          <linearGradient id="court-net" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="rgba(255,255,255,.45)" />
            <stop offset="100%" stopColor="rgba(255,255,255,.08)" />
          </linearGradient>
        </defs>
        <rect width="1200" height="900" fill="url(#court-texture)" />
        <rect x="140" y="60" width="920" height="780" rx="2" fill="rgba(16,120,66,.18)" stroke="rgba(220,252,231,.55)" strokeWidth="4" />
        <g stroke="rgba(220,252,231,.45)" strokeWidth="3">
          <path d="M205 60V840M995 60V840M140 125H1060M140 775H1060M140 335H1060M140 565H1060M600 60V335M600 565V840" />
        </g>
        <rect x="130" y="440" width="940" height="20" fill="url(#court-net)" opacity=".35" />
        <path d="M120 450H1080" stroke="rgba(255,255,255,.78)" strokeWidth="5" strokeDasharray="10 6" />
        <g fill="#dcfce7" opacity=".7"><circle cx="132" cy="450" r="8" /><circle cx="1068" cy="450" r="8" /></g>
      </svg>
    </div>
  );
}
