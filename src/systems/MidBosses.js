// The bosses halfway through a world. A run never meets the same one twice.
//   gunship  hovers; each gun left aims at you in turn
//   mother   her eggs circle her and stop your shots; hatch them first
//   coat     three hens in a trench coat; knock two out and it gets shorter
//   pogo     bounces from floor to ceiling, every landing sends spikes along the ground
//   telly    another channel, another attack
import { GAME_W, GAME_H, TOP_BOUND, BOTTOM_BOUND, random } from "../config.js";
import { lob, spawnMinion } from "./Specials.js";

const inside = (y, margin) => Math.max(TOP_BOUND + margin, Math.min(BOTTOM_BOUND - margin, y));
const say = ({ fx }, text, color = "#ffffff", size = 34) => fx.spawnPopup(GAME_W / 2 - 60, 120, text, color, size);
const gold = (x, y, speed) => ({ x, y, vx: -speed, vy: 0, r: 10.5, isParryOrb: true });

// Spikes at the player, turned by each of `spreads`.
function aim({ combat, state: { player: p } }, x, y, speed, spreads, look = {}) {
  const at = Math.atan2(p.y - y, p.x - x);
  for (const turn of spreads) combat.addEnemyBullet({ x, y, vx: Math.cos(at + turn) * speed, vy: Math.sin(at + turn) * speed, r: 8, ...look });
}

const EGGS = 4, EGG_ORBIT = 116;
const ALIBIS = ["HELLO, FELLOW ADULTS", "I DO TAXES", "MY BACK HURTS", "NICE WEATHER, YES?"];
const POGO_LOW = BOTTOM_BOUND - 62, POGO_HIGH = TOP_BOUND + 66;

const CHANNELS = [
  ["WEATHER: SPIKY", "#8fe0ff", (ctx, boss, speed, n) => {
    for (const reach of n % 2 ? [0.6, 1, 1.4] : [0.8, 1.2]) lob(ctx, boss.x - 40, boss.y - 60, reach);
    return 0.8;
  }],
  ["BREAKING NEWS", "#ff5c77", (ctx, boss, speed, n) => {
    const gap = GAME_H / 2 + Math.sin(n * 1.7) * 120;
    for (let y = TOP_BOUND + 16; y < BOTTOM_BOUND; y += 58) if (Math.abs(y - gap) > 84) ctx.combat.addEnemyBullet({ x: boss.x - 60, y, vx: -speed * 0.9, vy: 0, r: 8 });
    if (n % 2) ctx.combat.addEnemyBullet(gold(boss.x - 60, gap, speed * 0.9));
    return 1.3;
  }],
  ["SPORTS!", "#7dff6a", (ctx, boss, speed, n) => {
    for (const vy of n % 2 ? [-190, 190] : [-60]) ctx.combat.addEnemyBullet({ x: boss.x - 60, y: boss.y, vx: -speed * 0.9, vy, r: 11, bouncesLeft: 3, isRicochet: true });
    return 0.85;
  }],
  ["COOKING WITH EGGS", "#ffd23f", (ctx, boss, speed, n) => {
    aim(ctx, boss.x - 60, boss.y, speed, n % 2 ? [-0.26, 0, 0.26] : [-0.13, 0.13], { r: 11, model: "egg" });
    return 1;
  }]
];

