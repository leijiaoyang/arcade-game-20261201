// Lumen Trawler — the world: skiff, shards, asteroids, sparks, waves, scoring.
// One job: own every entity and every rule that changes them.
import {
  ASTEROID_BASE_COUNT, ASTEROID_MAX, ASTEROID_PER_WAVE, BETWEEN_WAVE_SECONDS,
  COLORS, GAME_HEIGHT, GAME_WIDTH, INVULN_SECONDS, NET_BASE_LINKS, NET_LINK_RADIUS,
  NET_MAX_LINKS, PULSE_COOLDOWN, PULSE_RADIUS, PULSE_SHATTER_SCORE, SHARD_BASE_SCORE,
  SHARD_MAX, SHARD_RADIUS, SHARD_SPAWN_SECONDS, SKIFF_ACCEL, SKIFF_DRAG,
  SKIFF_MAX_SPEED, SKIFF_RADIUS, START_LIVES, WAVE_SECONDS, comboForLinks,
} from './config.js';
import { clamp, dist, pick, range } from './random.js';
import { netFollow, netGrow, netLength, netReset, netSnip } from './net.js';

const SHARD_COLORS = [COLORS.gold, COLORS.cyan, COLORS.magenta];

export function createWorld(rng) {
  return {
    rng,
    state: 'title', // title | playing | paused | between | gameover
    prevState: 'title',
    score: 0,
    best: 0,
    lives: START_LIVES,
    wave: 1,
    waveTime: 0,
    betweenTime: 0,
    combo: 1,
    shardsCaught: 0,
    asteroidsShattered: 0,
    wavesSurvived: 0,
    skiff: { x: GAME_WIDTH / 2, y: GAME_HEIGHT / 2, vx: 0, vy: 0, angle: -Math.PI / 2, invuln: 0 },
    net: { links: [] },
    shards: [],
    asteroids: [],
    sparks: [],
    floaters: [], // floating "+N" score labels
    pulses: [], // expanding pulse rings
    shardTimer: 0,
    pulseCooldown: 0,
    shake: 0,
    flash: 0,
    banner: '', // big centre message ("WAVE 2", "Hull hit!", ...)
    bannerTime: 0,
    deathReason: '',
    time: 0,
    frozen: false,
    stars: makeStars(rng),
  };
}

function makeStars(rng) {
  const stars = [];
  for (let i = 0; i < 130; i++) {
    stars.push({
      x: rng() * GAME_WIDTH,
      y: rng() * GAME_HEIGHT,
      z: 0.25 + rng() * 0.75, // parallax depth
      size: 0.6 + rng() * 1.8,
      tw: rng() * Math.PI * 2,
    });
  }
  return stars;
}

export function loadBest(world) {
  try {
    world.best = Number(window.localStorage.getItem('lumen-trawler-best') || 0) || 0;
  } catch {
    world.best = 0;
  }
}

export function saveBest(world) {
  if (world.score > world.best) {
    world.best = world.score;
    try { window.localStorage.setItem('lumen-trawler-best', String(world.best)); } catch { /* private mode */ }
  }
}

export function startRun(world) {
  world.score = 0;
  world.lives = START_LIVES;
  world.wave = 1;
  world.waveTime = 0;
  world.betweenTime = 0;
  world.combo = 1;
  world.shardsCaught = 0;
  world.asteroidsShattered = 0;
  world.wavesSurvived = 0;
  world.skiff.x = GAME_WIDTH / 2;
  world.skiff.y = GAME_HEIGHT / 2;
  world.skiff.vx = 0;
  world.skiff.vy = 0;
  world.skiff.angle = -Math.PI / 2;
  world.skiff.invuln = 0;
  world.shards = [];
  world.asteroids = [];
  world.sparks = [];
  world.floaters = [];
  world.pulses = [];
  world.shardTimer = 0;
  world.pulseCooldown = 0;
  world.shake = 0;
  world.flash = 0;
  world.deathReason = '';
  netReset(world.net, world.skiff.x, world.skiff.y);
  spawnWaveAsteroids(world, world.wave);
  world.state = 'playing';
  showBanner(world, 'WAVE 1 — TRAWL!', 2.2);
}

function showBanner(world, text, seconds) {
  world.banner = text;
  world.bannerTime = seconds;
}

function addFloater(world, x, y, text, color) {
  world.floaters.push({ x, y, text, color, life: 1.1 });
}

function burstSparks(world, x, y, color, count, speed) {
  for (let i = 0; i < count; i++) {
    const a = world.rng() * Math.PI * 2;
    const s = range(world.rng, speed * 0.3, speed);
    world.sparks.push({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, life: range(world.rng, 0.4, 0.9), color, size: range(world.rng, 2, 4.5) });
  }
}

