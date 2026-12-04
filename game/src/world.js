// The sector: planets, the Forge, derelicts, mineable asteroids, crystal
// clusters and fuel caches, generated from a seed — plus the whole simulation
// step: thrust, mining, scanning, salvage, refining, flares, collisions and
// the sector quota that opens the next, deeper sector.
import {
  CACHE,
  FORGE,
  FUEL,
  HULL,
  MINE,
  PLANET_NAMES,
  PLANET_PALETTES,
  QUOTAS,
  RELIC_NAMES,
  SALVAGE,
  SCAN,
  SECTOR_COUNT,
  WORLD,
} from './config.js';
import { createShip, stepShip } from './ship.js';
import { createHazards, stepHazards } from './hazards.js';
import { createParticles, spawnExplosion, spawnSparks, spawnTrail, stepParticles } from './particles.js';

export const EVENT_OVER = 1;
export const EVENT_VICTORY = 2;

// The scan action flag (ACTION_SCAN from input.js) is passed in as `actions`;
export const ACTION_SCAN_FLAG = 4;

function dist(ax, ay, bx, by) {
  return Math.hypot(ax - bx, ay - by);
}

function farFromAll(x, y, placed, min) {
  for (const p of placed) {
    if (dist(x, y, p.x, p.y) < min + (p.r || 0)) return false;
  }
  return true;
}

function pickSpot(rng, placed, minDist, minForge, forge, tries = 60) {
  for (let i = 0; i < tries; i += 1) {
    const x = rng.range(220, WORLD.width - 220);
    const y = rng.range(220, WORLD.height - 220);
    if (dist(x, y, forge.x, forge.y) < minForge) continue;
    if (!farFromAll(x, y, placed, minDist)) continue;
    return { x, y };
  }
  return { x: rng.range(400, WORLD.width - 400), y: rng.range(400, WORLD.height - 400) };
}

/** Build one sector's bodies from the RNG. */
function generateSector(rng, sector) {
  const forge = { x: 620, y: 1180, r: 46 };
  const placed = [{ x: forge.x, y: forge.y, r: 220 }];

  const names = [...PLANET_NAMES];
  // Shuffle the names with the seeded RNG so sectors differ by seed.
  for (let i = names.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rng() * (i + 1));
    [names[i], names[j]] = [names[j], names[i]];
  }
  const planetCount = rng.int(4, 6);
  const planets = [];
  for (let i = 0; i < planetCount; i += 1) {
    const spot = pickSpot(rng, placed, 260, 420, forge);
    const palette = PLANET_PALETTES[i % PLANET_PALETTES.length];
    const r = rng.range(70, 150);
    const craters = [];
    const craterCount = rng.int(3, 7);
    for (let c = 0; c < craterCount; c += 1) {
      craters.push({ dx: rng.range(-0.6, 0.6) * r, dy: rng.range(-0.6, 0.6) * r, r: rng.range(0.08, 0.2) * r });
    }
    planets.push({
      x: spot.x,
      y: spot.y,
      r,
      name: names[i],
      palette,
      charted: false,
      craters,
      ringTilt: palette.ring ? rng.range(-0.5, 0.5) : 0,
    });
    placed.push({ x: spot.x, y: spot.y, r: r + 60 });
  }

  const asteroids = [];
  const rockCount = rng.int(10, 16);
  for (let i = 0; i < rockCount; i += 1) {
    const spot = pickSpot(rng, placed, 90, 180, forge);
    const r = rng.range(14, 30);
    const verts = [];
    const n = rng.int(7, 10);
    for (let v = 0; v < n; v += 1) verts.push(rng.range(0.75, 1.15));
    const ore = rng.int(MINE.rockOreMin, MINE.rockOreMax);
    asteroids.push({
      x: spot.x,
      y: spot.y,
      r,
      ore,
      maxOre: ore,
      crystal: false,
      revealed: true,
      rot: rng.angle(),
      spin: rng.range(-0.4, 0.4),
      verts,
    });
    placed.push({ x: spot.x, y: spot.y, r: r + 40 });
  }

  const crystals = [];
  const crystalCount = rng.int(3, 5);
  for (let i = 0; i < crystalCount; i += 1) {
    // Crystals hide in the deep zones, far from the Forge.
    let spot = pickSpot(rng, placed, 110, 900, forge);
    let guard = 0;
    while (dist(spot.x, spot.y, forge.x, forge.y) < 900 && guard < 40) {
      spot = pickSpot(rng, placed, 110, 900, forge);
      guard += 1;
    }
    const r = rng.range(16, 24);
    const verts = [];
    const n = rng.int(6, 8);
    for (let v = 0; v < n; v += 1) verts.push(rng.range(0.7, 1.2));
    const ore = rng.int(MINE.crystalOreMin, MINE.crystalOreMax);
    crystals.push({
      x: spot.x,
      y: spot.y,
      r,
      ore,
      maxOre: ore,
      crystal: true,
      revealed: false,
      rot: rng.angle(),
      spin: rng.range(-0.2, 0.2),
      verts,
    });
    placed.push({ x: spot.x, y: spot.y, r: r + 50 });
  }

  const derelicts = [];
  for (let i = 0; i < 2; i += 1) {
    const spot = pickSpot(rng, placed, 120, 500, forge);
    derelicts.push({
      x: spot.x,
      y: spot.y,
      r: 26,
      name: `Derelict ${sector === 1 ? 'K-7' : sector === 2 ? 'V-2' : 'M-9'}${i === 0 ? 'A' : 'B'}`,
      relic: RELIC_NAMES[(sector - 1) * 2 + i],
      salvaged: false,
      charted: false,
      dwell: 0,
      angle: rng.angle(),
    });
    placed.push({ x: spot.x, y: spot.y, r: 90 });
  }

  const caches = [];
  for (let i = 0; i < 2; i += 1) {
    const spot = pickSpot(rng, placed, 100, 350, forge);
    caches.push({ x: spot.x, y: spot.y, r: 18, taken: false });
    placed.push({ x: spot.x, y: spot.y, r: 60 });
  }

  return { forge, planets, asteroids, crystals, derelicts, caches };
}

