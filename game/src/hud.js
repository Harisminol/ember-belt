// The HUD, all drawn on canvas so screenshots always show it: top bar with
// ore, quota, credits, fuel, hull, sector and scan state; the mission log on
// the right; the sector minimap at bottom-left; centre toasts; the flare
// banner; and the title, pause, game-over and victory screens.
import { FONT, PALETTE, QUOTAS, VIEW, WORLD } from './config.js';
import { SCREEN_OVER, SCREEN_PAUSED, SCREEN_TITLE, SCREEN_VICTORY } from './render.js';

const BAR_W = 110;
const BAR_H = 10;

function fmtTime(seconds) {
  const m = Math.floor(seconds / 60);
  const s = Math.floor(seconds % 60);
  return `${m}:${String(s).padStart(2, '0')}`;
}

function bar(ctx, x, y, w, h, frac, fill, bg = 'rgba(255,255,255,0.14)') {
  ctx.fillStyle = bg;
  ctx.fillRect(x, y, w, h);
  ctx.fillStyle = fill;
  ctx.fillRect(x, y, Math.max(0, Math.min(1, frac)) * w, h);
}

function panel(ctx, x, y, w, h) {
  ctx.fillStyle = PALETTE.panel;
  ctx.fillRect(x, y, w, h);
  ctx.strokeStyle = PALETTE.panelEdge;
  ctx.lineWidth = 1;
  ctx.strokeRect(x + 0.5, y + 0.5, w - 1, h - 1);
}

function drawTopBar(ctx, state) {
  panel(ctx, 0, 0, VIEW.width, 48);
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  const quota = QUOTAS[state.sector - 1];
  let x = 16;

  ctx.fillStyle = PALETTE.muted;
  ctx.font = `600 11px ${FONT}`;
  ctx.fillText('ORE', x, 14);
  ctx.fillStyle = PALETTE.text;
  ctx.font = `700 18px ${FONT}`;
  ctx.fillText(`${Math.floor(state.ore + state.crystalOre)}`, x, 32);
  x += 74;

  ctx.fillStyle = PALETTE.muted;
  ctx.font = `600 11px ${FONT}`;
  ctx.fillText('REFINED / QUOTA', x, 14);
  bar(ctx, x, 26, 150, BAR_H, state.oreRefined / quota, '#f59e0b');
  ctx.fillStyle = PALETTE.text;
  ctx.font = `700 13px ${FONT}`;
  ctx.fillText(`${Math.floor(state.oreRefined)} / ${quota}`, x + 158, 31);
  x += 268;

  ctx.fillStyle = PALETTE.muted;
  ctx.font = `600 11px ${FONT}`;
  ctx.fillText('CREDITS', x, 14);
  ctx.fillStyle = '#4ade80';
  ctx.font = `700 18px ${FONT}`;
  ctx.fillText(`${Math.floor(state.credits)} cr`, x, 32);
  x += 128;

  ctx.fillStyle = PALETTE.muted;
  ctx.font = `600 11px ${FONT}`;
  ctx.fillText('FUEL', x, 14);
  bar(ctx, x, 26, BAR_W, BAR_H, state.fuel / 100, state.fuel < 25 ? PALETTE.bad : '#38bdf8');
  ctx.fillStyle = PALETTE.text;
  ctx.font = `700 13px ${FONT}`;
  ctx.fillText(`${Math.floor(state.fuel)}`, x + BAR_W + 8, 31);
  x += BAR_W + 56;

  ctx.fillStyle = PALETTE.muted;
  ctx.font = `600 11px ${FONT}`;
  ctx.fillText('HULL', x, 14);
  bar(ctx, x, 26, BAR_W, BAR_H, state.hull / 100, state.hull < 30 ? PALETTE.bad : '#4ade80');
  ctx.fillStyle = PALETTE.text;
  ctx.font = `700 13px ${FONT}`;
  ctx.fillText(`${Math.floor(state.hull)}`, x + BAR_W + 8, 31);
  x += BAR_W + 56;

  ctx.fillStyle = PALETTE.muted;
  ctx.font = `600 11px ${FONT}`;
  ctx.fillText('SECTOR', x, 14);
  ctx.fillStyle = PALETTE.accent;
  ctx.font = `700 18px ${FONT}`;
  ctx.fillText(`${state.sector} / 3`, x, 32);
  x += 78;

  const ready = state.scanCooldown <= 0;
  ctx.fillStyle = ready ? PALETTE.good : PALETTE.muted;
  ctx.font = `700 12px ${FONT}`;
  ctx.fillText(ready ? 'SCAN READY [E]' : 'SCANNING…', x, 24);
  if (state.relics.length > 0) {
    ctx.fillStyle = PALETTE.accent;
    ctx.fillText(`RELICS ${state.relics.length}`, x, 40);
  }
  ctx.textBaseline = 'alphabetic';
}

