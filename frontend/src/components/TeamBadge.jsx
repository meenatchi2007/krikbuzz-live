export default function TeamBadge({ code = 'IND', size = 'md', className = '' }) {
  const sizes = {
    xs: 'h-6 w-6 text-[9px]',
    sm: 'h-8 w-8 text-[10px]',
    md: 'h-10 w-10 text-xs',
    lg: 'h-12 w-12 text-xs',
    xl: 'h-14 w-14 text-sm',
  };

  const upper = String(code || '').toUpperCase();

  const renderCrest = () => {
    switch (upper) {
      case 'IND':
        return (
          <svg viewBox="0 0 40 40" className="h-full w-full">
            <rect width="40" height="14" fill="#ff9933" />
            <rect y="14" width="40" height="12" fill="#f8fafc" />
            <rect y="26" width="40" height="14" fill="#138808" />
            <circle cx="20" cy="20" r="4.5" fill="none" stroke="#1d4ed8" strokeWidth="1.5" />
            <circle cx="20" cy="20" r="1.2" fill="#1d4ed8" />
          </svg>
        );
      case 'AUS':
        return (
          <svg viewBox="0 0 40 40" className="h-full w-full">
            <rect width="40" height="40" fill="#14532d" />
            <rect y="20" width="40" height="20" fill="#facc15" opacity="0.92" />
            <circle cx="20" cy="18" r="7" fill="#facc15" />
            <text x="20" y="21.5" textAnchor="middle" fill="#14532d" fontSize="9" fontWeight="900">AU</text>
          </svg>
        );
      case 'ENG':
        return (
          <svg viewBox="0 0 40 40" className="h-full w-full">
            <rect width="40" height="40" fill="#f8fafc" />
            <rect x="16" width="8" height="40" fill="#dc2626" />
            <rect y="16" width="40" height="8" fill="#dc2626" />
          </svg>
        );
      case 'SA':
        return (
          <svg viewBox="0 0 40 40" className="h-full w-full">
            <rect width="40" height="20" fill="#dc2626" />
            <rect y="20" width="40" height="20" fill="#1d4ed8" />
            <path d="M0 0 L18 20 L0 40 Z" fill="#15803d" stroke="#facc15" strokeWidth="2.5" />
            <path d="M0 9 L10 20 L0 31 Z" fill="#111827" />
          </svg>
        );
      case 'SL':
        return (
          <svg viewBox="0 0 40 40" className="h-full w-full">
            <rect width="40" height="40" fill="#f59e0b" />
            <rect x="4" y="4" width="12" height="32" fill="#15803d" />
            <rect x="10" y="4" width="6" height="32" fill="#ea580c" />
            <rect x="18" y="4" width="18" height="32" fill="#7f1d1d" />
            <circle cx="27" cy="20" r="6" fill="#facc15" opacity="0.9" />
          </svg>
        );
      case 'PAK':
        return (
          <svg viewBox="0 0 40 40" className="h-full w-full">
            <rect width="12" height="40" fill="#f8fafc" />
            <rect x="12" width="28" height="40" fill="#166534" />
            <circle cx="26" cy="20" r="7" fill="#f8fafc" />
            <circle cx="28.5" cy="18.5" r="6" fill="#166534" />
          </svg>
        );
      case 'WI':
        return (
          <svg viewBox="0 0 40 40" className="h-full w-full">
            <rect width="40" height="40" fill="#7f1d1d" />
            <circle cx="20" cy="20" r="10" fill="#fbbf24" opacity="0.25" />
            <text x="20" y="24" textAnchor="middle" fill="#fde047" fontSize="13" fontWeight="900">WI</text>
          </svg>
        );
      case 'NZ':
        return (
          <svg viewBox="0 0 40 40" className="h-full w-full">
            <rect width="40" height="40" fill="#0f172a" />
            <circle cx="20" cy="20" r="12" fill="none" stroke="#e2e8f0" strokeWidth="1.5" strokeDasharray="3 2" />
            <text x="20" y="24" textAnchor="middle" fill="#f8fafc" fontSize="12" fontWeight="900">NZ</text>
          </svg>
        );
      default:
        return (
          <div className="flex h-full w-full items-center justify-center bg-gradient-to-br from-violet-600 to-indigo-700 font-black text-white">
            {upper.slice(0, 3)}
          </div>
        );
    }
  };

  return (
    <div
      className={`relative shrink-0 overflow-hidden rounded-full ring-2 ring-white/20 shadow-md ${sizes[size] || sizes.md} ${className}`}
      title={upper}
    >
      {renderCrest()}
    </div>
  );
}