export function createWorld(random, seed) {
  const sector = generateSector(random, 1);
  const state = {
    seed,
    sector: 1,
    time: 0,
    playTime: 0,
    ship: createShip(sector.forge.x + 140, sector.forge.y),
    forge: sector.forge,
    planets: sector.planets,
    asteroids: sector.asteroids,
    crystals: sector.crystals,
    derelicts: sector.derelicts,
    caches: sector.caches,
    fuel: FUEL.max,
    hull: HULL.max,
    ore: 0,
    crystalOre: 0,
    oreRefined: 0, // this sector
    oreRefinedTotal: 0,
    credits: 0,
    relics: [],
    sitesCharted: 0,
    mined: 0,
    log: [],
    toasts: [],
    scanCooldown: 0,
    beam: { active: false, x: 0, y: 0, target: null },
    hazards: createHazards(),
    particles: createParticles(),
    over: false,
    victory: false,
    overReason: '',
    docked: false,
    zapTimer: 0,
  };
  addLog(state, 'Launched from the Forge. Chart the belt, mine ore, refine it.');
  return state;
}

/** A fresh sector 1 (used for restart). Keeps the seed. */
export function resetWorld(state, random) {
  const fresh = createWorld(random, state.seed);
  Object.keys(state).forEach((k) => delete state[k]);
  Object.assign(state, fresh);
}

export function addLog(state, text) {
  state.log.unshift({ text, at: state.time });
  if (state.log.length > 12) state.log.length = 12;
}

export function addToast(state, text, color = '#eef1f5') {
  state.toasts.push({ text, color, age: 0, life: 2.4 });
  if (state.toasts.length > 3) state.toasts.shift();
}

export function quotaFor(sector) {
  return QUOTAS[sector - 1];
}

function nearestMineable(state, x, y, maxDist) {
  let best = null;
  let bestD = maxDist;
  const all = [...state.asteroids, ...state.crystals];
  for (const rock of all) {
    if (rock.ore <= 0) continue;
    const d = dist(x, y, rock.x, rock.y);
    if (d < bestD + rock.r) {
      bestD = d;
      best = rock;
    }
  }
  return best;
}

function damageShip(state, amount, audio, what) {
  if (state.ship.invuln > 0) return;
  state.hull = Math.max(0, state.hull - amount);
  state.ship.invuln = 1.2;
  if (audio) audio.thud();
  addLog(state, `${what} · hull −${amount}`);
  spawnSparks(state.particles, state.ship.x, state.ship.y, '#f87171', 14, 220);
  if (state.hull <= 0) {
    state.over = true;
    state.overReason = 'Hull breached — the skiff broke apart in the belt.';
    spawnExplosion(state.particles, state.ship.x, state.ship.y);
  }
}