function drawLog(ctx, state) {
  const x = VIEW.width - 316;
  const y = 58;
  const w = 300;
  const rows = state.log.slice(0, 7);
  const h = 34 + rows.length * 20;
  panel(ctx, x, y, w, h);
  ctx.fillStyle = PALETTE.accent;
  ctx.font = `700 12px ${FONT}`;
  ctx.textAlign = 'left';
  ctx.fillText('MISSION LOG', x + 12, y + 22);
  ctx.font = `400 12.5px ${FONT}`;
  rows.forEach((entry, i) => {
    ctx.fillStyle = i === 0 ? PALETTE.text : PALETTE.muted;
    ctx.fillText(`› ${entry.text}`, x + 12, y + 44 + i * 20, w - 24);
  });
}

function drawMinimap(ctx, state) {
  const w = 210;
  const h = 140;
  const x = 16;
  const y = VIEW.height - h - 16;
  panel(ctx, x, y, w, h);
  ctx.fillStyle = PALETTE.muted;
  ctx.font = `700 11px ${FONT}`;
  ctx.textAlign = 'left';
  ctx.fillText('SECTOR MAP', x + 10, y + 16);
  const sx = (w - 16) / WORLD.width;
  const sy = (h - 26) / WORLD.height;
  const ox = x + 8;
  const oy = y + 22;
  const px = (wx) => ox + wx * sx;
  const py = (wy) => oy + wy * sy;

  for (const p of state.planets) {
    ctx.fillStyle = p.charted ? p.palette.base : '#64748b';
    ctx.beginPath();
    ctx.arc(px(p.x), py(p.y), p.charted ? 5 : 4, 0, Math.PI * 2);
    ctx.fill();
    if (!p.charted) {
      ctx.fillStyle = PALETTE.accent;
      ctx.font = `700 9px ${FONT}`;
      ctx.fillText('?', px(p.x) + 6, py(p.y) + 3);
    }
  }
  for (const d of state.derelicts) {
    if (d.salvaged) continue;
    ctx.fillStyle = d.charted ? '#c084fc' : '#64748b';
    ctx.fillRect(px(d.x) - 3, py(d.y) - 3, 6, 6);
  }
  for (const c of state.crystals) {
    if (c.ore <= 0 || !c.revealed) continue;
    ctx.fillStyle = '#22d3ee';
    ctx.beginPath();
    ctx.arc(px(c.x), py(c.y), 3, 0, Math.PI * 2);
    ctx.fill();
  }
  for (const cache of state.caches) {
    if (cache.taken) continue;
    ctx.fillStyle = '#4ade80';
    ctx.fillRect(px(cache.x) - 2, py(cache.y) - 2, 4, 4);
  }
  // The Forge.
  ctx.fillStyle = PALETTE.forge;
  ctx.beginPath();
  ctx.arc(px(state.forge.x), py(state.forge.y), 5, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = PALETTE.forge;
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.arc(px(state.forge.x), py(state.forge.y), 8, 0, Math.PI * 2);
  ctx.stroke();
  // The ship.
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(px(state.ship.x), py(state.ship.y), 4, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(px(state.ship.x), py(state.ship.y), 7, 0, Math.PI * 2);
  ctx.stroke();
}

function drawToasts(ctx, state) {
  ctx.textAlign = 'center';
  state.toasts.forEach((t, i) => {
    const a = t.age < 0.3 ? t.age / 0.3 : t.age > t.life - 0.5 ? Math.max(0, (t.life - t.age) / 0.5) : 1;
    ctx.globalAlpha = a;
    ctx.fillStyle = t.color;
    ctx.font = `700 22px ${FONT}`;
    ctx.fillText(t.text, VIEW.width / 2, 96 + i * 30);
  });
  ctx.globalAlpha = 1;
  ctx.textAlign = 'left';
}

function drawFlareBanner(ctx, state) {
  const h = state.hazards;
  if (h.phase === 'idle') return;
  const text = h.phase === 'warn' ? 'SOLAR FLARE INCOMING — CLEAR THE ZONE' : 'SOLAR FLARE ACTIVE — CLEAR THE ZONE';
  ctx.font = `700 16px ${FONT}`;
  const w = ctx.measureText(text).width + 36;
  const x = (VIEW.width - w) / 2;
  const y = 58;
  ctx.fillStyle = 'rgba(120, 53, 15, 0.9)';
  ctx.fillRect(x, y, w, 34);
  ctx.strokeStyle = PALETTE.flare;
  ctx.lineWidth = 2;
  ctx.strokeRect(x + 1, y + 1, w - 2, 32);
  ctx.fillStyle = '#fef3c7';
  ctx.textAlign = 'center';
  ctx.fillText(text, VIEW.width / 2, y + 22);
  ctx.textAlign = 'left';
}

function drawStats(ctx, state, y) {
  const lines = [
    `Ore refined: ${Math.floor(state.oreRefinedTotal)}`,
    `Credits: ${Math.floor(state.credits)}`,
    `Relics: ${state.relics.length} / 6${state.relics.length > 0 ? ` — ${state.relics.join(', ')}` : ''}`,
    `Sites charted: ${state.sitesCharted}`,
    `Time: ${fmtTime(state.playTime)}`,
  ];
  ctx.font = `400 17px ${FONT}`;
  ctx.textAlign = 'center';
  lines.forEach((line, i) => {
    ctx.fillStyle = i === 0 ? PALETTE.text : PALETTE.muted;
    ctx.fillText(line, VIEW.width / 2, y + i * 28);
  });
  ctx.textAlign = 'left';
}

function drawTitle(ctx, state, best) {
  ctx.fillStyle = 'rgba(5, 3, 16, 0.55)';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  ctx.textAlign = 'center';
  const grad = ctx.createLinearGradient(0, 150, 0, 260);
  grad.addColorStop(0, '#ffd166');
  grad.addColorStop(0.5, '#ff6b35');
  grad.addColorStop(1, '#ff4d2e');
  ctx.fillStyle = grad;
  ctx.font = `800 92px ${FONT}`;
  ctx.fillText('EMBER BELT', VIEW.width / 2, 240);
  ctx.fillStyle = PALETTE.text;
  ctx.font = `400 20px ${FONT}`;
  ctx.fillText('Chart the belt of a dying red star. Mine it. Salvage it. Bring it home.', VIEW.width / 2, 282);
  ctx.fillStyle = PALETTE.accent;
  ctx.font = `600 16px ${FONT}`;
  ctx.fillText('Click to launch', VIEW.width / 2, 340);
  ctx.fillStyle = PALETTE.muted;
  ctx.font = `400 15px ${FONT}`;
  const controls = [
    'WASD / arrows — thrust    ·    Mouse + hold click / Space — mining beam',
    'E / right click — scan pulse    ·    P — pause    ·    M — mute    ·    R — restart',
    'Refine ore at the Forge. Hit the quota to open the next sector. Clear sector 3 to win.',
  ];
  controls.forEach((line, i) => ctx.fillText(line, VIEW.width / 2, 400 + i * 26));
  if (best > 0) {
    ctx.fillStyle = '#4ade80';
    ctx.font = `600 15px ${FONT}`;
    ctx.fillText(`Best result: ${best} credits`, VIEW.width / 2, 500);
  }
  ctx.textAlign = 'left';
}

function drawEnd(ctx, state, victory) {
  ctx.fillStyle = 'rgba(5, 3, 16, 0.72)';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  ctx.textAlign = 'center';
  if (victory) {
    const grad = ctx.createLinearGradient(0, 150, 0, 250);
    grad.addColorStop(0, '#fde68a');
    grad.addColorStop(1, '#f59e0b');
    ctx.fillStyle = grad;
    ctx.font = `800 76px ${FONT}`;
    ctx.fillText('BELT MASTER', VIEW.width / 2, 230);
    ctx.fillStyle = PALETTE.text;
    ctx.font = `400 19px ${FONT}`;
    ctx.fillText('Every sector cleared. The belt is yours, cartographer.', VIEW.width / 2, 272);
  } else {
    ctx.fillStyle = PALETTE.bad;
    ctx.font = `800 76px ${FONT}`;
    ctx.fillText('SIGNAL LOST', VIEW.width / 2, 230);
    ctx.fillStyle = PALETTE.text;
    ctx.font = `400 19px ${FONT}`;
    ctx.fillText(state.overReason, VIEW.width / 2, 272);
  }
  drawStats(ctx, state, 320);
  ctx.fillStyle = PALETTE.accent;
  ctx.font = `600 16px ${FONT}`;
  ctx.fillText('Press R to fly again', VIEW.width / 2, 520);
  ctx.textAlign = 'left';
}

/** Paint the HUD and any full-screen overlay for `screen`. */
export function drawHud(ctx, state, screen, best, time) {
  if (screen === SCREEN_TITLE) {
    drawTitle(ctx, state, best);
    return;
  }
  drawTopBar(ctx, state);
  drawLog(ctx, state);
  drawMinimap(ctx, state);
  drawToasts(ctx, state);
  drawFlareBanner(ctx, state);
  if (screen === SCREEN_PAUSED) {
    ctx.fillStyle = 'rgba(5, 3, 16, 0.6)';
    ctx.fillRect(0, 0, VIEW.width, VIEW.height);
    ctx.fillStyle = PALETTE.text;
    ctx.font = `800 56px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.fillText('PAUSED', VIEW.width / 2, VIEW.height / 2);
    ctx.font = `400 17px ${FONT}`;
    ctx.fillStyle = PALETTE.muted;
    ctx.fillText('Press P to keep flying', VIEW.width / 2, VIEW.height / 2 + 36);
    ctx.textAlign = 'left';
  } else if (screen === SCREEN_OVER) {
    drawEnd(ctx, state, false);
  } else if (screen === SCREEN_VICTORY) {
    drawEnd(ctx, state, true);
  }
  void time;
}
