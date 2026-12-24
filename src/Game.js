/**
 * LAST CORNER: SHAPE UP! — Game.js
 * ---------------------------------------------------------------------------
 * The conductor. Owns the single authoritative game state object, the
 * lifecycle (title -> run -> game over -> run), the fixed-timestep
 * simulation and the render/update orchestration.
 *
 * Architecture rule: Game owns the state. Systems operate on that state.
 * The Renderer only reads it.
 *
 *  - The state object and its collection references are STABLE across
 *    resets: arrays are cleared with `.length = 0`, never replaced.
 *  - The simulation runs at a FIXED 1/60 s timestep via an accumulator
 *    (fix E: fast projectiles can no longer tunnel at low frame rates).
 *    Slow-motion scales the dt inside each step, so real-time cosmetic
 *    timers keep their original rates.
 *  - The animation loop stops scheduling frames after the FIRST fatal
 *    error, keeps the error in the console and shows a readable overlay
 *    (fix F) instead of flooding the console forever.
 * ---------------------------------------------------------------------------
 */
import {
  GAME_W,
  GAME_H,
  PLAYER_X,
  FIXED_DT,
  MAX_SIM_STEPS,
  MAX_FRAME_DT,
  ERAS,
  JUICE_COLORS,
  DEBUG
} from "./config.js";
import { SoundFX } from "./systems/AudioSystem.js";
import { EffectsSystem } from "./systems/EffectsSystem.js";
import { InputController } from "./systems/InputController.js";
import { CombatSystem, createPlayer } from "./systems/CombatSystem.js";
import { EncounterSystem } from "./systems/EncounterSystem.js";
import { Renderer } from "./render/Renderer.js";
import { ShareCard } from "./ui/ShareCard.js";
import { EvilGenius } from "./director/EvilGenius.js";

// =====================================================================
// STATE FACTORY
// =====================================================================

function createStars() {
  return Array.from({ length: 65 }, () => ({
    x: Math.random() * GAME_W,
    y: Math.random() * GAME_H,
    s: 1 + Math.random() * 2.2,
    v: 32 + Math.random() * 90
  }));
}

function initAttractEntities(attract) {
  attract.dodos = [];
  for (let i = 0; i < 4; i++) {
    attract.dodos.push({
      x: 560 + i * 95,
      y: 120 + i * 85,
      baseY: 120 + i * 85,
      phase: i * 1.4,
      isBloater: i === 2,
      color: JUICE_COLORS[i % JUICE_COLORS.length]
    });
  }
}

function createAttractState() {
  const attract = {
    shipY: GAME_H * 0.52,
    shipDir: -1,
    flipTimer: 0.7,
    squashX: 1,
    squashY: 1,
    phase: 0,
    bullets: [],
    dodos: [],
    sparks: [],
    splats: [],
    ripples: []
  };
  initAttractEntities(attract);
  return attract;
}

/**
 * Creates the single game state object. Collections are created ONCE and
 * only ever cleared in place, so every system can safely hold the state.
 */
function createGameState() {
  return {
    phase: "TITLE", // TITLE | PLAYING | GAMEOVER

    player: createPlayer(),

    entities: {
      playerBullets: [],
      enemyBullets: [],
      enemies: []
    },

    hazards: {
      lasers: [],
      sweepingGates: [],
      swoopWarnings: [],
      playerBeams: []
    },

    encounter: {
      boss: null,
      activeFormations: new Map(),
      beatIndex: 0 // mirror of director.beatIndex, read by the HUD
    },

    effects: {
      particles: [],
      rings: [],
      splatters: [],
      brokenShards: [],
      dodgeRipples: [],
      grazeArcs: [],
      floatTexts: []
    },

    run: {
      score: 0,
      kills: 0,
      perfectFlips: 0,
      grazes: 0,
      waveClears: 0,
      wingsDestroyed: 0,
      bossesCracked: 0,
      runTime: 0,
      noHitMult: 1,
      maxNoHitMult: 1,
      peakTier: 1,
      highestEra: 0,
      isNewBest: false,
      bestScore: 0
    },

    combat: {
      comboChain: 0,
      comboChainTimer: 0,
      juiceChainCount: 0,
      juiceChainTimer: 0,
      parryStyleRank: 0, // 0..4 (SHARP -> STYLISH -> SURGICAL -> MATH GOD!)
      peakStyleRank: 0,
      parrySpotlightTimer: 0,
      parrySpotX: PLAYER_X,
      parrySpotY: GAME_H * 0.5,
      pendingBulletClear: false,
      edgeCampTimer: 0,
      edgeCampSide: 0,
      activeCampSide: 0
    },

    feedback: {
      shakeTime: 0,
      shakeMag: 0,
      shakeX: 0,
      shakeY: 0,
      hitstop: 0,
      edgeFlashTimer: 0,
      edgeFlashColor: "#4ef2ff",
      slowMoTimer: 0,
      slowMoScale: 1.0,
      rgbGlitchTimer: 0,
      victoryBannerTimer: 0,
      victoryBannerName: "",
      victoryBannerBonus: 0,
      multPopTimer: 0,
      gameOverLockout: 0
    },

    ui: {
      tickerTimer: 0,
      tickerTitle: "",
      tickerSub: "",
      tickerColor: "#ffffff"
    },

    era: ERAS[0], // mirror of the director's current era

    background: {
      stars: createStars(),
      bgScroll: 0,
      discoPulse: 0
    },

    attract: createAttractState(),

    debug: {
      showGeniusOverlay: false // only togglable in debug builds (G key)
    }
  };
}