export function spawnShard(world, x, y) {
  const rng = world.rng;
  world.shards.push({
    x: x !== undefined ? x : range(rng, 40, GAME_WIDTH - 40),
    y: y !== undefined ? y : range(rng, 90, GAME_HEIGHT - 60),
    vx: range(rng, -24, 24),
    vy: range(rng, -18, 18),
    color: pick(rng, SHARD_COLORS),
    pulse: rng() * Math.PI * 2,
    spin: range(rng, 0.5, 1.6),
  });
}

function spawnAsteroid(world, kind) {
  const rng = world.rng;
  // Enter from a random edge, drifting across the field.
  const edge = Math.floor(rng() * 4);
  let x = 0;
  let y = 0;
  if (edge === 0) { x = range(rng, 0, GAME_WIDTH); y = -50; }
  if (edge === 1) { x = GAME_WIDTH + 50; y = range(rng, 0, GAME_HEIGHT); }
  if (edge === 2) { x = range(rng, 0, GAME_WIDTH); y = GAME_HEIGHT + 50; }
  if (edge === 3) { x = -50; y = range(rng, 0, GAME_HEIGHT); }
  const speed = range(rng, 45, 95) + world.wave * 7;
  const angle = Math.atan2(GAME_HEIGHT / 2 - y, GAME_WIDTH / 2 - x) + range(rng, -0.5, 0.5);
  const size = kind === 'small' ? range(rng, 10, 15) : kind === 'splitter' ? range(rng, 34, 44) : range(rng, 20, 32);
  const verts = [];
  const n = 9;
  for (let i = 0; i < n; i++) verts.push(range(rng, 0.75, 1.15));
  world.asteroids.push({
    x, y,
    vx: Math.cos(angle) * speed,
    vy: Math.sin(angle) * speed,
    r: size,
    rot: rng() * Math.PI * 2,
    spin: range(rng, -1.2, 1.2),
    verts,
    kind: kind || 'rock',
    hue: pick(rng, ['#b8c4e0', '#d8a0c8', '#a8b8d8']),
  });
}

function spawnWaveAsteroids(world, wave) {
  const count = Math.min(ASTEROID_MAX, ASTEROID_BASE_COUNT + (wave - 1) * ASTEROID_PER_WAVE);
  for (let i = 0; i < count; i++) {
    let kind = 'rock';
    if (wave >= 2 && i % 4 === 0) kind = 'splitter';
    if (wave >= 3 && i % 5 === 1) kind = 'charger';
    spawnAsteroid(world, kind);
  }
}

function waveTargetCount(world) {
  return Math.min(ASTEROID_MAX, ASTEROID_BASE_COUNT + (world.wave - 1) * ASTEROID_PER_WAVE);
}

export function firePulse(world, audio) {
  if (world.pulseCooldown > 0 || world.state !== 'playing') return false;
  world.pulseCooldown = PULSE_COOLDOWN;
  const sx = world.skiff.x;
  const sy = world.skiff.y;
  world.pulses.push({ x: sx, y: sy, r: 12, max: PULSE_RADIUS, life: 0.35 });
  audio.pulse();
  let shattered = 0;
  const survivors = [];
  for (const a of world.asteroids) {
    if (dist(sx, sy, a.x, a.y) < PULSE_RADIUS + a.r) {
      shattered++;
      world.asteroidsShattered++;
      burstSparks(world, a.x, a.y, '#ffd94a', 12, 220);
      if (a.kind === 'splitter') {
        for (let i = 0; i < 3; i++) {
          const small = { ...a, kind: 'small', r: range(world.rng, 10, 14), x: a.x + range(world.rng, -20, 20), y: a.y + range(world.rng, -20, 20) };
          const ang = world.rng() * Math.PI * 2;
          small.vx = Math.cos(ang) * range(world.rng, 90, 170);
          small.vy = Math.sin(ang) * range(world.rng, 90, 170);
          survivors.push(small);
        }
      }
      world.score += PULSE_SHATTER_SCORE;
      addFloater(world, a.x, a.y, `+${PULSE_SHATTER_SCORE}`, COLORS.gold);
    } else {
      survivors.push(a);
    }
  }
  world.asteroids = survivors;
  if (shattered > 0) audio.shatter();
  return true;
}

function catchShard(world, shard, audio) {
  const links = netLength(world.net);
  const combo = comboForLinks(links);
  world.combo = combo;
  const gained = SHARD_BASE_SCORE * combo;
  world.score += gained;
  world.shardsCaught++;
  addFloater(world, shard.x, shard.y, `+${gained}`, shard.color);
  burstSparks(world, shard.x, shard.y, shard.color, 8, 140);
  if (links < NET_MAX_LINKS) netGrow(world.net, 1);
  audio.shard(combo);
}

