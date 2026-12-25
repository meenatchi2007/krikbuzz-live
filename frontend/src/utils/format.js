export function getBallBadge(ball) {
  if (!ball) return { label: '-', cls: 'bg-slate-800/90 text-slate-300 border-slate-700' };
  if (ball.wicket?.fell || ball.deliveryType === 'wicket') {
    return {
      label: 'W',
      cls: 'bg-gradient-to-br from-rose-500 to-red-600 text-white border-rose-400/70 font-extrabold shadow-sm shadow-rose-500/40',
    };
  }
  if (ball.deliveryType === 'six') {
    return {
      label: '6',
      cls: 'bg-gradient-to-br from-fuchsia-500 to-purple-600 text-white border-fuchsia-300/70 font-extrabold shadow-sm shadow-purple-500/50',
    };
  }
  if (ball.deliveryType === 'four') {
    return {
      label: '4',
      cls: 'bg-gradient-to-br from-emerald-400 to-teal-500 text-slate-950 border-emerald-300/80 font-extrabold shadow-sm shadow-emerald-500/40',
    };
  }
  if (ball.deliveryType === 'wide' || ball.extras?.type === 'wide') {
    return {
      label: 'WD',
      cls: 'bg-amber-500/25 text-amber-200 border-amber-400/60 font-bold',
    };
  }
  if (ball.deliveryType === 'noball' || ball.extras?.type === 'noball') {
    return {
      label: 'NB',
      cls: 'bg-orange-500/25 text-orange-200 border-orange-400/60 font-bold',
    };
  }
  if (ball.deliveryType === 'bye' || ball.extras?.type === 'bye') {
    return {
      label: `${ball.extras?.runs || 1}B`,
      cls: 'bg-sky-500/25 text-sky-200 border-sky-400/50 font-semibold',
    };
  }
  if (ball.deliveryType === 'legbye' || ball.extras?.type === 'legbye') {
    return {
      label: `${ball.extras?.runs || 1}LB`,
      cls: 'bg-cyan-500/25 text-cyan-200 border-cyan-400/50 font-semibold',
    };
  }
  if (ball.deliveryType === 'dot' || ball.totalRuns === 0) {
    return {
      label: '0',
      cls: 'bg-slate-800/90 text-slate-400 border-slate-700/80 font-semibold',
    };
  }
  if (ball.totalRuns === 2 || ball.deliveryType === '2') {
    return {
      label: '2',
      cls: 'bg-indigo-500/30 text-indigo-100 border-indigo-400/50 font-bold',
    };
  }
  if (ball.totalRuns === 3 || ball.deliveryType === '3') {
    return {
      label: '3',
      cls: 'bg-blue-500/30 text-blue-100 border-blue-400/50 font-bold',
    };
  }
  return {
    label: String(ball.totalRuns ?? ball.runs ?? 0),
    cls: 'bg-slate-200/15 text-slate-100 border-slate-400/35 font-bold',
  };
}

export function formatTime(ts) {
  if (!ts) return '';
  try {
    return new Date(ts).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' });
  } catch {
    return '';
  }
}

export function formatShortTime(ts) {
  if (!ts) return '';
  try {
    return new Date(ts).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  } catch {
    return '';
  }
}

export function getTeamInitials(name = '') {
  return name
    .split(' ')
    .map((w) => w[0])
    .join('')
    .slice(0, 3)
    .toUpperCase();
}

export function calcStrikeRate(runs = 0, balls = 0) {
  if (!balls) return '0.0';
  return ((runs / balls) * 100).toFixed(1);
}

export function calcEconomy(runs = 0, legalBalls = 0) {
  if (!legalBalls) return '0.00';
  return ((runs * 6) / legalBalls).toFixed(2);
}