// =====================================================================
// GAME
// =====================================================================

export class Game {
  /**
   * @param {HTMLCanvasElement} canvas validated 960x540 canvas
   * @param {Object} [opts]
   * @param {HTMLButtonElement|null} [opts.copyCardBtn]
   */
  constructor(canvas, opts = {}) {
    this.canvas = canvas;
    this.state = createGameState();

    // --- systems (wired through one shared context object) ---
    this.sfx = new SoundFX();
    this.director = new EvilGenius(GAME_W, GAME_H);
    this.renderer = new Renderer(canvas);

    const gameCtx = (this.gameCtx = {
      game: this,
      state: this.state,
      sfx: this.sfx,
      director: this.director,
      fx: null,
      combat: null,
      encounters: null
    });
    this.fx = new EffectsSystem(gameCtx);
    this.combat = new CombatSystem(gameCtx);
    this.encounters = new EncounterSystem(gameCtx);
    gameCtx.fx = this.fx;
    gameCtx.combat = this.combat;
    gameCtx.encounters = this.encounters;

    // --- persistence + share button ---
    this.shareCard = new ShareCard(opts.copyCardBtn || null, () => this.buildShareStats());
    this.state.run.bestScore = this.shareCard.loadBestScore();

    // --- input ---
    this.input = new InputController(canvas, {
      onTap: () => this.onTap(),
      onToggleMute: () => this.toggleMute(),
      onToggleOverlay: () => this.toggleDebugOverlay(),
      debugEnabled: DEBUG
    });

    // --- loop bookkeeping ---
    this.accumulator = 0;
    this.lastTime = performance.now();
    this.fatalShown = false;
  }

  // ===================================================================
  // LIFECYCLE
  // ===================================================================

  /** Starts the crash-resilient animation loop. */
  start() {
    const frame = (now) => {
      try {
        this.tick(now);
      } catch (err) {
        // FIX [F]: catch the first fatal error, STOP scheduling frames,
        // keep the error in the console and tell the player what happened.
        console.error("Game loop error:", err);
        this.showFatalError(err);
        return;
      }
      requestAnimationFrame(frame);
    };
    requestAnimationFrame(frame);
  }

  tick(now) {
    const realDt = Math.min(MAX_FRAME_DT, Math.max(0, (now - this.lastTime) / 1000));
    this.lastTime = now;
    this.updateFrame(realDt);
    this.renderer.render(this.state);
  }

  /** Primary action from any input device. */
  onTap() {
    this.sfx.unlock();
    const s = this.state;
    if (s.phase === "TITLE") {
      this.startRun();
      return;
    }
    if (s.phase === "GAMEOVER") {
      if (s.feedback.gameOverLockout <= 0) this.startRun();
      return;
    }
    this.combat.handleTap();
  }

  toggleMute() {
    this.sfx.muted = !this.sfx.muted;
  }

  toggleDebugOverlay() {
    if (DEBUG) {
      this.state.debug.showGeniusOverlay = !this.state.debug.showGeniusOverlay;
    }
  }