function refineAtForge(state, audio) {
  const ore = Math.floor(state.ore);
  const crystal = Math.floor(state.crystalOre);
  if (ore <= 0 && crystal <= 0) return;
  const gained = Math.floor(ore / 2) + crystal * MINE.crystalCreditEach;
  state.oreRefined += ore + crystal;
  state.oreRefinedTotal += ore + crystal;
  state.credits += gained;
  state.ore = 0;
  state.crystalOre = 0;
  if (audio) audio.refine();
  addLog(state, `Refined ${ore + crystal} ore · +${gained} cr`);
  addToast(state, `+${gained} CREDITS`, '#4ade80');
}

function refuelAtForge(state) {
  if (state.fuel >= FUEL.max || state.credits <= 0) return;
  const missing = FUEL.max - state.fuel;
  const affordable = Math.floor(state.credits / FUEL.creditsPerFuel);
  const bought = Math.min(missing, affordable);
  if (bought <= 0) return;
  const cost = Math.ceil(bought * FUEL.creditsPerFuel);
  state.credits -= cost;
  state.fuel += bought;
  addLog(state, `Refuelled +${bought} fuel · −${cost} cr`);
}

function advanceSector(state, rng) {
  if (state.sector >= SECTOR_COUNT) {
    state.victory = true;
    return;
  }
  state.sector += 1;
  state.oreRefined = 0;
  const sector = generateSector(rng, state.sector);
  state.forge = sector.forge;
  state.planets = sector.planets;
  state.asteroids = sector.asteroids;
  state.crystals = sector.crystals;
  state.derelicts = sector.derelicts;
  state.caches = sector.caches;
  state.ship.x = sector.forge.x + 140;
  state.ship.y = sector.forge.y;
  state.ship.vx = 0;
  state.ship.vy = 0;
  state.hazards = createHazards();
  state.fuel = Math.min(FUEL.max, state.fuel + 20);
  addLog(state, `Sector ${state.sector} open — deeper belt, richer rock. Quota ${quotaFor(state.sector)} ore.`);
  addToast(state, `SECTOR ${state.sector}`, '#c084fc');
}

/**
 * Advance the simulation one fixed step. `input` is the live input object,
 * `actions` the one-shot flags taken this frame, `aim` the mouse position in
 * world coordinates. Returns EVENT_OVER / EVENT_VICTORY bits.
 */
