// Rich metadata for demo squad players so Player Spotlight & Squads look authentic.
// Career reference figures are explicitly labeled as profile info; live match figures always come from MongoDB.
export const PLAYER_META = {
  'Rohit Sharma': { role: 'Batter (C)', number: 45, team: 'IND', color: '#2563eb', accent: '#60a5fa', matches: 159, careerSR: '140.9', batStyle: 'Right-hand bat' },
  'Yashasvi Jaiswal': { role: 'Batter', number: 64, team: 'IND', color: '#2563eb', accent: '#38bdf8', matches: 23, careerSR: '164.3', batStyle: 'Left-hand bat' },
  'Virat Kohli': { role: 'Batter', number: 18, team: 'IND', color: '#2563eb', accent: '#fbbf24', matches: 125, careerSR: '137.0', batStyle: 'Right-hand bat' },
  'Suryakumar Yadav': { role: 'Batter', number: 63, team: 'IND', color: '#2563eb', accent: '#a855f7', matches: 74, careerSR: '169.4', batStyle: 'Right-hand bat' },
  'Rishabh Pant': { role: 'WK-Batter', number: 17, team: 'IND', color: '#2563eb', accent: '#22c55e', matches: 76, careerSR: '127.2', batStyle: 'Left-hand bat' },
  'Hardik Pandya': { role: 'All-Rounder', number: 33, team: 'IND', color: '#1d4ed8', accent: '#fbbf24', matches: 109, careerSR: '146.5', batStyle: 'Right-hand bat' },
  'Ravindra Jadeja': { role: 'All-Rounder', number: 8, team: 'IND', color: '#1d4ed8', accent: '#2dd4bf', matches: 74, careerSR: '127.1', batStyle: 'Left-hand bat' },
  'Axar Patel': { role: 'All-Rounder', number: 20, team: 'IND', color: '#1d4ed8', accent: '#34d399', matches: 66, careerSR: '143.4', batStyle: 'Left-hand bat' },
  'Kuldeep Yadav': { role: 'Bowler', number: 23, team: 'IND', color: '#1e40af', accent: '#c084fc', matches: 40, careerSR: '82.5', batStyle: 'Left-arm wrist spin' },
  'Jasprit Bumrah': { role: 'Bowler', number: 93, team: 'IND', color: '#1e40af', accent: '#f59e0b', matches: 70, careerSR: '65.0', batStyle: 'Right-arm fast' },
  'Arshdeep Singh': { role: 'Bowler', number: 2, team: 'IND', color: '#1e40af', accent: '#38bdf8', matches: 60, careerSR: '88.0', batStyle: 'Left-arm fast' },

  'Travis Head': { role: 'Batter', number: 62, team: 'AUS', color: '#ca8a04', accent: '#fde047', matches: 38, careerSR: '158.6', batStyle: 'Left-hand bat' },
  'Mitchell Marsh': { role: 'All-Rounder (C)', number: 8, team: 'AUS', color: '#ca8a04', accent: '#4ade80', matches: 65, careerSR: '134.8', batStyle: 'Right-hand bat' },
  'David Warner': { role: 'Batter', number: 31, team: 'AUS', color: '#ca8a04', accent: '#fb923c', matches: 110, careerSR: '142.5', batStyle: 'Left-hand bat' },
  'Glenn Maxwell': { role: 'All-Rounder', number: 32, team: 'AUS', color: '#a16207', accent: '#22c55e', matches: 113, careerSR: '155.1', batStyle: 'Right-hand bat' },
  'Marcus Stoinis': { role: 'All-Rounder', number: 17, team: 'AUS', color: '#a16207', accent: '#38bdf8', matches: 74, careerSR: '148.9', batStyle: 'Right-hand bat' },
  'Tim David': { role: 'Batter', number: 85, team: 'AUS', color: '#ca8a04', accent: '#c084fc', matches: 48, careerSR: '161.2', batStyle: 'Right-hand bat' },
  'Matthew Wade': { role: 'WK-Batter', number: 13, team: 'AUS', color: '#ca8a04', accent: '#facc15', matches: 92, careerSR: '134.1', batStyle: 'Left-hand bat' },
  'Pat Cummins': { role: 'Bowler', number: 30, team: 'AUS', color: '#854d0e', accent: '#fde047', matches: 57, careerSR: '115.2', batStyle: 'Right-arm fast' },
  'Mitchell Starc': { role: 'Bowler', number: 56, team: 'AUS', color: '#854d0e', accent: '#60a5fa', matches: 65, careerSR: '94.3', batStyle: 'Left-arm fast' },
  'Adam Zampa': { role: 'Bowler', number: 88, team: 'AUS', color: '#854d0e', accent: '#c084fc', matches: 95, careerSR: '72.4', batStyle: 'Right-arm leg spin' },
  'Josh Hazlewood': { role: 'Bowler', number: 38, team: 'AUS', color: '#854d0e', accent: '#34d399', matches: 52, careerSR: '68.0', batStyle: 'Right-arm fast' },
};

