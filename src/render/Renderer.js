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
  STYLE_RANKS,
  isEnemyVulnerable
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

    // 1. Wild swooper warning chevrons
    for (const w of state.hazards.swoopWarnings) {
      if (w.delay > 0) continue;
      const pulse = 0.5 + 0.5 * Math.sin(performance.now() * 0.05);
      ctx.save();
      ctx.globalAlpha = pulse;
      ctx.fillStyle = "#ffe600";
      ctx.font = "bold 18px Fredoka, sans-serif";
      ctx.fillText("<!", GAME_W - 36, w.y + 6);
      ctx.restore();
    }

    // 2. Static enemy laser guns
    for (const l of state.hazards.lasers) {
      if (l.telegraph > 0) {
        const ratio = Math.max(0, Math.min(1, 1 - l.telegraph / l.maxTelegraph));
        const pulse = 0.45 + 0.5 * Math.sin(performance.now() * 0.04);
        ctx.save();
        ctx.setLineDash([14, 8]);
        ctx.strokeStyle = `rgba(255, 42, 133, ${pulse})`;
        ctx.lineWidth = 2 + ratio * 3;
        ctx.beginPath();
        ctx.moveTo(0, l.y);
        ctx.lineTo(GAME_W, l.y);
        ctx.stroke();
        ctx.restore();

        ctx.fillStyle = "#ffffff";
        ctx.font = "bold 12px Fredoka, sans-serif";
        ctx.fillText("LASER!", GAME_W - 74, l.y + 4);
      }
    }

    // 3. Sweeping laser gates
    for (const g of state.hazards.sweepingGates) {
      const yTop = g.centerY - g.halfGap;
      const yBot = g.centerY + g.halfGap;
      if (g.telegraph > 0) {
        const pulse = 0.45 + 0.5 * Math.sin(performance.now() * 0.045);
        ctx.save();
        ctx.fillStyle = "rgba(56, 249, 255, 0.07)";
        ctx.fillRect(0, yTop, GAME_W, g.halfGap * 2);
        ctx.setLineDash([12, 8]);
        ctx.strokeStyle = `rgba(255, 42, 133, ${pulse})`;
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(0, yTop);
        ctx.lineTo(GAME_W, yTop);
        ctx.moveTo(0, yBot);
        ctx.lineTo(GAME_W, yBot);
        ctx.stroke();
        ctx.restore();
      } else {
        ctx.fillStyle = "rgba(82, 255, 156, 0.14)";
        ctx.fillRect(0, yTop, GAME_W, g.halfGap * 2);
      }
    }

    // 4. Enemies, boss & enemy bullets (before the parry spotlight dim)
    for (const e of state.entities.enemies) this.drawEnemy(e);
    this.drawBoss(state);

    const p = state.player;
    for (const b of state.entities.enemyBullets) {
      const inParry = state.phase === "PLAYING" && Math.hypot(b.x - p.x, b.y - p.y) <= PARRY_RADIUS;

      if (b.isRicochet && b.bouncesLeft > 0) {
        const targetWallY = b.vy < 0 ? TOP_BOUND + 6 : BOTTOM_BOUND - 6;
        const tWall = (targetWallY - b.y) / b.vy;
        if (tWall > 0 && tWall < 1.3) {
          const hitX = b.x + b.vx * tWall;
          ctx.save();
          ctx.setLineDash([5, 6]);
          ctx.strokeStyle = "rgba(56, 249, 255, 0.32)";
          ctx.lineWidth = 1.5;
          ctx.beginPath();
          ctx.moveTo(b.x, b.y);
          ctx.lineTo(hitX, targetWallY);
          ctx.lineTo(hitX + b.vx * 0.45, targetWallY - b.vy * 0.45);
          ctx.stroke();
          ctx.restore();
        }
      }

      if (inParry) {
        ctx.strokeStyle = "#ffe047";
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        ctx.arc(b.x, b.y, b.r + 8, 0, Math.PI * 2);
        ctx.stroke();
      }
      if (b.isClusterBomb) {
        ctx.fillStyle = "#ffffff";
        ctx.font = "bold 10px Fredoka, sans-serif";
        ctx.textAlign = "center";
        ctx.fillText("SHOOT!", b.x, b.y - b.r - 8);
        ctx.textAlign = "left";
      }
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

    // 8. Floating callouts
    ctx.textAlign = "center";
    for (const f of state.effects.floatTexts) {
      ctx.globalAlpha = Math.max(0, f.life / f.maxLife);
      ctx.fillStyle = f.color;
      ctx.font = `700 ${f.size}px Fredoka, sans-serif`;
      ctx.lineWidth = 4;
      ctx.lineJoin = "round";
      ctx.strokeStyle = "#2b1650";
      ctx.strokeText(f.text, f.x, f.y);
      ctx.fillText(f.text, f.x, f.y);
    }
    ctx.globalAlpha = 1;
    ctx.textAlign = "left";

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

  // ===================================================================
  // ENEMY & BOSS LABELS (bodies are drawn by Scene3D)
  // ===================================================================
  drawEnemy(e) {
    if (e.isBloater || e.maxHp < 14 || !isEnemyVulnerable(e)) return;
    const ctx = this.ctx;
    const bw = 42;
    const x = e.x + e.knockX - bw / 2;
    const y = e.y - e.r - 16;
    ctx.fillStyle = "rgba(0,0,0,0.72)";
    ctx.fillRect(x, y, bw, 5);
    ctx.fillStyle = "#ffe047";
    ctx.fillRect(x, y, bw * Math.max(0, e.hp / e.maxHp), 5);
  }

  // ===================================================================
  // BOSSES
  // ===================================================================
  drawBossWings(boss) {
    const ctx = this.ctx;
    for (const w of boss.wings || []) {
      if (w.destroyed) continue;
      const bw = 38;
      const by = w.dy + (w.id === "top" ? -w.r - 12 : w.r + 7);
      ctx.fillStyle = "rgba(0,0,0,0.8)";
      ctx.fillRect(w.dx - bw / 2, by, bw, 5);
      ctx.fillStyle = "#38f9ff";
      ctx.fillRect(w.dx - bw / 2, by, bw * Math.max(0, w.hp / w.maxHp), 5);
    }
  }

  drawBoss(state) {
    const ctx = this.ctx;
    const boss = state.encounter.boss;
    if (!boss) return;
    ctx.save();
    // Jitter was rolled in EncounterSystem.updateBoss — read-only here.
    ctx.translate(boss.x + boss.jitterX, boss.y + boss.jitterY);
    this.drawBossWings(boss);

    if (!boss.dying) {
      ctx.font = "bold 13px Fredoka, sans-serif";
      ctx.textAlign = "center";
      const beatLabel =
        boss.beat === "SHOWTIME"
          ? "SHIELDED — WATCH THIS!"
          : boss.beat === "ATTACK"
            ? boss.phaseBroken
              ? "PHASE 2 — DODGE!"
              : "DODGE & PARRY!"
            : "VULNERABLE! 1.5x CRIT!";
      ctx.fillStyle =
        boss.beat === "SHOWTIME" ? "#4ef2ff" : boss.beat === "ATTACK" ? "#ff2a85" : "#ffe600";
      const labelY = boss.wings && !boss.wings[1].destroyed ? boss.r + 56 : boss.r + 36;
      ctx.fillText(beatLabel, 0, labelY);
      ctx.textAlign = "left";
    }
    ctx.restore();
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
    ctx.fillStyle = "rgba(78, 242, 255, 0.58)";
    const arrowY = p.y + p.dir * 27;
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
