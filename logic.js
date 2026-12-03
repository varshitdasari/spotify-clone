/**
 * Pure state, search, playback queue, and playlist manipulation helpers.
 * Decoupled from the DOM for deterministic testing and clean state flow.
 */

export function formatTime(seconds) {
  if (!Number.isFinite(seconds) || seconds < 0) {
    return '0:00';
  }
  const whole = Math.floor(seconds);
  const mins = Math.floor(whole / 60);
  const secs = whole % 60;
  return `${mins}:${secs < 10 ? '0' : ''}${secs}`;
}

export function computePlaylistDuration(trackIds, tracksById) {
  let totalSeconds = 0;
  for (const id of trackIds) {
    const track = tracksById.get(id);
    if (track && Number.isFinite(track.durationSeconds)) {
      totalSeconds += track.durationSeconds;
    }
  }
  const mins = Math.floor(totalSeconds / 60);
  const secs = totalSeconds % 60;
  if (mins === 0) {
    return `${secs} sec`;
  }
  if (secs === 0) {
    return `${mins} min`;
  }
  return `${mins} min ${secs} sec`;
}

export function filterTracks(tracks, query = '', genre = '') {
  const q = query.trim().toLowerCase();
  const g = genre.trim().toLowerCase();

  return tracks.filter((track) => {
    const matchesGenre = !g || g === 'all' || track.genre.toLowerCase() === g;
    if (!matchesGenre) {
      return false;
    }
    if (!q) {
      return true;
    }
    return (
      track.title.toLowerCase().includes(q) ||
      track.artist.toLowerCase().includes(q) ||
      track.album.toLowerCase().includes(q) ||
      track.genre.toLowerCase().includes(q)
    );
  });
}

export function filterPlaylists(playlists, query = '') {
  const q = query.trim().toLowerCase();
  if (!q) {
    return playlists;
  }
  return playlists.filter(
    (pl) =>
      pl.name.toLowerCase().includes(q) ||
      (pl.description && pl.description.toLowerCase().includes(q))
  );
}

export function cycleRepeatMode(currentMode) {
  if (currentMode === 'off') return 'all';
  if (currentMode === 'all') return 'one';
  return 'off';
}

export function getNextTrackIndex(
  currentIndex,
  queueLength,
  isShuffled,
  repeatMode,
  randomFn = Math.random
) {
  if (queueLength <= 0) return -1;
  if (repeatMode === 'one') {
    return currentIndex >= 0 ? currentIndex : 0;
  }
  if (isShuffled) {
    if (queueLength === 1) {
      return repeatMode === 'all' ? 0 : -1;
    }
    let candidate = Math.floor(randomFn() * queueLength);
    if (candidate === currentIndex) {
      candidate = (candidate + 1) % queueLength;
    }
    return candidate;
  }
  const next = currentIndex + 1;
  if (next < queueLength) {
    return next;
  }
  return repeatMode === 'all' ? 0 : -1;
}

export function getPrevTrackAction(
  currentIndex,
  currentTimeSeconds,
  queueLength,
  repeatMode
) {
  if (queueLength <= 0) {
    return { index: -1, restart: false };
  }
  if (currentTimeSeconds > 3) {
    return { index: currentIndex >= 0 ? currentIndex : 0, restart: true };
  }
  if (currentIndex > 0) {
    return { index: currentIndex - 1, restart: false };
  }
  if (repeatMode === 'all') {
    return { index: queueLength - 1, restart: false };
  }
  return { index: 0, restart: true };
}

export function toggleTrackLike(likedTrackIds, trackId) {
  const exists = likedTrackIds.includes(trackId);
  if (exists) {
    return likedTrackIds.filter((id) => id !== trackId);
  }
  return [trackId, ...likedTrackIds];
}

export function getEffectivePlaylistTrackIds(playlist, likedTrackIds) {
  if (!playlist) return [];
  if (playlist.id === 'liked') {
    return [...likedTrackIds];
  }
  return [...playlist.trackIds];
}

export function createCustomPlaylist(playlists, name, description = '', coverUrl = '') {
  const trimmedName = name.trim();
  if (!trimmedName) {
    return { ok: false, error: 'Playlist name is required.', playlists };
  }
  const duplicate = playlists.some(
    (pl) => pl.name.toLowerCase() === trimmedName.toLowerCase()
  );
  if (duplicate) {
    return { ok: false, error: 'A playlist with this name already exists.', playlists };
  }
  const slug = trimmedName
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');
  const id = `custom-${slug || 'mix'}-${Date.now().toString(36)}`;
  const newPlaylist = {
    id,
    name: trimmedName,
    description: description.trim() || 'Custom user playlist.',
    coverUrl: coverUrl || '',
    accentColor: '#1a6b4a',
    trackIds: [],
    isSystem: false,
    isCustom: true
  };
  return {
    ok: true,
    playlist: newPlaylist,
    playlists: [...playlists, newPlaylist]
  };
}

export function addTrackToPlaylist(playlists, playlistId, trackId) {
  return playlists.map((pl) => {
    if (pl.id !== playlistId) return pl;
    if (pl.trackIds.includes(trackId)) return pl;
    return {
      ...pl,
      trackIds: [...pl.trackIds, trackId]
    };
  });
}

export function removeTrackFromPlaylist(playlists, playlistId, trackId) {
  return playlists.map((pl) => {
    if (pl.id !== playlistId) return pl;
    return {
      ...pl,
      trackIds: pl.trackIds.filter((id) => id !== trackId)
    };
  });
}

export function deleteCustomPlaylist(playlists, playlistId) {
  const target = playlists.find((pl) => pl.id === playlistId);
  if (!target || !target.isCustom) {
    return playlists;
  }
  return playlists.filter((pl) => pl.id !== playlistId);
}

export const VIBE_PRESETS = [
  {
    id: 'all',
    label: 'All Vibes',
    headline: 'Drop into the rhythm',
    subline: 'Curated instrumentals, warm lo-fi grooves, and late-night synths ready to play.',
    accent: '#1db954',
    genres: []
  },
  {
    id: 'focus',
    label: 'Deep Focus',
    headline: 'Lock into flow state',
    subline: 'Steady modular pulses and nocturnal beats built for uninterrupted sessions.',
    accent: '#1a6b4a',
    genres: ['Coding Focus', 'Electronic', 'Ambient']
  },
  {
    id: 'chill',
    label: 'Sunset Chill',
    headline: 'Unwind at golden hour',
    subline: 'Mellow Rhodes chords, coastal pads, and rain-washed lo-fi tapes.',
    accent: '#3f5278',
    genres: ['Chill', 'Lo-Fi']
  },
  {
    id: 'energy',
    label: 'Upbeat Energy',
    headline: 'Turn up the room',
    subline: 'Crisp studio basslines, bright hooks, and kinetic synth drives.',
    accent: '#8c4a21',
    genres: ['Pop', 'Electronic']
  },
  {
    id: 'acoustic',
    label: 'Warm Acoustic',
    headline: 'Strings & quiet mornings',
    subline: 'Natural cedar textures and fingerpicked melodies with room to breathe.',
    accent: '#784e2a',
    genres: ['Acoustic', 'Chill']
  }
];

export function getVibeTracks(tracks, vibeId = 'all') {
  const preset = VIBE_PRESETS.find((v) => v.id === vibeId);
  if (!preset || preset.genres.length === 0) {
    return [...tracks];
  }
  const genreSet = new Set(preset.genres.map((g) => g.toLowerCase()));
  return tracks.filter((t) => genreSet.has(t.genre.toLowerCase()));
}