  /** Full reset for a new run. Collection references stay STABLE. */
  startRun() {
    const s = this.state;

    this.shareCard.showCopyButton(false);
    this.director.reset();
    s.player = createPlayer();

    s.entities.playerBullets.length = 0;
    s.entities.enemyBullets.length = 0;
    s.entities.enemies.length = 0;
    s.hazards.lasers.length = 0;
    s.hazards.sweepingGates.length = 0;
    s.hazards.swoopWarnings.length = 0;
    s.hazards.playerBeams.length = 0;
    s.effects.particles.length = 0;
    s.effects.rings.length = 0;
    s.effects.splatters.length = 0;
    s.effects.brokenShards.length = 0;
    s.effects.dodgeRipples.length = 0;
    s.effects.grazeArcs.length = 0;
    s.effects.floatTexts.length = 0;
    s.encounter.activeFormations.clear();
    s.encounter.boss = null;
    s.encounter.beatIndex = 0;

    s.combat.comboChain = 0;
    s.combat.comboChainTimer = 0;
    s.combat.juiceChainCount = 0;
    s.combat.juiceChainTimer = 0;
    s.combat.parryStyleRank = 0;
    s.combat.peakStyleRank = 0;
    s.combat.parrySpotlightTimer = 0;
    s.combat.pendingBulletClear = false;
    s.combat.edgeCampTimer = 0;
    s.combat.edgeCampSide = 0;
    s.combat.activeCampSide = 0;

    s.run.score = 0;
    s.run.kills = 0;
    s.run.perfectFlips = 0;
    s.run.grazes = 0;
    s.run.waveClears = 0;
    s.run.wingsDestroyed = 0;
    s.run.bossesCracked = 0;
    s.run.runTime = 0;
    s.run.noHitMult = 1;
    s.run.maxNoHitMult = 1;
    s.run.peakTier = 1;
    s.run.highestEra = 0;
    s.run.isNewBest = false;

    s.feedback.shakeTime = 0;
    s.feedback.shakeMag = 0;
    s.feedback.shakeX = 0;
    s.feedback.shakeY = 0;
    s.feedback.hitstop = 0;
    s.feedback.edgeFlashTimer = 0;
    s.feedback.edgeFlashColor = "#4ef2ff";
    s.feedback.slowMoTimer = 0;
    s.feedback.slowMoScale = 1.0;
    s.feedback.rgbGlitchTimer = 0;
    s.feedback.victoryBannerTimer = 0;
    s.feedback.victoryBannerName = "";
    s.feedback.victoryBannerBonus = 0;
    s.feedback.multPopTimer = 0;
    s.feedback.gameOverLockout = 0;

    s.era = ERAS[0];
    this.accumulator = 0;
    this.showTicker(
      `${ERAS[0].code} // ${ERAS[0].name}`,
      "POP BLOATERS FOR CHAIN BLASTS • PARRY TO CLIMB STYLE RANKS!",
      ERAS[0].accent,
      3.0
    );
    s.phase = "PLAYING";
  }

  enterGameOver() {
    const s = this.state;
    s.phase = "GAMEOVER";
    s.feedback.gameOverLockout = 0.55;
    if (s.run.score > s.run.bestScore) {
      s.run.bestScore = Math.floor(s.run.score);
      s.run.isNewBest = true;
      this.shareCard.saveBestScore(s.run.bestScore);
    } else {
      s.run.isNewBest = false;
    }
    this.shareCard.showCopyButton(true);
  }

  // ===================================================================
  // SHARED STATE MUTATIONS (used by both combat and encounters)
  // ===================================================================

  addScore(basePoints) {
    this.state.run.score += basePoints * this.state.run.noHitMult;
  }

  bumpNoHitMultiplier() {
    const s = this.state;
    if (s.run.noHitMult < 5) {
      s.run.noHitMult++;
      s.run.maxNoHitMult = Math.max(s.run.maxNoHitMult, s.run.noHitMult);
      s.feedback.multPopTimer = 0.55;
      this.fx.spawnFloatText(GAME_W - 92, 68, `STREAK x${s.run.noHitMult}!`, "#ffe600", 16);
    } else {
      s.feedback.multPopTimer = 0.35;
    }
  }

  showTicker(title, sub, color, duration = 2.6) {
    const ui = this.state.ui;
    ui.tickerTitle = title;
    ui.tickerSub = sub;
    ui.tickerColor = color;
    ui.tickerTimer = duration;
  }

