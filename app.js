import {
  TRACKS,
  INITIAL_PLAYLISTS,
  GENRE_CATEGORIES,
  LIKED_COVER_URL
} from './data.js';
import {
  formatTime,
  computePlaylistDuration,
  filterTracks,
  filterPlaylists,
  cycleRepeatMode,
  getNextTrackIndex,
  getPrevTrackAction,
  toggleTrackLike,
  getEffectivePlaylistTrackIds,
  createCustomPlaylist,
  addTrackToPlaylist,
  removeTrackFromPlaylist,
  deleteCustomPlaylist,
  VIBE_PRESETS,
  getVibeTracks
} from './logic.js';

const STORAGE_KEY = 'pulseplay_state_v1';
const tracksById = new Map(TRACKS.map((t) => [t.id, t]));

function makeFallbackCover(title = 'Playlist') {
  const initial = (title.trim()[0] || 'P').toUpperCase();
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 300 300"><defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#1db954"/><stop offset="100%" stop-color="#121212"/></linearGradient></defs><rect width="300" height="300" fill="url(#g)"/><text x="150" y="176" text-anchor="middle" fill="#ffffff" font-family="sans-serif" font-size="112" font-weight="800">${initial}</text></svg>`;
  return `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`;
}

function loadSavedState() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    return JSON.parse(raw);
  } catch {
    return null;
  }
}

const saved = loadSavedState();

const state = {
  playlists:
    Array.isArray(saved?.playlists) && saved.playlists.length > 0
      ? saved.playlists
      : structuredClone(INITIAL_PLAYLISTS),
  likedTrackIds: Array.isArray(saved?.likedTrackIds)
    ? saved.likedTrackIds
    : [...INITIAL_PLAYLISTS[0].trackIds],
  recentlyPlayedIds: Array.isArray(saved?.recentlyPlayedIds)
    ? saved.recentlyPlayedIds
    : ['trk-01', 'trk-03', 'trk-04', 'trk-05', 'trk-06', 'trk-02'],
  view: 'home',
  activePlaylistId: 'coding-focus',
  activeVibe: 'all',
  libraryFilter: 'all',
  searchQuery: '',
  searchGenre: '',
  navHistory: [{ view: 'home', playlistId: 'coding-focus' }],
  navHistoryIndex: 0,
  queueOpen: false,

  // Playback state
  currentTrackId: saved?.currentTrackId || TRACKS[0].id,
  queueTrackIds:
    Array.isArray(saved?.queueTrackIds) && saved.queueTrackIds.length > 0
      ? saved.queueTrackIds
      : [...INITIAL_PLAYLISTS[1].trackIds],
  queueSourcePlaylistId: saved?.queueSourcePlaylistId || 'coding-focus',
  isPlaying: false,
  isShuffled: Boolean(saved?.isShuffled),
  repeatMode: saved?.repeatMode || 'off',
  volume: typeof saved?.volume === 'number' ? saved.volume : 0.8,
  isMuted: Boolean(saved?.isMuted),
  isDraggingScrubber: false,
  addTargetTrackId: null
};

function persistState() {
  try {
    localStorage.setItem(
      STORAGE_KEY,
      JSON.stringify({
        playlists: state.playlists,
        likedTrackIds: state.likedTrackIds,
        recentlyPlayedIds: state.recentlyPlayedIds,
        currentTrackId: state.currentTrackId,
        queueTrackIds: state.queueTrackIds,
        queueSourcePlaylistId: state.queueSourcePlaylistId,
        isShuffled: state.isShuffled,
        repeatMode: state.repeatMode,
        volume: state.volume,
        isMuted: state.isMuted
      })
    );
  } catch {
    // Ignore storage quota issues
  }
}

// DOM References
const dom = {
  shell: document.getElementById('app-shell'),
  mainPanel: document.getElementById('main-panel'),
  viewContainer: document.getElementById('view-container'),
  sidebarList: document.getElementById('sidebar-playlist-list'),
  topbarContext: document.getElementById('topbar-context-label'),
  historyBackBtn: document.getElementById('history-back-btn'),
  historyFwdBtn: document.getElementById('history-forward-btn'),
  queuePanel: document.getElementById('queue-panel'),
  queueBody: document.getElementById('queue-body'),
  queueToggleBtn: document.getElementById('btn-queue'),
  queueCloseBtn: document.getElementById('queue-close-btn'),

  // Audio & Player Controls
  audio: document.getElementById('audio-engine'),
  playerBar: document.querySelector('.player-bar'),
  playerCover: document.getElementById('player-cover'),
  playerTitle: document.getElementById('player-title'),
  playerArtist: document.getElementById('player-artist'),
  playerLikeBtn: document.getElementById('player-like-btn'),
  btnShuffle: document.getElementById('btn-shuffle'),
  btnPrev: document.getElementById('btn-prev'),
  btnPlayPause: document.getElementById('btn-play-pause'),
  btnNext: document.getElementById('btn-next'),
  btnRepeat: document.getElementById('btn-repeat'),
  timeElapsed: document.getElementById('time-elapsed'),
  timeTotal: document.getElementById('time-total'),
  progressTrack: document.getElementById('progress-track'),
  progressFill: document.getElementById('progress-fill'),
  progressThumb: document.getElementById('progress-thumb'),
  btnMute: document.getElementById('btn-mute'),
  volumeIcon: document.getElementById('volume-icon'),
  volumeSlider: document.getElementById('volume-slider'),

  // Dialogs & Toast
  createDialog: document.getElementById('create-playlist-dialog'),
  createForm: document.getElementById('create-playlist-form'),
  playlistNameInput: document.getElementById('playlist-name-input'),
  playlistDescInput: document.getElementById('playlist-desc-input'),
  playlistNameError: document.getElementById('playlist-name-error'),
  addDialog: document.getElementById('add-to-playlist-dialog'),
  addDialogTrackLabel: document.getElementById('add-dialog-track-label'),
  addPlaylistOptions: document.getElementById('add-playlist-options'),
  toastRegion: document.getElementById('toast-region')
};

function escapeHtml(text) {
  return String(text)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

let toastTimer = null;
function showToast(message) {
  if (!dom.toastRegion) return;
  dom.toastRegion.innerHTML = `<div class="toast-msg">${escapeHtml(message)}</div>`;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => {
    dom.toastRegion.innerHTML = '';
  }, 2400);
}

function getPlaylistCover(playlist) {
  if (playlist.id === 'liked') return LIKED_COVER_URL;
  if (playlist.coverUrl) return playlist.coverUrl;
  const firstTrack = tracksById.get(playlist.trackIds[0]);
  if (firstTrack) return firstTrack.coverUrl;
  return makeFallbackCover(playlist.name);
}

function getGreeting() {
  const hour = new Date().getHours();
  if (hour < 12) return 'Good morning';
  if (hour < 18) return 'Good afternoon';
  return 'Good evening';
}

function getCurrentTrack() {
  return tracksById.get(state.currentTrackId) || TRACKS[0];
}

// Navigation & History
function navigateTo(view, playlistId = null, pushHistory = true) {
  state.view = view;
  if (playlistId) {
    state.activePlaylistId = playlistId;
  }
  if (pushHistory) {
    const trimmed = state.navHistory.slice(0, state.navHistoryIndex + 1);
    const last = trimmed[trimmed.length - 1];
    if (!last || last.view !== view || last.playlistId !== state.activePlaylistId) {
      trimmed.push({ view, playlistId: state.activePlaylistId });
      state.navHistory = trimmed;
      state.navHistoryIndex = trimmed.length - 1;
    }
  }
  renderAll();
  dom.mainPanel.scrollTop = 0;
}

function goHistory(delta) {
  const targetIndex = state.navHistoryIndex + delta;
  if (targetIndex < 0 || targetIndex >= state.navHistory.length) return;
  state.navHistoryIndex = targetIndex;
  const entry = state.navHistory[targetIndex];
  state.view = entry.view;
  if (entry.playlistId) {
    state.activePlaylistId = entry.playlistId;
  }
  renderAll();
}

// Audio Engine Operations
function loadTrackIntoAudio(track, autoplay = false) {
  if (!track) return;
  const isSameSrc = dom.audio.getAttribute('data-track-id') === track.id;
  if (!isSameSrc) {
    dom.audio.src = track.audioUrl;
    dom.audio.setAttribute('data-track-id', track.id);
    dom.audio.load();
  }
  state.currentTrackId = track.id;
  if (autoplay) {
    dom.audio
      .play()
      .then(() => {
        state.isPlaying = true;
        recordRecentlyPlayed(track.id);
        syncPlaybackUI();
      })
      .catch(() => {
        state.isPlaying = false;
        syncPlaybackUI();
      });
  } else {
    syncPlaybackUI();
  }
  persistState();
}

function recordRecentlyPlayed(trackId) {
  state.recentlyPlayedIds = [
    trackId,
    ...state.recentlyPlayedIds.filter((id) => id !== trackId)
  ].slice(0, 8);
}

function playTrack(trackId, queueIds = null, sourcePlaylistId = null) {
  const track = tracksById.get(trackId);
  if (!track) return;

  if (Array.isArray(queueIds) && queueIds.length > 0) {
    state.queueTrackIds = [...queueIds];
  } else if (!state.queueTrackIds.includes(trackId)) {
    state.queueTrackIds = [trackId, ...state.queueTrackIds];
  }
  if (sourcePlaylistId !== null) {
    state.queueSourcePlaylistId = sourcePlaylistId;
  }

  if (state.currentTrackId === trackId && dom.audio.getAttribute('data-track-id') === trackId) {
    togglePlayPause();
    return;
  }

  loadTrackIntoAudio(track, true);
  renderSidebarPlaylists();
  renderQueuePanel();
  updateActiveTrackRows();
}

function playPlaylist(playlistId) {
  const playlist = state.playlists.find((p) => p.id === playlistId);
  if (!playlist) return;
  const ids = getEffectivePlaylistTrackIds(playlist, state.likedTrackIds);
  if (ids.length === 0) {
    navigateTo('playlist', playlistId);
    showToast('This playlist has no tracks yet');
    return;
  }

  if (state.queueSourcePlaylistId === playlistId && ids.includes(state.currentTrackId)) {
    togglePlayPause();
    return;
  }

  const startIdx = state.isShuffled ? Math.floor(Math.random() * ids.length) : 0;
  playTrack(ids[startIdx], ids, playlistId);
}

function togglePlayPause() {
  const track = getCurrentTrack();
  if (!dom.audio.getAttribute('data-track-id')) {
    loadTrackIntoAudio(track, true);
    return;
  }
  if (dom.audio.paused) {
    dom.audio
      .play()
      .then(() => {
        state.isPlaying = true;
        recordRecentlyPlayed(track.id);
        syncPlaybackUI();
      })
      .catch(() => {
        state.isPlaying = false;
        syncPlaybackUI();
      });
  } else {
    dom.audio.pause();
    state.isPlaying = false;
    syncPlaybackUI();
  }
}

function playNext(fromEnded = false) {
  const queue = state.queueTrackIds;
  if (!queue.length) return;
  const currentIdx = queue.indexOf(state.currentTrackId);

  if (fromEnded && state.repeatMode === 'one') {
    dom.audio.currentTime = 0;
    dom.audio.play().catch(() => {});
    return;
  }

  const nextIdx = getNextTrackIndex(
    currentIdx,
    queue.length,
    state.isShuffled,
    fromEnded ? state.repeatMode : state.repeatMode === 'off' ? 'all' : state.repeatMode
  );

  if (nextIdx === -1) {
    state.isPlaying = false;
    dom.audio.currentTime = 0;
    syncPlaybackUI();
    return;
  }

  loadTrackIntoAudio(tracksById.get(queue[nextIdx]), true);
  renderQueuePanel();
  updateActiveTrackRows();
}

function playPrev() {
  const queue = state.queueTrackIds;
  if (!queue.length) return;
  const currentIdx = queue.indexOf(state.currentTrackId);
  const action = getPrevTrackAction(
    currentIdx,
    dom.audio.currentTime || 0,
    queue.length,
    state.repeatMode
  );

  if (action.restart) {
    dom.audio.currentTime = 0;
    updateScrubberUI(0, dom.audio.duration || getCurrentTrack().durationSeconds);
    if (!state.isPlaying) {
      togglePlayPause();
    }
    return;
  }

  if (action.index >= 0 && action.index < queue.length) {
    loadTrackIntoAudio(tracksById.get(queue[action.index]), true);
    renderQueuePanel();
    updateActiveTrackRows();
  }
}

function handleToggleLike(trackId) {
  const wasLiked = state.likedTrackIds.includes(trackId);
  state.likedTrackIds = toggleTrackLike(state.likedTrackIds, trackId);
  persistState();
  syncPlaybackUI();
  renderSidebarPlaylists();
  if (state.view === 'playlist' && state.activePlaylistId === 'liked') {
    renderMainView();
  } else {
    updateLikeButtonsInView();
  }
  showToast(wasLiked ? 'Removed from Liked Songs' : 'Added to Liked Songs');
}

function updateLikeButtonsInView() {
  const buttons = dom.viewContainer.querySelectorAll('[data-like-track]');
  for (const btn of buttons) {
    const id = btn.getAttribute('data-like-track');
    const liked = state.likedTrackIds.includes(id);
    btn.classList.toggle('is-liked', liked);
    btn.setAttribute('aria-pressed', String(liked));
    btn.setAttribute(
      'aria-label',
      liked ? 'Remove from Liked Songs' : 'Save to Liked Songs'
    );
  }
}

function updateActiveTrackRows() {
  const rows = dom.viewContainer.querySelectorAll('.track-row[data-track-id]');
  for (const row of rows) {
    const id = row.getAttribute('data-track-id');
    const isCurrent = id === state.currentTrackId;
    row.classList.toggle('is-active', isCurrent);
    row.classList.toggle('is-playing', isCurrent && state.isPlaying);
    const idxCell = row.querySelector('.row-index-btn');
    if (idxCell) {
      const idxNum = row.getAttribute('data-row-index');
      idxCell.innerHTML =
        isCurrent && state.isPlaying
          ? `<span class="eq-bars" aria-label="Playing"><span></span><span></span><span></span></span><span class="row-hover-play" aria-hidden="true">${pauseIconSvg(14)}</span>`
          : `<span class="row-num">${idxNum}</span><span class="row-hover-play" aria-hidden="true">${playIconSvg(14)}</span>`;
    }
  }
  // Also update hero play button or card play buttons
  syncPlaylistPlayButtons();
}

function syncPlaylistPlayButtons() {
  const playFabs = dom.viewContainer.querySelectorAll('[data-play-playlist]');
  for (const btn of playFabs) {
    const plId = btn.getAttribute('data-play-playlist');
    const isPlayingThis = state.isPlaying && state.queueSourcePlaylistId === plId;
    btn.classList.toggle('is-active', isPlayingThis);
    btn.innerHTML = isPlayingThis ? pauseIconSvg(20) : playIconSvg(20);
    btn.setAttribute('aria-label', isPlayingThis ? 'Pause playlist' : 'Play playlist');
  }
}

function syncPlaybackUI() {
  const track = getCurrentTrack();
  dom.playerCover.src = track.coverUrl;
  dom.playerCover.alt = `${track.title} cover art`;
  dom.playerTitle.textContent = track.title;
  dom.playerArtist.textContent = track.artist;

  const isLiked = state.likedTrackIds.includes(track.id);
  dom.playerLikeBtn.classList.toggle('is-liked', isLiked);
  dom.playerLikeBtn.setAttribute('aria-pressed', String(isLiked));
  dom.playerLikeBtn.setAttribute(
    'aria-label',
    isLiked ? `Remove ${track.title} from Liked Songs` : `Save ${track.title} to Liked Songs`
  );

  dom.btnPlayPause.classList.toggle('is-playing', state.isPlaying);
  dom.btnPlayPause.setAttribute('aria-label', state.isPlaying ? 'Pause' : 'Play');
  if (dom.playerBar) {
    dom.playerBar.classList.toggle('is-playing', state.isPlaying);
  }
  if (dom.shell) {
    dom.shell.style.setProperty('--active-accent', track.accentColor || '#1db954');
  }
  const vinylEl = document.getElementById('vibe-vinyl-wrap');
  if (vinylEl) {
    vinylEl.classList.toggle('is-spinning', state.isPlaying);
    const vinylImg = vinylEl.querySelector('img');
    if (vinylImg && state.isPlaying) {
      vinylImg.src = track.coverUrl;
      vinylImg.alt = `${track.title} cover art`;
    }
  }
  const vibeCaption = document.querySelector('.vibe-now-caption');
  if (vibeCaption && state.isPlaying) {
    vibeCaption.textContent = `Now playing: ${track.title} · ${track.artist}`;
  }
  const listenBtn = document.getElementById('vibe-listen-btn');
  if (listenBtn) {
    const vibeTracks = getVibeTracks(TRACKS, state.activeVibe);
    const playingVibe =
      state.isPlaying && vibeTracks.some((t) => t.id === state.currentTrackId);
    listenBtn.innerHTML = playingVibe
      ? `${pauseIconSvg(18)}<span>Pause Mix</span>`
      : `${playIconSvg(18)}<span>Listen Now</span>`;
  }

  dom.btnShuffle.setAttribute('aria-pressed', String(state.isShuffled));
  dom.btnRepeat.setAttribute('data-repeat', state.repeatMode);
  dom.btnRepeat.setAttribute('aria-label', `Repeat mode: ${state.repeatMode}`);

  const dur =
    Number.isFinite(dom.audio.duration) && dom.audio.duration > 0
      ? dom.audio.duration
      : track.durationSeconds;
  updateScrubberUI(dom.audio.currentTime || 0, dur);
  updateVolumeUI();
  updateActiveTrackRows();
  renderSidebarPlaylists();
}

function updateScrubberUI(elapsed, duration) {
  const safeDur = duration > 0 ? duration : 1;
  const pct = Math.max(0, Math.min(100, (elapsed / safeDur) * 100));
  dom.timeElapsed.textContent = formatTime(elapsed);
  dom.timeTotal.textContent = formatTime(duration);
  dom.progressFill.style.width = `${pct}%`;
  dom.progressThumb.style.left = `${pct}%`;
  dom.progressTrack.setAttribute('aria-valuenow', String(Math.round(pct)));
}

function updateVolumeUI() {
  const effectiveVol = state.isMuted ? 0 : state.volume;
  dom.audio.volume = state.volume;
  dom.audio.muted = state.isMuted;
  const pct = Math.round(effectiveVol * 100);
  dom.volumeSlider.value = String(pct);
  dom.volumeSlider.style.setProperty('--vol-pct', `${pct}%`);
  dom.btnMute.setAttribute('aria-pressed', String(state.isMuted || effectiveVol === 0));
  dom.btnMute.setAttribute(
    'aria-label',
    state.isMuted || effectiveVol === 0 ? 'Unmute volume' : 'Mute volume'
  );

  if (state.isMuted || effectiveVol === 0) {
    dom.volumeIcon.innerHTML = `
      <path d="M11 5 6 9H2v6h4l5 4V5Z" fill="currentColor" />
      <path d="m22 9-6 6M16 9l6 6" stroke="currentColor" stroke-width="2" stroke-linecap="round" />
    `;
  } else if (effectiveVol < 0.5) {
    dom.volumeIcon.innerHTML = `
      <path d="M11 5 6 9H2v6h4l5 4V5Z" fill="currentColor" />
      <path d="M15.5 8.5a5 5 0 0 1 0 7" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" />
    `;
  } else {
    dom.volumeIcon.innerHTML = `
      <path d="M11 5 6 9H2v6h4l5 4V5Z" fill="currentColor" />
      <path d="M15.5 8.5a5 5 0 0 1 0 7" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" />
      <path d="M18.5 5.5a9 9 0 0 1 0 13" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" />
    `;
  }
}

// SVG Icon Snippets
function playIconSvg(size = 20) {
  return `<svg width="${size}" height="${size}" viewBox="0 0 24 24" aria-hidden="true"><path d="M8 5.5v13l10.5-6.5L8 5.5Z" fill="currentColor"/></svg>`;
}

function pauseIconSvg(size = 20) {
  return `<svg width="${size}" height="${size}" viewBox="0 0 24 24" aria-hidden="true"><path d="M7 5h3.5v14H7V5Zm6.5 0H17v14h-3.5V5Z" fill="currentColor"/></svg>`;
}

function heartIconSvg() {
  return `<svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><path class="heart-path" d="M12 20.5s-7.5-4.7-9.6-9C.6 7.8 3 4.5 6.6 4.5c2 0 3.7 1 5.4 2.8 1.7-1.8 3.4-2.8 5.4-2.8 3.6 0 6 3.3 4.2 7-2.1 4.3-9.6 9-9.6 9Z"/></svg>`;
}

// Render Functions
function renderNavState() {
  const navButtons = document.querySelectorAll('[data-nav]');
  for (const btn of navButtons) {
    const target = btn.getAttribute('data-nav');
    const isActive = state.view === target;
    btn.classList.toggle('is-active', isActive);
    if (isActive) {
      btn.setAttribute('aria-current', 'page');
    } else {
      btn.removeAttribute('aria-current');
    }
  }

  dom.historyBackBtn.disabled = state.navHistoryIndex <= 0;
  dom.historyFwdBtn.disabled = state.navHistoryIndex >= state.navHistory.length - 1;

  if (state.view === 'home') dom.topbarContext.textContent = 'Home';
  else if (state.view === 'search') dom.topbarContext.textContent = 'Search';
  else if (state.view === 'library') dom.topbarContext.textContent = 'Your Library';
  else if (state.view === 'playlist') {
    const pl = state.playlists.find((p) => p.id === state.activePlaylistId);
    dom.topbarContext.textContent = pl ? pl.name : 'Playlist';
  }
}

function renderSidebarPlaylists() {
  dom.sidebarList.innerHTML = state.playlists
    .map((pl) => {
      const count = getEffectivePlaylistTrackIds(pl, state.likedTrackIds).length;
      const isSelected = state.view === 'playlist' && state.activePlaylistId === pl.id;
      const isPlayingThis = state.isPlaying && state.queueSourcePlaylistId === pl.id;
      const cover = getPlaylistCover(pl);
      return `
        <li>
          <button
            type="button"
            class="sidebar-pl-btn ${isSelected ? 'is-active' : ''} ${isPlayingThis ? 'is-playing' : ''}"
            data-open-playlist="${escapeHtml(pl.id)}"
          >
            <span class="sidebar-pl-thumb">
              <img src="${escapeHtml(cover)}" alt="" referrerpolicy="no-referrer" />
            </span>
            <span class="sidebar-pl-info">
              <span class="sidebar-pl-name">${escapeHtml(pl.name)}</span>
              <span class="sidebar-pl-sub">${pl.isCustom ? 'Custom' : 'Playlist'} · ${count} ${count === 1 ? 'song' : 'songs'}</span>
            </span>
            ${
              isPlayingThis
                ? `<span class="sidebar-playing-dot" aria-label="Currently playing"><svg width="16" height="16" viewBox="0 0 24 24" aria-hidden="true"><path d="M11 5 6 9H2v6h4l5 4V5Zm4.5 3.5a5 5 0 0 1 0 7" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg></span>`
                : ''
            }
          </button>
        </li>
      `;
    })
    .join('');
}

function renderTrackRowsMarkup(tracks, { queueIds, sourcePlaylistId, showRemove = false }) {
  if (tracks.length === 0) {
    return '';
  }
  return `
    <div class="track-table-wrap">
      <table class="track-table">
        <thead>
          <tr>
            <th scope="col">#</th>
            <th scope="col">Title</th>
            <th scope="col" class="col-album">Album</th>
            <th scope="col"><span class="sr-only">Actions</span></th>
            <th scope="col" class="col-duration">Duration</th>
          </tr>
        </thead>
        <tbody>
          ${tracks
            .map((track, idx) => {
              const isCurrent = track.id === state.currentTrackId;
              const isPlayingRow = isCurrent && state.isPlaying;
              const isLiked = state.likedTrackIds.includes(track.id);
              return `
                <tr
                  class="track-row ${isCurrent ? 'is-active' : ''} ${isPlayingRow ? 'is-playing' : ''}"
                  data-track-id="${escapeHtml(track.id)}"
                  data-row-index="${idx + 1}"
                >
                  <td>
                    <button
                      type="button"
                      class="row-index-btn"
                      data-play-track="${escapeHtml(track.id)}"
                      data-source-playlist="${escapeHtml(sourcePlaylistId || '')}"
                      aria-label="${isPlayingRow ? `Pause ${escapeHtml(track.title)}` : `Play ${escapeHtml(track.title)} by ${escapeHtml(track.artist)}`}"
                    >
                      ${
                        isPlayingRow
                          ? `<span class="eq-bars" aria-label="Playing"><span></span><span></span><span></span></span><span class="row-hover-play" aria-hidden="true">${pauseIconSvg(14)}</span>`
                          : `<span class="row-num">${idx + 1}</span><span class="row-hover-play" aria-hidden="true">${playIconSvg(14)}</span>`
                      }
                    </button>
                  </td>
                  <td>
                    <div class="track-main-cell">
                      <div class="track-thumb">
                        <img src="${escapeHtml(track.coverUrl)}" alt="${escapeHtml(track.title)} cover" referrerpolicy="no-referrer" />
                      </div>
                      <div class="track-text">
                        <button
                          type="button"
                          class="track-name-btn"
                          data-play-track="${escapeHtml(track.id)}"
                          data-source-playlist="${escapeHtml(sourcePlaylistId || '')}"
                        >
                          ${escapeHtml(track.title)}
                        </button>
                        <span class="track-artist">${escapeHtml(track.artist)}</span>
                      </div>
                    </div>
                  </td>
                  <td class="col-album">
                    <span class="track-album">${escapeHtml(track.album)}</span>
                  </td>
                  <td>
                    <div class="track-actions-cell">
                      <button
                        type="button"
                        class="heart-btn ${isLiked ? 'is-liked' : ''}"
                        data-like-track="${escapeHtml(track.id)}"
                        aria-pressed="${String(isLiked)}"
                        aria-label="${isLiked ? `Remove ${escapeHtml(track.title)} from Liked Songs` : `Save ${escapeHtml(track.title)} to Liked Songs`}"
                      >
                        ${heartIconSvg()}
                      </button>
                      <button
                        type="button"
                        class="row-action-btn"
                        data-open-add-modal="${escapeHtml(track.id)}"
                        aria-label="Add ${escapeHtml(track.title)} to playlist"
                        title="Add to playlist"
                      >
                        <svg width="16" height="16" viewBox="0 0 24 24" aria-hidden="true">
                          <path d="M12 5v14M5 12h14" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>
                        </svg>
                      </button>
                      ${
                        showRemove
                          ? `<button
                              type="button"
                              class="row-action-btn"
                              data-remove-from-playlist="${escapeHtml(track.id)}"
                              aria-label="Remove ${escapeHtml(track.title)} from playlist"
                              title="Remove from playlist"
                            >
                              <svg width="16" height="16" viewBox="0 0 24 24" aria-hidden="true">
                                <path d="M5 12h14" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>
                              </svg>
                            </button>`
                          : ''
                      }
                    </div>
                  </td>
                  <td class="track-duration">${escapeHtml(track.duration)}</td>
                </tr>
              `;
            })
            .join('')}
        </tbody>
      </table>
    </div>
  `;
}

function renderPlaylistCardMarkup(pl) {
  const ids = getEffectivePlaylistTrackIds(pl, state.likedTrackIds);
  const cover = getPlaylistCover(pl);
  const isPlayingThis = state.isPlaying && state.queueSourcePlaylistId === pl.id;
  return `
    <article class="media-card">
      <div class="media-card-art">
        <button
          type="button"
          class="media-card-link"
          data-open-playlist="${escapeHtml(pl.id)}"
          aria-label="Open playlist ${escapeHtml(pl.name)}"
        >
          <img src="${escapeHtml(cover)}" alt="${escapeHtml(pl.name)} cover art" referrerpolicy="no-referrer" />
        </button>
        <button
          type="button"
          class="card-play-fab ${isPlayingThis ? 'is-active' : ''}"
          data-play-playlist="${escapeHtml(pl.id)}"
          aria-label="${isPlayingThis ? `Pause ${escapeHtml(pl.name)}` : `Play ${escapeHtml(pl.name)}`}"
        >
          ${isPlayingThis ? pauseIconSvg(20) : playIconSvg(20)}
        </button>
      </div>
      <button
        type="button"
        class="media-card-body"
        data-open-playlist="${escapeHtml(pl.id)}"
      >
        <span class="media-card-title">${escapeHtml(pl.name)}</span>
        <span class="media-card-desc">${escapeHtml(pl.description)} · ${ids.length} ${ids.length === 1 ? 'song' : 'songs'}</span>
      </button>
    </article>
  `;
}

function renderHomeView() {
  const quickPlaylists = state.playlists.slice(0, 6);
  const preset = VIBE_PRESETS.find((v) => v.id === state.activeVibe) || VIBE_PRESETS[0];
  const vibeTracks = getVibeTracks(TRACKS, state.activeVibe);
  const spotlightTrack = state.isPlaying
    ? getCurrentTrack()
    : vibeTracks[0] || getCurrentTrack();
  const playingVibe =
    state.isPlaying && vibeTracks.some((t) => t.id === state.currentTrackId);

  const displayTracks =
    state.activeVibe === 'all'
      ? state.recentlyPlayedIds.map((id) => tracksById.get(id)).filter(Boolean).slice(0, 6)
      : vibeTracks.slice(0, 6);
  const tracksHeading =
    state.activeVibe === 'all' ? 'Recently Played' : `${preset.label} Picks`;

  dom.viewContainer.innerHTML = `
    <section class="vibe-spotlight" style="--vibe-accent: ${escapeHtml(preset.accent)};" aria-labelledby="home-greeting-heading">
      <div class="vibe-spotlight-copy">
        <div class="vibe-tabs" role="tablist" aria-label="Select a listening mood">
          ${VIBE_PRESETS.map(
            (v) => `
            <button
              type="button"
              class="vibe-tab-btn ${state.activeVibe === v.id ? 'is-active' : ''}"
              data-select-vibe="${escapeHtml(v.id)}"
              aria-pressed="${state.activeVibe === v.id}"
            >
              ${escapeHtml(v.label)}
            </button>
          `
          ).join('')}
        </div>

        <h1 class="vibe-headline" id="home-greeting-heading">${escapeHtml(preset.headline)}</h1>
        <p class="vibe-subline">${escapeHtml(preset.subline)} · ${vibeTracks.length} tracks</p>

        <div class="vibe-cta-row">
          <button
            type="button"
            class="vibe-listen-btn"
            id="vibe-listen-btn"
            data-play-vibe="${escapeHtml(preset.id)}"
          >
            ${playingVibe ? `${pauseIconSvg(18)}<span>Pause Mix</span>` : `${playIconSvg(18)}<span>Listen Now</span>`}
          </button>
          <button
            type="button"
            class="btn-outline"
            data-shuffle-vibe="${escapeHtml(preset.id)}"
          >
            Shuffle Mix
          </button>
        </div>
      </div>

      <div class="vibe-spotlight-stage">
        <div class="vibe-vinyl-wrap ${state.isPlaying ? 'is-spinning' : ''}" id="vibe-vinyl-wrap">
          <img
            src="${escapeHtml(spotlightTrack.coverUrl)}"
            alt="${escapeHtml(spotlightTrack.title)} cover art"
            referrerpolicy="no-referrer"
          />
        </div>
        <canvas
          class="vibe-visualizer"
          id="vibe-visualizer"
          width="260"
          height="42"
          aria-hidden="true"
        ></canvas>
        <div class="vibe-now-caption">
          ${state.isPlaying ? 'Now playing' : 'Up next'}: ${escapeHtml(spotlightTrack.title)} · ${escapeHtml(spotlightTrack.artist)}
        </div>
      </div>
    </section>

    <section aria-label="Quick playlists">
      <div class="section-header">
        <h2 class="section-title">${getGreeting()}</h2>
      </div>
      <div class="quick-grid">
        ${quickPlaylists
          .map((pl) => {
            const cover = getPlaylistCover(pl);
            const isPlayingThis = state.isPlaying && state.queueSourcePlaylistId === pl.id;
            return `
              <div class="quick-card">
                <button
                  type="button"
                  class="quick-card-open"
                  data-open-playlist="${escapeHtml(pl.id)}"
                >
                  <span class="quick-card-cover">
                    <img src="${escapeHtml(cover)}" alt="" referrerpolicy="no-referrer" />
                  </span>
                  <span class="quick-card-title">${escapeHtml(pl.name)}</span>
                </button>
                <button
                  type="button"
                  class="card-play-fab ${isPlayingThis ? 'is-active' : ''}"
                  data-play-playlist="${escapeHtml(pl.id)}"
                  aria-label="${isPlayingThis ? `Pause ${escapeHtml(pl.name)}` : `Play ${escapeHtml(pl.name)}`}"
                >
                  ${isPlayingThis ? pauseIconSvg(18) : playIconSvg(18)}
                </button>
              </div>
            `;
          })
          .join('')}
      </div>
    </section>

    <section aria-labelledby="featured-playlists-heading">
      <div class="section-header">
        <h2 class="section-title" id="featured-playlists-heading">Featured Playlists</h2>
        <button type="button" class="section-link-btn" data-nav="library">
          Show all
        </button>
      </div>
      <div class="card-grid">
        ${state.playlists.map(renderPlaylistCardMarkup).join('')}
      </div>
    </section>

    <section aria-labelledby="recently-played-heading">
      <div class="section-header">
        <h2 class="section-title" id="recently-played-heading">${escapeHtml(tracksHeading)}</h2>
        <button type="button" class="section-link-btn" data-nav="search">
          Browse catalog
        </button>
      </div>
      <div class="card-grid">
        ${displayTracks
          .map((track) => {
            const isPlayingThis = state.isPlaying && state.currentTrackId === track.id;
            return `
              <article class="media-card">
                <div class="media-card-art">
                  <img src="${escapeHtml(track.coverUrl)}" alt="${escapeHtml(track.title)} cover art" referrerpolicy="no-referrer" />
                  <button
                    type="button"
                    class="card-play-fab ${isPlayingThis ? 'is-active' : ''}"
                    data-play-track="${escapeHtml(track.id)}"
                    data-source-playlist=""
                    aria-label="${isPlayingThis ? `Pause ${escapeHtml(track.title)}` : `Play ${escapeHtml(track.title)}`}"
                  >
                    ${isPlayingThis ? pauseIconSvg(20) : playIconSvg(20)}
                  </button>
                </div>
                <div class="media-card-body">
                  <span class="media-card-title">${escapeHtml(track.title)}</span>
                  <span class="media-card-desc">${escapeHtml(track.artist)} · ${escapeHtml(track.album)}</span>
                </div>
              </article>
            `;
          })
          .join('')}
      </div>
    </section>
  `;
  startVisualizerLoop();
}

function renderSearchView() {
  dom.viewContainer.innerHTML = `
    <section aria-labelledby="search-page-heading">
      <h1 class="hero-greeting" id="search-page-heading">Search</h1>
      <div class="search-bar-wrap">
        <label for="search-input" class="sr-only">Search songs, artists, or albums</label>
        <svg class="icon search-input-icon" viewBox="0 0 24 24" aria-hidden="true">
          <circle cx="11" cy="11" r="7" fill="none" stroke="currentColor" stroke-width="2.2"/>
          <path d="m16.5 16.5 4.2 4.2" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/>
        </svg>
        <input
          type="search"
          id="search-input"
          class="search-input"
          placeholder="What do you want to listen to?"
          value="${escapeHtml(state.searchQuery)}"
          autocomplete="off"
        />
        <button
          type="button"
          class="search-clear-btn"
          id="search-clear-btn"
          aria-label="Clear search"
          ${state.searchQuery || state.searchGenre ? '' : 'hidden'}
        >
          <svg width="16" height="16" viewBox="0 0 24 24" aria-hidden="true">
            <path d="M18 6 6 18M6 6l12 12" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/>
          </svg>
        </button>
      </div>
    </section>

    <section aria-labelledby="browse-genres-heading" id="browse-genres-section" ${state.searchQuery.trim() ? 'hidden' : ''}>
      <div class="search-filter-status">
        <h2 class="section-title" id="browse-genres-heading">Browse by mood &amp; genre</h2>
        ${
          state.searchGenre
            ? `<button type="button" class="section-link-btn" id="reset-genre-btn">Clear genre filter (${escapeHtml(state.searchGenre)})</button>`
            : ''
        }
      </div>
      <div class="genre-grid">
        ${GENRE_CATEGORIES.map(
          (g) => `
          <button
            type="button"
            class="genre-card ${state.searchGenre === g.id ? 'is-selected' : ''}"
            style="background-color: ${g.color};"
            data-select-genre="${escapeHtml(g.id)}"
          >
            <span class="genre-card-label">${escapeHtml(g.label)}</span>
            <span class="genre-card-art">
              <img src="${escapeHtml(g.coverUrl)}" alt="" referrerpolicy="no-referrer" />
            </span>
          </button>
        `
        ).join('')}
      </div>
    </section>

    <section id="search-results-region" aria-live="polite"></section>
  `;

  renderSearchResultsOnly();

  const searchInput = document.getElementById('search-input');
  const clearBtn = document.getElementById('search-clear-btn');
  const genreSection = document.getElementById('browse-genres-section');
  if (searchInput) {
    searchInput.addEventListener('input', (e) => {
      state.searchQuery = e.target.value;
      if (clearBtn) {
        clearBtn.hidden = !state.searchQuery && !state.searchGenre;
      }
      if (genreSection) {
        genreSection.hidden = Boolean(state.searchQuery.trim());
      }
      renderSearchResultsOnly();
    });
  }
  if (clearBtn) {
    clearBtn.addEventListener('click', () => {
      state.searchQuery = '';
      state.searchGenre = '';
      renderSearchView();
      document.getElementById('search-input')?.focus();
    });
  }
}

function renderSearchResultsOnly() {
  const resultsEl = document.getElementById('search-results-region');
  if (!resultsEl) return;

  const hasFilter = Boolean(state.searchQuery.trim() || state.searchGenre);
  if (!hasFilter) {
    resultsEl.innerHTML = `
      <div class="section-header">
        <h2 class="section-title">All Songs (${TRACKS.length})</h2>
      </div>
      ${renderTrackRowsMarkup(TRACKS, {
        queueIds: TRACKS.map((t) => t.id),
        sourcePlaylistId: ''
      })}
    `;
    return;
  }

  const matchedTracks = filterTracks(TRACKS, state.searchQuery, state.searchGenre);
  const matchedPlaylists = state.searchQuery.trim()
    ? filterPlaylists(state.playlists, state.searchQuery)
    : [];

  if (matchedTracks.length === 0 && matchedPlaylists.length === 0) {
    resultsEl.innerHTML = `
      <div class="empty-state">
        <h3>No results found for "${escapeHtml(state.searchQuery || state.searchGenre)}"</h3>
        <p>Check the spelling or try searching for another song title, artist, or album.</p>
        <button type="button" class="btn-secondary" id="empty-clear-search-btn">
          Clear search
        </button>
      </div>
    `;
    return;
  }

  resultsEl.innerHTML = `
    ${
      matchedPlaylists.length > 0
        ? `
        <div class="section-header">
          <h2 class="section-title">Matching Playlists</h2>
        </div>
        <div class="card-grid" style="margin-bottom: 28px;">
          ${matchedPlaylists.map(renderPlaylistCardMarkup).join('')}
        </div>
      `
        : ''
    }
    <div class="section-header">
      <h2 class="section-title">Songs (${matchedTracks.length})</h2>
    </div>
    ${
      matchedTracks.length > 0
        ? renderTrackRowsMarkup(matchedTracks, {
            queueIds: matchedTracks.map((t) => t.id),
            sourcePlaylistId: ''
          })
        : `<p style="color: var(--text-secondary);">No matching songs found.</p>`
    }
  `;
}

function renderLibraryView() {
  const filtered = state.playlists.filter((pl) => {
    if (state.libraryFilter === 'curated') return !pl.isCustom;
    if (state.libraryFilter === 'custom') return pl.isCustom;
    return true;
  });

  dom.viewContainer.innerHTML = `
    <section aria-labelledby="library-heading">
      <div class="library-filter-row" style="margin-bottom: 20px;">
        <div>
          <h1 class="hero-greeting" id="library-heading" style="margin-bottom: 10px;">Your Library</h1>
          <div class="segmented-tabs" role="tablist" aria-label="Filter playlists">
            <button
              type="button"
              class="filter-tab-btn ${state.libraryFilter === 'all' ? 'is-active' : ''}"
              data-library-filter="all"
              aria-pressed="${state.libraryFilter === 'all'}"
            >
              All (${state.playlists.length})
            </button>
            <button
              type="button"
              class="filter-tab-btn ${state.libraryFilter === 'curated' ? 'is-active' : ''}"
              data-library-filter="curated"
              aria-pressed="${state.libraryFilter === 'curated'}"
            >
              Curated
            </button>
            <button
              type="button"
              class="filter-tab-btn ${state.libraryFilter === 'custom' ? 'is-active' : ''}"
              data-library-filter="custom"
              aria-pressed="${state.libraryFilter === 'custom'}"
            >
              Custom
            </button>
          </div>
        </div>
        <button type="button" class="btn-primary" id="library-create-btn">
          + Create Playlist
        </button>
      </div>

      ${
        filtered.length > 0
          ? `<div class="card-grid">${filtered.map(renderPlaylistCardMarkup).join('')}</div>`
          : `
          <div class="empty-state">
            <h3>No custom playlists yet</h3>
            <p>Create your first custom playlist to collect and organize your favorite tracks.</p>
            <button type="button" class="btn-primary" id="empty-create-playlist-btn">
              Create Playlist
            </button>
          </div>
        `
      }
    </section>
  `;
}

function renderPlaylistDetailView() {
  const playlist = state.playlists.find((p) => p.id === state.activePlaylistId);
  if (!playlist) {
    navigateTo('home');
    return;
  }

  const trackIds = getEffectivePlaylistTrackIds(playlist, state.likedTrackIds);
  const tracks = trackIds.map((id) => tracksById.get(id)).filter(Boolean);
  const durationLabel = computePlaylistDuration(trackIds, tracksById);
  const cover = getPlaylistCover(playlist);
  const isPlayingThis = state.isPlaying && state.queueSourcePlaylistId === playlist.id;
  const availableToAdd = TRACKS.filter((t) => !trackIds.includes(t.id));

  dom.viewContainer.innerHTML = `
    <section
      class="playlist-hero"
      style="--hero-accent: ${escapeHtml(playlist.accentColor || '#1a6b4a')};"
      aria-labelledby="playlist-detail-title"
    >
      <div class="playlist-hero-cover">
        <img src="${escapeHtml(cover)}" alt="${escapeHtml(playlist.name)} cover art" referrerpolicy="no-referrer" />
      </div>
      <div class="playlist-hero-meta">
        <span class="playlist-kicker">${playlist.isCustom ? 'Custom Playlist' : 'Curated Playlist'}</span>
        <h1 class="playlist-title" id="playlist-detail-title">${escapeHtml(playlist.name)}</h1>
        <p class="playlist-desc">${escapeHtml(playlist.description)}</p>
        <div class="playlist-stats">
          <span>${tracks.length} ${tracks.length === 1 ? 'song' : 'songs'}</span>
          ${tracks.length > 0 ? `<span aria-hidden="true">·</span><span>${escapeHtml(durationLabel)}</span>` : ''}
        </div>
      </div>
    </section>

    <div class="playlist-action-bar">
      <button
        type="button"
        class="hero-play-btn"
        data-play-playlist="${escapeHtml(playlist.id)}"
        aria-label="${isPlayingThis ? `Pause ${escapeHtml(playlist.name)}` : `Play ${escapeHtml(playlist.name)}`}"
      >
        ${isPlayingThis ? pauseIconSvg(24) : playIconSvg(24)}
      </button>

      <button
        type="button"
        class="btn-outline ${state.isShuffled ? 'is-active' : ''}"
        id="detail-shuffle-btn"
        aria-pressed="${String(state.isShuffled)}"
      >
        Shuffle ${state.isShuffled ? 'On' : 'Off'}
      </button>

      ${
        playlist.isCustom
          ? `<button
              type="button"
              class="btn-outline btn-danger-outline"
              data-delete-playlist="${escapeHtml(playlist.id)}"
            >
              Delete playlist
            </button>`
          : ''
      }
    </div>

    ${
      tracks.length > 0
        ? renderTrackRowsMarkup(tracks, {
            queueIds: trackIds,
            sourcePlaylistId: playlist.id,
            showRemove: playlist.isCustom
          })
        : `
        <div class="empty-state">
          <h3>This playlist is empty</h3>
          <p>${
            playlist.id === 'liked'
              ? 'Tap the heart button on any song to save it here.'
              : 'Pick tracks below to add them straight into this playlist.'
          }</p>
        </div>
      `
    }

    ${
      playlist.isCustom && availableToAdd.length > 0
        ? `
        <section class="catalog-adder" aria-labelledby="add-tracks-heading">
          <div class="section-header">
            <h2 class="section-title" id="add-tracks-heading">Add songs to ${escapeHtml(playlist.name)}</h2>
          </div>
          <div class="track-table-wrap">
            <table class="track-table">
              <tbody>
                ${availableToAdd
                  .slice(0, 8)
                  .map(
                    (track) => `
                  <tr class="track-row">
                    <td style="width: 56px;">
                      <div class="track-thumb">
                        <img src="${escapeHtml(track.coverUrl)}" alt="" referrerpolicy="no-referrer" />
                      </div>
                    </td>
                    <td>
                      <div class="track-text">
                        <span class="track-name-btn">${escapeHtml(track.title)}</span>
                        <span class="track-artist">${escapeHtml(track.artist)}</span>
                      </div>
                    </td>
                    <td class="col-album"><span class="track-album">${escapeHtml(track.album)}</span></td>
                    <td style="text-align: right;">
                      <button
                        type="button"
                        class="btn-outline"
                        data-quick-add-track="${escapeHtml(track.id)}"
                        data-target-playlist="${escapeHtml(playlist.id)}"
                      >
                        Add
                      </button>
                    </td>
                  </tr>
                `
                  )
                  .join('')}
              </tbody>
            </table>
          </div>
        </section>
      `
        : ''
    }
  `;
}

function renderMainView() {
  if (state.view === 'home') renderHomeView();
  else if (state.view === 'search') renderSearchView();
  else if (state.view === 'library') renderLibraryView();
  else renderPlaylistDetailView();
}

function renderQueuePanel() {
  dom.queuePanel.hidden = !state.queueOpen;
  dom.shell.classList.toggle('queue-open', state.queueOpen);
  dom.queueToggleBtn.setAttribute('aria-expanded', String(state.queueOpen));

  if (!state.queueOpen) return;

  const currentTrack = getCurrentTrack();
  const currentIdx = state.queueTrackIds.indexOf(currentTrack.id);
  const upcomingIds =
    currentIdx >= 0
      ? state.queueTrackIds.slice(currentIdx + 1)
      : state.queueTrackIds;

  dom.queueBody.innerHTML = `
    <div>
      <p class="queue-section-label">Now playing</p>
      <button
        type="button"
        class="queue-item-btn is-current"
        data-play-track="${escapeHtml(currentTrack.id)}"
        data-source-playlist="${escapeHtml(state.queueSourcePlaylistId || '')}"
      >
        <img src="${escapeHtml(currentTrack.coverUrl)}" alt="" referrerpolicy="no-referrer" />
        <span class="queue-item-meta">
          <span class="queue-item-title">${escapeHtml(currentTrack.title)}</span>
          <span class="queue-item-artist">${escapeHtml(currentTrack.artist)}</span>
        </span>
      </button>
    </div>

    <div>
      <p class="queue-section-label">Next in queue (${upcomingIds.length})</p>
      ${
        upcomingIds.length > 0
          ? upcomingIds
              .map((id) => tracksById.get(id))
              .filter(Boolean)
              .map(
                (tr) => `
              <button
                type="button"
                class="queue-item-btn"
                data-play-track="${escapeHtml(tr.id)}"
                data-source-playlist="${escapeHtml(state.queueSourcePlaylistId || '')}"
              >
                <img src="${escapeHtml(tr.coverUrl)}" alt="" referrerpolicy="no-referrer" />
                <span class="queue-item-meta">
                  <span class="queue-item-title">${escapeHtml(tr.title)}</span>
                  <span class="queue-item-artist">${escapeHtml(tr.artist)}</span>
                </span>
              </button>
            `
              )
              .join('')
          : `<p style="font-size: 0.84rem; color: var(--text-muted); padding: 0 6px;">End of current queue.</p>`
      }
    </div>
  `;
}

function renderAll() {
  renderNavState();
  renderSidebarPlaylists();
  renderMainView();
  renderQueuePanel();
  syncPlaybackUI();
}

// Modals
function openCreatePlaylistModal() {
  dom.playlistNameInput.value = '';
  dom.playlistDescInput.value = '';
  dom.playlistNameError.hidden = true;
  dom.playlistNameError.textContent = '';
  dom.createDialog.showModal();
  dom.playlistNameInput.focus();
}

function openAddToPlaylistModal(trackId) {
  const track = tracksById.get(trackId);
  if (!track) return;
  state.addTargetTrackId = trackId;
  dom.addDialogTrackLabel.textContent = `${track.title} · ${track.artist}`;

  const editablePlaylists = state.playlists.filter((p) => p.id !== 'liked');
  dom.addPlaylistOptions.innerHTML = editablePlaylists
    .map((pl) => {
      const alreadyIn = pl.trackIds.includes(trackId);
      return `
        <button
          type="button"
          class="add-playlist-option-btn"
          data-toggle-track-in-playlist="${escapeHtml(pl.id)}"
        >
          <span>${escapeHtml(pl.name)} (${pl.trackIds.length})</span>
          <span style="color: ${alreadyIn ? 'var(--accent)' : 'var(--text-secondary)'}; font-size: 0.82rem; font-weight: 600;">
            ${alreadyIn ? 'Added' : '+ Add'}
          </span>
        </button>
      `;
    })
    .join('');

  dom.addDialog.showModal();
}

// Event Listeners & Delegation
function setupEventListeners() {
  // Brand & Topbar
  document.getElementById('brand-home-link').addEventListener('click', (e) => {
    e.preventDefault();
    navigateTo('home');
  });

  dom.historyBackBtn.addEventListener('click', () => goHistory(-1));
  dom.historyFwdBtn.addEventListener('click', () => goHistory(1));

  document
    .getElementById('sidebar-create-playlist-btn')
    .addEventListener('click', openCreatePlaylistModal);
  document
    .getElementById('topbar-create-playlist-btn')
    .addEventListener('click', openCreatePlaylistModal);

  // Navigation buttons (sidebar + mobile bottom nav + main view links)
  document.addEventListener('click', (e) => {
    const navBtn = e.target.closest('[data-nav]');
    if (navBtn) {
      navigateTo(navBtn.getAttribute('data-nav'));
      return;
    }

    const openPlBtn = e.target.closest('[data-open-playlist]');
    if (openPlBtn) {
      navigateTo('playlist', openPlBtn.getAttribute('data-open-playlist'));
      return;
    }

    const playPlBtn = e.target.closest('[data-play-playlist]');
    if (playPlBtn) {
      playPlaylist(playPlBtn.getAttribute('data-play-playlist'));
      return;
    }

    const playTrBtn = e.target.closest('[data-play-track]');
    if (playTrBtn) {
      const trackId = playTrBtn.getAttribute('data-play-track');
      const sourcePl = playTrBtn.getAttribute('data-source-playlist') || '';
      let queueIds = null;
      if (sourcePl) {
        const pl = state.playlists.find((p) => p.id === sourcePl);
        if (pl) queueIds = getEffectivePlaylistTrackIds(pl, state.likedTrackIds);
      } else if (state.view === 'search') {
        queueIds = filterTracks(TRACKS, state.searchQuery, state.searchGenre).map((t) => t.id);
      } else {
        queueIds = TRACKS.map((t) => t.id);
      }
      playTrack(trackId, queueIds, sourcePl);
      return;
    }

    const likeBtn = e.target.closest('[data-like-track]');
    if (likeBtn) {
      handleToggleLike(likeBtn.getAttribute('data-like-track'));
      return;
    }

    const addModalBtn = e.target.closest('[data-open-add-modal]');
    if (addModalBtn) {
      openAddToPlaylistModal(addModalBtn.getAttribute('data-open-add-modal'));
      return;
    }

    const removeBtn = e.target.closest('[data-remove-from-playlist]');
    if (removeBtn) {
      const trackId = removeBtn.getAttribute('data-remove-from-playlist');
      state.playlists = removeTrackFromPlaylist(
        state.playlists,
        state.activePlaylistId,
        trackId
      );
      persistState();
      renderSidebarPlaylists();
      renderPlaylistDetailView();
      showToast('Removed from playlist');
      return;
    }

    const quickAddBtn = e.target.closest('[data-quick-add-track]');
    if (quickAddBtn) {
      const trackId = quickAddBtn.getAttribute('data-quick-add-track');
      const plId = quickAddBtn.getAttribute('data-target-playlist');
      state.playlists = addTrackToPlaylist(state.playlists, plId, trackId);
      persistState();
      renderSidebarPlaylists();
      renderPlaylistDetailView();
      showToast('Added to playlist');
      return;
    }

    const deletePlBtn = e.target.closest('[data-delete-playlist]');
    if (deletePlBtn) {
      const plId = deletePlBtn.getAttribute('data-delete-playlist');
      state.playlists = deleteCustomPlaylist(state.playlists, plId);
      persistState();
      showToast('Playlist deleted');
      navigateTo('library');
      return;
    }

    const genreBtn = e.target.closest('[data-select-genre]');
    if (genreBtn) {
      const g = genreBtn.getAttribute('data-select-genre');
      state.searchGenre = state.searchGenre === g ? '' : g;
      renderSearchView();
      return;
    }

    if (e.target.closest('#reset-genre-btn') || e.target.closest('#empty-clear-search-btn')) {
      state.searchQuery = '';
      state.searchGenre = '';
      renderSearchView();
      return;
    }

    const libFilterBtn = e.target.closest('[data-library-filter]');
    if (libFilterBtn) {
      state.libraryFilter = libFilterBtn.getAttribute('data-library-filter');
      renderLibraryView();
      return;
    }

    if (
      e.target.closest('#library-create-btn') ||
      e.target.closest('#empty-create-playlist-btn')
    ) {
      openCreatePlaylistModal();
      return;
    }

    if (e.target.closest('#detail-shuffle-btn')) {
      state.isShuffled = !state.isShuffled;
      persistState();
      syncPlaybackUI();
      renderPlaylistDetailView();
      return;
    }

    const vibeTab = e.target.closest('[data-select-vibe]');
    if (vibeTab) {
      state.activeVibe = vibeTab.getAttribute('data-select-vibe');
      renderHomeView();
      return;
    }

    const playVibeBtn = e.target.closest('[data-play-vibe]');
    if (playVibeBtn) {
      const vibeId = playVibeBtn.getAttribute('data-play-vibe');
      const vibeTracks = getVibeTracks(TRACKS, vibeId);
      const ids = vibeTracks.map((t) => t.id);
      if (ids.length > 0) {
        if (state.isPlaying && ids.includes(state.currentTrackId)) {
          togglePlayPause();
        } else {
          playTrack(ids[0], ids, '');
        }
      }
      return;
    }

    const shuffleVibeBtn = e.target.closest('[data-shuffle-vibe]');
    if (shuffleVibeBtn) {
      const vibeId = shuffleVibeBtn.getAttribute('data-shuffle-vibe');
      const vibeTracks = getVibeTracks(TRACKS, vibeId);
      const ids = vibeTracks.map((t) => t.id);
      if (ids.length > 0) {
        state.isShuffled = true;
        const pick = ids[Math.floor(Math.random() * ids.length)];
        playTrack(pick, ids, '');
      }
      return;
    }
  });

  // Player Bar Controls
  dom.btnPlayPause.addEventListener('click', togglePlayPause);
  dom.btnNext.addEventListener('click', () => playNext(false));
  dom.btnPrev.addEventListener('click', playPrev);

  dom.btnShuffle.addEventListener('click', () => {
    state.isShuffled = !state.isShuffled;
    persistState();
    syncPlaybackUI();
    if (state.view === 'playlist') renderPlaylistDetailView();
  });

  dom.btnRepeat.addEventListener('click', () => {
    state.repeatMode = cycleRepeatMode(state.repeatMode);
    persistState();
    syncPlaybackUI();
  });

  dom.playerLikeBtn.addEventListener('click', () => {
    handleToggleLike(state.currentTrackId);
  });

  dom.playerTitle.addEventListener('click', () => {
    if (state.queueSourcePlaylistId) {
      navigateTo('playlist', state.queueSourcePlaylistId);
    }
  });

  // Queue Drawer
  dom.queueToggleBtn.addEventListener('click', () => {
    state.queueOpen = !state.queueOpen;
    renderQueuePanel();
  });
  dom.queueCloseBtn.addEventListener('click', () => {
    state.queueOpen = false;
    renderQueuePanel();
  });

  // Volume & Mute
  dom.volumeSlider.addEventListener('input', (e) => {
    const val = Number(e.target.value) / 100;
    state.volume = val;
    if (val > 0) state.isMuted = false;
    persistState();
    updateVolumeUI();
  });

  dom.btnMute.addEventListener('click', () => {
    state.isMuted = !state.isMuted;
    persistState();
    updateVolumeUI();
  });

  // Scrubbing Progress Bar (click + drag + keyboard)
  function scrubToClientX(clientX) {
    const rect = dom.progressTrack.getBoundingClientRect();
    const ratio = Math.max(0, Math.min(1, (clientX - rect.left) / rect.width));
    const dur =
      Number.isFinite(dom.audio.duration) && dom.audio.duration > 0
        ? dom.audio.duration
        : getCurrentTrack().durationSeconds;
    const targetSec = ratio * dur;
    updateScrubberUI(targetSec, dur);
    return targetSec;
  }

  dom.progressTrack.addEventListener('pointerdown', (e) => {
    state.isDraggingScrubber = true;
    dom.progressTrack.classList.add('is-dragging');
    dom.progressTrack.setPointerCapture(e.pointerId);
    scrubToClientX(e.clientX);
  });

  dom.progressTrack.addEventListener('pointermove', (e) => {
    if (!state.isDraggingScrubber) return;
    scrubToClientX(e.clientX);
  });

  dom.progressTrack.addEventListener('pointerup', (e) => {
    if (!state.isDraggingScrubber) return;
    const targetSec = scrubToClientX(e.clientX);
    state.isDraggingScrubber = false;
    dom.progressTrack.classList.remove('is-dragging');
    if (Number.isFinite(dom.audio.duration) && dom.audio.duration > 0) {
      dom.audio.currentTime = targetSec;
    }
  });

  dom.progressTrack.addEventListener('keydown', (e) => {
    const dur =
      Number.isFinite(dom.audio.duration) && dom.audio.duration > 0
        ? dom.audio.duration
        : getCurrentTrack().durationSeconds;
    if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') {
      e.preventDefault();
      const delta = e.key === 'ArrowRight' ? 5 : -5;
      const nextTime = Math.max(0, Math.min(dur, (dom.audio.currentTime || 0) + delta));
      dom.audio.currentTime = nextTime;
      updateScrubberUI(nextTime, dur);
    }
  });

  // HTML5 Audio Element Events
  dom.audio.addEventListener('loadedmetadata', () => {
    updateScrubberUI(dom.audio.currentTime || 0, dom.audio.duration);
  });

  dom.audio.addEventListener('timeupdate', () => {
    if (state.isDraggingScrubber) return;
    const dur =
      Number.isFinite(dom.audio.duration) && dom.audio.duration > 0
        ? dom.audio.duration
        : getCurrentTrack().durationSeconds;
    updateScrubberUI(dom.audio.currentTime || 0, dur);
  });

  dom.audio.addEventListener('ended', () => {
    playNext(true);
  });

  // Create Playlist Modal
  dom.createForm.addEventListener('submit', (e) => {
    e.preventDefault();
    const res = createCustomPlaylist(
      state.playlists,
      dom.playlistNameInput.value,
      dom.playlistDescInput.value
    );
    if (!res.ok) {
      dom.playlistNameError.textContent = res.error;
      dom.playlistNameError.hidden = false;
      dom.playlistNameInput.focus();
      return;
    }
    state.playlists = res.playlists;
    persistState();
    dom.createDialog.close();
    showToast(`Created "${res.playlist.name}"`);
    navigateTo('playlist', res.playlist.id);
  });

  document
    .getElementById('close-create-dialog')
    .addEventListener('click', () => dom.createDialog.close());
  document
    .getElementById('cancel-create-dialog')
    .addEventListener('click', () => dom.createDialog.close());

  // Add to Playlist Modal
  document
    .getElementById('close-add-dialog')
    .addEventListener('click', () => dom.addDialog.close());

  dom.addPlaylistOptions.addEventListener('click', (e) => {
    const btn = e.target.closest('[data-toggle-track-in-playlist]');
    if (!btn || !state.addTargetTrackId) return;
    const plId = btn.getAttribute('data-toggle-track-in-playlist');
    const pl = state.playlists.find((p) => p.id === plId);
    if (!pl) return;
    const exists = pl.trackIds.includes(state.addTargetTrackId);
    state.playlists = exists
      ? removeTrackFromPlaylist(state.playlists, plId, state.addTargetTrackId)
      : addTrackToPlaylist(state.playlists, plId, state.addTargetTrackId);
    persistState();
    openAddToPlaylistModal(state.addTargetTrackId);
    renderSidebarPlaylists();
    if (state.view === 'playlist' && state.activePlaylistId === plId) {
      renderPlaylistDetailView();
    }
    showToast(exists ? `Removed from ${pl.name}` : `Added to ${pl.name}`);
  });

  // Global Spacebar Shortcut
  document.addEventListener('keydown', (e) => {
    if (e.code !== 'Space') return;
    const tag = document.activeElement?.tagName;
    if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'BUTTON' || tag === 'SELECT') {
      return;
    }
    e.preventDefault();
    togglePlayPause();
  });
}

// Ambient Audio Visualizer (Web Audio AnalyserNode + gentle idle curve)
let audioCtx = null;
let analyserNode = null;
let freqData = null;
let visualizerRaf = null;

function ensureAudioAnalyser() {
  if (analyserNode) {
    if (audioCtx && audioCtx.state === 'suspended') {
      audioCtx.resume().catch(() => {});
    }
    return;
  }
  try {
    const Ctx = window.AudioContext || window.webkitAudioContext;
    if (!Ctx) return;
    audioCtx = new Ctx();
    const source = audioCtx.createMediaElementSource(dom.audio);
    analyserNode = audioCtx.createAnalyser();
    analyserNode.fftSize = 64;
    source.connect(analyserNode);
    analyserNode.connect(audioCtx.destination);
    freqData = new Uint8Array(analyserNode.frequencyBinCount);
  } catch {
    // Graceful fallback to procedural waveform if AudioContext is unavailable
  }
}

function startVisualizerLoop() {
  if (visualizerRaf) {
    cancelAnimationFrame(visualizerRaf);
    visualizerRaf = null;
  }
  const canvas = document.getElementById('vibe-visualizer');
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  const barCount = 24;
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  function draw(now) {
    const liveCanvas = document.getElementById('vibe-visualizer');
    if (!liveCanvas) {
      visualizerRaf = null;
      return;
    }
    const w = liveCanvas.width;
    const h = liveCanvas.height;
    ctx.clearRect(0, 0, w, h);

    if (state.isPlaying && analyserNode && freqData) {
      analyserNode.getByteFrequencyData(freqData);
    }

    const step = w / barCount;
    const barW = Math.max(4, step - 4);
    const t = now * 0.003;

    for (let i = 0; i < barCount; i++) {
      let norm = 0.18 + 0.12 * Math.sin(t + i * 0.45);
      if (state.isPlaying) {
        if (analyserNode && freqData && freqData.length > 0) {
          const bin = Math.min(freqData.length - 1, Math.floor((i / barCount) * 18));
          const audioNorm = freqData[bin] / 255;
          norm = Math.max(0.16, audioNorm * 0.92 + 0.14 * Math.abs(Math.sin(t * 2.4 + i * 0.6)));
        } else {
          norm = 0.25 + 0.65 * Math.abs(Math.sin(t * 2.4 + i * 0.55));
        }
      }
      const barH = Math.max(4, norm * (h - 4));
      const x = i * step + 2;
      const y = (h - barH) / 2;
      ctx.fillStyle = state.isPlaying ? '#1db954' : 'rgba(255, 255, 255, 0.28)';
      ctx.beginPath();
      ctx.roundRect(x, y, barW, barH, 3);
      ctx.fill();
    }

    if (!reducedMotion) {
      visualizerRaf = requestAnimationFrame(draw);
    }
  }

  visualizerRaf = requestAnimationFrame(draw);
}

// Initialize
function init() {
  dom.audio.addEventListener('play', ensureAudioAnalyser);
  loadTrackIntoAudio(getCurrentTrack(), false);
  setupEventListeners();
  renderAll();
}

init();
