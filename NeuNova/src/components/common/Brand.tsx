export function NovaMark({ size = 38, orbit = false }: { size?: number; orbit?: boolean }) {
  return (
    <svg
      className={orbit ? 'nova-mark orbit-mark' : 'nova-mark'}
      width={size}
      height={size}
      viewBox="0 0 64 64"
      fill="none"
      aria-hidden="true"
    >
      <defs>
        <linearGradient id="nova-gradient" x1="16" y1="12" x2="46" y2="51" gradientUnits="userSpaceOnUse">
          <stop stopColor="#eee3ff" />
          <stop offset=".45" stopColor="#c4a4ff" />
          <stop offset="1" stopColor="#8b55ed" />
        </linearGradient>
      </defs>
      {!orbit && <rect x="1" y="1" width="62" height="62" rx="18" fill="#20192f" stroke="#44305f" />}
      <path d="M14 47 22 16 41 35 50 16 42 48 23 29Z" fill="url(#nova-gradient)" />
      {orbit && (
        <ellipse
          cx="32"
          cy="33"
          rx="31"
          ry="11"
          transform="rotate(-25 32 33)"
          stroke="#b494fa"
          strokeWidth=".8"
          opacity=".55"
        />
      )}
    </svg>
  );
}
export function Brand() {
  return (
    <span className="brand">
      <NovaMark size={37} />
      <span>
        Neu<span className="brand-nova">Nova</span>
        <span className="brand-caption">YOUR STORY. ALIVE.</span>
      </span>
    </span>
  );
}
