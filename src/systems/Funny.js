// Jokes. They only change what you see and hear, never the game itself.
import { GAME_W, GAME_H } from "../config.js";

const TAP_COOL = 5; // taps per second you can keep up without getting dizzy
const TAP_LIMIT = 8;
const DIZZY_REST = 60;
const SLEEPY = 14; // seconds without a tap
const BORED = 4;
const SNEEZE_IN = 9; // seconds after arriving in the snow

// Title characters: x, y and size.
export const GANG = {
  hero: [262, 316, 74],
  rex_cluck: [728, 322, 92],
  dj_mirror: [868, 222, 48],
  ptero: [604, 246, 30],
  clay_dodo: [612, 398, 32],
  santa_chicken: [846, 418, 34],
  disco_bot: [908, 340, 27],
  bandit: [452, 386, 27]
};

const LOOSE = ["speaker", "crt", "chip", "hat_party", "cartridge", "speaker", "hat_cake", "hat_top"];

const ONE_MORE = { 1: "SKILL ISSUE?", 2: "IT WAS LAG", 4: "TOUCH GRASS? NAH", 3: "JUST ONE MORE", 6: "OK, LAST ONE", 10: "REALLY THE LAST", 15: "ONE MORE AFTER", 20: "DRINK SOME WATER" };

const REVIEWS = [
  ["ABSOLUTE CINEMA", "a pigeon, both wings up"],
  ["I laughed. I cried. I laid an egg.", "The Daily Cluck"],
  ["It has corners. It has drama.", "a circle, bitterly"],
  ["The boss did all the stunts", "the boss's mum"],
  ["The worm was better in the book", "a worm"],
  ["My wife has left me. Ten out of ten.", "a rooster"],
  ["Needed more piano", "a piano"],
  ["I came for the seeds. I stayed for the seeds.", "Beak Weekly"],
  ["Bring tissues", "The Weeping Onion"]
];
let reviews = 0;
export const nextReview = () => REVIEWS[reviews++ % REVIEWS.length];

export function createFunny() {
  return {
    dizzy: 0, // each of these is seconds left
    sick: 0,
    hatHop: 0,
    yawn: 0,
    slip: 0,
    sneeze: Infinity,
    asleep: false,
    calm: false, // no wobbling
    scared: null, // the last enemy of its wave
    tortoise: null,
    loose: [], // things that fall off the floor when the world flips
    pokes: {}, // title character -> { left, count }
    quip: null // on the PLAY AGAIN button
  };
}

export class Funny {
  constructor(ctx) {
    this.ctx = ctx;
    this.idle = 0;
    this.runs = 0;
    this.stillness = window.matchMedia?.("(prefers-reduced-motion: reduce)");
    for (const type of ["pointerdown", "keydown"]) window.addEventListener(type, () => this.wake());
    this.reset();
  }

  get fun() {
    return this.ctx.state.funny;
  }

  reset() {
    Object.assign(this.fun, createFunny());
    this.heat = 0;
    this.rest = 0;
    this.flock = 0;
    this.world = 0;
    this.flipped = false;
    this.tortoiseAt = Math.random() < 0.07 ? 20 + Math.random() * 40 : Infinity;
  }

  wake() {
    this.idle = 0;
    if (!this.fun.asleep) return;
    this.fun.asleep = false;
    this.fun.hatHop = 1;
    this.ctx.sfx.eep();
  }

  onTap() {
    this.wake();
    if (++this.heat < TAP_LIMIT || this.rest > 0) return;
    this.rest = DIZZY_REST;
    this.spin(3.5);
  }

  spin(seconds) {
    this.fun.dizzy = seconds;
    this.ctx.game.count("dizzy");
    this.ctx.sfx.dizzy();
  }

  onGameOver() {
    this.fun.quip = this.ctx.state.run.learning ? null : ONE_MORE[++this.runs] || null;
  }

  /** Returns true when a title character was hit. */
  poke({ clientX, clientY }) {
    const scale = Math.min(window.innerWidth / GAME_W, window.innerHeight / GAME_H);
    const px = (clientX - window.innerWidth / 2) / scale + GAME_W / 2;
    const py = (clientY - window.innerHeight / 2) / scale + GAME_H / 2;
    const name = Object.keys(GANG).find((id) => Math.hypot(GANG[id][0] - px, GANG[id][1] - py) < GANG[id][2]);
    if (!name) return false;
    const count = (this.fun.pokes[name]?.count || 0) + 1;
    const fedUp = count % 3 === 0;
    this.fun.pokes[name] = { count, left: fedUp && name !== "hero" ? 3 : 0.6 };
    if (fedUp && name === "hero") this.spin(3);
    else this.ctx.sfx.complain(GANG[name][2], count, name === "hero");
    return true;
  }

