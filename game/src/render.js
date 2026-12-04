// Drawing only: the sector's state and the current screen in, pixels out.
// The 1280x720 logical viewport is scaled to fit the window by main.js; the
// camera pans across the 3600x2400 sector, following the ship.
import { FONT, PALETTE, VIEW, WORLD } from './config.js';
import { createRandom } from './random.js';
import { drawParticles } from './particles.js';
import { drawHud } from './hud.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_OVER = 'over';
export const SCREEN_VICTORY = 'victory';

const STAR_POS = { x: 3300, y: 260 };

function mod(n, m) {
  return ((n % m) + m) % m;
}

function buildStars() {
  const rng = createRandom(1337);
  const layers = [];
  for (let layer = 0; layer < 3; layer += 1) {
    const count = [90, 60, 36][layer];
    const stars = [];
    for (let i = 0; i < count; i += 1) {
      stars.push({
        x: rng.range(0, VIEW.width),
        y: rng.range(0, VIEW.height),
        r: rng.range(0.5, 1.2 + layer * 0.6),
        tw: rng.range(0, Math.PI * 2),
      });
    }
    layers.push({ factor: 0.25 + layer * 0.25, alpha: 0.45 + layer * 0.2, stars });
  }
  return layers;
}

const STAR_LAYERS = buildStars();

const NEBULAE = [
  { x: 700, y: 500, r: 520, color: PALETTE.nebulaPurple },
  { x: 2600, y: 1800, r: 640, color: PALETTE.nebulaEmber },
  { x: 1800, y: 300, r: 420, color: PALETTE.nebulaPurple },
  { x: 3200, y: 1400, r: 480, color: PALETTE.nebulaEmber },
];

