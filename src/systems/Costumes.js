// Costumes sit in the weapon slot, but change what your one button does.
//   commando  a big gun fires by itself; a tap still fires your own shot
//   samurai   a tap dashes along the row and cuts everything on it, spikes too
//   ninja     a tap throws kunai that stick, then burst
//   chef      a tap swings the pan: spikes in reach fly back as fried eggs
//   cowboy    a tap ropes an enemy, which then swings around you; the next tap throws it
//   don       a tap drops a piano on the nearest enemy
//   grandma   a tap throws a slipper that goes from one enemy to the next
//   viking    a tap launches a longship that ploughs through everything on the row
//   clown     a tap throws pies that splash
//   lucky     a tap casts a rainbow: spikes under it become fruit
//   monkey    a tap throws bananas; who dies of one slides on and bowls the others over
import { GAME_W, isEnemyVulnerable } from "../config.js";

const GUN_REST = 0.09;
const BLADE = 62; // half the height of a cut
const SLASH_TIME = 0.24;
const KUNAI_BURST = 66;
const PAN = 125;
const ROPE = 78;
const PIANO = 105;
const PIANO_WORDS = ["NOTHING PERSONAL", "B FLAT!", "SPECIAL DELIVERY", "FOR ELISE!"];
const SLAPS = 4;
const RAINBOW = { time: 0.45, high: 110, half: 42 };

export class Costumes {
  constructor(ctx) {
    this.ctx = ctx;
  }

  // Puts any weapon in the slot, costume or not.
  arm(weapon) {
    const p = this.ctx.state.player;
    this.disarm();
    p.weapon = weapon;
    p.weaponTimer = weapon.time;
    p.armAim = p.armRest = p.armFlash = 0;
    if (weapon.head) this.ctx.game.toast(weapon.model, weapon.hint, 0);
  }

  // The headgear flies off.
  disarm() {
    const { state: s, fx, sfx } = this.ctx;
    const p = s.player;
    const old = p.weapon;
    p.weapon = null;
    if (p.roped) this.throwRoped();
    if (!old?.head) return;
    s.entities.tumblers.push({ archetype: old.head, x: p.x, y: p.y - 24, vx: -90, vy: -420, r: p.visualR * (1 + p.giant * 3.2), rot: 0, spin: -8, hits: 0, power: 0, chain: 0, age: 0 });
    sfx.costumeOff();
    fx.spawnRing(p.x, p.y, 10, 90, old.color, 0.35);
    fx.spawnParticles(p.x, p.y, "#ffffff", 18, 200);
  }

  update(dt) {
    const p = this.ctx.state.player;
    if (p.weaponTimer > 0 && !p.jam) {
      p.weaponTimer -= dt;
      if (p.weaponTimer <= 0) this.disarm();
    }
    p.armFlash = Math.max(0, p.armFlash - dt * 14);
    if (p.slash && (p.slash.left -= dt) <= 0) p.slash = null;
    if (p.weapon?.id === "commando") this.fireGun(dt);
    this.updateKunai(dt);
    this.updatePianos(dt);
    if (p.rainbow && (p.rainbow.left -= dt) <= 0) p.rainbow = null;
    if (p.ropeEnd && (p.ropeEnd.left -= dt) <= 0) p.ropeEnd = null;
    if (p.roped) this.swingRoped(dt);
  }

  fireGun(dt) {
    const { state: s, combat, fx, sfx } = this.ctx;
    const p = s.player;
    p.armRest -= dt;
    // Boss tricks are won with the button, so the gun waits.
    const target = s.encounter.boss?.trick || p.jam ? null : combat.findNearestTargetAhead(p.x, p.y, 760);
    const turn = (target ? Math.atan2(target.y - p.y, target.x - p.x) : 0) - p.armAim;
    p.armAim += turn * Math.min(1, dt * 16);
    if (!target || p.armRest > 0 || Math.abs(turn) > 0.3) return;
    p.armRest = GUN_REST;
    p.armFlash = 1;
    const big = 1 + p.giant * 3.2;
    const a = p.armAim + (Math.random() - 0.5) * 0.08;
    combat.addPlayerBullet(p.x + Math.cos(a) * 44 * big, p.y + 9 * big + Math.sin(a) * 44 * big, Math.cos(a) * 1250, Math.sin(a) * 1250,
      1.1 + p.tier * 0.2, 5, "#ffd23f", "tracer", false, 0, 0.3);
    fx.spawnShell(p.x + 4, p.y + 4);
    sfx.gunShot();
  }