  /** Wipes enemy bullets + lasers + gates (era shifts, boss spawn, phase 2). */
  clearEnemyThreats() {
    const s = this.state;
    const eBullets = s.entities.enemyBullets;
    const count = Math.min(8, eBullets.length);
    for (let i = 0; i < count; i++) {
      const b = eBullets[i];
      this.fx.spawnParticles(b.x, b.y, "#ffe047", 2, 85);
    }
    eBullets.length = 0;
    s.hazards.lasers.length = 0;
    s.hazards.sweepingGates.length = 0;
  }

  buildShareStats() {
    const r = this.state.run;
    return {
      runTime: r.runTime,
      score: r.score,
      maxNoHitMult: r.maxNoHitMult,
      peakTier: r.peakTier,
      bossesCracked: r.bossesCracked,
      perfectFlips: r.perfectFlips,
      peakStyleRank: this.state.combat.peakStyleRank,
      grazes: r.grazes,
      wingsDestroyed: r.wingsDestroyed,
      highestEra: r.highestEra
    };
  }

  // ===================================================================
  // PER-FRAME UPDATE (real time)
  // ===================================================================
  updateFrame(realDt) {
    const s = this.state;
    const fb = s.feedback;

    // ---- TITLE: attract-mode demo ----
    if (s.phase === "TITLE") {
      s.background.bgScroll += realDt * 85;
      this.updateStars(realDt * 0.7);
      this.updateAttract(realDt);
      return;
    }

    // ---- Hitstop: full freeze frame (matches the original behaviour) ----
    if (s.phase === "PLAYING" && fb.hitstop > 0) {
      fb.hitstop -= realDt;
      return;
    }

    // ---- Slow-mo bookkeeping (the scale applies to the frame in which
    //      the timer expires, exactly like the original) ----
    let dtScale = 1;
    if (fb.slowMoTimer > 0) {
      fb.slowMoTimer -= realDt;
      dtScale = fb.slowMoScale;
      if (fb.slowMoTimer <= 0) fb.slowMoScale = 1.0;
    }

    // ---- Background (dt-based, per frame as before) ----
    const frameDt = realDt * dtScale;
    s.background.bgScroll += frameDt * (115 + this.director.getDifficulty() * 55);
    s.background.discoPulse += frameDt * (Math.PI * 2 * (s.era.bpm / 60));
    this.updateStars(frameDt * (s.phase === "PLAYING" ? 1.55 : 0.55));

    // ---- GAME OVER: lockout + FX only ----
    if (s.phase === "GAMEOVER") {
      if (fb.gameOverLockout > 0) fb.gameOverLockout -= realDt;
      this.fx.update(realDt);
      return;
    }

    // ---- PLAYING: real-time cosmetic timers (original rawDt usage) ----
    const p = s.player;
    s.run.runTime += realDt;

    if (p.heatDecayTimer > 0) {
      p.heatDecayTimer -= realDt;
    } else if (p.heatPips > 0) {
      p.heatPips = Math.max(0, p.heatPips - realDt * 2.4);
    }

    if (s.combat.juiceChainTimer > 0) {
      s.combat.juiceChainTimer -= realDt;
      if (s.combat.juiceChainTimer <= 0) s.combat.juiceChainCount = 0;
    }
    if (fb.multPopTimer > 0) fb.multPopTimer -= realDt;
    if (s.combat.parrySpotlightTimer > 0) {
      s.combat.parrySpotlightTimer = Math.max(0, s.combat.parrySpotlightTimer - realDt);
    }
    if (fb.shakeTime > 0) fb.shakeTime -= realDt;
    if (fb.edgeFlashTimer > 0) fb.edgeFlashTimer -= realDt;
    if (fb.rgbGlitchTimer > 0) fb.rgbGlitchTimer -= realDt;
    if (s.ui.tickerTimer > 0) s.ui.tickerTimer -= realDt;
    if (fb.victoryBannerTimer > 0) fb.victoryBannerTimer -= realDt;

    // Screen-shake offsets are rolled ONCE per frame here, so the renderer
    // never needs Math.random().
    if (fb.shakeTime > 0) {
      fb.shakeX = (Math.random() - 0.5) * fb.shakeMag * 2;
      fb.shakeY = (Math.random() - 0.5) * fb.shakeMag * 2;
    }

    this.combat.updatePlayerBeams(realDt);
    this.fx.update(realDt);

    // ---- Fixed-step simulation (fix E: no tunneling at low FPS) ----
    this.accumulator += realDt;
    const maxAccum = FIXED_DT * MAX_SIM_STEPS;
    if (this.accumulator > maxAccum) this.accumulator = maxAccum; // drop backlog, never spiral
    let steps = 0;
    while (this.accumulator >= FIXED_DT && steps < MAX_SIM_STEPS) {
      this.accumulator -= FIXED_DT;
      this.stepSimulation(FIXED_DT, dtScale);
      steps++;
      if (s.phase !== "PLAYING") {
        this.accumulator = 0;
        break;
      }
    }
  }