export function stepWorld(state, input, actions, aim, audio, rng, dt) {
  if (state.over || state.victory) return state.victory ? EVENT_VICTORY : EVENT_OVER;
  state.time += dt;
  state.playTime += dt;
  if (state.scanCooldown > 0) state.scanCooldown -= dt;

  // --- thrust ---
  const thrust = input.thrust();
  const thrusting = (thrust.x !== 0 || thrust.y !== 0) && state.fuel > 0;
  stepShip(state.ship, thrusting ? thrust : { x: 0, y: 0 }, dt);
  if (thrusting) {
    state.fuel = Math.max(0, state.fuel - FUEL.thrustPerSecond * dt);
    if (audio) audio.thrust(true);
    state.ship.trailTimer -= dt;
    if (state.ship.trailTimer <= 0) {
      state.ship.trailTimer = 0.03;
      const back = state.ship.angle + Math.PI;
      spawnTrail(state.particles, state.ship.x + Math.cos(back) * 18, state.ship.y + Math.sin(back) * 18, '#ff9f1c');
    }
  } else if (audio) {
    audio.thrust(false);
  }

  // --- mining beam ---
  const beamHeld = input.beamHeld() && state.fuel > 0;
  state.beam.active = false;
  state.beam.target = null;
  if (beamHeld) {
    const ship = state.ship;
    const dx = aim.x - ship.x;
    const dy = aim.y - ship.y;
    const dAim = Math.hypot(dx, dy);
    const reach = Math.min(dAim, MINE.range);
    const bx = ship.x + (dAim > 0 ? (dx / dAim) * reach : 0);
    const by = ship.y + (dAim > 0 ? (dy / dAim) * reach : 0);
    state.beam.active = true;
    state.beam.x = bx;
    state.beam.y = by;
    state.fuel = Math.max(0, state.fuel - FUEL.beamPerSecond * dt);
    const rock = nearestMineable(state, bx, by, MINE.aimSnap);
    if (rock) {
      state.beam.target = rock;
      const drain = Math.min(rock.ore, MINE.orePerSecond * dt);
      rock.ore -= drain;
      state.zapTimer -= dt;
      if (state.zapTimer <= 0) {
        state.zapTimer = 0.14;
        if (audio) audio.zap();
        spawnSparks(state.particles, rock.x, rock.y, rock.crystal ? '#22d3ee' : '#ffd166', 4, 140);
      }
      if (rock.ore <= 0) {
        rock.ore = 0;
        const value = rock.maxOre;
        if (rock.crystal) {
          state.crystalOre += value;
          addLog(state, `Crystal mined · +${value} crystal ore`);
          addToast(state, `+${value} CRYSTAL ORE`, '#22d3ee');
        } else {
          state.ore += value;
          addLog(state, `Mined asteroid · +${value} ore`);
          addToast(state, `+${value} ORE`, '#ffd166');
        }
        state.mined += 1;
        if (audio) audio.chime();
        spawnSparks(state.particles, rock.x, rock.y, rock.crystal ? '#22d3ee' : '#ffd166', 18, 200);
      }
    }
  }

  // --- scan pulse ---
  if ((actions & ACTION_SCAN_FLAG) !== 0 && state.scanCooldown <= 0 && state.fuel >= FUEL.scanCost) {
    state.fuel -= FUEL.scanCost;
    state.scanCooldown = SCAN.cooldown;
    if (audio) audio.ping();
    const ship = state.ship;
    let found = 0;
    for (const p of state.planets) {
      if (!p.charted && dist(ship.x, ship.y, p.x, p.y) <= SCAN.radius + p.r) {
        p.charted = true;
        state.sitesCharted += 1;
        state.ore += SCAN.surveyOre;
        addLog(state, `Charted ${p.name} · +${SCAN.surveyOre} ore`);
        found += 1;
      }
    }
    for (const d of state.derelicts) {
      if (!d.charted && dist(ship.x, ship.y, d.x, d.y) <= SCAN.radius + d.r) {
        d.charted = true;
        state.sitesCharted += 1;
        addLog(state, `Charted ${d.name} · relic aboard`);
        found += 1;
      }
    }
    for (const c of state.crystals) {
      if (dist(ship.x, ship.y, c.x, c.y) <= SCAN.radius + c.r) {
        c.revealed = true;
        found += 1;
      }
    }
    if (found === 0) addLog(state, 'Scan pulse · nothing new in range');
    else addToast(state, `SCAN · ${found} SITE${found > 1 ? 'S' : ''} CHARTED`, '#7dd3fc');
  }

  // --- salvage derelicts ---
  for (const d of state.derelicts) {
    if (d.salvaged) continue;
    if (dist(state.ship.x, state.ship.y, d.x, d.y) <= SALVAGE.range) {
      d.dwell += dt;
      if (d.dwell >= SALVAGE.dwell) {
        d.salvaged = true;
        state.relics.push(d.relic);
        state.credits += SALVAGE.relicCredits;
        addLog(state, `Salvaged ${d.name} · RELIC: ${d.relic}`);
        addToast(state, 'RELIC FOUND', '#c084fc');
        if (audio) audio.relic();
        spawnSparks(state.particles, d.x, d.y, '#c084fc', 24, 220);
      }
    } else {
      d.dwell = 0;
    }
  }

  // --- fuel caches ---
  for (const c of state.caches) {
    if (c.taken) continue;
    if (dist(state.ship.x, state.ship.y, c.x, c.y) <= CACHE.range) {
      c.taken = true;
      state.fuel = Math.min(FUEL.max, state.fuel + FUEL.cacheRefill);
      addLog(state, `Fuel cache · +${FUEL.cacheRefill} fuel`);
      addToast(state, `+${FUEL.cacheRefill} FUEL`, '#4ade80');
      if (audio) audio.chime();
      spawnSparks(state.particles, c.x, c.y, '#4ade80', 16, 180);
    }
  }

  // --- Forge: refine + refuel ---
  const nearForge = dist(state.ship.x, state.ship.y, state.forge.x, state.forge.y) <= FORGE.range;
  if (nearForge) {
    if (!state.docked) {
      state.docked = true;
      refineAtForge(state, audio);
      refuelAtForge(state);
    }
    if (state.ore > 0 || state.crystalOre > 0) refineAtForge(state, audio);
  } else {
    state.docked = false;
  }

  // --- flares ---
  const flareEvent = stepHazards(state.hazards, dt, rng, audio);
  if (flareEvent === 'warn') {
    addLog(state, 'WARNING — solar flare incoming');
    addToast(state, 'SOLAR FLARE INCOMING', '#fbbf24');
  }
  if (state.hazards.phase === 'active' && state.hazards.zone) {
    const z = state.hazards.zone;
    if (dist(state.ship.x, state.ship.y, z.x, z.y) < z.r) {
      state.hull = Math.max(0, state.hull - HULL.flarePerSecond * dt);
      if (state.hull <= 0) {
        state.over = true;
        state.overReason = 'Caught in a solar flare — the skiff burned out.';
        spawnExplosion(state.particles, state.ship.x, state.ship.y);
      }
    }
  }

  // --- collisions ---
  const ship = state.ship;
  for (const p of state.planets) {
    const d = dist(ship.x, ship.y, p.x, p.y);
    const min = p.r + ship.radius;
    if (d < min && d > 0.01) {
      const nx = (ship.x - p.x) / d;
      const ny = (ship.y - p.y) / d;
      ship.x = p.x + nx * min;
      ship.y = p.y + ny * min;
      const into = ship.vx * nx + ship.vy * ny;
      if (into < 0) {
        ship.vx -= 2 * into * nx;
        ship.vy -= 2 * into * ny;
        ship.vx *= 0.5;
        ship.vy *= 0.5;
      }
      damageShip(state, HULL.planetBump, audio, `Bumped ${p.name}`);
    }
  }
  for (const rock of [...state.asteroids, ...state.crystals]) {
    if (rock.ore <= 0) continue;
    const d = dist(ship.x, ship.y, rock.x, rock.y);
    const min = rock.r + ship.radius;
    if (d < min && d > 0.01) {
      const nx = (ship.x - rock.x) / d;
      const ny = (ship.y - rock.y) / d;
      ship.x = rock.x + nx * min;
      ship.y = rock.y + ny * min;
      const into = ship.vx * nx + ship.vy * ny;
      if (into < 0) {
        ship.vx -= 2 * into * nx;
        ship.vy -= 2 * into * ny;
      }
      damageShip(state, HULL.asteroidHit, audio, 'Asteroid collision');
    }
  }
  // Soft push-out from the Forge and derelicts (no damage).
  for (const solid of [state.forge, ...state.derelicts]) {
    const d = dist(ship.x, ship.y, solid.x, solid.y);
    const min = solid.r + ship.radius;
    if (d < min && d > 0.01) {
      const nx = (ship.x - solid.x) / d;
      const ny = (ship.y - solid.y) / d;
      ship.x = solid.x + nx * min;
      ship.y = solid.y + ny * min;
    }
  }

  // --- stranded check ---
  if (!state.over && state.fuel <= 0 && !nearForge) {
    state.over = true;
    state.overReason = 'Out of fuel, adrift far from the Forge — signal lost.';
  }

  // --- quota / victory ---
  if (!state.over && !state.victory && state.oreRefined >= quotaFor(state.sector)) {
    if (state.sector >= SECTOR_COUNT) {
      state.victory = true;
      addLog(state, 'BELT MASTER — every sector cleared.');
    } else {
      addLog(state, `Sector ${state.sector} quota met · ${state.oreRefined} ore refined`);
      advanceSector(state, rng);
    }
  }

  // --- particles + toasts ---
  stepParticles(state.particles, dt);
  for (let i = state.toasts.length - 1; i >= 0; i -= 1) {
    state.toasts[i].age += dt;
    if (state.toasts[i].age >= state.toasts[i].life) state.toasts.splice(i, 1);
  }
  for (const rock of [...state.asteroids, ...state.crystals]) {
    rock.rot += rock.spin * dt;
  }

  if (state.victory) return EVENT_VICTORY;
  if (state.over) return EVENT_OVER;
  return 0;
}