export function getPlayerMeta(name, teamShort = 'IND', idx = 0) {
  if (PLAYER_META[name]) return PLAYER_META[name];
  const fallbackColor = teamShort === 'AUS' ? '#ca8a04' : teamShort === 'ENG' ? '#e11d48' : '#2563eb';
  return {
    role: idx < 5 ? 'Batter' : idx < 7 ? 'All-Rounder' : 'Bowler',
    number: (idx + 1) * 7,
    team: teamShort,
    color: fallbackColor,
    accent: '#a855f7',
    matches: 24,
    careerSR: '132.0',
    batStyle: 'Squad Player',
  };
}

export function getPlayerShortName(name = '') {
  const parts = name.trim().split(' ');
  if (parts.length < 2) return name;
  return `${parts[0][0]} ${parts.slice(1).join(' ')}`;
}

// Scheduled showcase cards for Home/Dashboard Upcoming & Completed tabs
// Clearly marked as schedule previews alongside real MongoDB live matches
export const UPCOMING_FIXTURES = [
  {
    id: 'up-wi-eng',
    label: '3rd T20I · Dubai',
    home: { name: 'West Indies', shortName: 'WI', color: '#881337' },
    away: { name: 'England', shortName: 'ENG', color: '#1d4ed8' },
    time: 'Tomorrow · 7:30 PM',
    cardClass: 'bg-gradient-to-br from-[#e7f7c9] to-[#cfeaa6] text-[#142012]',
  },
  {
    id: 'up-ind-sa',
    label: '1st ODI · Mumbai',
    home: { name: 'India', shortName: 'IND', color: '#2563eb' },
    away: { name: 'South Africa', shortName: 'SA', color: '#15803d' },
    time: 'Fri · 2:00 PM',
    cardClass: 'bg-gradient-to-br from-[#ece2ff] to-[#d9c7ff] text-[#1b1133]',
  },
  {
    id: 'up-pak-nz',
    label: '2nd T20I · Lahore',
    home: { name: 'Pakistan', shortName: 'PAK', color: '#166534' },
    away: { name: 'New Zealand', shortName: 'NZ', color: '#1f2937' },
    time: 'Sun · 6:00 PM',
    cardClass: 'bg-gradient-to-br from-[#d9ecff] to-[#bfd9ff] text-[#111e33]',
  },
];

export const COMPLETED_FIXTURES = [
  {
    id: 'done-ind-sl',
    title: 'Asia Cup Final · Colombo',
    format: 'ODI',
    home: { name: 'India', shortName: 'IND', color: '#2563eb', score: '160/6', overs: '20.0' },
    away: { name: 'Sri Lanka', shortName: 'SL', color: '#ca8a04', score: '159/8', overs: '20.0' },
    result: 'India won by 4 wickets',
  },
  {
    id: 'done-aus-eng',
    title: 'Tri-Series Match 4 · Sydney',
    format: 'T20',
    home: { name: 'Australia', shortName: 'AUS', color: '#eab308', score: '194/5', overs: '20.0' },
    away: { name: 'England', shortName: 'ENG', color: '#dc2626', score: '176/9', overs: '20.0' },
    result: 'Australia won by 18 runs',
  },
];