  /** One fixed simulation step. Order preserved from the original update(). */
  stepSimulation(fixedDt, dtScale) {
    const s = this.state;
    const p = s.player;
    // Slow-motion scales the simulation dt inside the step; cosmetic decays
    // embedded in entity updates keep real time via rawStep (per-second
    // rates are identical to the original 60 fps behaviour).
    const dt = fixedDt * dtScale;
    const rawStep = fixedDt;

    if (p.overdriveTimer > 0) {
      p.overdriveTimer = Math.max(0, p.overdriveTimer - dt);
    } else {
      p.momentum = Math.max(0, p.momentum - 8 * dt);
    }

    if (s.combat.comboChainTimer > 0) {
      s.combat.comboChainTimer -= dt;
      if (s.combat.comboChainTimer <= 0) s.combat.comboChain = 0;
    }

    this.addScore(dt * 15 * (1 + p.tier * 0.25) * (p.overdriveTimer > 0 ? 1.5 : 1));

    this.sfx.updateMusic(dt, s.era, !(s.encounter.boss && s.encounter.boss.dying));

    this.combat.updateEdgeCamp(dt);

    // 1. Evil Genius director
    const commands = this.director.update(
      dt,
      p.tier,
      s.entities.enemies.length,
      s.hazards.swoopWarnings.length,
      s.encounter.boss !== null,
      p.y,
      p.dir,
      s.combat.activeCampSide
    );
    for (const cmd of commands) {
      this.encounters.executeCommand(cmd);
      if (s.phase !== "PLAYING") return;
    }
    s.encounter.beatIndex = this.director.beatIndex;

    // 2. Wild swooper warning chevrons
    this.encounters.updateSwoopWarnings(dt);

    // 3./4. Tap-to-flip rail movement + light sidearm
    this.combat.updatePlayer(dt, rawStep);

    // 5. Player projectiles
    this.combat.updatePlayerProjectiles(dt);

    // 7. Enemies
    this.encounters.updateEnemies(dt, rawStep);
    if (s.phase !== "PLAYING") return;

    // 8. Boss
    if (s.encounter.boss) {
      this.encounters.updateBoss(dt, rawStep, s.combat.activeCampSide);
      if (s.phase !== "PLAYING") return;
    }

    // 9. Static telegraphed laser guns
    this.encounters.updateLasers(dt);
    if (s.phase !== "PLAYING") return;

    // 10. Sweeping laser gates
    this.encounters.updateSweepingGates(dt);
    if (s.phase !== "PLAYING") return;

    // 11. Enemy bullets + graze arcs (+ in-place post-hit clear)
    this.combat.updateEnemyProjectiles(dt, rawStep);
  }

  updateStars(dt) {
    const stars = this.state.background.stars;
    for (const st of stars) {
      st.x -= st.v * dt;
      if (st.x < -4) {
        st.x = GAME_W + 4;
        st.y = Math.random() * GAME_H;
      }
    }
  }