export const MIDS = {
  gunship: {
    name: "THE GUNSHIP",
    r: 74,
    wings: (r) => [[-58, -r - 8], [50, -r - 14], [-58, r + 8], [50, r + 14]].map(([dx, dy]) => ({ dx, dy })),
    // No guns left: it spits everything it has.
    attack(ctx, boss, speed, n) {
      const guns = boss.wings.filter((w) => !w.destroyed);
      const gun = guns[n % Math.max(1, guns.length)];
      const x = boss.x + (gun ? gun.dx - 34 : -70), y = boss.y + (gun ? gun.dy : 0);
      const golden = n % 5 === 3;
      if (!gun) aim(ctx, x, y, speed * (golden ? 0.85 : 1), [-0.24, 0.24]);
      aim(ctx, x, y, speed * (golden ? 0.85 : 1), [0], golden ? { r: 10.5, isParryOrb: true } : {});
      return gun ? 0.62 : 0.85;
    }
  },

  mother: {
    name: "MOTHER CLUCK",
    r: 62,
    wings: () => Array.from({ length: EGGS }, () => ({ dx: 0, dy: 0, model: "egg", out: "chick", hp: 0.55 })),
    move(boss, dt) {
      boss.sway = (boss.sway || 0) + dt * 0.8;
      boss.y = GAME_H / 2 + Math.sin(boss.sway) * 60;
      boss.turn = (boss.turn || 0) + dt * (boss.phaseBroken ? 2 : 1.4);
      boss.wings.forEach((egg, i) => {
        const a = boss.turn + (i / EGGS) * Math.PI * 2;
        Object.assign(egg, { dx: Math.cos(a) * EGG_ORBIT, dy: Math.sin(a) * EGG_ORBIT });
      });
    },
    onWing(ctx, boss) {
      const left = boss.wings.filter((w) => !w.destroyed).length;
      ctx.sfx.squeak();
      say(ctx, left ? "HI, MUM!" : "THEY GROW UP SO FAST", "#ffd84a", left ? 34 : 44);
    },
    attack(ctx, boss, speed, n) {
      if (boss.patternIndex % 2 === 0) {
        aim(ctx, boss.x - 50, boss.y, speed, n % 2 ? [-0.2, 0.2] : [0], n % 4 === 2 ? { r: 10.5, isParryOrb: true } : {});
        return 0.75;
      }
      if (n % 2 === 0) {
        spawnMinion(ctx, { archetype: "chick", stage: "SWOOP", x: boss.x - 40, y: inside(ctx.state.player.y, 40), hp: 1, r: 17, waveAmp: 34, waveFreq: 3, exitVx: -240 });
        ctx.sfx.squeak();
      } else {
        for (const reach of [0.75, 1.2]) lob(ctx, boss.x - 40, boss.y - 60, reach, { r: 12, model: "egg" });
      }
      return 0.8;
    }
  },

  coat: {
    name: "TOTALLY ONE PERSON",
    r: 60,
    wings: () => [-88, 88].map((dy) => ({ dx: 4, dy, hidden: true, out: "coat_hen", hp: 1 })),
    // How much of the coat is still filled.
    tall: (boss) => 1 - boss.wings.filter((w) => w.destroyed).length * 0.24,
    move(boss, dt) {
      const left = boss.wings.filter((w) => !w.destroyed).length;
      boss.sway = (boss.sway || 0) + dt * (1.7 - left * 0.4);
      boss.reach = (boss.reach || 0) + (130 - left * 38 - (boss.reach || 0)) * Math.min(1, dt * 3);
      boss.y = GAME_H / 2 + Math.sin(boss.sway) * boss.reach;
    },
    onWing(ctx, boss) {
      ctx.sfx.gasp();
      say(ctx, boss.wings.some((w) => !w.destroyed) ? "THAT WAS MY… HAT" : "STILL ONE PERSON!", "#ffe0a8", 44);
    },
    attack(ctx, boss, speed, n) {
      if (n === 0) {
        say(ctx, ALIBIS[boss.patternIndex % ALIBIS.length], "#ffe0a8");
        ctx.sfx.mumble();
      } else if (n === 2 && boss.patternIndex < 2) {
        ctx.fx.spawnPopup(ctx.state.player.x + 110, ctx.state.player.y, boss.patternIndex ? "KINDA SUS" : "X   DOUBT", "#8fe8ff", 34);
      }
      const hens = boss.wings.filter((w) => !w.destroyed);
      if (boss.patternIndex % 2 === 0) {
        // Every hen left throws something at her own height.
        for (const dy of [0, ...hens.map((w) => w.dy)]) {
          const golden = dy === 0 && n % 3 === 2;
          ctx.combat.addEnemyBullet(golden ? gold(boss.x - 60, boss.y, speed) : { x: boss.x - 60, y: boss.y + dy, vx: -speed, vy: 0, r: 8 });
        }
        return 0.7;
      }
      aim(ctx, boss.x - 60, boss.y - 30, speed, n % 2 ? [-0.3, 0, 0.3] : [-0.15, 0.15]);
      return 0.9;
    }
  },

  pogo: {
    name: "POGO PETE",
    r: 56,
    move(boss, dt, ctx) {
      const high = POGO_LOW - POGO_HIGH;
      boss.hop ??= 1 - Math.asin((POGO_LOW - boss.y) / high) / Math.PI; // starts by falling from where he came in
      boss.hop += dt * (boss.phaseBroken ? 0.82 : 0.66);
      boss.y = POGO_LOW - Math.abs(Math.sin(boss.hop * Math.PI)) * high;
      const landing = Math.floor(boss.hop);
      if (landing === (boss.landings || 0)) return;
      boss.landings = landing;
      boss.squash = 1.3;
      ctx.sfx.boing();
      ctx.fx.triggerShake(0.2, 7);
      ctx.fx.spawnRing(boss.x + 30, BOTTOM_BOUND, 10, 130, "#8ff0c8", 0.35);
      if (boss.beat === "SHOWTIME") return;
      const speed = 235 * boss.pace;
      for (const [k, dy] of [[1, 6], [0.86, 34], ...(boss.phaseBroken ? [[0.72, 62]] : [])]) {
        ctx.combat.addEnemyBullet({ x: boss.x - 50, y: BOTTOM_BOUND - dy, vx: -speed * k, vy: 0, r: 8.5 });
      }
    },
    attack(ctx, boss, speed, n) {
      if (n % 4 === 3) ctx.combat.addEnemyBullet(gold(boss.x - 50, boss.y, speed * 0.85));
      else aim(ctx, boss.x - 50, boss.y, speed, boss.patternIndex % 2 && n % 2 ? [-0.18, 0.18] : [0]);
      return boss.patternIndex % 2 ? 0.95 : 0.75;
    }
  },

  telly: {
    name: "THE TELLY",
    r: 66,
    attack(ctx, boss, speed, n) {
      const [name, color, show] = CHANNELS[boss.patternIndex % CHANNELS.length];
      if (n === 0) {
        ctx.sfx.zapChannel();
        say(ctx, name, color, 44);
        boss.squash = 1;
      }
      return show(ctx, boss, speed, n);
    }
  }
};

/** A kind this run has not met yet. `met` is the run's own list. */
export function nextMid(met) {
  if (met.length >= Object.keys(MIDS).length) met.length = 0;
  const fresh = Object.keys(MIDS).filter((kind) => !met.includes(kind));
  met.push(fresh[Math.floor(random() * fresh.length)]);
  return met.at(-1);
}