  // The hero is at the far end of the cut at once, then slides back (see recoilX).
  slash() {
    const { state: s, combat, fx, sfx } = this.ctx;
    const p = s.player;
    const { boss } = s.encounter;
    const inRow = (x, y, r) => x > p.x - 30 && Math.abs(y - p.y) < BLADE + r;
    const hits = combat.hitAll(inRow, 17 + p.tier * 4, "#dff6ff");
    for (const { e } of hits) {
      if (!e || e.hp > 0) continue;
      e.cut = true;
      e.launch = { vx: 240, vy: -160 };
    }
    this.takeSpikes((b) => inRow(b.x, b.y, -14));
    const end = hits.some((h) => h.stops) ? boss.x - boss.r - 50 : Math.min(GAME_W - 60, Math.max(p.x + 230, ...hits.map((h) => h.x + 40)));
    p.recoilX = p.x - end;
    p.slash = { left: SLASH_TIME, from: p.x, y: p.y };
    p.burstCooldown = 0.34;
    sfx.slash(hits.length);
    if (!hits.length) return;
    s.feedback.hitstop = 0.07;
    fx.triggerShake(0.14, 7);
  }

  throwKunai(tilt) {
    const { state: s, combat, sfx } = this.ctx;
    const p = s.player;
    for (let i = -2; i <= 2; i++) {
      const a = tilt + i * 0.15;
      combat.addPlayerBullet(p.x + 22, p.y, Math.cos(a) * 1100, Math.sin(a) * 1100, 1 + p.tier * 0.2, 9, "#c9d2ff", "kunai", false, 2.4, 0.5);
    }
    p.armFlash = 1;
    sfx.throwKunai();
  }

  // One of your shots reached someone.
  onHit(b, target) {
    const { state: s, fx, sfx } = this.ctx;
    if (b.kind === "kunai") this.stick(b, target);
    else if (b.kind === "doll") this.ctx.regional.openDoll(b, target);
    else if (b.kind === "slipper") this.slap(b, target);
    else if (b.kind === "pie") {
      sfx.splat();
      fx.spawnJuiceSplatter(b.x, b.y, "#fff4e0");
    } else if (b.kind === "banana" && target.archetype && target.hp <= 0) {
      target.slipped = true;
      target.launch = { vx: 760, vy: (s.player.y - target.y) * 0.4 - 160 };
      sfx.slip();
    }
  }

  dropPiano() {
    const { state: s, combat, sfx } = this.ctx;
    const p = s.player;
    const target = combat.findNearestTargetAhead(p.x, p.y, 760) || { x: p.x + 280, y: p.y };
    p.pianos.push({ target, x: target.x, y: -70, vy: 200 });
    p.burstCooldown = 0.38;
    p.armFlash = 1;
    sfx.violin();
  }

  updatePianos(dt) {
    const { state: s, combat, fx, sfx } = this.ctx;
    const p = s.player;
    for (let i = p.pianos.length - 1; i >= 0; i--) {
      const k = p.pianos[i];
      k.x += (k.target.x - k.x) * Math.min(1, dt * 20);
      k.vy += 3200 * dt;
      k.y += k.vy * dt;
      if (k.y < k.target.y) continue;
      p.pianos.splice(i, 1);
      const near = (x, y, r) => Math.hypot(x - k.x, y - k.y) < PIANO + r * 0.5;
      combat.hitAll(near, 17 + p.tier * 3, "#d9c8ff");
      this.takeSpikes((b) => near(b.x, b.y, b.r));
      s.entities.tumblers.push({ archetype: "piano", x: k.x, y: k.y, vx: 130, vy: -380, r: 34, rot: 0, spin: 5, hits: 2, power: 12, chain: 0, age: 0 });
      sfx.piano();
      fx.triggerShake(0.2, 9);
      fx.spawnRing(k.x, k.y, 14, PIANO, "#d9c8ff", 0.3);
      if (p.pianosDropped++ % 4 === 0) fx.spawnPopup(k.x, k.y - 70, PIANO_WORDS[(p.pianosDropped >> 2) % PIANO_WORDS.length], "#fff4e0", 28);
    }
  }

  throwSlipper(tilt) {
    const { state: s, combat, sfx } = this.ctx;
    const p = s.player;
    combat.addPlayerBullet(p.x + 26, p.y, Math.cos(tilt) * 980, Math.sin(tilt) * 980, 9 + p.tier * 2, 17, "#ff8fc4", "slipper", false, 11, 2).slaps = SLAPS;
    p.armFlash = 1.4;
    sfx.throwKunai();
  }