  // ===================================================================
  // LIVE ATTRACT-MODE DEMO (title screen background)
  // ===================================================================
  updateAttract(dt) {
    const a = this.state.attract;
    a.phase += dt;
    a.shipY += a.shipDir * 195 * dt;
    if (a.shipY < 90) {
      a.shipY = 90;
      a.shipDir = 1;
      a.squashX = 1.3;
      a.squashY = 0.7;
    } else if (a.shipY > GAME_H - 80) {
      a.shipY = GAME_H - 80;
      a.shipDir = -1;
      a.squashX = 1.3;
      a.squashY = 0.7;
    }

    a.flipTimer -= dt;
    if (a.flipTimer <= 0) {
      a.flipTimer = 0.65 + Math.random() * 0.55;
      a.ripples.push({ x: 165, y: a.shipY, dir: a.shipDir, life: 0.26, maxLife: 0.26 });
      a.shipDir *= -1;
      a.squashX = 1.32;
      a.squashY = 0.68;
      for (const ang of [-0.28, -0.09, 0.09, 0.28]) {
        a.bullets.push({ x: 185, y: a.shipY, vx: Math.cos(ang) * 760, vy: Math.sin(ang) * 760 });
      }
    }

    a.squashX += (1 - a.squashX) * Math.min(1, dt * 18);
    a.squashY += (1 - a.squashY) * Math.min(1, dt * 18);

    for (let i = a.bullets.length - 1; i >= 0; i--) {
      const b = a.bullets[i];
      b.x += b.vx * dt;
      b.y += b.vy * dt;
      if (b.x > GAME_W + 20 || b.y < 0 || b.y > GAME_H) a.bullets.splice(i, 1);
    }

    for (const d of a.dodos) {
      d.phase += dt * 3;
      d.x -= (d.isBloater ? 72 : 115) * dt;
      d.y = d.baseY + Math.sin(d.phase) * 32;

      for (let j = a.bullets.length - 1; j >= 0; j--) {
        const b = a.bullets[j];
        if (Math.hypot(b.x - d.x, b.y - d.y) < 28) {
          a.bullets.splice(j, 1);
          if (d.isBloater) {
            a.splats.push({ x: d.x, y: d.y, color: d.color, life: 4.5, maxLife: 4.5 });
            if (a.splats.length > 8) a.splats.shift();
          }
          for (let k = 0; k < 10; k++) {
            const ang = Math.random() * Math.PI * 2;
            const sp = 90 + Math.random() * 140;
            a.sparks.push({
              x: d.x,
              y: d.y,
              vx: Math.cos(ang) * sp,
              vy: Math.sin(ang) * sp,
              color: d.isBloater ? d.color : "#ff9f1c",
              life: 0.45
            });
          }
          d.x = GAME_W + 60 + Math.random() * 120;
          d.baseY = 95 + Math.random() * (GAME_H - 190);
          d.color = JUICE_COLORS[Math.floor(Math.random() * JUICE_COLORS.length)];
          break;
        }
      }
      if (d.x < -40) {
        d.x = GAME_W + 60;
        d.baseY = 95 + Math.random() * (GAME_H - 190);
      }
    }

    for (let i = a.sparks.length - 1; i >= 0; i--) {
      const sp = a.sparks[i];
      sp.life -= dt;
      sp.x += sp.vx * dt;
      sp.y += sp.vy * dt;
      if (sp.life <= 0) a.sparks.splice(i, 1);
    }
    for (let i = a.splats.length - 1; i >= 0; i--) {
      a.splats[i].life -= dt;
      if (a.splats[i].life <= 0) a.splats.splice(i, 1);
    }
    for (let i = a.ripples.length - 1; i >= 0; i--) {
      a.ripples[i].life -= dt;
      if (a.ripples[i].life <= 0) a.ripples.splice(i, 1);
    }
  }

  // ===================================================================
  // FATAL ERROR OVERLAY (fix F)
  // ===================================================================
  showFatalError(err) {
    if (this.fatalShown) return;
    this.fatalShown = true;
    try {
      const box = document.createElement("div");
      box.setAttribute("role", "alert");

      const title = document.createElement("div");
      title.textContent = "LAST CORNER hit a fatal error and has stopped.";
      title.style.cssText =
        "font-size:18px;font-weight:bold;color:#ff2a85;font-family:'Courier New',monospace;text-align:center;";

      const detail = document.createElement("div");
      detail.textContent = String(err && err.message ? err.message : err);
      detail.style.cssText =
        "color:#f4f6ff;font-size:13px;font-family:'Courier New',monospace;text-align:center;max-width:640px;word-break:break-word;";

      const hint = document.createElement("div");
      hint.textContent = "The error is preserved in the browser console (F12). Reload the page to restart.";
      hint.style.cssText = "color:#8f8ab3;font-size:13px;font-family:'Courier New',monospace;text-align:center;";

      box.appendChild(title);
      box.appendChild(detail);
      box.appendChild(hint);
      box.style.cssText =
        "position:absolute;inset:0;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:14px;" +
        "background:rgba(7,6,13,0.92);z-index:50;padding:24px;";

      const parent = this.canvas.parentElement || document.body;
      parent.appendChild(box);
    } catch (_) {
      // The overlay is best-effort; the console error always remains.
    }
  }
}
