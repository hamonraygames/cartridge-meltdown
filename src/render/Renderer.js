/**
 * LAST CORNER: SHAPE UP! — render/Renderer.js
 * ---------------------------------------------------------------------------
 * The 2D layer over Scene3D: in-world labels, health bars and line FX.
 * Menus and HUD are HTML, in ui/Overlay.js.
 *
 * The renderer is strictly READ-ONLY: it never mutates game state and it
 * never calls Math.random(). Every random-looking visual value (boss
 * death poses, exhaust-flame flicker, screen
 * shake offsets) is generated during updates and simply replayed here.
 * ---------------------------------------------------------------------------
 */
import {
  GAME_W,
  GAME_H,
  TOP_BOUND,
  BOTTOM_BOUND,
  PARRY_RADIUS,
  STYLE_RANKS,
  ERAS
} from "../config.js";
import { PUMP } from "../systems/BossTricks.js";
import { RESCUE_WINDOW } from "../systems/CombatSystem.js";
import { CHARGE, LESSONS, FORMS } from "../systems/Smash.js";
import { STEP, lessonText } from "../systems/Tutorial.js";
import { DOOR_SPLIT, RISK } from "../systems/PickupSystem.js";
import { t as say, FONT, isRightToLeft } from "../i18n.js";
import { Scene3D } from "./Scene3D.js";
import { Overlay } from "../ui/Overlay.js";

const SHADES = [
  "################",
  " #o##### #o#####",
  " ##o#### ##o####",
  "  #####   ##### "
];