  // On to whoever is nearest. Nobody gets away from grandma.
  slap(b, target) {
    const { state: s, combat, fx, sfx } = this.ctx;
    sfx.slap(SLAPS - b.slaps);
    fx.spawnPopup(b.x, b.y - 24, "SLAP!", "#ffd0e4", 20 + (SLAPS - b.slaps) * 5);
    if (!b.slaps) return;
    const far = (e) => Math.hypot(e.x - b.x, e.y - b.y);
    const [next] = s.entities.enemies.filter((e) => e !== target && e.hp > 0 && isEnemyVulnerable(e)).sort((a, c) => far(a) - far(c));
    if (!next) return;
    const k = 980 / (far(next) || 1);
    const slipper = combat.addPlayerBullet(b.x, b.y, (next.x - b.x) * k, (next.y - b.y) * k, b.dmg, b.r, b.color, "slipper", false, 11, 2);
    Object.assign(slipper, { slaps: b.slaps - 1, from: target, prey: next });
  }

  launchShip() {
    const { state: s, combat, sfx } = this.ctx;
    const p = s.player;
    combat.addPlayerBullet(p.x + 40, p.y, 470, 0, 6 + p.tier, 40, "#ffcf7a", "longship", true, 0, 3);
    p.burstCooldown = 0.5;
    p.armFlash = 1.4;
    sfx.horn();
  }

  throwPies(tilt) {
    const { state: s, combat, sfx } = this.ctx;
    const p = s.player;
    for (const a of [-0.22, 0, 0.22]) {
      combat.addPlayerBullet(p.x + 26, p.y, Math.cos(tilt + a) * 820, Math.sin(tilt + a) * 820, 4 + p.tier, 15, "#fff4e0", "pie", false, 3, 1.5).blast = 80;
    }
    p.armFlash = 1.2;
    sfx.honk();
  }

  // An arc from you to the far side, bulging towards the middle.
  castRainbow() {
    const { state: s, combat, pickups, fx, sfx } = this.ctx;
    const p = s.player;
    const high = (p.y > 270 ? -1 : 1) * RAINBOW.high;
    const arc = (x) => p.y + Math.sin(((x - p.x) / (GAME_W - p.x)) * Math.PI) * high;
    const inside = (x, y, r) => x > p.x && Math.abs(y - arc(x)) < RAINBOW.half + r;
    combat.hitAll(inside, 9 + p.tier * 2, "#fff0a0");
    for (const b of this.takeSpikes((k) => inside(k.x, k.y, k.r))) pickups.spawnBurst(b.x, b.y, 1);
    p.rainbow = { left: RAINBOW.time, x: p.x, arc };
    p.burstCooldown = 0.36;
    p.armFlash = 1;
    sfx.rainbow();
    fx.spawnRing(p.x + 20, p.y, 10, 60, "#fff0a0", 0.25);
  }

  throwBananas(tilt) {
    const { state: s, combat, sfx } = this.ctx;
    const p = s.player;
    for (const a of [-0.2, 0, 0.2]) {
      combat.addPlayerBullet(p.x + 24, p.y, Math.cos(tilt + a) * 880, Math.sin(tilt + a) * 880, 6 + p.tier * 1.4, 14, "#ffd92e", "banana", false, 3.5, 1.5);
    }
    p.armFlash = 1.4;
    sfx.monkey();
  }

  stick(b, target) {
    const { kunai } = this.ctx.state.player;
    kunai.push({ target, dx: b.x - target.x, dy: b.y - target.y, x: b.x, y: b.y, rot: Math.atan2(b.vy, b.vx), fuse: 0.4 + (kunai.length % 5) * 0.06 });
    this.ctx.sfx.stick();
  }

  updateKunai(dt) {
    const { state: s, combat, fx, sfx } = this.ctx;
    const p = s.player;
    for (let i = p.kunai.length - 1; i >= 0; i--) {
      const k = p.kunai[i];
      k.fuse -= dt;
      if (k.target.hp > 0) {
        k.x = k.target.x + k.dx;
        k.y = k.target.y + k.dy;
      } else {
        k.fuse = Math.min(k.fuse, 0.08); // one burst sets off the next
      }
      if (k.fuse > 0) continue;
      p.kunai.splice(i, 1);
      combat.hitAll((x, y, r) => Math.hypot(x - k.x, y - k.y) < KUNAI_BURST + r * 0.5, 2.8 + p.tier * 0.6, "#b9a4ff");
      sfx.kunaiBurst();
      fx.triggerShake(0.08, 4);
      fx.spawnRing(k.x, k.y, 8, KUNAI_BURST, "#a78bff", 0.26);
      fx.spawnParticles(k.x, k.y, "#ffe9a0", 8, 260);
    }
  }

