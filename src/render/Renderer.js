/**
 * LAST CORNER: SHAPE UP! — render/Renderer.js
 * ---------------------------------------------------------------------------
 * The 2D layer over Scene3D: in-world labels, health bars and line FX.
 * Menus and HUD are HTML, in ui/Overlay.js.
 *
 * The renderer is strictly READ-ONLY: it never mutates game state and it
 * never calls Math.random(). Every random-looking visual value (graze-arc
 * lightning midpoints, boss death jitter, exhaust-flame flicker, screen
 * shake offsets) is generated during updates and simply replayed here.
 * ---------------------------------------------------------------------------
 */
import {
  GAME_W,
  GAME_H,
  TOP_BOUND,
  BOTTOM_BOUND,
  PARRY_RADIUS,
  STYLE_RANKS
} from "../config.js";
import { Scene3D } from "./Scene3D.js";
import { Overlay } from "../ui/Overlay.js";

export class Renderer {
  /** @param {HTMLCanvasElement} canvas validated 960x540 canvas */
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext("2d");
    this.scene3d = new Scene3D(document.getElementById("world"));
    this.overlay = new Overlay();
    window.addEventListener("resize", () => this.resize());
    this.resize();
  }

  // Scales the playfield to the window; drawing stays in 960x540 units.
  resize() {
    const scale = Math.min(window.innerWidth / GAME_W, window.innerHeight / GAME_H);
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.canvas.style.width = `${GAME_W * scale}px`;
    this.canvas.style.height = `${GAME_H * scale}px`;
    this.canvas.width = Math.round(GAME_W * scale * dpr);
    this.canvas.height = Math.round(GAME_H * scale * dpr);
    this.ctx.setTransform(scale * dpr, 0, 0, scale * dpr, 0, 0);
    this.scene3d.resize(window.innerWidth, window.innerHeight, scale);
  }

  // ===================================================================
  // MAIN ORCHESTRATION (layer order preserved from the original render())
  // ===================================================================
  render(state) {
    const ctx = this.ctx;

    this.scene3d.render(state);
    ctx.clearRect(0, 0, GAME_W, GAME_H);

    // ---------------- LAYER 1: shaken labels & line FX -------------
    ctx.save();
    const fb = state.feedback;
    if (fb.shakeTime > 0) {
      // Offsets precomputed once per frame by Game.updateFrame().
      ctx.translate(fb.shakeX, fb.shakeY);
    }

    this.overlay.render(state);
    if (state.phase === "TITLE") {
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
        this.chevron(GAME_W - 26 - i * 20, w.y, 12, "#ff2a4d");
      }
      ctx.globalAlpha = 1;
    }

    // Laser about to fire: a band that narrows onto the beam
    for (const l of state.hazards.lasers) {
      if (l.telegraph <= 0) continue;
      const left = Math.max(0, l.telegraph / l.maxTelegraph);
      ctx.fillStyle = `rgba(255, 31, 74, ${0.16 + 0.12 * Math.sin(now * 0.04)})`;
      ctx.fillRect(0, l.y - 13 - left * 26, GAME_W, 26 + left * 52);
      this.dashes([[0, l.y, GAME_W, l.y]], "#ff1f4a", 2 + (1 - left) * 3);
    }

    // Sweeping gates: the green lane is safe
    for (const g of state.hazards.sweepingGates) {
      const top = g.centerY - g.halfGap;
      const bottom = g.centerY + g.halfGap;
      ctx.fillStyle = "rgba(82, 255, 156, 0.14)";
      ctx.fillRect(0, top, GAME_W, g.halfGap * 2);
      if (g.telegraph > 0) this.dashes([[0, top, GAME_W, top], [0, bottom, GAME_W, bottom]], "#ff1f4a", 3);
    }

    for (const e of state.entities.enemies) this.drawEnemy(e);
    this.drawBossWings(state.encounter.boss);

    for (const b of state.entities.enemyBullets) {
      const distance = Math.hypot(b.x - p.x, b.y - p.y);
      const inReach = state.phase === "PLAYING" && distance <= PARRY_RADIUS;

      if (b.isRicochet && b.bouncesLeft > 0) {
        const wallY = b.vy < 0 ? TOP_BOUND + 6 : BOTTOM_BOUND - 6;
        const t = (wallY - b.y) / b.vy;
        if (t > 0 && t < 1.3) {
          const hitX = b.x + b.vx * t;
          this.dashes([[b.x, b.y, hitX, wallY], [hitX, wallY, hitX + b.vx * 0.45, wallY - b.vy * 0.45]], "rgba(255, 90, 120, 0.6)", 1.5);
        }
      }
      // The ring closes on the coin; when it touches, flip.
      if (b.isParryOrb && b.x > p.x - 20 && !inReach && distance < 270) {
        const gap = Math.min(60, (distance - PARRY_RADIUS) * 0.28);
        this.circle(b.x, b.y, b.r + 9 + gap, "#ffcf3f", 3, 1 - gap / 80);
      }
      if (inReach) this.circle(b.x, b.y, b.r + 9, "#ffffff", 4);
      if (b.isClusterBomb) this.crosshair(b.x, b.y, b.r + 14 + Math.sin(now * 0.01) * 2);
    }
    if (state.tutorial && state.tutorial.step === 2) {
      for (const e of state.entities.enemies) this.crosshair(e.x, e.y, e.r + 16 + Math.sin(now * 0.01) * 3);
    }

    // 5. Anime parry micro-spotlight dim + diagonal speed lines
    if (state.combat.parrySpotlightTimer > 0) {
      const spAlpha = Math.min(1, state.combat.parrySpotlightTimer / 0.14);
      ctx.save();
      ctx.fillStyle = `rgba(4, 2, 14, ${0.24 * spAlpha})`;
      ctx.fillRect(-20, -20, GAME_W + 40, GAME_H + 40);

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

    // 6. Dodge ripples & graze arcs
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
        ctx.lineTo(dr.x + w, dr.y);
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

    for (const ga of state.effects.grazeArcs) {
      ctx.save();
      ctx.globalAlpha = Math.max(0, ga.life / ga.maxLife);
      ctx.strokeStyle = "#ffffff";
      ctx.lineWidth = 2.5;
      // Lightning midpoint was rolled once at spawn (EffectsSystem).
      ctx.beginPath();
      ctx.moveTo(ga.x1, ga.y1);
      ctx.lineTo(ga.mx, ga.my);
      ctx.lineTo(ga.x2, ga.y2);
      ctx.stroke();
      ctx.strokeStyle = "#38f9ff";
      ctx.lineWidth = 4;
      ctx.globalAlpha *= 0.45;
      ctx.stroke();
      ctx.restore();
    }

    // 7. Player heat pips & direction arrow
    if (state.phase === "PLAYING") {
      this.drawPlayer(state);
    }

    for (const r of state.effects.rewards) this.drawSpark(r.x, r.y, 6);

    // END world shake transform
    ctx.restore();

    // ---------------- LAYER 2: rock-solid unshaken UI ----------------
    if (fb.slowMoTimer > 0) {
      ctx.fillStyle = "rgba(63, 216, 245, 0.08)";
      ctx.fillRect(0, 0, GAME_W, GAME_H);
    }
    if (fb.edgeFlashTimer > 0) {
      ctx.save();
      ctx.fillStyle = fb.edgeFlashColor;
      ctx.globalAlpha = Math.min(0.18, fb.edgeFlashTimer * 0.5);
      ctx.fillRect(0, 0, GAME_W, GAME_H);
      ctx.restore();
    }

    this.drawDebugOverlay(state);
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
    this.healthBar(e.x + e.knockX, e.y - e.r * 1.25 - 20, e.r * 2, e.hp / e.maxHp, "#ff3b5c");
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
      const y = boss.y + boss.jitterY + w.dy + (w.id === "top" ? -w.r - 18 : w.r + 9);
      this.healthBar(boss.x + boss.jitterX + w.dx, y, 46, w.hp / w.maxHp, "#38f9ff");
    }
  }

  // ===================================================================
  // PLAYER HEAT PIPS & ARROW
  // ===================================================================
  drawPlayer(state) {
    const ctx = this.ctx;
    const p = state.player;
    const px = p.x - p.recoilX;

    if (p.heatPips >= 1) {
      const pips = Math.floor(p.heatPips);
      for (let k = 0; k < 5; k++) {
        const a = Math.PI + (k - 2) * 0.34;
        const hx = px + Math.cos(a) * 32;
        const hy = p.y + Math.sin(a) * 32;
        ctx.fillStyle = k < pips ? (pips >= 5 ? "#00f0ff" : "#ffe047") : "rgba(255,255,255,0.16)";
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
