// Solar flares: every FLARE.everySeconds a warning banner appears, then a
// circular zone ignites for FLARE.activeSeconds in a random region of the
// sector. Being inside drains hull. The zone is drawn with animated warning
// stripes so it reads clearly in a screenshot.
import { FLARE, WORLD } from './config.js';

export function createHazards() {
  return {
    nextIn: FLARE.everySeconds,
    phase: 'idle', // 'idle' | 'warn' | 'active'
    timer: 0,
    zone: null, // {x, y, r} while warning or active
    warned: false,
  };
}

/**
 * Advance the flare clock one step. Returns 'warn' when a warning starts,
 * 'active' when the zone ignites, 'done' when it burns out, else null.
 */
export function stepHazards(h, dt, rng, audio) {
  if (h.phase === 'idle') {
    h.nextIn -= dt;
    if (h.nextIn <= 0) {
      h.phase = 'warn';
      h.timer = FLARE.warnSeconds;
      h.zone = {
        x: rng.range(300, WORLD.width - 300),
        y: rng.range(300, WORLD.height - 300),
        r: FLARE.radius,
      };
      if (audio) audio.alarm();
      return 'warn';
    }
    return null;
  }
  if (h.phase === 'warn') {
    h.timer -= dt;
    if (h.timer <= 0) {
      h.phase = 'active';
      h.timer = FLARE.activeSeconds;
      return 'active';
    }
    return null;
  }
  // active
  h.timer -= dt;
  if (h.timer <= 0) {
    h.phase = 'idle';
    h.zone = null;
    h.nextIn = FLARE.everySeconds;
    return 'done';
  }
  return null;
}

/** Force a flare zone at a fixed spot (used by the screenshot staging). */
export function forceFlare(h, x, y, phase = 'active') {
  h.phase = phase;
  h.zone = { x, y, r: FLARE.radius };
  h.timer = phase === 'warn' ? FLARE.warnSeconds : FLARE.activeSeconds;
  h.nextIn = FLARE.everySeconds;
}
