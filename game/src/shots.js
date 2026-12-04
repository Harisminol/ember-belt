// The screenshot scenes behind ?shot=1..4 (with &seed=N). Each one stages a
// real game state — a sector, a ship position, a score and log entries — and
// the renderer paints it, so every screenshot is a real render of the game's
// own code and the same seed always gives the same frame.
//
//   1 cover   — mid-play in sector 2: the ship mining a crystal near a teal
//               planet, full HUD, log with several entries, quota bar part full
//   2 title   — the title screen: big title, ship by the red Ember star
//   3 flare   — a solar flare zone active with the warning banner, the ship
//               escaping, log showing a relic find
//   4 victory — the victory screen with final ore / credits / relics / sites
import { QUOTAS } from './config.js';
import { addLog, addToast } from './world.js';
import { forceFlare } from './hazards.js';
import { SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE, SCREEN_VICTORY } from './render.js';

function setCover(state) {
  state.sector = 2;
  state.oreRefined = 260;
  state.oreRefinedTotal = 560;
  state.ore = 36;
  state.crystalOre = 12;
  state.credits = 480;
  state.fuel = 68;
  state.hull = 88;
  state.relics = ['Star Chart of the First Cartographers'];
  state.sitesCharted = 5;
  state.playTime = 318;

  // Find the teal planet and park a crystal beside it for the beam.
  const teal = state.planets.find((p) => p.palette.base === '#2fa8a0') || state.planets[0];
  teal.charted = true;
  if (state.planets[1]) state.planets[1].charted = true;
  const crystal = state.crystals[0];
  crystal.x = teal.x + 230;
  crystal.y = teal.y - 70;
  crystal.ore = 30;
  crystal.maxOre = 40;
  crystal.revealed = true;
  const ship = state.ship;
  ship.x = crystal.x - 170;
  ship.y = crystal.y + 55;
  ship.vx = 0;
  ship.vy = 0;
  ship.angle = Math.atan2(crystal.y - ship.y, crystal.x - ship.x);
  state.beam.active = true;
  state.beam.x = crystal.x;
  state.beam.y = crystal.y;
  state.beam.target = crystal;

  state.log.length = 0;
  addLog(state, 'Crystal mined · +38 crystal ore');
  addLog(state, 'Salvaged Derelict K-7A · RELIC: Star Chart of the First Cartographers');
  addLog(state, `Charted ${teal.name} · +25 ore`);
  addLog(state, 'Refined 60 ore · +30 cr');
  addLog(state, 'Mined asteroid · +12 ore');
  addLog(state, 'Scan pulse · 2 sites charted');
  addToast(state, '+12 ORE', '#ffd166');
  return { screen: SCREEN_PLAY, best: 480 };
}

function setTitle(state) {
  // Park the ship beside the red Ember star for the title backdrop.
  const ship = state.ship;
  ship.x = 3120;
  ship.y = 430;
  ship.vx = 0;
  ship.vy = 0;
  ship.angle = -Math.PI / 2;
  return { screen: SCREEN_TITLE, best: 480 };
}

function setFlare(state) {
  state.sector = 1;
  state.oreRefined = 120;
  state.oreRefinedTotal = 120;
  state.ore = 18;
  state.credits = 640;
  state.fuel = 52;
  state.hull = 64;
  state.relics = ['Void-Born Compass'];
  state.sitesCharted = 3;
  state.playTime = 214;
  if (state.planets[0]) state.planets[0].charted = true;

  const ship = state.ship;
  ship.x = 1500;
  ship.y = 900;
  ship.vx = 190;
  ship.vy = -120;
  ship.angle = Math.atan2(ship.vy, ship.vx);
  ship.thrusting = true;
  // The flare ignites just behind the fleeing ship.
  forceFlare(state.hazards, ship.x - 260, ship.y + 160, 'active');
  state.log.length = 0;
  addLog(state, 'WARNING — solar flare incoming');
  addLog(state, 'Salvaged Derelict K-7B · RELIC: Void-Born Compass');
  addLog(state, 'Charted Keth-3 Rustworld · +25 ore');
  addLog(state, 'Refined 84 ore · +42 cr');
  addLog(state, 'Fuel cache · +30 fuel');
  addToast(state, 'RELIC FOUND', '#c084fc');
  return { screen: SCREEN_PLAY, best: 640 };
}

function setVictory(state) {
  state.sector = 3;
  state.victory = true;
  state.oreRefined = QUOTAS[2];
  state.oreRefinedTotal = 1640;
  state.ore = 0;
  state.crystalOre = 0;
  state.credits = 1250;
  state.fuel = 41;
  state.hull = 57;
  state.relics = [
    'Star Chart of the First Cartographers',
    'Void-Born Compass',
    'Heart of the Hollow Sun',
  ];
  state.sitesCharted = 14;
  state.playTime = 742;
  // Park the ship in open space near a charted planet, so the end screen
  // sits over a clean stretch of belt instead of the Forge.
  const ship = state.ship;
  ship.x = 1750;
  ship.y = 700;
  ship.vx = 0;
  ship.vy = 0;
  ship.angle = -Math.PI / 4;
  let nearest = null;
  let nearestD = Infinity;
  for (const p of state.planets) {
    const d = Math.hypot(p.x - ship.x, p.y - ship.y);
    if (d < nearestD) {
      nearestD = d;
      nearest = p;
    }
  }
  if (nearest) nearest.charted = true;
  state.log.length = 0;
  addLog(state, 'BELT MASTER — every sector cleared.');
  addLog(state, 'Salvaged Derelict M-9A · RELIC: Heart of the Hollow Sun');
  addLog(state, 'Sector 3 quota met · 800 ore refined');
  addLog(state, 'Refined 120 ore · +60 cr');
  addLog(state, 'Charted Marrow Deep · +25 ore');
  return { screen: SCREEN_VICTORY, best: 1250 };
}

/**
 * Stage the named scene ('1'..'4', or cover/title/flare/victory) and return
 * the screen to draw over it and the best score to show.
 */
export function stageShot(name, state) {
  const key = String(name || '1').toLowerCase();
  if (key === '2' || key === 'title') return setTitle(state);
  if (key === '3' || key === 'flare') return setFlare(state);
  if (key === '4' || key === 'victory') return setVictory(state);
  if (key === 'over') return { screen: SCREEN_OVER, best: 0 };
  return setCover(state);
}