function snipNet(world, index, audio) {
  const lost = netSnip(world.net, index);
  world.combo = 1;
  world.flash = 0.25;
  world.shake = Math.max(world.shake, 10);
  showBanner(world, `NET SNIPPED!  −${lost} LINKS`, 1.4);
  world.deathReason = 'Net snipped!';
  audio.snip();
  // The offending rock is also spent: it shatters on the net.
  burstSparks(world, world.net.links[index]?.x ?? world.skiff.x, world.net.links[index]?.y ?? world.skiff.y, COLORS.magenta, 10, 200);
}

function hullHit(world, audio) {
  if (world.skiff.invuln > 0) return;
  world.lives--;
  world.skiff.invuln = INVULN_SECONDS;
  world.shake = 18;
  world.flash = 0.4;
  burstSparks(world, world.skiff.x, world.skiff.y, COLORS.danger, 22, 300);
  showBanner(world, world.lives > 0 ? 'HULL HIT!' : 'HULL HIT!', 1.4);
  world.deathReason = 'Hull hit!';
  audio.hullHit();
  if (world.lives <= 0) {
    world.state = 'gameover';
    saveBest(world);
    audio.gameOver();
    audio.stopMusic();
  }
}

function updateSkiff(world, input, dt) {
  const s = world.skiff;
  let ax = input.moveX;
  let ay = input.moveY;
  // Hold the mouse to steer toward the cursor (keyboard stays primary).
  if (input.mouseDown && (ax === 0 && ay === 0)) {
    const dx = input.mouseX - s.x;
    const dy = input.mouseY - s.y;
    const d = Math.hypot(dx, dy);
    if (d > 12) { ax = dx / d; ay = dy / d; }
  }
  s.vx += ax * SKIFF_ACCEL * dt;
  s.vy += ay * SKIFF_ACCEL * dt;
  const drag = Math.pow(SKIFF_DRAG, dt * 60);
  s.vx *= drag;
  s.vy *= drag;
  const speed = Math.hypot(s.vx, s.vy);
  if (speed > SKIFF_MAX_SPEED) {
    s.vx = (s.vx / speed) * SKIFF_MAX_SPEED;
    s.vy = (s.vy / speed) * SKIFF_MAX_SPEED;
  }
  s.x = clamp(s.x + s.vx * dt, SKIFF_RADIUS, GAME_WIDTH - SKIFF_RADIUS);
  s.y = clamp(s.y + s.vy * dt, SKIFF_RADIUS + 54, GAME_HEIGHT - SKIFF_RADIUS);
  if (speed > 20) s.angle = Math.atan2(s.vy, s.vx);
  if (s.invuln > 0) s.invuln -= dt;
  netFollow(world.net, s.x - Math.cos(s.angle) * SKIFF_RADIUS, s.y - Math.sin(s.angle) * SKIFF_RADIUS);
}

function updateAsteroids(world, dt) {
  const s = world.skiff;
  for (const a of world.asteroids) {
    // Chargers veer toward the skiff.
    if (a.kind === 'charger' && world.state === 'playing') {
      const ang = Math.atan2(s.y - a.y, s.x - a.x);
      a.vx += Math.cos(ang) * 55 * dt;
      a.vy += Math.sin(ang) * 55 * dt;
      const sp = Math.hypot(a.vx, a.vy);
      const cap = 200 + world.wave * 8;
      if (sp > cap) { a.vx = (a.vx / sp) * cap; a.vy = (a.vy / sp) * cap; }
    }
    a.x += a.vx * dt;
    a.y += a.vy * dt;
    a.rot += a.spin * dt;
    // Wrap around the field edges.
    if (a.x < -70) a.x = GAME_WIDTH + 60;
    if (a.x > GAME_WIDTH + 70) a.x = -60;
    if (a.y < -70) a.y = GAME_HEIGHT + 60;
    if (a.y > GAME_HEIGHT + 70) a.y = -60;
  }
}

