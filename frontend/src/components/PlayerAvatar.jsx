import { getPlayerMeta } from '../utils/players';

export default function PlayerAvatar({ name = 'Player', teamShort = 'IND', idx = 0, size = 'md', showNumber = true }) {
  const meta = getPlayerMeta(name, teamShort, idx);
  const initials = name
    .split(' ')
    .map((p) => p[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();

  const sizeMap = {
    sm: 'h-10 w-10',
    md: 'h-14 w-14',
    lg: 'h-20 w-20',
    xl: 'h-28 w-28',
  };

  const uid = `av-${name.replace(/[^a-zA-Z0-9]/g, '')}-${size}`;

  return (
    <div
      className={`relative shrink-0 overflow-hidden rounded-full ring-2 ring-purple-400/35 shadow-lg ${sizeMap[size] || sizeMap.md}`}
      style={{
        background: `radial-gradient(circle at 50% 25%, ${meta.accent}44 0%, ${meta.color}dd 62%, #0f0a24 100%)`,
      }}
    >
      <svg viewBox="0 0 100 100" className="h-full w-full">
        <defs>
          <linearGradient id={uid} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor={meta.color} />
            <stop offset="100%" stopColor="#0f172a" />
          </linearGradient>
        </defs>
        {/* Subtle stadium arc */}
        <circle cx="50" cy="50" r="46" fill="none" stroke="rgba(255,255,255,0.12)" strokeWidth="1.5" />
        {/* Head */}
        <circle cx="50" cy="36" r="16" fill="#f1c7a5" />
        {/* Hair / cap silhouette */}
        <path d="M34 34 C34 21, 66 21, 66 34 C62 27, 38 27, 34 34 Z" fill="#1e1b2e" />
        {/* Neck */}
        <rect x="44" y="50" width="12" height="10" rx="4" fill="#e2b08a" />
        {/* Jersey Shoulders */}
        <path
          d="M14 98 C16 70, 32 58, 50 58 C68 58, 84 70, 86 98 Z"
          fill={`url(#${uid})`}
          stroke="rgba(255,255,255,0.22)"
          strokeWidth="1.5"
        />
        {/* Collar V */}
        <path d="M41 59 L50 70 L59 59" fill="none" stroke={meta.accent} strokeWidth="3" strokeLinecap="round" />
        {/* Jersey Number / Initials */}
        <text
          x="50"
          y="87"
          textAnchor="middle"
          fill="#ffffff"
          fontSize="16"
          fontWeight="900"
          fontFamily="Inter, sans-serif"
          opacity="0.95"
        >
          {showNumber ? meta.number : initials}
        </text>
      </svg>
    </div>
  );
}
