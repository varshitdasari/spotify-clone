import test from 'node:test';
import assert from 'node:assert/strict';
import {
  formatTime,
  computePlaylistDuration,
  filterTracks,
  cycleRepeatMode,
  getNextTrackIndex,
  getPrevTrackAction,
  toggleTrackLike,
  createCustomPlaylist,
  addTrackToPlaylist,
  removeTrackFromPlaylist,
  deleteCustomPlaylist,
  getEffectivePlaylistTrackIds,
  getVibeTracks
} from './logic.js';
import { TRACKS, INITIAL_PLAYLISTS } from './data.js';

test('formatTime formats seconds cleanly as M:SS', () => {
  assert.equal(formatTime(0), '0:00');
  assert.equal(formatTime(7), '0:07');
  assert.equal(formatTime(65), '1:05');
  assert.equal(formatTime(184.9), '3:04');
  assert.equal(formatTime(NaN), '0:00');
});

test('computePlaylistDuration sums track durations accurately', () => {
  const map = new Map(TRACKS.map((t) => [t.id, t]));
  assert.equal(computePlaylistDuration(['trk-01', 'trk-02'], map), '1 min');
  assert.equal(computePlaylistDuration(['trk-01', 'trk-03'], map), '54 sec');
});

test('filterTracks filters by title, artist, album, and genre', () => {
  const byTitle = filterTracks(TRACKS, 'Midnight');
  assert.equal(byTitle.length, 1);
  assert.equal(byTitle[0].id, 'trk-01');

  const byArtist = filterTracks(TRACKS, 'Maren Sol');
  assert.equal(byArtist.length, 2);

  const byGenre = filterTracks(TRACKS, '', 'Acoustic');
  assert.equal(byGenre.length, 2);

  const empty = filterTracks(TRACKS, 'nonexistent-query-xyz');
  assert.equal(empty.length, 0);
});

test('cycleRepeatMode cycles off -> all -> one -> off', () => {
  assert.equal(cycleRepeatMode('off'), 'all');
  assert.equal(cycleRepeatMode('all'), 'one');
  assert.equal(cycleRepeatMode('one'), 'off');
});

test('getNextTrackIndex respects repeatMode and shuffle', () => {
  assert.equal(getNextTrackIndex(0, 4, false, 'off'), 1);
  assert.equal(getNextTrackIndex(3, 4, false, 'off'), -1);
  assert.equal(getNextTrackIndex(3, 4, false, 'all'), 0);
  assert.equal(getNextTrackIndex(2, 4, false, 'one'), 2);
  // Shuffle avoids repeating current index when queueLength > 1
  const nextShuffled = getNextTrackIndex(1, 4, true, 'off', () => 0.25);
  assert.notEqual(nextShuffled, 1);
});

test('getPrevTrackAction restarts current track when elapsed > 3s', () => {
  assert.deepEqual(getPrevTrackAction(2, 5.2, 4, 'off'), { index: 2, restart: true });
  assert.deepEqual(getPrevTrackAction(2, 1.5, 4, 'off'), { index: 1, restart: false });
  assert.deepEqual(getPrevTrackAction(0, 1.5, 4, 'all'), { index: 3, restart: false });
  assert.deepEqual(getPrevTrackAction(0, 1.5, 4, 'off'), { index: 0, restart: true });
});

test('toggleTrackLike adds and removes track IDs and updates Liked Songs', () => {
  let liked = ['trk-01'];
  liked = toggleTrackLike(liked, 'trk-04');
  assert.deepEqual(liked, ['trk-04', 'trk-01']);
  liked = toggleTrackLike(liked, 'trk-01');
  assert.deepEqual(liked, ['trk-04']);

  const likedPl = INITIAL_PLAYLISTS.find((p) => p.id === 'liked');
  assert.deepEqual(getEffectivePlaylistTrackIds(likedPl, liked), ['trk-04']);
});

test('custom playlist creation, add, remove, and delete workflows', () => {
  const invalid = createCustomPlaylist(INITIAL_PLAYLISTS, '   ');
  assert.equal(invalid.ok, false);

  const dup = createCustomPlaylist(INITIAL_PLAYLISTS, 'Coding Focus');
  assert.equal(dup.ok, false);

  const created = createCustomPlaylist(INITIAL_PLAYLISTS, 'Sprint Jams', 'Fast beats');
  assert.equal(created.ok, true);
  assert.equal(created.playlists.length, INITIAL_PLAYLISTS.length + 1);

  const customId = created.playlist.id;
  let updated = addTrackToPlaylist(created.playlists, customId, 'trk-01');
  updated = addTrackToPlaylist(updated, customId, 'trk-01'); // no duplicate
  assert.deepEqual(updated.find((p) => p.id === customId).trackIds, ['trk-01']);

  updated = removeTrackFromPlaylist(updated, customId, 'trk-01');
  assert.deepEqual(updated.find((p) => p.id === customId).trackIds, []);

  // Curated playlist cannot be deleted, custom can
  const afterCuratedDelete = deleteCustomPlaylist(updated, 'coding-focus');
  assert.equal(afterCuratedDelete.length, updated.length);

  const afterCustomDelete = deleteCustomPlaylist(updated, customId);
  assert.equal(afterCustomDelete.length, INITIAL_PLAYLISTS.length);
});

test('getVibeTracks filters catalog by mood preset', () => {
  assert.equal(getVibeTracks(TRACKS, 'all').length, TRACKS.length);
  const focus = getVibeTracks(TRACKS, 'focus');
  assert.ok(focus.length > 0 && focus.length < TRACKS.length);
  assert.ok(focus.every((t) => ['Coding Focus', 'Electronic', 'Ambient'].includes(t.genre)));
  const chill = getVibeTracks(TRACKS, 'chill');
  assert.ok(chill.every((t) => ['Chill', 'Lo-Fi'].includes(t.genre)));
});
