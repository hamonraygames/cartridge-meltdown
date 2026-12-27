// Catch a cartridge, blow the dust out, and play. Everything else waits. You can only win something.
import { CARTRIDGES } from "../cartridges.js";
import { today } from "./Meta.js";

const PUFFS = 3;
const TIME = { blow: 3.5, boot: 1.5, end: 1.9 };

export class Cartridges {
  constructor(ctx) {
    this.ctx = ctx;
  }

  start() {
    const { state: s, sfx } = this.ctx;
    const first = s.run.daily !== null ? today() : s.meta.data.counts.carts || 0;
    const cart = CARTRIDGES[(first + (s.run.daily !== null ? s.run.carts : 0)) % CARTRIDGES.length];
    s.run.carts++;
    s.cart = { cart, stage: "blow", left: TIME.blow, puffs: 0, puffAt: 9, retry: true, game: new cart.Game() };
    sfx.plop();
  }

  go(stage) {
    Object.assign(this.ctx.state.cart, { stage, left: TIME[stage] });
  }

  onTap() {
    const { state: s, sfx } = this.ctx;
    const c = s.cart;
    if (c.stage === "play") c.game.tap();
    if (c.stage !== "blow" || c.puffs === PUFFS) return;
    c.puffs++;
    c.puffAt = 0;
    sfx.blow();
    if (c.puffs === PUFFS) c.left = 0.5;
  }

  update(dt) {
    const { state: s, sfx } = this.ctx;
    const c = s.cart;
    c.puffAt += dt;
    if (c.stage !== "play") {
      c.left -= dt;
      if (c.left > 0) return;
      if (c.stage === "blow") {
        this.go("boot");
        sfx.boot();
      } else if (c.stage === "boot") this.go("play");
      else if (c.game.over === "lost" && c.retry) {
        c.retry = false;
        c.game = new c.cart.Game();
        this.go("play");
      } else this.finish();
      return;
    }
    const { game } = c;
    game.time += dt;
    game.step(dt);
    for (const [name, n] of game.sounds.splice(0)) sfx.chip(name, n);
    if (!game.over) return;
    this.go("end");
    sfx.chip(game.over);
  }

  finish() {
    const { state: s, pickups, combat, game } = this.ctx;
    const { game: played } = s.cart;
    const p = s.player;
    const won = played.over === "won";
    s.cart = null;
    game.clearEnemyThreats();
    p.invuln = 1.5;
    game.count("carts");
    game.addScore(won ? 8000 : 300 * played.points);
    pickups.spawnBurst(p.x + 220, p.y, won ? 16 : 5, won ? 3 : 0);
    if (won) combat.gainMomentum(35);
  }
}