/** Top-left of the viewport in world coordinates, clamped to the sector. */
export function computeCamera(state) {
  const ship = state.ship;
  const x = Math.min(Math.max(0, ship.x - VIEW.width / 2), WORLD.width - VIEW.width);
  const y = Math.min(Math.max(0, ship.y - VIEW.height / 2), WORLD.height - VIEW.height);
  return { x, y };
}

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');

  function drawBackground(cam, time) {
    const g = ctx.createLinearGradient(0, 0, 0, VIEW.height);
    g.addColorStop(0, PALETTE.backdrop);
    g.addColorStop(1, PALETTE.deep);
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, VIEW.width, VIEW.height);

    // Nebula blobs, slow parallax.
    for (const n of NEBULAE) {
      const x = n.x - cam.x * 0.4;
      const y = n.y - cam.y * 0.4;
      const rg = ctx.createRadialGradient(x, y, 0, x, y, n.r);
      rg.addColorStop(0, n.color);
      rg.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = rg;
      ctx.fillRect(x - n.r, y - n.r, n.r * 2, n.r * 2);
    }

    // Three parallax star layers, twinkling.
    for (const layer of STAR_LAYERS) {
      ctx.fillStyle = '#ffffff';
      for (const s of layer.stars) {
        const sx = mod(s.x - cam.x * layer.factor, VIEW.width);
        const sy = mod(s.y - cam.y * layer.factor, VIEW.height);
        ctx.globalAlpha = layer.alpha * (0.7 + 0.3 * Math.sin(time * 1.7 + s.tw));
        ctx.beginPath();
        ctx.arc(sx, sy, s.r, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.globalAlpha = 1;

    // The dying red star Ember, glowing at the sector's edge.
    const sx = STAR_POS.x - cam.x;
    const sy = STAR_POS.y - cam.y;
    const glow = ctx.createRadialGradient(sx, sy, 0, sx, sy, 320);
    glow.addColorStop(0, 'rgba(255, 77, 46, 0.55)');
    glow.addColorStop(0.35, 'rgba(255, 120, 60, 0.22)');
    glow.addColorStop(1, 'rgba(255, 77, 46, 0)');
    ctx.fillStyle = glow;
    ctx.fillRect(sx - 320, sy - 320, 640, 640);
    const core = ctx.createRadialGradient(sx, sy, 0, sx, sy, 90);
    core.addColorStop(0, PALETTE.starCore);
    core.addColorStop(0.45, PALETTE.star);
    core.addColorStop(1, 'rgba(255, 77, 46, 0)');
    ctx.fillStyle = core;
    ctx.beginPath();
    ctx.arc(sx, sy, 90, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#fff7d6';
    ctx.font = `600 15px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.fillText('EMBER', sx, sy + 118);
  }

  function drawRock(ctx2, rock, cam, time) {
    const x = rock.x - cam.x;
    const y = rock.y - cam.y;
    const depleted = rock.ore <= 0;
    ctx2.save();
    ctx2.translate(x, y);
    ctx2.rotate(rock.rot);
    if (rock.crystal) {
      const glow = ctx2.createRadialGradient(0, 0, 0, 0, 0, rock.r * 2.2);
      const pulse = 0.3 + 0.15 * Math.sin(time * 3 + rock.x);
      glow.addColorStop(0, `rgba(34, 211, 238, ${pulse})`);
      glow.addColorStop(1, 'rgba(34, 211, 238, 0)');
      ctx2.fillStyle = glow;
      ctx2.fillRect(-rock.r * 2.2, -rock.r * 2.2, rock.r * 4.4, rock.r * 4.4);
    }
    ctx2.beginPath();
    const n = rock.verts.length;
    for (let i = 0; i < n; i += 1) {
      const a = (i / n) * Math.PI * 2;
      const r = rock.r * rock.verts[i];
      if (i === 0) ctx2.moveTo(Math.cos(a) * r, Math.sin(a) * r);
      else ctx2.lineTo(Math.cos(a) * r, Math.sin(a) * r);
    }
    ctx2.closePath();
    if (rock.crystal) {
      ctx2.fillStyle = depleted ? 'rgba(23, 94, 106, 0.8)' : '#0e7490';
      ctx2.fill();
      ctx2.strokeStyle = '#22d3ee';
      ctx2.lineWidth = 2;
      ctx2.stroke();
      if (!depleted) {
        ctx2.fillStyle = '#a5f3fc';
        ctx2.beginPath();
        ctx2.moveTo(0, -rock.r * 0.7);
        ctx2.lineTo(rock.r * 0.35, 0);
        ctx2.lineTo(0, rock.r * 0.7);
        ctx2.lineTo(-rock.r * 0.35, 0);
        ctx2.closePath();
        ctx2.fill();
      }
    } else {
      ctx2.fillStyle = depleted ? 'rgba(61, 52, 44, 0.85)' : PALETTE.rock;
      ctx2.fill();
      ctx2.strokeStyle = PALETTE.rockDark;
      ctx2.lineWidth = 2;
      ctx2.stroke();
      ctx2.fillStyle = 'rgba(0,0,0,0.25)';
      ctx2.beginPath();
      ctx2.arc(-rock.r * 0.25, -rock.r * 0.2, rock.r * 0.28, 0, Math.PI * 2);
      ctx2.fill();
    }
    ctx2.restore();
    if (!depleted && rock.crystal) {
      ctx2.fillStyle = '#cffafe';
      ctx2.font = `600 11px ${FONT}`;
      ctx2.textAlign = 'center';
      ctx2.fillText(`${Math.ceil(rock.ore)}`, x, y + rock.r + 14);
    }
  }

  function drawPlanet(ctx2, p, cam) {
    const x = p.x - cam.x;
    const y = p.y - cam.y;
    const pal = p.palette;
    const g = ctx2.createRadialGradient(x - p.r * 0.35, y - p.r * 0.4, p.r * 0.1, x, y, p.r);
    g.addColorStop(0, pal.light);
    g.addColorStop(0.55, pal.base);
    g.addColorStop(1, pal.dark);
    ctx2.fillStyle = g;
    ctx2.beginPath();
    ctx2.arc(x, y, p.r, 0, Math.PI * 2);
    ctx2.fill();
    // Craters.
    ctx2.fillStyle = 'rgba(0,0,0,0.22)';
    for (const c of p.craters) {
      ctx2.beginPath();
      ctx2.arc(x + c.dx, y + c.dy, c.r, 0, Math.PI * 2);
      ctx2.fill();
    }
    // Ring, if the palette has one.
    if (pal.ring) {
      ctx2.save();
      ctx2.translate(x, y);
      ctx2.rotate(p.ringTilt);
      ctx2.strokeStyle = 'rgba(238, 241, 245, 0.45)';
      ctx2.lineWidth = 5;
      ctx2.beginPath();
      ctx2.ellipse(0, 0, p.r * 1.55, p.r * 0.32, 0, 0, Math.PI * 2);
      ctx2.stroke();
      ctx2.restore();
    }
    ctx2.strokeStyle = 'rgba(0,0,0,0.35)';
    ctx2.lineWidth = 2;
    ctx2.beginPath();
    ctx2.arc(x, y, p.r, 0, Math.PI * 2);
    ctx2.stroke();
    // Name label: charted planets are named, uncharted ones are a mystery.
    ctx2.font = `600 13px ${FONT}`;
    ctx2.textAlign = 'center';
    if (p.charted) {
      ctx2.fillStyle = '#eef1f5';
      ctx2.fillText(p.name, x, y - p.r - 10);
    } else {
      ctx2.fillStyle = PALETTE.accent;
      ctx2.fillText('?  uncharted', x, y - p.r - 10);
    }
  }

  function drawForge(ctx2, forge, cam, time) {
    const x = forge.x - cam.x;
    const y = forge.y - cam.y;
    // Docking radius, dashed.
    ctx2.save();
    ctx2.setLineDash([8, 8]);
    ctx2.strokeStyle = 'rgba(245, 158, 11, 0.4)';
    ctx2.lineWidth = 1.5;
    ctx2.beginPath();
    ctx2.arc(x, y, 135, 0, Math.PI * 2);
    ctx2.stroke();
    ctx2.restore();
    // Station body: hexagon platform + slow ring.
    ctx2.save();
    ctx2.translate(x, y);
    ctx2.rotate(time * 0.15);
    ctx2.strokeStyle = PALETTE.forge;
    ctx2.lineWidth = 3;
    ctx2.beginPath();
    for (let i = 0; i < 6; i += 1) {
      const a = (i / 6) * Math.PI * 2;
      if (i === 0) ctx2.moveTo(Math.cos(a) * 58, Math.sin(a) * 58);
      else ctx2.lineTo(Math.cos(a) * 58, Math.sin(a) * 58);
    }
    ctx2.closePath();
    ctx2.stroke();
    ctx2.restore();
    ctx2.fillStyle = '#1e293b';
    ctx2.beginPath();
    ctx2.arc(x, y, 40, 0, Math.PI * 2);
    ctx2.fill();
    ctx2.strokeStyle = PALETTE.forge;
    ctx2.lineWidth = 3;
    ctx2.stroke();
    ctx2.fillStyle = PALETTE.forge;
    ctx2.beginPath();
    ctx2.arc(x, y, 12, 0, Math.PI * 2);
    ctx2.fill();
    ctx2.fillStyle = '#0f172a';
    ctx2.font = `700 12px ${FONT}`;
    ctx2.textAlign = 'center';
    ctx2.fillText('FORGE', x, y + 4);
    ctx2.fillStyle = '#eef1f5';
    ctx2.font = `600 13px ${FONT}`;
    ctx2.fillText('THE FORGE — refine + refuel', x, y - 72);
  }

  function drawDerelict(ctx2, d, cam) {
    const x = d.x - cam.x;
    const y = d.y - cam.y;
    ctx2.save();
    ctx2.translate(x, y);
    ctx2.rotate(d.angle);
    ctx2.globalAlpha = d.salvaged ? 0.45 : 1;
    ctx2.fillStyle = PALETTE.derelict;
    ctx2.beginPath();
    ctx2.moveTo(-30, -8);
    ctx2.lineTo(-6, -8);
    ctx2.lineTo(-6, 8);
    ctx2.lineTo(-30, 8);
    ctx2.closePath();
    ctx2.fill();
    ctx2.beginPath();
    ctx2.moveTo(6, -8);
    ctx2.lineTo(30, -8);
    ctx2.lineTo(30, 8);
    ctx2.lineTo(6, 8);
    ctx2.closePath();
    ctx2.fill();
    ctx2.fillStyle = '#475569';
    ctx2.fillRect(-4, -3, 8, 6);
    ctx2.restore();
    ctx2.globalAlpha = 1;
    ctx2.font = `600 12px ${FONT}`;
    ctx2.textAlign = 'center';
    if (d.salvaged) {
      ctx2.fillStyle = PALETTE.muted;
      ctx2.fillText(`${d.name} — salvaged`, x, y - 38);
    } else if (d.charted) {
      ctx2.fillStyle = PALETTE.accent;
      ctx2.fillText(`${d.name} · relic aboard`, x, y - 38);
    } else {
      ctx2.fillStyle = PALETTE.accent;
      ctx2.fillText('?  derelict', x, y - 38);
    }
  }

  function drawCache(ctx2, c, cam, time) {
    if (c.taken) return;
    const x = c.x - cam.x;
    const y = c.y - cam.y;
    const pulse = 0.5 + 0.3 * Math.sin(time * 4 + c.x);
    const glow = ctx2.createRadialGradient(x, y, 0, x, y, 44);
    glow.addColorStop(0, `rgba(74, 222, 128, ${pulse})`);
    glow.addColorStop(1, 'rgba(74, 222, 128, 0)');
    ctx2.fillStyle = glow;
    ctx2.fillRect(x - 44, y - 44, 88, 88);
    ctx2.fillStyle = '#166534';
    ctx2.beginPath();
    ctx2.arc(x, y, c.r, 0, Math.PI * 2);
    ctx2.fill();
    ctx2.strokeStyle = '#4ade80';
    ctx2.lineWidth = 2;
    ctx2.stroke();
    ctx2.fillStyle = '#bbf7d0';
    ctx2.font = `700 13px ${FONT}`;
    ctx2.textAlign = 'center';
    ctx2.fillText('FUEL', x, y + 4);
  }

  function drawShip(ctx2, ship, cam, time) {
    const x = ship.x - cam.x;
    const y = ship.y - cam.y;
    const blink = ship.invuln > 0 && Math.floor(time * 12) % 2 === 0;
    ctx2.save();
    ctx2.translate(x, y);
    ctx2.rotate(ship.angle);
    ctx2.globalAlpha = blink ? 0.35 : 1;
    // Engine flame.
    if (ship.thrusting) {
      const flick = 14 + Math.random() * 10;
      const fg = ctx2.createLinearGradient(-14, 0, -14 - flick, 0);
      fg.addColorStop(0, 'rgba(255, 159, 28, 0.95)');
      fg.addColorStop(1, 'rgba(255, 77, 46, 0)');
      ctx2.fillStyle = fg;
      ctx2.beginPath();
      ctx2.moveTo(-14, -6);
      ctx2.lineTo(-14 - flick, 0);
      ctx2.lineTo(-14, 6);
      ctx2.closePath();
      ctx2.fill();
    }
    // Angular skiff hull.
    ctx2.fillStyle = PALETTE.ship;
    ctx2.beginPath();
    ctx2.moveTo(22, 0);
    ctx2.lineTo(-10, -13);
    ctx2.lineTo(-16, -6);
    ctx2.lineTo(-16, 6);
    ctx2.lineTo(-10, 13);
    ctx2.closePath();
    ctx2.fill();
    ctx2.fillStyle = PALETTE.shipTrim;
    ctx2.beginPath();
    ctx2.moveTo(22, 0);
    ctx2.lineTo(2, -5);
    ctx2.lineTo(2, 5);
    ctx2.closePath();
    ctx2.fill();
    // Cockpit.
    ctx2.fillStyle = '#38bdf8';
    ctx2.beginPath();
    ctx2.arc(6, 0, 4.5, 0, Math.PI * 2);
    ctx2.fill();
    ctx2.restore();
    ctx2.globalAlpha = 1;
  }

  function drawBeam(ctx2, state, cam) {
    const beam = state.beam;
    if (!beam.active) return;
    const sx = state.ship.x - cam.x;
    const sy = state.ship.y - cam.y;
    const bx = beam.x - cam.x;
    const by = beam.y - cam.y;
    ctx2.save();
    ctx2.strokeStyle = 'rgba(125, 211, 252, 0.35)';
    ctx2.lineWidth = 8;
    ctx2.beginPath();
    ctx2.moveTo(sx, sy);
    ctx2.lineTo(bx, by);
    ctx2.stroke();
    ctx2.strokeStyle = PALETTE.beamCore;
    ctx2.lineWidth = 2.5;
    ctx2.beginPath();
    ctx2.moveTo(sx, sy);
    ctx2.lineTo(bx, by);
    ctx2.stroke();
    if (beam.target) {
      const glow = ctx2.createRadialGradient(bx, by, 0, bx, by, 26);
      glow.addColorStop(0, 'rgba(224, 242, 254, 0.9)');
      glow.addColorStop(1, 'rgba(125, 211, 252, 0)');
      ctx2.fillStyle = glow;
      ctx2.beginPath();
      ctx2.arc(bx, by, 26, 0, Math.PI * 2);
      ctx2.fill();
    }
    ctx2.restore();
  }

  function drawFlareZone(ctx2, state, cam, time) {
    const h = state.hazards;
    if (!h.zone) return;
    const x = h.zone.x - cam.x;
    const y = h.zone.y - cam.y;
    const r = h.zone.r;
    ctx2.save();
    ctx2.beginPath();
    ctx2.arc(x, y, r, 0, Math.PI * 2);
    ctx2.fillStyle = PALETTE.flareZone;
    ctx2.fill();
    ctx2.clip();
    // Animated warning stripes.
    ctx2.strokeStyle = 'rgba(251, 191, 36, 0.28)';
    ctx2.lineWidth = 14;
    const off = (time * 40) % 48;
    for (let i = -r * 2; i < r * 2; i += 48) {
      ctx2.beginPath();
      ctx2.moveTo(x - r + i + off, y - r);
      ctx2.lineTo(x - r + i + off + r, y + r);
      ctx2.stroke();
    }
    ctx2.restore();
    ctx2.save();
    ctx2.setLineDash([14, 10]);
    ctx2.lineDashOffset = -time * 30;
    ctx2.strokeStyle = h.phase === 'warn' ? 'rgba(251, 191, 36, 0.6)' : PALETTE.flare;
    ctx2.lineWidth = 3;
    ctx2.beginPath();
    ctx2.arc(x, y, r, 0, Math.PI * 2);
    ctx2.stroke();
    ctx2.restore();
    ctx2.fillStyle = h.phase === 'warn' ? 'rgba(251, 191, 36, 0.9)' : PALETTE.flare;
    ctx2.font = `700 15px ${FONT}`;
    ctx2.textAlign = 'center';
    ctx2.fillText(h.phase === 'warn' ? 'FLARE WARNING' : 'SOLAR FLARE', x, y - r - 12);
  }

  function drawWorld(ctx2, state, cam, time) {
    drawBackground(cam, time);
    drawFlareZone(ctx2, state, cam, time);
    for (const p of state.planets) drawPlanet(ctx2, p, cam);
    drawForge(ctx2, state.forge, cam, time);
    for (const d of state.derelicts) drawDerelict(ctx2, d, cam);
    for (const c of state.caches) drawCache(ctx2, c, cam, time);
    for (const rock of state.asteroids) drawRock(ctx2, rock, cam, time);
    for (const rock of state.crystals) drawRock(ctx2, rock, cam, time);
    drawBeam(ctx2, state, cam);
    drawShip(ctx2, state.ship, cam, time);
    drawParticles(ctx2, state.particles, cam);
  }

  return {
    /** Paint the world and the HUD for `screen`. `time` is the running clock (seconds). */
    draw(state, screen, best, time) {
      const cam = computeCamera(state);
      drawWorld(ctx, state, cam, time);
      drawHud(ctx, state, screen, best, time);
    },
  };
}
