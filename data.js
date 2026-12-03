/**
 * Curated catalog of tracks, playlists, and browse genres.
 * Cover art combines local generated studio assets and crisp SVG album art.
 */

function svgCover(bg1, bg2, accent, shape) {
  const shapes = {
    rings: `<circle cx="150" cy="150" r="96" fill="none" stroke="${accent}" stroke-width="2" opacity="0.35"/><circle cx="150" cy="150" r="64" fill="none" stroke="${accent}" stroke-width="2" opacity="0.65"/><circle cx="150" cy="150" r="26" fill="${accent}" opacity="0.9"/>`,
    waves: `<path d="M0 190 Q75 130 150 185 T300 175 L300 300 L0 300 Z" fill="${accent}" opacity="0.28"/><path d="M0 220 Q90 165 170 215 T300 205 L300 300 L0 300 Z" fill="${accent}" opacity="0.55"/><circle cx="215" cy="90" r="34" fill="${accent}" opacity="0.85"/>`,
    grid: `<rect x="48" y="48" width="90" height="90" rx="10" fill="${accent}" opacity="0.85"/><rect x="162" y="48" width="90" height="90" rx="10" fill="${accent}" opacity="0.28"/><rect x="48" y="162" width="90" height="90" rx="10" fill="${accent}" opacity="0.35"/><rect x="162" y="162" width="90" height="90" rx="10" fill="${accent}" opacity="0.65"/>`,
    prism: `<polygon points="150,42 252,226 48,226" fill="none" stroke="${accent}" stroke-width="4" opacity="0.85"/><polygon points="150,86 218,208 82,208" fill="${accent}" opacity="0.35"/>`,
    bars: `<rect x="54" y="110" width="24" height="120" rx="12" fill="${accent}" opacity="0.45"/><rect x="96" y="70" width="24" height="160" rx="12" fill="${accent}" opacity="0.75"/><rect x="138" y="90" width="24" height="140" rx="12" fill="${accent}" opacity="0.95"/><rect x="180" y="55" width="24" height="175" rx="12" fill="${accent}" opacity="0.65"/><rect x="222" y="125" width="24" height="105" rx="12" fill="${accent}" opacity="0.4"/>`,
    liked: `<path d="M150 232 C150 232 58 172 58 112 C58 80 83 58 112 58 C131 58 144 68 150 79 C156 68 169 58 188 58 C217 58 242 80 242 112 C242 172 150 232 150 232 Z" fill="#ffffff"/>`
  };
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 300 300"><defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="${bg1}"/><stop offset="100%" stop-color="${bg2}"/></linearGradient></defs><rect width="300" height="300" fill="url(#g)"/>${shapes[shape] || shapes.rings}</svg>`;
  return `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`;
}

export const LIKED_COVER_URL = svgCover('#450af5', '#c4efd9', '#ffffff', 'liked');

export const TRACKS = [
  {
    id: 'trk-01',
    title: 'Midnight Commit',
    artist: 'Kaito & The Terminals',
    album: 'Compile at Dawn',
    genre: 'Coding Focus',
    duration: '0:28',
    durationSeconds: 28,
    coverUrl: '/src/assets/images/cover_coding_focus_1796297921161.jpg',
    audioUrl: '/audio/midnight-commit.wav',
    accentColor: '#1a6b4a'
  },
  {
    id: 'trk-02',
    title: 'Deep Work Protocol',
    artist: 'Signal Architecture',
    album: 'Flow State IV',
    genre: 'Electronic',
    duration: '0:32',
    durationSeconds: 32,
    coverUrl: '/src/assets/images/cover_electronic_1796297921948.jpg',
    audioUrl: '/audio/deep-work-protocol.wav',
    accentColor: '#8c5319'
  },
  {
    id: 'trk-03',
    title: 'Ocean Horizon',
    artist: 'Maren Sol',
    album: 'Salt & Twilight',
    genre: 'Chill',
    duration: '0:26',
    durationSeconds: 26,
    coverUrl: '/src/assets/images/cover_chill_vibes_1796297920786.jpg',
    audioUrl: '/audio/ocean-horizon.wav',
    accentColor: '#3f5278'
  },
  {
    id: 'trk-04',
    title: 'Neon Velvet',
    artist: 'Aria Vance',
    album: 'Afterglow Sessions',
    genre: 'Pop',
    duration: '0:24',
    durationSeconds: 24,
    coverUrl: '/src/assets/images/cover_top_hits_1796297921179.jpg',
    audioUrl: '/audio/neon-velvet.wav',
    accentColor: '#7a5a26'
  },
  {
    id: 'trk-05',
    title: 'Rain on Shibuya',
    artist: 'Haru Kato',
    album: 'Crosswalk Reflections',
    genre: 'Lo-Fi',
    duration: '0:30',
    durationSeconds: 30,
    coverUrl: '/src/assets/images/cover_late_night_1796297921957.jpg',
    audioUrl: '/audio/rain-on-shibuya.wav',
    accentColor: '#1d5e4b'
  },
  {
    id: 'trk-06',
    title: 'Cedar & Strings',
    artist: 'Nora Lindqvist',
    album: 'Morning Window',
    genre: 'Acoustic',
    duration: '0:26',
    durationSeconds: 26,
    coverUrl: '/src/assets/images/cover_acoustic_1796297922261.jpg',
    audioUrl: '/audio/cedar-and-strings.wav',
    accentColor: '#784e2a'
  },
  {
    id: 'trk-07',
    title: 'Modular Pulse',
    artist: 'Analog Drift',
    album: 'Patchwork 09',
    genre: 'Electronic',
    duration: '0:28',
    durationSeconds: 28,
    coverUrl: svgCover('#16262e', '#0d1117', '#1db954', 'bars'),
    audioUrl: '/audio/modular-pulse.wav',
    accentColor: '#1d6e42'
  },
  {
    id: 'trk-08',
    title: 'Sunday Espresso',
    artist: 'Julian Mercer',
    album: 'Roastery Tapes',
    genre: 'Lo-Fi',
    duration: '0:25',
    durationSeconds: 25,
    coverUrl: svgCover('#3a2518', '#17110d', '#e8a86b', 'rings'),
    audioUrl: '/audio/sunday-espresso.wav',
    accentColor: '#6d472c'
  },
  {
    id: 'trk-09',
    title: 'Golden Hour Drive',
    artist: 'Coastline Stereo',
    album: 'Pacific Highway',
    genre: 'Pop',
    duration: '0:27',
    durationSeconds: 27,
    coverUrl: svgCover('#5c2d16', '#1c1218', '#f59e0b', 'waves'),
    audioUrl: '/audio/golden-hour-drive.wav',
    accentColor: '#8c4a21'
  },
  {
    id: 'trk-10',
    title: 'Binary Starlight',
    artist: 'Vespera',
    album: 'Orbital Telemetry',
    genre: 'Ambient',
    duration: '0:30',
    durationSeconds: 30,
    coverUrl: svgCover('#171c36', '#0b0e17', '#60a5fa', 'prism'),
    audioUrl: '/audio/binary-starlight.wav',
    accentColor: '#2d467a'
  },
  {
    id: 'trk-11',
    title: 'Timberline Echo',
    artist: 'Rowan & Vale',
    album: 'High Ridge',
    genre: 'Acoustic',
    duration: '0:24',
    durationSeconds: 24,
    coverUrl: svgCover('#1e3326', '#101914', '#86efac', 'waves'),
    audioUrl: '/audio/timberline-echo.wav',
    accentColor: '#2d5c40'
  },
  {
    id: 'trk-12',
    title: 'Chrome Mirage',
    artist: 'Sora Takahashi',
    album: 'Velodrome',
    genre: 'Pop',
    duration: '0:26',
    durationSeconds: 26,
    coverUrl: svgCover('#3c1d3d', '#140f1a', '#f472b6', 'grid'),
    audioUrl: '/audio/chrome-mirage.wav',
    accentColor: '#73316b'
  },
  {
    id: 'trk-13',
    title: 'After Hours Terminal',
    artist: 'Kaito & The Terminals',
    album: 'Compile at Dawn',
    genre: 'Coding Focus',
    duration: '0:32',
    durationSeconds: 32,
    coverUrl: svgCover('#0f2d24', '#09110e', '#34d399', 'grid'),
    audioUrl: '/audio/after-hours-terminal.wav',
    accentColor: '#156649'
  },
  {
    id: 'trk-14',
    title: 'Driftwood Harbor',
    artist: 'Maren Sol',
    album: 'Salt & Twilight',
    genre: 'Chill',
    duration: '0:28',
    durationSeconds: 28,
    coverUrl: svgCover('#1b2e3b', '#0d151c', '#7dd3fc', 'rings'),
    audioUrl: '/audio/driftwood-harbor.wav',
    accentColor: '#295673'
  }
];

export const INITIAL_PLAYLISTS = [
  {
    id: 'liked',
    name: 'Liked Songs',
    description: 'Tracks you have saved with a heart across your library.',
    coverUrl: LIKED_COVER_URL,
    accentColor: '#4c28b5',
    trackIds: ['trk-01', 'trk-03', 'trk-05'],
    isSystem: true,
    isCustom: false
  },
  {
    id: 'coding-focus',
    name: 'Coding Focus',
    description: 'Steady rhythmic instrumentals and modular synths for deep flow.',
    coverUrl: '/src/assets/images/cover_coding_focus_1796297921161.jpg',
    accentColor: '#1a6b4a',
    trackIds: ['trk-01', 'trk-02', 'trk-07', 'trk-10', 'trk-13'],
    isSystem: false,
    isCustom: false
  },
  {
    id: 'chill-vibes',
    name: 'Chill Vibes',
    description: 'Warm sunset lo-fi grooves, coastal pads, and unhurried acoustics.',
    coverUrl: '/src/assets/images/cover_chill_vibes_1796297920786.jpg',
    accentColor: '#3f5278',
    trackIds: ['trk-03', 'trk-05', 'trk-06', 'trk-08', 'trk-11', 'trk-14'],
    isSystem: false,
    isCustom: false
  },
  {
    id: 'top-hits',
    name: 'Top Hits',
    description: 'Bright hooks, crisp basslines, and high-energy studio favorites.',
    coverUrl: '/src/assets/images/cover_top_hits_1796297921179.jpg',
    accentColor: '#7a5a26',
    trackIds: ['trk-04', 'trk-09', 'trk-12', 'trk-07', 'trk-01'],
    isSystem: false,
    isCustom: false
  },
  {
    id: 'late-night-synth',
    name: 'Late Night Synth',
    description: 'Rain-soaked streetscapes and glowing analog patch progressions.',
    coverUrl: '/src/assets/images/cover_late_night_1796297921957.jpg',
    accentColor: '#1d5e4b',
    trackIds: ['trk-05', 'trk-02', 'trk-10', 'trk-13', 'trk-12'],
    isSystem: false,
    isCustom: false
  },
  {
    id: 'acoustic-morning',
    name: 'Acoustic Morning',
    description: 'Sunlit nylon and steel-string instrumentals for quiet mornings.',
    coverUrl: '/src/assets/images/cover_acoustic_1796297922261.jpg',
    accentColor: '#784e2a',
    trackIds: ['trk-06', 'trk-11', 'trk-08', 'trk-03', 'trk-14'],
    isSystem: false,
    isCustom: false
  }
];

export const GENRE_CATEGORIES = [
  { id: 'Coding Focus', label: 'Coding Focus', color: '#146b47', coverUrl: '/src/assets/images/cover_coding_focus_1796297921161.jpg' },
  { id: 'Chill', label: 'Chill', color: '#334e7d', coverUrl: '/src/assets/images/cover_chill_vibes_1796297920786.jpg' },
  { id: 'Pop', label: 'Pop', color: '#8a4f1d', coverUrl: '/src/assets/images/cover_top_hits_1796297921179.jpg' },
  { id: 'Lo-Fi', label: 'Lo-Fi Beats', color: '#1f5e53', coverUrl: '/src/assets/images/cover_late_night_1796297921957.jpg' },
  { id: 'Acoustic', label: 'Acoustic', color: '#784724', coverUrl: '/src/assets/images/cover_acoustic_1796297922261.jpg' },
  { id: 'Electronic', label: 'Electronic', color: '#5c3c16', coverUrl: '/src/assets/images/cover_electronic_1796297921948.jpg' },
  { id: 'Ambient', label: 'Ambient', color: '#273a69', coverUrl: svgCover('#171c36', '#0b0e17', '#60a5fa', 'prism') },
  { id: 'All', label: 'All Tracks', color: '#3d3d42', coverUrl: svgCover('#26262b', '#121214', '#1db954', 'bars') }
];
