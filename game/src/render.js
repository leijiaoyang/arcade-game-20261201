// Lumen Trawler — canvas rendering. One job: draw the world, the HUD and the screens.
import {
  COLORS, GAME_HEIGHT, GAME_WIDTH, NET_LINK_RADIUS, PULSE_COOLDOWN,
  SHARD_RADIUS, SKIFF_RADIUS,
} from './config.js';
import { netLength } from './net.js';

export function drawSkiffIcon(ctx, x, y, size, angle, color) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(size, 0);
  ctx.lineTo(-size * 0.8, size * 0.62);
  ctx.lineTo(-size * 0.35, 0);
  ctx.lineTo(-size * 0.8, -size * 0.62);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(size * 0.25, 0, size * 0.22, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawStars(ctx, world) {
  for (const st of world.stars) {
    const tw = 0.45 + 0.55 * Math.abs(Math.sin(st.tw));
    ctx.globalAlpha = tw * st.z;
    ctx.fillStyle = '#cfe4ff';
    ctx.fillRect(st.x, st.y, st.size, st.size);
  }
  ctx.globalAlpha = 1;
}

function drawNebula(ctx, world) {
  // Two slow, soft colour washes for depth.
  const g1 = ctx.createRadialGradient(240, 180, 40, 240, 180, 420);
  g1.addColorStop(0, 'rgba(64, 32, 140, 0.35)');
  g1.addColorStop(1, 'rgba(64, 32, 140, 0)');
  ctx.fillStyle = g1;
  ctx.fillRect(0, 0, GAME_WIDTH, GAME_HEIGHT);
  const g2 = ctx.createRadialGradient(1080, 640, 40, 1080, 640, 460);
  g2.addColorStop(0, 'rgba(8, 90, 110, 0.30)');
  g2.addColorStop(1, 'rgba(8, 90, 110, 0)');
  ctx.fillStyle = g2;
  ctx.fillRect(0, 0, GAME_WIDTH, GAME_HEIGHT);
}

function drawNet(ctx, world) {
  const links = world.net.links;
  if (links.length < 2) return;
  ctx.save();
  ctx.lineCap = 'round';
  // Glow underlay, then the bright core line.
  ctx.strokeStyle = 'rgba(55, 230, 255, 0.35)';
  ctx.lineWidth = 7;
  ctx.beginPath();
  ctx.moveTo(world.skiff.x, world.skiff.y);
  for (const l of links) ctx.lineTo(l.x, l.y);
  ctx.stroke();
  ctx.strokeStyle = '#aef6ff';
  ctx.lineWidth = 2.5;
  ctx.stroke();
  for (let i = 0; i < links.length; i++) {
    const l = links[i];
    const fade = 1 - (i / links.length) * 0.55;
    ctx.globalAlpha = fade;
    ctx.fillStyle = i % 2 === 0 ? COLORS.cyan : '#e8fbff';
    ctx.beginPath();
    ctx.arc(l.x, l.y, NET_LINK_RADIUS * 0.62, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function drawSkiff(ctx, world) {
  const s = world.skiff;
  if (s.invuln > 0 && Math.floor(world.time * 12) % 2 === 0) return; // blink while invulnerable
  // Engine glow.
  ctx.save();
  ctx.translate(s.x, s.y);
  ctx.rotate(s.angle);
  const flame = 10 + Math.sin(world.time * 24) * 4;
  ctx.fillStyle = 'rgba(255, 160, 60, 0.85)';
  ctx.beginPath();
  ctx.moveTo(-SKIFF_RADIUS * 0.7, 6);
  ctx.lineTo(-SKIFF_RADIUS * 0.7 - flame, 0);
  ctx.lineTo(-SKIFF_RADIUS * 0.7, -6);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
  drawSkiffIcon(ctx, s.x, s.y, SKIFF_RADIUS, s.angle, COLORS.cyan);
}

function drawShards(ctx, world) {
  for (const sh of world.shards) {
    const glow = 0.75 + 0.25 * Math.sin(sh.pulse);
    ctx.save();
    ctx.translate(sh.x, sh.y);
    ctx.rotate(sh.pulse * 0.4);
    ctx.globalAlpha = glow;
    ctx.shadowColor = sh.color;
    ctx.shadowBlur = 16;
    ctx.fillStyle = sh.color;
    // Diamond shard.
    ctx.beginPath();
    ctx.moveTo(0, -SHARD_RADIUS);
    ctx.lineTo(SHARD_RADIUS * 0.7, 0);
    ctx.lineTo(0, SHARD_RADIUS);
    ctx.lineTo(-SHARD_RADIUS * 0.7, 0);
    ctx.closePath();
    ctx.fill();
    ctx.shadowBlur = 0;
    ctx.fillStyle = 'rgba(255,255,255,0.9)';
    ctx.beginPath();
    ctx.moveTo(0, -SHARD_RADIUS * 0.45);
    ctx.lineTo(SHARD_RADIUS * 0.3, 0);
    ctx.lineTo(0, SHARD_RADIUS * 0.45);
    ctx.lineTo(-SHARD_RADIUS * 0.3, 0);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }
}

function drawAsteroids(ctx, world) {
  for (const a of world.asteroids) {
    ctx.save();
    ctx.translate(a.x, a.y);
    ctx.rotate(a.rot);
    ctx.beginPath();
    for (let i = 0; i < a.verts.length; i++) {
      const ang = (i / a.verts.length) * Math.PI * 2;
      const r = a.r * a.verts[i];
      if (i === 0) ctx.moveTo(Math.cos(ang) * r, Math.sin(ang) * r);
      else ctx.lineTo(Math.cos(ang) * r, Math.sin(ang) * r);
    }
    ctx.closePath();
    ctx.fillStyle = a.kind === 'charger' ? '#5a2436' : a.kind === 'splitter' ? '#3a2a55' : '#2c3550';
    ctx.fill();
    ctx.lineWidth = 2.5;
    ctx.strokeStyle = a.kind === 'charger' ? COLORS.danger : a.kind === 'splitter' ? COLORS.magenta : '#8fa3cc';
    ctx.stroke();
    // Crater dots.
    ctx.fillStyle = 'rgba(0,0,0,0.35)';
    ctx.beginPath();
    ctx.arc(-a.r * 0.3, -a.r * 0.15, a.r * 0.22, 0, Math.PI * 2);
    ctx.arc(a.r * 0.35, a.r * 0.3, a.r * 0.16, 0, Math.PI * 2);
    ctx.fill();
    if (a.kind === 'charger') {
      ctx.fillStyle = COLORS.danger;
      ctx.font = 'bold 13px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('!', 0, 5);
    }
    ctx.restore();
  }
}

function drawSparks(ctx, world) {
  for (const p of world.sparks) {
    ctx.globalAlpha = Math.max(0, p.life);
    ctx.fillStyle = p.color;
    ctx.fillRect(p.x - p.size / 2, p.y - p.size / 2, p.size, p.size);
  }
  ctx.globalAlpha = 1;
  for (const pu of world.pulses) {
    ctx.globalAlpha = Math.max(0, pu.life * 2.4);
    ctx.strokeStyle = COLORS.cyan;
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(pu.x, pu.y, pu.r, 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(255,255,255,0.7)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(pu.x, pu.y, pu.r * 0.82, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.globalAlpha = 1;
}

function drawFloaters(ctx, world) {
  ctx.textAlign = 'center';
  ctx.font = 'bold 20px system-ui, sans-serif';
  for (const f of world.floaters) {
    ctx.globalAlpha = Math.max(0, Math.min(1, f.life));
    ctx.fillStyle = f.color;
    ctx.fillText(f.text, f.x, f.y);
  }
  ctx.globalAlpha = 1;
}

function drawHud(ctx, world) {
  // Top bar.
  ctx.fillStyle = 'rgba(2, 6, 20, 0.55)';
  ctx.fillRect(0, 0, GAME_WIDTH, 58);
  ctx.fillStyle = 'rgba(55, 230, 255, 0.5)';
  ctx.fillRect(0, 58, GAME_WIDTH, 2);

  // Lives: skiff icons, top left.
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
  ctx.fillStyle = COLORS.dim;
  ctx.font = 'bold 13px system-ui, sans-serif';
  ctx.fillText('LIVES', 20, 24);
  for (let i = 0; i < Math.max(0, world.lives); i++) {
    drawSkiffIcon(ctx, 44 + i * 34, 40, 11, -Math.PI / 2, COLORS.cyan);
  }

  // Score: big, top centre.
  ctx.textAlign = 'center';
  ctx.fillStyle = COLORS.white;
  ctx.font = 'bold 34px system-ui, sans-serif';
  ctx.fillText(String(world.score).padStart(6, '0'), GAME_WIDTH / 2, 40);
  ctx.fillStyle = COLORS.dim;
  ctx.font = 'bold 12px system-ui, sans-serif';
  ctx.fillText('SCORE', GAME_WIDTH / 2, 14);

  // Combo under the score.
  if (world.combo > 1) {
    ctx.fillStyle = world.combo >= 4 ? COLORS.magenta : COLORS.gold;
    ctx.font = 'bold 17px system-ui, sans-serif';
    ctx.fillText(`COMBO ×${world.combo}`, GAME_WIDTH / 2, 78);
  }

  // Wave + best, top right.
  ctx.textAlign = 'right';
  ctx.fillStyle = COLORS.white;
  ctx.font = 'bold 24px system-ui, sans-serif';
  ctx.fillText(`WAVE ${world.wave}`, GAME_WIDTH - 20, 34);
  ctx.fillStyle = COLORS.dim;
  ctx.font = 'bold 13px system-ui, sans-serif';
  ctx.fillText(`BEST ${Math.max(world.best, world.score)}`, GAME_WIDTH - 20, 52);

  // Pulse cooldown bar, bottom centre.
  const frac = 1 - Math.max(0, world.pulseCooldown) / PULSE_COOLDOWN;
  ctx.fillStyle = 'rgba(255,255,255,0.18)';
  ctx.fillRect(GAME_WIDTH / 2 - 90, GAME_HEIGHT - 26, 180, 8);
  ctx.fillStyle = frac >= 1 ? COLORS.cyan : COLORS.gold;
  ctx.fillRect(GAME_WIDTH / 2 - 90, GAME_HEIGHT - 26, 180 * frac, 8);
  ctx.fillStyle = COLORS.dim;
  ctx.font = 'bold 11px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(frac >= 1 ? 'PULSE READY — SPACE / CLICK' : 'PULSE CHARGING…', GAME_WIDTH / 2, GAME_HEIGHT - 32);

  // Wave progress bar under the top bar.
  if (world.state === 'playing') {
    const wp = Math.min(1, world.waveTime / 26);
    ctx.fillStyle = 'rgba(255,255,255,0.12)';
    ctx.fillRect(0, 60, GAME_WIDTH, 3);
    ctx.fillStyle = COLORS.magenta;
    ctx.fillRect(0, 60, GAME_WIDTH * wp, 3);
  }
}

function drawBanner(ctx, world) {
  if (world.bannerTime <= 0 || !world.banner) return;
  const a = Math.min(1, world.bannerTime);
  ctx.save();
  ctx.globalAlpha = a;
  ctx.textAlign = 'center';
  ctx.font = 'bold 46px system-ui, sans-serif';
  ctx.shadowColor = COLORS.cyan;
  ctx.shadowBlur = 24;
  ctx.fillStyle = '#ffffff';
  ctx.fillText(world.banner, GAME_WIDTH / 2, GAME_HEIGHT / 2 - 120);
  ctx.restore();
}

function drawTitle(ctx, world) {
  ctx.fillStyle = 'rgba(2, 4, 16, 0.62)';
  ctx.fillRect(0, 0, GAME_WIDTH, GAME_HEIGHT);
  ctx.textAlign = 'center';
  ctx.fillStyle = COLORS.cyan;
  ctx.font = 'bold 84px system-ui, sans-serif';
  ctx.shadowColor = COLORS.cyan;
  ctx.shadowBlur = 30;
  ctx.fillText('LUMEN TRAWLER', GAME_WIDTH / 2, 210);
  ctx.shadowBlur = 0;
  ctx.fillStyle = COLORS.gold;
  ctx.font = 'bold 24px system-ui, sans-serif';
  ctx.fillText('TOW THE NET · CATCH THE LIGHT · DODGE THE ROCKS', GAME_WIDTH / 2, 258);
  ctx.fillStyle = COLORS.white;
  ctx.font = '20px system-ui, sans-serif';
  ctx.fillText('You pilot a salvage skiff through a drifting debris field.', GAME_WIDTH / 2, 320);
  ctx.fillText('Your glowing net scoops up lumen shards — the longer the net,', GAME_WIDTH / 2, 350);
  ctx.fillText('the bigger your combo. But rocks snip your net, and a hull hit costs a life.', GAME_WIDTH / 2, 380);
  ctx.fillStyle = COLORS.cyan;
  ctx.font = 'bold 19px system-ui, sans-serif';
  ctx.fillText('WASD / ARROWS — fly      SPACE / CLICK — pulse blast', GAME_WIDTH / 2, 440);
  ctx.fillText('Hold MOUSE — steer      P — pause      M — mute', GAME_WIDTH / 2, 470);
  ctx.fillStyle = COLORS.gold;
  ctx.font = 'bold 22px system-ui, sans-serif';
  ctx.fillText(`BEST SCORE  ${world.best}`, GAME_WIDTH / 2, 530);
  const blink = 0.55 + 0.45 * Math.sin(world.time * 4);
  ctx.globalAlpha = blink;
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 30px system-ui, sans-serif';
  ctx.fillText('PRESS ENTER TO LAUNCH', GAME_WIDTH / 2, 610);
  ctx.globalAlpha = 1;
}

function drawGameOver(ctx, world) {
  ctx.fillStyle = 'rgba(10, 2, 8, 0.66)';
  ctx.fillRect(0, 0, GAME_WIDTH, GAME_HEIGHT);
  ctx.textAlign = 'center';
  ctx.fillStyle = COLORS.danger;
  ctx.font = 'bold 72px system-ui, sans-serif';
  ctx.shadowColor = COLORS.danger;
  ctx.shadowBlur = 26;
  ctx.fillText('GAME OVER', GAME_WIDTH / 2, 220);
  ctx.shadowBlur = 0;
  ctx.fillStyle = COLORS.white;
  ctx.font = 'bold 26px system-ui, sans-serif';
  ctx.fillText(world.deathReason || 'The field claims another skiff.', GAME_WIDTH / 2, 272);
  ctx.fillStyle = COLORS.gold;
  ctx.font = 'bold 58px system-ui, sans-serif';
  ctx.fillText(String(world.score), GAME_WIDTH / 2, 360);
  ctx.fillStyle = COLORS.dim;
  ctx.font = 'bold 15px system-ui, sans-serif';
  ctx.fillText('FINAL SCORE', GAME_WIDTH / 2, 322);
  ctx.fillStyle = COLORS.white;
  ctx.font = '22px system-ui, sans-serif';
  ctx.fillText(`BEST  ${world.best}      WAVES SURVIVED  ${world.wavesSurvived}      SHARDS  ${world.shardsCaught}`, GAME_WIDTH / 2, 420);
  const blink = 0.55 + 0.45 * Math.sin(world.time * 4);
  ctx.globalAlpha = blink;
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 28px system-ui, sans-serif';
  ctx.fillText('PRESS R OR ENTER TO TRAWL AGAIN', GAME_WIDTH / 2, 500);
  ctx.globalAlpha = 1;
}

function drawPaused(ctx) {
  ctx.fillStyle = 'rgba(2, 4, 16, 0.6)';
  ctx.fillRect(0, 0, GAME_WIDTH, GAME_HEIGHT);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 56px system-ui, sans-serif';
  ctx.fillText('PAUSED', GAME_WIDTH / 2, GAME_HEIGHT / 2);
  ctx.font = '20px system-ui, sans-serif';
  ctx.fillStyle = COLORS.dim;
  ctx.fillText('Press P to resume', GAME_WIDTH / 2, GAME_HEIGHT / 2 + 44);
}

export function renderGame(ctx, world) {
  ctx.save();
  // Screen shake.
  if (world.shake > 0) {
    ctx.translate((Math.random() - 0.5) * world.shake, (Math.random() - 0.5) * world.shake);
  }
  // Background.
  const bg = ctx.createLinearGradient(0, 0, 0, GAME_HEIGHT);
  bg.addColorStop(0, COLORS.bg);
  bg.addColorStop(1, COLORS.bgDeep);
  ctx.fillStyle = bg;
  ctx.fillRect(-30, -30, GAME_WIDTH + 60, GAME_HEIGHT + 60);
  drawNebula(ctx, world);
  drawStars(ctx, world);

  drawShards(ctx, world);
  drawAsteroids(ctx, world);
  if (world.state !== 'title') drawNet(ctx, world);
  if (world.state === 'playing' || world.state === 'paused' || world.state === 'between') drawSkiff(ctx, world);
  drawSparks(ctx, world);
  drawFloaters(ctx, world);
  if (world.state !== 'title') drawHud(ctx, world);
  drawBanner(ctx, world);
  if (world.state === 'title') drawTitle(ctx, world);
  if (world.state === 'gameover') drawGameOver(ctx, world);
  if (world.state === 'paused') drawPaused(ctx);
  ctx.restore();

  // Hit flash over everything.
  if (world.flash > 0) {
    ctx.fillStyle = `rgba(255, 84, 112, ${world.flash * 0.55})`;
    ctx.fillRect(0, 0, GAME_WIDTH, GAME_HEIGHT);
  }
  // Net length readout (small, bottom left) — the risk/reward is the point.
  if (world.state === 'playing' || world.state === 'between') {
    ctx.textAlign = 'left';
    ctx.fillStyle = COLORS.cyan;
    ctx.font = 'bold 16px system-ui, sans-serif';
    ctx.fillText(`NET ${netLength(world.net)} LINKS`, 20, GAME_HEIGHT - 18);
  }
}