  // Every frame in real time, also while paused.
  update(dt) {
    const { state: s, sfx } = this.ctx;
    const { fun } = this;
    fun.calm = !s.meta.data.shake || !!this.stillness?.matches;

    this.idle += dt;
    if (this.idle > SLEEPY && !fun.asleep && (s.phase === "TITLE" || s.ui.paused)) {
      fun.asleep = true;
      this.snoreIn = 0.5;
      this.ctx.game.count("nap");
    }
    if (fun.asleep && this.idle < 45 && (this.snoreIn -= dt) <= 0) {
      this.snoreIn = 3.2;
      sfx.snore();
    }
    if (s.ui.paused) return;

    this.heat = Math.max(0, this.heat - TAP_COOL * dt);
    this.rest -= dt;
    for (const key of ["dizzy", "sick", "hatHop", "yawn", "slip"]) fun[key] = Math.max(0, fun[key] - dt);
    for (const poke of Object.values(fun.pokes)) poke.left = Math.max(0, poke.left - dt);
    fun.loose = fun.loose.filter((k) => k.y > -90);
    for (const k of fun.loose) {
      k.vy -= 420 * dt;
      k.y += k.vy * dt;
      k.rot += k.spin * dt;
    }
    if (fun.tortoise !== null) fun.tortoise += dt;
    if (s.phase !== "PLAYING" || s.tutorial) return;

    this.watchFlip();
    this.watchFlock();
    this.watchBoss();
    this.watchSnow(dt);
    if (s.run.runTime > this.tortoiseAt && !s.encounter.boss) {
      this.tortoiseAt = Infinity;
      fun.tortoise = 0;
      sfx.tortoise();
      this.ctx.game.count("tortoise");
    }
  }

  // Whatever is not nailed down falls on the ceiling.
  watchFlip() {
    const { flipped } = this.ctx.state.feedback;
    if (flipped && !this.flipped) {
      this.fun.sick = 3;
      this.fun.hatHop = 1.4;
      this.fun.slip = 2.4;
      this.fun.loose = LOOSE.map((model, i) => ({
        model, x: 90 + i * 112 + Math.random() * 50, y: GAME_H + 60 + Math.random() * 260, vy: 0,
        rot: Math.random() * 6, spin: Math.random() * 6 - 3, size: 20 + Math.random() * 12
      }));
      this.ctx.sfx.queasy();
    }
    this.flipped = flipped;
  }

  // The last one left of a wave sometimes notices.
  watchFlock() {
    const { enemies } = this.ctx.state.entities;
    if (enemies.length !== this.flock) {
      const alone = enemies.length === 1 && this.flock > 1 && !enemies[0].isBloater;
      this.fun.scared = alone && Math.random() < 0.4 ? enemies[0] : null;
      if (this.fun.scared) this.ctx.sfx.eep();
    }
    this.flock = enemies.length;
  }

  watchBoss() {
    const { boss } = this.ctx.state.encounter;
    if (!boss || boss.dying || boss.trick || boss.x > boss.targetX) {
      this.yawned = boss && this.yawned;
      if (boss?.trick) this.idle = this.heat = this.fun.dizzy = this.fun.yawn = 0; // no jokes while you need your eyes
    } else if (this.idle > BORED && !this.yawned) {
      this.yawned = true;
      this.fun.yawn = 2.2;
      this.ctx.sfx.yawn();
    }
  }

  watchSnow(dt) {
    const { state: s, sfx, fx } = this.ctx;
    const { fun } = this;
    if (s.era.id !== this.world) {
      this.world = s.era.id;
      fun.sneeze = this.world === 2 ? SNEEZE_IN : Infinity;
    }
    const before = fun.sneeze;
    fun.sneeze -= dt;
    if (before > 1.2 && fun.sneeze <= 1.2) sfx.sniff();
    if (fun.sneeze > 0) return;
    fun.sneeze = Infinity;
    fun.hatHop = 1;
    sfx.sneeze();
    this.ctx.game.count("sneeze");
    fx.spawnParticles(s.player.x + 26, s.player.y, "#ffffff", 16, 320);
  }
}