  // Removes the red spikes that are inside(spike) and returns them. Gold is left to be flipped.
  takeSpikes(inside) {
    const { state: s, fx, game } = this.ctx;
    const spikes = s.entities.enemyBullets;
    const taken = [];
    for (let i = spikes.length - 1; i >= 0; i--) {
      const b = spikes[i];
      if (b.isParryOrb || !inside(b)) continue;
      spikes.splice(i, 1);
      taken.push(b);
      fx.spawnParticles(b.x, b.y, "#ff5c77", 6, 180);
      game.addScore(40);
    }
    return taken;
  }

  swingPan(tilt) {
    const { state: s, combat, fx, sfx } = this.ctx;
    const p = s.player;
    const batted = this.takeSpikes((b) => b.x > p.x - 40 && Math.hypot(b.x - p.x, b.y - p.y) < PAN);
    const serve = (x, y, angle, dmg) => combat.addPlayerBullet(x, y, Math.cos(angle) * 760, Math.sin(angle) * 760, dmg, 14, "#ffcf3f", "egg", false, 5, 2);
    for (const a of [-0.2, 0.2]) serve(p.x + 40, p.y, tilt + a, 5 + p.tier);
    for (const b of batted) serve(b.x, b.y, Math.atan2(b.y - p.y, Math.abs(b.x - p.x) + 60), 9 + p.tier * 2);
    p.armFlash = 2.6;
    p.burstCooldown = 0.26;
    sfx.pan(batted.length);
    fx.spawnRing(p.x + 20, p.y, 20, PAN, "#ffcf3f", 0.2);
    if (!batted.length) return;
    s.feedback.hitstop = 0.05;
    fx.triggerShake(0.12, 6);
    if (batted.length > 2) fx.spawnPopup(p.x + 120, p.y - 30, "ORDER UP!", "#ffcf3f", 30);
  }

  lasso(tilt) {
    const { state: s, combat, sfx } = this.ctx;
    const p = s.player;
    const target = combat.findNearestTargetAhead(p.x, p.y, 700);
    const slug = combat.addPlayerBullet(p.x + 34, p.y, Math.cos(tilt) * 1300, Math.sin(tilt) * 1300, 8 + p.tier * 2, 8, "#ffd23f", "slug", false, 3, 2);
    p.armAim = tilt;
    p.armFlash = 1.6;
    sfx.revolver();
    if (p.roped) {
      if (s.encounter.boss) slug.dmg += 14; // bosses cannot be bowled over
      this.throwRoped(target);
      return;
    }
    if (!target?.archetype || target.closed) return;
    p.ropeEnd = { x: target.x, y: target.y, left: 0.16 };
    target.hp -= 10 + p.tier * 2;
    target.hitFlash = 0.1;
    target.squash = 1;
    target.roped = target.hp <= 0;
    sfx.lasso();
  }

  // Goes around you on the rope and smashes what it touches.
  swingRoped(dt) {
    const { state: s, encounters, sfx } = this.ctx;
    const p = s.player;
    const t = p.roped;
    t.age += dt;
    t.rot += dt * 9;
    const a = t.age * 8;
    const far = ROPE * (1 + p.giant * 1.6);
    const pull = Math.min(1, dt * 16);
    t.x += (p.x + Math.cos(a) * far - t.x) * pull;
    t.y += (p.y + Math.sin(a) * far - t.y) * pull;
    if (this.takeSpikes((b) => Math.hypot(b.x - t.x, b.y - t.y) < t.r + b.r + 6).length) sfx.bowl(1);
    for (const e of s.entities.enemies) {
      if (e.hp > 0 && isEnemyVulnerable(e) && Math.hypot(e.x - t.x, e.y - t.y) < t.r + e.r) encounters.launch(e, 520, (e.y - p.y) * 5);
    }
  }

  throwRoped(target) {
    const { state: s, fx, sfx } = this.ctx;
    const p = s.player;
    const t = p.roped;
    p.roped = null;
    const dx = Math.max(120, (target?.x ?? GAME_W) - t.x);
    const time = dx / 1150;
    const vy = target ? (target.y - t.y) / time - 450 * time : -120; // allows for gravity
    s.entities.tumblers.push(Object.assign(t, { vx: 1150, vy, hits: 5, power: 13 + p.tier * 2.5, age: 0.08 }));
    sfx.bowl(3);
    fx.triggerShake(0.1, 5);
  }
}
