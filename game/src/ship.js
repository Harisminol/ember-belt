// The salvage skiff: thrust with inertia and drift, a top speed, and a short
// grace period after any hit. The nose follows the direction of travel.
import { SHIP, WORLD } from './config.js';

export function createShip(x, y) {
  return {
    x,
    y,
    vx: 0,
    vy: 0,
    angle: -Math.PI / 2,
    radius: SHIP.radius,
    invuln: 0,
    thrusting: false,
    trailTimer: 0,
  };
}

/** Advance the ship one fixed step. `thrust` is a normalised {x, y} vector. */
export function stepShip(ship, thrust, dt) {
  const mag = Math.hypot(thrust.x, thrust.y);
  ship.thrusting = mag > 0;
  if (mag > 0) {
    ship.vx += thrust.x * SHIP.thrust * dt;
    ship.vy += thrust.y * SHIP.thrust * dt;
  }
  const drag = Math.max(0, 1 - SHIP.drag * dt);
  ship.vx *= drag;
  ship.vy *= drag;
  const speed = Math.hypot(ship.vx, ship.vy);
  if (speed > SHIP.maxSpeed) {
    ship.vx *= (SHIP.maxSpeed / speed);
    ship.vy *= (SHIP.maxSpeed / speed);
  }
  ship.x += ship.vx * dt;
  ship.y += ship.vy * dt;
  ship.x = Math.min(WORLD.width - ship.radius, Math.max(ship.radius, ship.x));
  ship.y = Math.min(WORLD.height - ship.radius, Math.max(ship.radius, ship.y));
  if (speed > 30) {
    const target = Math.atan2(ship.vy, ship.vx);
    let d = target - ship.angle;
    while (d > Math.PI) d -= Math.PI * 2;
    while (d < -Math.PI) d += Math.PI * 2;
    ship.angle += d * Math.min(1, 10 * dt);
  }
  if (ship.invuln > 0) ship.invuln -= dt;
}
