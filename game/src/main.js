// Lumen Trawler — entry point. One job: own the loop, the state machine and the
// public handle the playtest drives (window.lumen).
import { GAME_HEIGHT, GAME_WIDTH } from './config.js';
import { createAudio } from './audio.js';
import { createInput } from './input.js';
import { makeRng } from './random.js';
import { renderGame } from './render.js';
import { applyShot } from './shots.js';
import { createWorld, firePulse, loadBest, startRun, updateWorld } from './world.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const statusEl = document.getElementById('status');

function resizeCanvas() {
  const scale = Math.min(window.innerWidth / GAME_WIDTH, window.innerHeight / GAME_HEIGHT);
  canvas.width = GAME_WIDTH;
  canvas.height = GAME_HEIGHT;
  canvas.style.width = `${Math.floor(GAME_WIDTH * scale)}px`;
  canvas.style.height = `${Math.floor(GAME_HEIGHT * scale)}px`;
}
window.addEventListener('resize', resizeCanvas);
resizeCanvas();

const params = new URLSearchParams(window.location.search);
const seedParam = Number(params.get('seed'));
const seed = Number.isFinite(seedParam) ? seedParam : (Date.now() % 2147483647);
const rng = makeRng(seed);

const world = createWorld(rng);
loadBest(world);
const input = createInput(canvas);
const audio = createAudio();

// Title screen starts with a drifting field behind it.
startRun(world);
world.state = 'title';

const shotName = params.get('shot');
if (shotName) applyShot(world, audio, shotName);

function announce(text) {
  if (statusEl) statusEl.textContent = text;
}

function handleInput() {
  if (input.consumeMute()) {
    const muted = audio.toggleMute();
    announce(muted ? 'Sound muted' : 'Sound on');
  }
  if (world.state === 'title') {
    if (input.consumeStart() || input.consumePulse()) {
      audio.unlock();
      audio.startMusic();
      startRun(world);
      announce('Wave 1. Catch shards with your net, dodge the rocks.');
    }
    return;
  }
  if (world.state === 'gameover') {
    if (input.consumeRestart() || input.consumeStart()) {
      audio.unlock();
      audio.startMusic();
      startRun(world);
      announce('Wave 1. Catch shards with your net, dodge the rocks.');
    }
    return;
  }
  if (input.consumePause()) {
    if (world.state === 'playing') {
      world.prevState = 'playing';
      world.state = 'paused';
      announce('Paused');
    } else if (world.state === 'paused') {
      world.state = 'playing';
      announce('Resumed');
    }
  }
  if (world.state === 'playing' && input.consumePulse()) {
    firePulse(world, audio);
  }
}

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  handleInput();
  if (!world.frozen) updateWorld(world, input, audio, dt);
  renderGame(ctx, world);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

// Public handle for playtesting: state, entities and staging helpers.
window.lumen = {
  world,
  input,
  audio,
  startGame: () => { startRun(world); },
  firePulse: () => firePulse(world, audio),
  get state() { return world.state; },
  get score() { return world.score; },
  get lives() { return world.lives; },
  get wave() { return world.wave; },
  get combo() { return world.combo; },
  get netLinks() { return world.net.links.length; },
  get shards() { return world.shards.length; },
  get asteroids() { return world.asteroids.length; },
  get best() { return world.best; },
};