function updateCollisions(world, audio) {
  const s = world.skiff;
  // Shards caught by any net link (or the skiff itself).
  for (let i = world.shards.length - 1; i >= 0; i--) {
    const sh = world.shards[i];
    let caught = dist(s.x, s.y, sh.x, sh.y) < SKIFF_RADIUS + SHARD_RADIUS;
    if (!caught) {
      for (const link of world.net.links) {
        if (dist(link.x, link.y, sh.x, sh.y) < NET_LINK_RADIUS + SHARD_RADIUS) { caught = true; break; }
      }
    }
    if (caught) {
      world.shards.splice(i, 1);
      catchShard(world, sh, audio);
    }
  }
  // Asteroids vs net links: snip the tail at the first link hit.
  for (const a of world.asteroids) {
    for (let li = 0; li < world.net.links.length; li++) {
      const link = world.net.links[li];
      if (dist(link.x, link.y, a.x, a.y) < NET_LINK_RADIUS + a.r * 0.85) {
        snipNet(world, li, audio);
        // Remove the offending rock too, so one rock cannot snip twice.
        a.dead = true;
        break;
      }
    }
  }
  world.asteroids = world.asteroids.filter((a) => !a.dead);
  // Asteroids vs the skiff itself.
  if (world.state === 'playing') {
    for (const a of world.asteroids) {
      if (dist(s.x, s.y, a.x, a.y) < SKIFF_RADIUS * 0.85 + a.r * 0.85) {
        hullHit(world, audio);
        a.dead = true;
        break;
      }
    }
    world.asteroids = world.asteroids.filter((a) => !a.dead);
  }
}

export function updateWorld(world, input, audio, dt) {
  world.time += dt;
  if (world.bannerTime > 0) world.bannerTime -= dt;
  if (world.shake > 0) world.shake = Math.max(0, world.shake - dt * 40);
  if (world.flash > 0) world.flash = Math.max(0, world.flash - dt * 1.6);
  for (const star of world.stars) star.tw += dt * 2;

  if (world.state === 'title' || world.state === 'gameover') {
    // Ambient drift behind the menus: asteroids wander, shards twinkle.
    updateAsteroids(world, dt);
    for (const sh of world.shards) { sh.pulse += dt * 3; }
    updateFloatersAndSparks(world, dt);
    return;
  }
  if (world.state === 'between') {
    world.betweenTime -= dt;
    updateAsteroids(world, dt);
    updateShards(world, dt);
    updateFloatersAndSparks(world, dt);
    if (world.betweenTime <= 0) {
      world.wave++;
      world.waveTime = 0;
      spawnWaveAsteroids(world, world.wave);
      world.state = 'playing';
      showBanner(world, `WAVE ${world.wave}`, 2);
      audio.waveClear();
    }
    return;
  }
  if (world.state !== 'playing') return;

  if (world.pulseCooldown > 0) world.pulseCooldown -= dt;
  world.waveTime += dt;

  updateSkiff(world, input, dt);
  updateAsteroids(world, dt);
  updateShards(world, dt);
  updateCollisions(world, audio);
  updateFloatersAndSparks(world, dt);

  // Keep the field stocked: shards drift in, asteroids top up to the wave count.
  world.shardTimer -= dt;
  if (world.shardTimer <= 0 && world.shards.length < SHARD_MAX) {
    spawnShard(world);
    world.shardTimer = SHARD_SPAWN_SECONDS;
  }
  if (world.asteroids.length < waveTargetCount(world)) {
    spawnAsteroid(world, world.wave >= 3 && world.rng() < 0.2 ? 'charger' : world.wave >= 2 && world.rng() < 0.25 ? 'splitter' : 'rock');
  }

  // Wave ends on the clock: survive it and the next one begins.
  if (world.waveTime >= WAVE_SECONDS) {
    world.wavesSurvived++;
    world.score += 50 * world.wave;
    addFloater(world, GAME_WIDTH / 2, GAME_HEIGHT / 2 - 60, `WAVE BONUS +${50 * world.wave}`, COLORS.lime);
    world.state = 'between';
    world.betweenTime = BETWEEN_WAVE_SECONDS;
    showBanner(world, `WAVE ${world.wave} CLEAR!  +${50 * world.wave}`, BETWEEN_WAVE_SECONDS);
    audio.waveClear();
  }
}

function updateShards(world, dt) {
  for (const sh of world.shards) {
    sh.x += sh.vx * dt;
    sh.y += sh.vy * dt;
    sh.pulse += dt * 3;
    if (sh.x < 20 || sh.x > GAME_WIDTH - 20) sh.vx *= -1;
    if (sh.y < 70 || sh.y > GAME_HEIGHT - 20) sh.vy *= -1;
  }
}

function updateFloatersAndSparks(world, dt) {
  for (const f of world.floaters) { f.y -= 34 * dt; f.life -= dt; }
  world.floaters = world.floaters.filter((f) => f.life > 0);
  for (const p of world.sparks) {
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.vx *= 0.96;
    p.vy *= 0.96;
    p.life -= dt;
  }
  world.sparks = world.sparks.filter((p) => p.life > 0);
  for (const pu of world.pulses) {
    pu.r += (pu.max - pu.r) * dt * 14;
    pu.life -= dt;
  }
  world.pulses = world.pulses.filter((pu) => pu.life > 0);
}

// Back-compat alias used by the menu states.
export { netLength };