export class Renderer {
  /** @param {HTMLCanvasElement} canvas validated 960x540 canvas */
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext("2d");
    this.scene3d = new Scene3D(document.getElementById("world"));
    this.overlay = new Overlay();
    window.addEventListener("resize", () => this.resize());
    // The browser dropped the graphics card's memory: build the scene again.
    this.scene3d.gl.domElement.addEventListener("webglcontextrestored", () => {
      this.scene3d = new Scene3D(document.getElementById("world"));
      this.resize();
    });
    this.resize();
  }

  // The playfield is centred in the window; drawing stays in its 960x540 units.
  resize() {
    const scale = Math.min(window.innerWidth / GAME_W, window.innerHeight / GAME_H);
    this.unit = scale;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.pixels = scale * dpr;
    this.canvas.width = Math.round(window.innerWidth * dpr);
    this.canvas.height = Math.round(window.innerHeight * dpr);
    this.scene3d.resize(window.innerWidth, window.innerHeight, scale);
  }

  // Where a button's middle is, in playfield pixels.
  toGameX(button) {
    const { left, width } = button.getBoundingClientRect();
    return GAME_W / 2 + (left + width / 2 - window.innerWidth / 2) / this.unit;
  }

  // ===================================================================
  // MAIN ORCHESTRATION (layer order preserved from the original render())
  // ===================================================================
  render(state) {
    const ctx = this.ctx;
    const fb = state.feedback;

    this.scene3d.render(state);
    // Set every frame: the browser forgets it when it resets a canvas.
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);
    ctx.setTransform(this.pixels, 0, 0, this.pixels, (this.canvas.width - GAME_W * this.pixels) / 2, (this.canvas.height - GAME_H * this.pixels) / 2);
    this.zoom(state);

    // ---------------- LAYER 1: shaken labels & line FX -------------
    ctx.save();
    if (fb.roll) {
      ctx.translate(GAME_W / 2, GAME_H / 2);
      ctx.rotate(-fb.roll);
      ctx.translate(-GAME_W / 2, -GAME_H / 2);
    }
    if (fb.shakeTime > 0) {
      // Offsets precomputed once per frame by Game.updateFrame().
      ctx.translate(fb.shakeX, fb.shakeY);
    }

    this.overlay.render(state);
    if (state.phase === "TITLE" || state.ui.panel === "wardrobe") {
      ctx.restore();
      return;
    }

    const now = performance.now();
    const p = state.player;

    // Swooper about to fly in on this row
    for (const w of state.hazards.swoopWarnings) {
      if (w.delay > 0) continue;
      for (let i = 0; i < 3; i++) {
        ctx.globalAlpha = 0.35 + 0.65 * Math.max(0, Math.sin(now * 0.014 + i));
        this.chevron(GAME_W + this.scene3d.side - 26 - i * 20, w.y, 12, "#ff2a4d");
      }
      ctx.globalAlpha = 1;
    }

    // Something about to come from behind
    const { rollers } = state.hazards;
    const { visit } = state.encounter.gauntlet || {};
    for (const { y } of [...rollers.filter((k) => k.warn > 0), ...(visit?.step === "warn" ? [visit] : [])]) {
      ctx.fillStyle = `rgba(255, 31, 74, ${0.2 + 0.1 * Math.sin(now * 0.03)})`;
      ctx.fillRect(-GAME_W, y - 34, GAME_W * 3, 68);
      for (let i = 0; i < 4; i++) {
        ctx.globalAlpha = 0.35 + 0.65 * Math.max(0, Math.sin(now * 0.014 - i));
        this.chevron(34 - this.scene3d.side + i * 26, y, -15, "#ff2a4d");
      }
      ctx.globalAlpha = 1;
    }

    // The ring closes on the risky ball; when it turns green, tap.
    for (const k of state.entities.pickups) {
      if (k.type !== "risk" || k.spoiled) continue;
      const gap = Math.hypot(k.x - p.x, k.y - p.y) - RISK.ring;
      if (gap < 260) this.circle(k.x, k.y, 40 + Math.max(0, gap) * 0.4, gap <= 0 ? "#52ff9c" : "#ffffff", gap <= 0 ? 8 : 4);
    }

    // Laser about to fire: a band that narrows onto the beam
    for (const l of state.hazards.lasers) {
      if (l.telegraph <= 0) continue;
      const left = Math.max(0, l.telegraph / l.maxTelegraph);
      ctx.fillStyle = `rgba(255, 31, 74, ${0.16 + 0.12 * Math.sin(now * 0.04)})`;
      ctx.fillRect(-GAME_W, l.y - 13 - left * 26, GAME_W * 3, 26 + left * 52);
      this.dashes([[-GAME_W, l.y, GAME_W * 2, l.y]], "#ff1f4a", 2 + (1 - left) * 3);
    }

    // Sweeping gates: the green lane is safe
    for (const g of state.hazards.sweepingGates) {
      const top = g.centerY - g.halfGap;
      const bottom = g.centerY + g.halfGap;
      ctx.fillStyle = "rgba(82, 255, 156, 0.14)";
      ctx.fillRect(-GAME_W, top, GAME_W * 3, g.halfGap * 2);
      if (g.telegraph > 0) this.dashes([[-GAME_W, top, GAME_W * 2, top], [-GAME_W, bottom, GAME_W * 2, bottom]], "#ff1f4a", 3);
    }

    for (const e of state.entities.enemies) this.drawEnemy(e);
    this.drawBossWings(state.encounter.boss);

    for (const b of state.entities.enemyBullets) {
      if (b.isRicochet && b.bouncesLeft > 0) {
        const wallY = b.vy < 0 ? TOP_BOUND + 6 : BOTTOM_BOUND - 6;
        const t = (wallY - b.y) / b.vy;
        if (t > 0 && t < 1.3) {
          const hitX = b.x + b.vx * t;
          this.dashes([[b.x, b.y, hitX, wallY], [hitX, wallY, hitX + b.vx * 0.45, wallY - b.vy * 0.45]], "rgba(255, 90, 120, 0.6)", 1.5);
        }
      }
      if (b.isClusterBomb) this.crosshair(b.x, b.y, b.r + 14 + Math.sin(now * 0.01) * 2);
    }
    if (state.tutorial?.step === STEP.dodge) {
      for (const b of state.entities.enemyBullets) this.dashes([[b.x, b.y, -GAME_W, b.y]], "rgba(255, 31, 74, 0.7)", 3);
    }
    if (state.tutorial?.step === STEP.shoot) {
      for (const e of state.entities.enemies) this.crosshair(e.x, e.y, e.r + 16 + Math.sin(now * 0.01) * 3);
    }

    // 5. Anime parry micro-spotlight dim + diagonal speed lines
    if (state.combat.parrySpotlightTimer > 0) {
      const spAlpha = Math.min(1, state.combat.parrySpotlightTimer / 0.14);
      ctx.save();
      this.tint(`rgba(4, 2, 14, ${0.24 * spAlpha})`);

      ctx.strokeStyle = `rgba(255, 230, 0, ${0.42 * spAlpha})`;
      ctx.lineWidth = 2;
      for (let k = 0; k < 10; k++) {
        const ang = (k / 10) * Math.PI * 2 + 0.2;
        const rIn = 44 + (1 - spAlpha) * 24;
        const rOut = 155 + (k % 2) * 55;
        ctx.beginPath();
        ctx.moveTo(state.combat.parrySpotX + Math.cos(ang) * rIn, state.combat.parrySpotY + Math.sin(ang) * rIn);
        ctx.lineTo(state.combat.parrySpotX + Math.cos(ang) * rOut, state.combat.parrySpotY + Math.sin(ang) * rOut);
        ctx.stroke();
      }
      ctx.restore();
    }

    // 6. Dodge ripples
    for (const dr of state.effects.dodgeRipples) {
      const t = 1 - dr.life / dr.maxLife;
      ctx.save();
      ctx.globalAlpha = Math.max(0, dr.life / dr.maxLife) * 0.8;
      if (dr.isWall) {
        ctx.strokeStyle = "#4ef2ff";
        ctx.lineWidth = 3;
        const w = 16 + t * 44;
        ctx.beginPath();
        ctx.moveTo(dr.x - w, dr.y);
        ctx.quadraticCurveTo(dr.x, dr.y + dr.dir * 22 * Math.cos(t * 7) * (1 - t), dr.x + w, dr.y);
        ctx.stroke();
      } else {
        ctx.strokeStyle = "#ffe047";
        ctx.lineWidth = 2.2;
        const spread = 10 + t * 22;
        const tipY = dr.y + dr.dir * (14 + t * 18);
        ctx.beginPath();
        ctx.moveTo(dr.x - spread, tipY - dr.dir * 8);
        ctx.lineTo(dr.x, tipY);
        ctx.lineTo(dr.x + spread, tipY - dr.dir * 8);
        ctx.stroke();
      }
      ctx.restore();
    }

    for (const hit of state.effects.impacts) this.drawImpact(hit);

    // 7. Player heat pips & direction arrow
    if (state.phase === "PLAYING") {
      this.drawCharge(state);
      const lesson = state.tutorial && lessonText(state.tutorial, state.player);
      // Out of the way of whoever is up there.
      if (state.player.y < 215) this.low = true;
      else if (state.player.y > 340) this.low = false;
      if (lesson) this.word(lesson, GAME_W / 2, this.low ? 440 : 116, 46 + Math.sin(performance.now() * 0.006) * 2, "#ffe047");
      if (state.tutorial?.say) this.speech(state.tutorial.say, state.tutorial.villain);
      this.drawPlayer(state);
      if (state.encounter.villain?.say) this.speech(state.encounter.villain.say, state.encounter.villain);
      if (state.hazards.water) this.drawWater(state.hazards.water, now);
    }

    const { boss, doors } = state.encounter;
    if (doors) {
      for (const [{ perk, world }, y] of [[doors.top, DOOR_SPLIT - 109], [doors.bottom, DOOR_SPLIT + 109]]) {
        const x = doors.x + this.scene3d.outward(doors).dx;
        if (world === undefined) {
          this.word(perk.name, x, y + 50, Math.min(30, 210 / perk.name.length), "#ffffff", 150);
          this.word(perk.hint, x, y + 74, 14, "#fff4e0", 165);
        } else {
          const { name } = ERAS[world];
          this.word(name, x, y + 30, Math.min(26, 230 / name.length), "#ffffff", 165);
          this.word(perk.name, x + 14, y + 72, Math.min(18, 130 / perk.name.length), perk.color, 110);
        }
      }
    }
    if (boss?.trick && !boss.dying) this.drawTrick(boss, p);

    for (const r of state.effects.rewards) this.drawSpark(r.x, r.y, 6);

    // END world shake transform
    ctx.restore();

    // ---------------- LAYER 2: rock-solid unshaken UI ----------------
    if (fb.slowMoTimer > 0) {
      this.tint("rgba(63, 216, 245, 0.08)");
    }
    if (fb.edgeFlashTimer > 0) {
      ctx.save();
      ctx.globalAlpha = Math.min(0.18, fb.edgeFlashTimer * 0.5);
      this.tint(fb.edgeFlashColor);
      ctx.restore();
    }

    for (const p of state.effects.popups) this.drawPopup(p, fb.roll);
    if (state.combat.rescue) this.drawRescue(state);
    this.drawMemes(state);
    this.drawDebugOverlay(state);
  }

  // Leans in on the ship while its life hangs on one tap, and on a boss that is going down.
  zoom({ combat, player, encounter: { boss }, feedback, memes, tutorial }) {
    const { cut } = memes;
    const focus = cut ? this.cutFocus(cut, player, boss) : combat.rescue ? player : boss?.dying && !boss.gone ? boss : tutorial?.focus || null;
    const target = cut ? 2 : combat.rescue ? 1.5 : focus ? 1.25 : 1;
    this.scale = cut?.kind === "drama" ? 2 + cut.shot * 0.25 : (this.scale || 1) + (target - (this.scale || 1)) * 0.14;
    const filter = cut?.kind === "story" ? "grayscale(1)" : "";
    if (this.scene3d.gl.domElement.style.filter !== filter) this.scene3d.gl.domElement.style.filter = filter;
    const scale = this.scale < 1.004 ? "" : this.scale.toFixed(3);
    for (const canvas of [this.canvas, this.scene3d.gl.domElement]) canvas.style.scale = scale;
    if (!scale || !focus) return;
    const flip = Math.cos(feedback.roll) < 0 ? -1 : 1;
    const dx = (focus.x - GAME_W / 2) * flip, dy = (focus.y - GAME_H / 2) * flip;
    const origin = `${window.innerWidth / 2 + dx * this.unit}px ${window.innerHeight / 2 + dy * this.unit}px`;
    for (const canvas of [this.canvas, this.scene3d.gl.domElement]) canvas.style.transformOrigin = origin;
  }

  // The whole window, however wide and even while it rolls.
  tint(color) {
    this.ctx.fillStyle = color;
    this.ctx.fillRect(-GAME_W, -GAME_H, GAME_W * 3, GAME_H * 3);
  }

  drawTrick(boss, p) {
    const ctx = this.ctx;
    const t = boss.trick;
    if (t.kind === "egg" && t.dir < 0) {
      // The ring closes on the egg; when they meet, tap.
      const gap = Math.hypot(t.x - p.x, t.y - p.y) - PARRY_RADIUS - 46;
      if (gap < 260) this.circle(t.x, t.y, 44 + Math.max(0, gap) * 0.4, gap <= 0 ? "#52ff9c" : "#ffffff", gap <= 0 ? 8 : 4);
    } else if (t.kind === "stare") {
      this.tint(t.watching ? "rgba(60, 0, 16, 0.5)" : "rgba(60, 0, 16, 0.22)");
      const x = boss.x - boss.r * 0.4, y = boss.y - boss.r * 0.6;
      const wide = t.watching ? 46 : 14;
      ctx.fillStyle = t.watching ? "rgba(255, 40, 70, 0.38)" : "rgba(255, 40, 70, 0.2)";
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(p.x - 60, p.y - wide);
      ctx.lineTo(p.x - 60, p.y + wide);
      ctx.fill();
      if (t.watching) this.circle(p.x, p.y, 40 + (t.left % 0.4) * 24, "#ff3b5c", 4);
    } else if (t.kind === "pump") {
      this.drawPump(boss, t, p);
    } else if (t.kind === "knock") {
      this.drawKnocks(t);
    } else if (t.kind === "pet" && t.mood !== "offer") {
      const [hint, color] = { calm: ["PAT PAT PAT", "#52ff9c"], warn: ["UH-OH…", "#ffe047"], cross: ["HANDS OFF!", "#ff5c77"] }[t.mood];
      this.word(hint, boss.x - 225, boss.y + 192, t.mood === "cross" ? 48 : 38, color);
    } else if (t.kind === "tower" && t.clowns) {
      const falling = Math.abs(t.lean) > 0.45 && t.lean * t.push > 0;
      this.word(falling ? "TAP!" : `${t.clowns}`, p.x, p.y + 58, falling ? 48 : 38, falling ? "#ff5c77" : "#52ff9c");
    } else if (t.kind === "box") {
      const [hint, color] = t.open > 0 ? ["LET GO!", "#52ff9c"] : p.holding ? ["BLOCK!", "#8fe8ff"] : ["HOLD…", "#ff5c77"];
      if (!t.hits || t.wait < 0.4) this.word(t.open > 0 && !p.holding ? "HOLD…" : hint, p.x, p.y - 82, t.open > 0 ? 50 : 38, color);
    } else if (t.kind === "float") {
      this.word(`${t.passed}/${t.gates.length}`, GAME_W / 2, 84, 44, "#8dff6a");
    } else if (t.kind === "mash") {
      const k = t.taps / t.need;
      ctx.lineCap = "round";
      ctx.lineJoin = "round";
      for (const [color, width] of [["#fff7c2", 7], ["#ff5fd2", 3]]) {
        ctx.strokeStyle = color;
        ctx.lineWidth = width;
        ctx.beginPath();
        for (let i = 0; i < t.taps; i++) {
          const a = i * 2.4;
          ctx.moveTo(boss.x, boss.y);
          for (let j = 1; j <= 3; j++) {
            const bend = a + Math.sin(i * 7 + j * 3) * 0.28;
            const d = (boss.r * 1.05 * j * (0.45 + k * 0.55)) / 3;
            ctx.lineTo(boss.x + Math.cos(bend) * d, boss.y + Math.sin(bend) * d);
          }
        }
        ctx.stroke();
      }
      ctx.lineWidth = 12;
      ctx.strokeStyle = "#2b1650";
      ctx.beginPath();
      ctx.arc(boss.x, boss.y, boss.r + 40, 0, Math.PI * 2);
      ctx.stroke();
      ctx.lineWidth = 7;
      ctx.strokeStyle = t.left < 2 ? "#ff3b5c" : "#52ff9c";
      ctx.beginPath();
      ctx.arc(boss.x, boss.y, boss.r + 40, -Math.PI / 2, -Math.PI / 2 + (Math.PI * 2 * t.left) / 6);
      ctx.stroke();
      const beat = 1 + 0.12 * Math.abs(Math.sin(performance.now() * 0.02));
      this.word("TAP! TAP! TAP!", GAME_W / 2, GAME_H - 104, 44 * beat, "#ffffff");
    }
  }

  // Where a sphinx aims: thin while it follows you, thick once it is about to fire.
  drawSight(e) {
    const x = e.x + this.scene3d.outward(e).dx, y = e.y;
    const far = (x + 200) / (x - e.aimX);
    this.dashes([[x, y, x + (e.aimX - x) * far, y + (e.aimY - y) * far]], "#ff1f4a", e.locked ? 6 : 2);
  }

  // Waves that run along the beam, back to the saucer.
  drawBeam({ x, y, beam }) {
    const ctx = this.ctx;
    const from = x - 34, now = performance.now() * 0.001;
    ctx.save();
    ctx.globalAlpha = Math.min(1, beam * 3, (1.6 - beam) * 6);
    ctx.fillStyle = "rgba(141, 255, 106, 0.26)";
    ctx.beginPath();
    ctx.moveTo(from, y - 8);
    ctx.lineTo(-40, y - 62);
    ctx.lineTo(-40, y + 62);
    ctx.lineTo(from, y + 8);
    ctx.fill();
    ctx.strokeStyle = "rgba(225, 255, 210, 0.75)";
    ctx.lineWidth = 4;
    ctx.beginPath();
    for (let i = 0; i < 7; i++) {
      const k = (((i / 7 - now) % 1) + 1) % 1;
      const at = from + (-40 - from) * k, half = 8 + 54 * k;
      ctx.moveTo(at, y - half);
      ctx.quadraticCurveTo(at - 14, y, at, y + half);
    }
    ctx.stroke();
    ctx.restore();
  }

  // The beat as dots on a line, with a marker running along.
  drawKnocks({ times, dots, at, heard, yours }) {
    const ctx = this.ctx;
    const x = (time) => GAME_W / 2 + (time - times.at(-1) / 2) * 260;
    const y = GAME_H - 116;
    const from = x(-0.3), to = x(times.at(-1) + 0.3);
    ctx.lineCap = "round";
    for (const [width, color] of [[46, "#2b1650"], [34, yours ? "#2f8a4e" : "#5a4690"]]) {
      ctx.lineWidth = width;
      ctx.strokeStyle = color;
      ctx.beginPath();
      ctx.moveTo(from, y);
      ctx.lineTo(to, y);
      ctx.stroke();
    }
    times.forEach((time, i) => {
      ctx.fillStyle = { good: "#7dffa5", bad: "#ff5c77" }[dots[i]] || (i < heard ? "#ffffff" : "#8f7cc4");
      ctx.beginPath();
      ctx.arc(x(time), y, 13, 0, Math.PI * 2);
      ctx.fill();
    });
    const now = Math.max(from, Math.min(to, x(at)));
    for (const [width, color] of [[14, "#2b1650"], [7, "#ffe047"]]) {
      ctx.lineWidth = width;
      ctx.strokeStyle = color;
      ctx.beginPath();
      ctx.moveTo(now, y - 27);
      ctx.lineTo(now, y + 27);
      ctx.stroke();
    }
    this.word(yours ? "KNOCK!" : "LISTEN...", GAME_W / 2, y - 56, 42, yours ? "#52ff9c" : "#ffffff");
  }

  // A hose to the boss and a gauge around it: stop in the green.
  drawPump(boss, t, p) {
    const ctx = this.ctx;
    const good = t.held > 0;
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(p.x + 18, p.y);
    ctx.bezierCurveTo(p.x + 70, p.y + 90, boss.x - 170, boss.y + 90, boss.x - boss.r * 1.1, boss.y + 38);
    for (const [width, color] of [[13, "#2b1650"], [7, "#ff6a5c"]]) {
      ctx.lineWidth = width;
      ctx.strokeStyle = color;
      ctx.stroke();
    }
    const arc = (from, to, width, color) => {
      const a = (k) => Math.PI * (0.75 + 1.5 * k);
      ctx.lineCap = "butt";
      ctx.lineWidth = width;
      ctx.strokeStyle = color;
      ctx.beginPath();
      ctx.arc(boss.x, boss.y, 152, a(from), a(to));
      ctx.stroke();
    };
    arc(-0.015, 1.015, 30, "#2b1650");
    arc(0, 1, 20, "#5a4690");
    arc(PUMP.from, PUMP.to, 20, "#1f9d57");
    arc(PUMP.to, 1, 20, "#c8203f");
    arc(0, Math.min(1, t.air), 12, good ? "#7dffa5" : t.air > PUMP.to ? "#ff5c77" : "#8fe8ff");
    const hint = good ? "HOLD IT…" : t.air > PUMP.to ? "STOP!" : "PUMP!";
    this.word(hint, p.x + 10, p.y - 74, good ? 40 : 46, good ? "#52ff9c" : t.air > PUMP.to ? "#ff5c77" : "#ffffff");
  }

  // `room`: how wide it may get. Other languages need more of it.
  word(text, x, y, size, color, room = GAME_W * 0.94) {
    const ctx = this.ctx;
    text = say(text);
    ctx.direction = isRightToLeft(text) ? "rtl" : "ltr";
    ctx.font = `${size}px ${FONT}`;
    const wide = ctx.measureText(text).width;
    if (wide > room) ctx.font = `${(size *= room / wide)}px ${FONT}`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.lineJoin = "round";
    ctx.lineWidth = Math.max(4, size * 0.22);
    ctx.strokeStyle = "#2b1650";
    ctx.strokeText(text, x, y + size * 0.04);
    ctx.fillStyle = color;
    ctx.fillText(text, x, y);
  }

  // A comic bubble beside whoever speaks.
  speech(text, { x, y, r }) {
    const ctx = this.ctx;
    const w = 330, h = 58, left = x - w - 34, top = y - r - 62;
    ctx.beginPath();
    ctx.roundRect(left, top, w, h, 22);
    ctx.moveTo(left + w - 62, top + h - 2);
    ctx.lineTo(x - 44, y - r * 0.6);
    ctx.lineTo(left + w - 26, top + h - 2);
    ctx.lineJoin = "round";
    ctx.lineWidth = 9;
    ctx.strokeStyle = "#2b1650";
    ctx.stroke();
    ctx.fillStyle = "#ffffff";
    ctx.fill();
    this.word(text, left + w / 2, top + h / 2, 25, "#ffe047", w - 36);
  }

  // Stays readable while the world is upside down.
  drawPopup(p, roll) {
    const ctx = this.ctx;
    const big = p.size > 60;
    const age = p.maxLife - p.life;
    const pop = age < 0.1 ? 0.4 + age * 9 : 1 + Math.max(0, 0.22 - age) * 1.4;
    const dx = big ? 0 : p.x - GAME_W / 2, dy = p.y - GAME_H / 2;
    const c = big ? 1 : Math.cos(roll), n = big ? 0 : Math.sin(roll);
    ctx.save();
    ctx.globalAlpha = Math.min(1, p.life / 0.2);
    ctx.font = `${p.size}px ${FONT}`;
    const edge = Math.min(GAME_W / 2, ctx.measureText(say(p.text)).width / 2 + p.size * 0.2);
    ctx.translate(Math.max(edge, Math.min(GAME_W - edge, GAME_W / 2 + dx * c + dy * n)), GAME_H / 2 - dx * n + dy * c);
    ctx.scale(pop, pop);
    ctx.rotate(big ? -0.05 : 0);
    this.word(p.text, 0, 0, p.size, p.color);
    ctx.restore();
  }

  cutFocus = ({ focus }, player, boss) => (focus === "boss" ? boss : player);

  drawMemes({ memes: { cut, violin, grave, cool, stonks, fine }, player: p, entities, encounter: { boss }, feedback, phase }) {
    if (phase !== "PLAYING") return;
    const flip = Math.cos(feedback.roll) < 0 ? -1 : 1;
    const spot = ({ x, y }) => [GAME_W / 2 + (x - GAME_W / 2) * flip, GAME_H / 2 + (y - GAME_H / 2) * flip];
    if (cut) {
      const [x, y] = spot(this.cutFocus(cut, p, boss));
      const side = x < GAME_W / 2 ? 1 : -1;
      if (cut.kind === "drama") return this.word(cut.text, x + side * 150, y, 36, "#ffffff", 180);
      this.word(cut.lines[0], x + side * 185, y - 14, 28, "#ffcf3f", 260);
      return this.word(cut.lines[1], x + side * 185, y + 16, 17, "#ffffff", 260);
    }
    for (const e of entities.enemies) {
      if (!e.kevin) continue;
      const [x, y] = spot(e);
      this.word(e.kevin, x, y - e.r - 20, 20, "#ffd23f");
    }
    if (grave) {
      this.word(say("TAP FOR {}", grave.name), grave.x, 352, 24, "#ffffff");
      this.word("R.I.P.", grave.x, 376, 15, "#d8cfff");
    }
    if (stonks) this.drawStonks(stonks);
    if (fine) this.word("EVERYTHING IS FINE.", 330, GAME_H - 112, 18, "#ffffff");
    if (violin) this.word("THE WORLD'S SMALLEST VIOLIN", GAME_W - 235, GAME_H - 22, 14, "#fff3b0");
    if (cool && p.giant < 0.05) this.drawShades(...spot({ x: p.x - p.recoilX, y: p.y }), cool);
  }

  // The line that only goes up.
  drawStonks(left) {
    const ctx = this.ctx;
    const line = [[250, 420], [370, 350], [430, 385], [560, 260], [620, 300], [790, 130]];
    const along = Math.min(1, (2.6 - left) / 0.9) * (line.length - 1);
    const points = line.slice(0, Math.floor(along) + 1);
    const next = line[points.length];
    if (next) {
      const [x, y] = points.at(-1), k = along % 1;
      points.push([x + (next[0] - x) * k, y + (next[1] - y) * k]);
    }
    if (points.length < 2) return;
    const [[ax, ay], [bx, by]] = points.slice(-2);
    const a = Math.atan2(by - ay, bx - ax);
    ctx.save();
    ctx.globalAlpha = Math.min(1, left / 0.4) * 0.5;
    ctx.lineJoin = ctx.lineCap = "round";
    for (const [color, width, head] of [["#2b1650", 30, 40], ["#52ff9c", 18, 32]]) {
      ctx.strokeStyle = ctx.fillStyle = color;
      ctx.lineWidth = width;
      ctx.beginPath();
      points.forEach(([x, y]) => ctx.lineTo(x, y));
      ctx.stroke();
      ctx.lineWidth = 10;
      ctx.beginPath();
      for (const turn of [0, 2.3, -2.3]) ctx.lineTo(bx + Math.cos(a + turn) * head, by + Math.sin(a + turn) * head);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }
    ctx.restore();
    if (left < 1.9) this.word("STONKS", 650, 390, 62, "#ffffff");
  }

  // Lowered onto the hero's nose in jerky steps, one big pixel at a time.
  drawShades(x, y, left) {
    const ctx = this.ctx;
    const pixel = 4;
    const fall = Math.max(0, left - 4.3) / 1.2;
    const top = y - 14 - Math.ceil((fall * 170) / (pixel * 3)) * pixel * 3;
    const start = x - (SHADES[0].length * pixel) / 2 + 4;
    ctx.globalAlpha = Math.min(1, left / 0.3);
    SHADES.forEach((row, j) => [...row].forEach((c, i) => {
      if (c === " ") return;
      ctx.fillStyle = c === "#" ? "#0d0818" : "#ffffff";
      ctx.fillRect(start + i * pixel, top + j * pixel, pixel + 0.3, pixel + 0.3);
    }));
    ctx.globalAlpha = 1;
    if (!fall && left > 2.6) this.word("TOO COOL", x + 100, y - 34, 26, "#8fe8ff");
  }

  // Tap when the closing ring is inside the green band.
  drawRescue({ combat, player: p, feedback }) {
    const ctx = this.ctx;
    const { left } = combat.rescue;
    const now = left <= RESCUE_WINDOW;
    const flip = Math.cos(feedback.roll) < 0 ? -1 : 1;
    const x = GAME_W / 2 + (p.x - GAME_W / 2) * flip, y = GAME_H / 2 + (p.y - GAME_H / 2) * flip;
    const at = (t) => 26 + t * 128;
    ctx.save();
    ctx.fillStyle = "rgba(16, 4, 36, 0.66)";
    ctx.beginPath();
    ctx.rect(-GAME_W, -GAME_H, GAME_W * 3, GAME_H * 3);
    ctx.arc(x, y, at(RESCUE_WINDOW), 0, Math.PI * 2, true);
    ctx.fill();
    ctx.fillStyle = now ? "rgba(82, 255, 156, 0.5)" : "rgba(82, 255, 156, 0.22)";
    ctx.beginPath();
    ctx.arc(x, y, at(RESCUE_WINDOW), 0, Math.PI * 2);
    ctx.arc(x, y, at(0), 0, Math.PI * 2, true);
    ctx.fill();
    this.circle(x, y, at(left), now ? "#52ff9c" : "#ffffff", 7);
    ctx.restore();
    // Beside the ship, inside the zoomed view.
    const side = x < GAME_W / 2 ? 1 : -1;
    const wy = Math.max(200, Math.min(GAME_H - 190, y));
    this.word("LAST CORNER", x + side * 232, wy - 22, 42, "#ffcf3f");
    this.word(now ? "TAP!" : "WAIT…", x + side * 232, wy + 26, now ? 54 : 34, now ? "#52ff9c" : "#ffffff");
  }

  circle(x, y, r, color, width, alpha = 1) {
    const ctx = this.ctx;
    ctx.globalAlpha = alpha;
    ctx.strokeStyle = color;
    ctx.lineWidth = width;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.stroke();
    ctx.globalAlpha = 1;
  }

  // "Shoot this"
  crosshair(x, y, r) {
    this.circle(x, y, r, "#8fe8ff", 2.5);
    const ctx = this.ctx;
    ctx.beginPath();
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      ctx.moveTo(x + dx * (r - 6), y + dy * (r - 6));
      ctx.lineTo(x + dx * (r + 7), y + dy * (r + 7));
    }
    ctx.stroke();
  }

  chevron(x, y, size, color) {
    const ctx = this.ctx;
    ctx.beginPath();
    ctx.moveTo(x + size * 0.6, y - size);
    ctx.lineTo(x - size * 0.5, y);
    ctx.lineTo(x + size * 0.6, y + size);
    ctx.lineJoin = ctx.lineCap = "round";
    for (const [width, stroke] of [[10, "#2b1650"], [5.5, color]]) {
      ctx.lineWidth = width;
      ctx.strokeStyle = stroke;
      ctx.stroke();
    }
  }

  dashes(lines, color, width) {
    const ctx = this.ctx;
    ctx.save();
    ctx.setLineDash([14, 8]);
    ctx.strokeStyle = color;
    ctx.lineWidth = width;
    ctx.beginPath();
    for (const [x1, y1, x2, y2] of lines) {
      ctx.moveTo(x1, y1);
      ctx.lineTo(x2, y2);
    }
    ctx.stroke();
    ctx.restore();
  }

  // A green four-point star: "this is good for you".
  drawSpark(x, y, r) {
    const ctx = this.ctx;
    ctx.beginPath();
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      const d = i % 2 ? r * 0.42 : r;
      ctx.lineTo(x + Math.cos(a) * d, y + Math.sin(a) * d);
    }
    ctx.closePath();
    ctx.lineWidth = 3;
    ctx.strokeStyle = "#10482a";
    ctx.stroke();
    ctx.fillStyle = "#62f28f";
    ctx.fill();
  }

  // ===================================================================
  // ENEMY & BOSS LABELS (bodies are drawn by Scene3D)
  // ===================================================================
  drawEnemy(e) {
    if (e.aimY !== undefined && e.stage === "HOLD") this.drawSight(e);
    if (e.beam > 0 && e.stage === "HOLD") this.drawBeam(e);
    if (e.hp >= e.maxHp) return;
    this.healthBar(e.x + e.knockX + this.scene3d.outward(e).dx, e.y - e.r * 1.25 - 20, e.r * 2, e.hp / e.maxHp, "#ff3b5c");
  }

  healthBar(x, y, width, ratio, color) {
    const ctx = this.ctx;
    const bar = (inset, w, fill) => {
      ctx.fillStyle = fill;
      ctx.beginPath();
      ctx.roundRect(x - width / 2 + inset, y + inset, w, 9 - inset * 2, 5);
      ctx.fill();
    };
    bar(0, width, "#2b1650");
    if (ratio > 0) bar(2, Math.max(5, (width - 4) * Math.min(1, ratio)), color);
  }

  drawBossWings(boss) {
    if (!boss) return;
    for (const w of boss.wings || []) {
      if (w.destroyed) continue;
      const y = boss.y + w.dy + (w.id === "top" ? -w.r - 18 : w.r + 9);
      this.healthBar(boss.x + w.dx + this.scene3d.outward(boss).dx, y, 46, w.hp / w.maxHp, "#38f9ff");
    }
  }

  // ===================================================================
  // PLAYER HEAT PIPS & ARROW
  // ===================================================================
  drawPlayer(state) {
    const ctx = this.ctx;
    const p = state.player;
    const px = p.x - p.recoilX;
    if (p.giant > 0.05 || p.dash) return;

    if (p.weapon) {
      ctx.lineWidth = 5;
      ctx.lineCap = "round";
      ctx.strokeStyle = p.weaponTimer < 2 && p.weaponTimer % 0.3 < 0.15 ? "#ffffff" : p.weapon.color;
      ctx.beginPath();
      ctx.arc(px, p.y, p.weapon.head ? 54 : 41, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * (p.weaponTimer / p.weapon.time));
      ctx.stroke();
    }

    if (p.heat >= 1) {
      const pips = Math.floor(p.heat);
      for (let k = 0; k < 5; k++) {
        const a = Math.PI + (k - 2) * 0.34;
        const hx = px + Math.cos(a) * 32;
        const hy = p.y + Math.sin(a) * 32;
        ctx.fillStyle = k < pips ? (p.overheat > 0 ? (p.overheat % 0.3 < 0.15 ? "#ffffff" : "#ff2a4d") : pips >= 3 ? "#ff7a3c" : "#ffe047") : "rgba(255,255,255,0.16)";
        ctx.beginPath();
        ctx.arc(hx, hy, k < pips ? 3.2 : 2, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    if (p.invuln > 0 && Math.floor(p.invuln * 18) % 2 === 0) return;
    ctx.fillStyle = "#ffffff";
    const arrowY = p.y + p.dir * 36;
    ctx.beginPath();
    ctx.moveTo(px, arrowY + p.dir * 6);
    ctx.lineTo(px - 5, arrowY);
    ctx.lineTo(px + 5, arrowY);
    ctx.closePath();
    ctx.fill();
  }

  // The row you will punch, and a ring that fills. Let go while it is gold.
  drawWater(level, now) {
    const { ctx } = this;
    const top = GAME_H * (1 - level);
    const wave = (x) => top + Math.sin(x * 0.018 + now * 0.004) * 8;
    ctx.beginPath();
    ctx.moveTo(-GAME_W, GAME_H * 2);
    for (let x = -GAME_W; x <= GAME_W * 2; x += 40) ctx.lineTo(x, wave(x));
    ctx.lineTo(GAME_W * 2, GAME_H * 2);
    ctx.fillStyle = "rgba(30, 120, 230, 0.3)";
    ctx.fill();
    ctx.strokeStyle = "rgba(223, 248, 255, 0.8)";
    ctx.lineWidth = 5;
    ctx.stroke();
    for (let i = 0; i < 16; i++) {
      const y = GAME_H - ((now * (0.05 + (i % 4) * 0.02) + i * 97) % GAME_H);
      if (y > top + 14) this.circle(((i * 173) % GAME_W) + Math.sin(now * 0.002 + i) * 14, y, 4 + (i % 3) * 3, "#dff8ff", 2, 0.6);
    }
  }

  drawCharge({ player: p, tutorial, meta, encounter: { boss } }) {
    if (boss?.dizzy && !p.dash) this.word("SMASH IT!", boss.x, boss.y + boss.r + 46, 36 + Math.sin(performance.now() * 0.012) * 3, "#ffe047");
    if (!p.charge) return;
    const ctx = this.ctx;
    const { reach } = FORMS[p.tier];
    const late = p.held - CHARGE.wait - CHARGE.time;
    const now = late >= 0 && late <= CHARGE.perfect;
    const color = now ? "#ffe047" : p.charge < 0.4 ? "#ffffff" : "#7dffa5";
    ctx.save();
    const glow = ctx.createLinearGradient(p.x, 0, GAME_W, 0);
    glow.addColorStop(0, now ? "rgba(255, 224, 71, 0.55)" : "rgba(255, 255, 255, 0.34)");
    glow.addColorStop(1, "rgba(255, 255, 255, 0)");
    ctx.fillStyle = glow;
    const half = reach * (0.25 + p.charge * 0.75);
    ctx.fillRect(p.x, p.y - half, GAME_W, half * 2);
    ctx.lineCap = "round";
    for (const [width, stroke, k] of [[15, "#2b1650", 1], [9, color, p.charge]]) {
      ctx.lineWidth = width;
      ctx.strokeStyle = stroke;
      ctx.beginPath();
      ctx.arc(p.x, p.y, 46, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * k);
      ctx.stroke();
    }
    ctx.restore();
    const learning = tutorial || (meta.data.counts.smashes || 0) < LESSONS;
    if (p.moves.taps === 3 && !tutorial) this.word("UPPERCUT!", p.x + 20, p.y - 74, 34, "#ff8ad8");
    else if (now || (learning && p.charge === 1)) this.word("LET GO!", p.x, p.y - 74, 34, "#ffe047");
    else if (learning) this.word("HOLD…", p.x, p.y - 74, 28, "#ffffff");
  }

  drawImpact({ x, y, size, color, rot, life, maxLife }) {
    const ctx = this.ctx;
    const k = life / maxLife;
    const r = size * (1.5 - k * 0.7);
    ctx.save();
    ctx.globalAlpha = Math.min(1, k * 2.4);
    ctx.beginPath();
    for (let i = 0; i < 22; i++) {
      const a = rot + (i / 22) * Math.PI * 2;
      const d = i % 2 ? r * 0.52 : r * (0.82 + ((i * 7) % 5) * 0.07);
      ctx.lineTo(x + Math.cos(a) * d, y + Math.sin(a) * d);
    }
    ctx.closePath();
    ctx.lineJoin = "round";
    ctx.lineWidth = 7;
    ctx.strokeStyle = "#2b1650";
    ctx.stroke();
    ctx.fillStyle = color;
    ctx.fill();
    ctx.restore();
  }

  /** Debug-only Evil Genius telemetry. Unreachable in release builds. */
  drawDebugOverlay(state) {
    const ctx = this.ctx;
    if (!state.debug.showGeniusOverlay) return;
    const s = state;
    ctx.save();
    ctx.fillStyle = "rgba(0, 20, 10, 0.84)";
    ctx.fillRect(14, GAME_H - 56, 480, 40);
    ctx.strokeStyle = "#3cff82";
    ctx.strokeRect(14, GAME_H - 56, 480, 40);
    ctx.fillStyle = "#3cff82";
    ctx.font = "bold 11px Fredoka, sans-serif";
    ctx.fillText(
      `EVIL GENIUS v9 // HULL:${s.player.tier + 1}  STYLE:${STYLE_RANKS[s.combat.parryStyleRank].name || "NONE"}  CAMP:${s.combat.edgeCampTimer.toFixed(1)}s`,
      22,
      GAME_H - 39
    );
    ctx.fillText(
      `PB:${s.entities.playerBullets.length} EB:${s.entities.enemyBullets.length} EN:${s.entities.enemies.length} SPLAT:${s.effects.splatters.length} SLOW:${s.feedback.slowMoScale.toFixed(2)}x`,
      22,
      GAME_H - 23
    );
    ctx.restore();
  }
}
