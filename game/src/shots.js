// Lumen Trawler — screenshot presets. One job: stage a named moment (?shot=…)
// through the game's own state, then freeze it so the frame is stable.
import { GAME_HEIGHT, GAME_WIDTH, SKIFF_RADIUS } from './config.js';
import { netArrange, netGrow } from './net.js';
import { spawnShard, startRun } from './world.js';
import { range } from './random.js';

// Keep staged objects out of a rectangle (e.g. the title's text block):
// push them sideways, out of the text column.
function clearRect(world, rect) {
  const cx = rect.x + rect.w / 2;
  const out = (o) => {
    if (o.x > rect.x && o.x < rect.x + rect.w && o.y > rect.y && o.y < rect.y + rect.h) {
      o.x = o.x < cx ? rect.x - 130 : rect.x + rect.w + 130;
    }
  };
  world.asteroids.forEach(out);
  world.shards.forEach(out);
}

function scatterField(world, asteroids, shards, keepOut) {
  // Busy but readable: rocks spread out, shards in loose clusters.
  for (let i = 0; i < asteroids; i++) {
    const a = world.asteroids[i % world.asteroids.length];
    if (!a) break;
    a.x = range(world.rng, 60, GAME_WIDTH - 60);
    a.y = range(world.rng, 100, GAME_HEIGHT - 80);
    a.vx = range(world.rng, -40, 40);
    a.vy = range(world.rng, -30, 30);
  }
  for (let i = 0; i < shards; i++) spawnShard(world);
  if (keepOut) clearRect(world, keepOut);
}

function sternOf(world) {
  const s = world.skiff;
  return { x: s.x - Math.cos(s.angle) * SKIFF_RADIUS, y: s.y - Math.sin(s.angle) * SKIFF_RADIUS };
}

function stagePlay(world, audio) {
  startRun(world);
  world.score = 1250;
  world.combo = 3;
  netGrow(world.net, 10);
  world.skiff.x = 480;
  world.skiff.y = 430;
  world.skiff.vx = 120;
  world.skiff.vy = -40;
  world.skiff.angle = -0.4;
  const stern = sternOf(world);
  netArrange(world.net, stern.x, stern.y, world.skiff.angle);
  scatterField(world, 8, 7);
  // One shard right on the net so the catch reads at a glance.
  const link = world.net.links[6];
  spawnShard(world, link.x, link.y);
  world.waveTime = 9;
  world.banner = '';
  world.bannerTime = 0;
}

function stageChaos(world, audio) {
  startRun(world);
  world.wave = 5;
  world.score = 6840;
  world.combo = 6;
  netGrow(world.net, 22);
  world.skiff.x = 640;
  world.skiff.y = 400;
  world.skiff.angle = -Math.PI / 2;
  const stern = sternOf(world);
  netArrange(world.net, stern.x, stern.y, world.skiff.angle);
  // Fill the field with rocks, including splitters and chargers.
  world.asteroids = [];
  for (let i = 0; i < 16; i++) {
    const kind = i % 5 === 0 ? 'splitter' : i % 4 === 0 ? 'charger' : 'rock';
    const edge = world.rng;
    const a = {
      x: range(edge, 80, GAME_WIDTH - 80),
      y: range(edge, 110, GAME_HEIGHT - 90),
      vx: range(edge, -70, 70),
      vy: range(edge, -60, 60),
      r: kind === 'splitter' ? 38 : kind === 'small' ? 12 : range(edge, 20, 30),
      rot: range(edge, 0, 6),
      spin: range(edge, -1, 1),
      verts: Array.from({ length: 9 }, () => range(edge, 0.75, 1.15)),
      kind,
      hue: '#b8c4e0',
    };
    world.asteroids.push(a);
  }
  for (let i = 0; i < 9; i++) spawnShard(world);
  world.pulses.push({ x: 640, y: 400, r: 120, max: 150, life: 0.3 });
  world.sparks.push(
    { x: 780, y: 330, vx: 60, vy: -40, life: 0.7, color: '#ffd94a', size: 4 },
    { x: 500, y: 480, vx: -50, vy: 60, life: 0.7, color: '#ff4fd8', size: 4 },
    { x: 860, y: 520, vx: 30, vy: 30, life: 0.7, color: '#37e6ff', size: 4 },
  );
  world.waveTime = 18;
  world.banner = 'WAVE 5';
  world.bannerTime = 99;
}

function stageEnd(world, audio) {
  startRun(world);
  world.score = 7310;
  world.best = 7310;
  world.wavesSurvived = 4;
  world.shardsCaught = 57;
  world.wave = 5;
  world.lives = 0;
  world.deathReason = 'Hull hit!';
  world.state = 'gameover';
  world.banner = '';
  world.bannerTime = 0;
  scatterField(world, 6, 4);
}

export function applyShot(world, audio, name) {
  if (!name) return false;
  if (name === 'start') {
    // Title over a live-looking field: rocks + shards drifting behind the menu.
    startRun(world);
    world.state = 'title';
    world.score = 0;
    world.lives = 3;
    world.wave = 1;
    scatterField(world, 7, 8, { x: 380, y: 400, w: 520, h: 180 });
    world.banner = '';
    world.bannerTime = 0;
  } else if (name === 'play') {
    stagePlay(world, audio);
  } else if (name === 'chaos') {
    stageChaos(world, audio);
  } else if (name === 'end') {
    stageEnd(world, audio);
  } else {
    return false;
  }
  world.frozen = true;
  return true;
}
