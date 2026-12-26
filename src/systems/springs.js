// One small spring for everything that wobbles. A thing keeps its own state: squash and tilt, and
// their speeds squashV and tiltV. For looks only: nothing in the game rules may read them.
export const CALM = !!globalThis.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
const MAX_PUSH = 25;

class Material {
  constructor(stiffness, damping) {
    this.stiffness = stiffness;
    this.slowing = (CALM ? 1.95 * Math.sqrt(stiffness) : damping) / 2; // calm: comes to rest without swinging
    this.pace = Math.sqrt(stiffness - this.slowing ** 2);
  }

  // The exact solution, so it wobbles the same at any frame rate. Worked out once per frame.
  prepare(dt) {
    const fade = Math.exp(-this.slowing * dt);
    const swing = fade * Math.cos(this.pace * dt);
    this.gain = (fade * Math.sin(this.pace * dt)) / this.pace;
    this.keep = swing + this.slowing * this.gain;
    this.keepV = swing - this.slowing * this.gain;
  }

  move(thing) {
    const { squash = 0, squashV = 0, tilt = 0, tiltV = 0 } = thing;
    if (!squash && !squashV && !tilt && !tiltV) return;
    if (Math.abs(squash) + Math.abs(tilt) < 0.002 && Math.abs(squashV) + Math.abs(tiltV) < 0.05) {
      thing.squash = thing.squashV = thing.tilt = thing.tiltV = 0;
      return;
    }
    const pull = this.stiffness * this.gain;
    thing.squash = squash * this.keep + squashV * this.gain;
    thing.squashV = squashV * this.keepV - squash * pull;
    thing.tilt = tilt * this.keep + tiltV * this.gain;
    thing.tiltV = tiltV * this.keepV - tilt * pull;
  }
}

export const JELLY = new Material(620, 13);
export const STIFF = new Material(2600, 34); // shells and shields
export const SCENERY = new Material(230, 9);

const cap = (v) => Math.max(-MAX_PUSH, Math.min(MAX_PUSH, v));

/** Pushes things away from x, y: the nearer, the harder. */
export function shudder(things, x, y, reach) {
  const far = reach * 1.6 + 40;
  const push = Math.min(24, 8 + reach * 0.12);
  for (const t of things) {
    const near = 1 - Math.hypot(t.x - x, t.y - y) / far;
    if (near <= 0) continue;
    t.squashV = cap((t.squashV || 0) + near * push);
    t.tiltV = cap((t.tiltV || 0) + near * push * (t.x < x ? -0.4 : 0.4));
  }
}

// The scenery sways in columns, spread over a wide window.
const COLUMN = 240;
const FIRST = -480;
export const createSway = () => Array.from({ length: 9 }, (_, i) => ({ x: FIRST + i * COLUMN, y: 270, squash: 0, squashV: 0, tilt: 0, tiltV: 0 }));

const here = { squash: 0, tilt: 0 };
/** The sway at screen position x. Always the same object: read it before asking again. */
export function swayAt(sway, x) {
  const at = Math.max(0, Math.min(sway.length - 1.001, (x - FIRST) / COLUMN));
  const i = Math.floor(at), k = at - i;
  here.squash = sway[i].squash * (1 - k) + sway[i + 1].squash * k;
  here.tilt = sway[i].tilt * (1 - k) + sway[i + 1].tilt * k;
  return here;
}
