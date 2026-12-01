// Lumen Trawler — tuning constants. One job: every number the game balances on.
export const GAME_WIDTH = 1280;
export const GAME_HEIGHT = 800;

export const SKIFF_RADIUS = 18;
export const SKIFF_ACCEL = 1500;
export const SKIFF_MAX_SPEED = 380;
export const SKIFF_DRAG = 0.92;

export const NET_LINK_GAP = 16;
export const NET_BASE_LINKS = 4;
export const NET_MAX_LINKS = 42;
export const NET_LINK_RADIUS = 9;

export const SHARD_RADIUS = 11;
export const SHARD_BASE_SCORE = 10;
export const SHARD_SPAWN_SECONDS = 1.1;
export const SHARD_MAX = 14;

export const PULSE_RADIUS = 150;
export const PULSE_COOLDOWN = 1.1;
export const PULSE_SHATTER_SCORE = 5;

export const START_LIVES = 3;
export const WAVE_SECONDS = 26;
export const BETWEEN_WAVE_SECONDS = 3;
export const INVULN_SECONDS = 2;

export const ASTEROID_BASE_COUNT = 5;
export const ASTEROID_PER_WAVE = 2;
export const ASTEROID_MAX = 26;

// Combo: one multiplier step per 4 net links, capped.
export function comboForLinks(links) {
  return Math.min(8, 1 + Math.floor(links / 4));
}

export const COLORS = {
  bg: '#050a1e',
  bgDeep: '#02040d',
  cyan: '#37e6ff',
  magenta: '#ff4fd8',
  gold: '#ffd94a',
  lime: '#8dff5a',
  white: '#eef6ff',
  dim: '#7d8db0',
  danger: '#ff5470',
};
