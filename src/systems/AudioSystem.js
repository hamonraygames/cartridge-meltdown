/**
 * LAST CORNER: SHAPE UP! — systems/AudioSystem.js
 * ---------------------------------------------------------------------------
 * Procedural WebAudio synth (voice-capped) + music scheduling.
 * Extracted unchanged from the original game.js — the class was already
 * cleanly isolated. The AudioContext is created lazily on the first user
 * gesture (unlock()), as required by browser autoplay policies.
 * ---------------------------------------------------------------------------
 */

export class SoundFX {
  constructor() {
    this.ctx = null;
    this.muted = false;
    this.lastShoot = 0;
    this.lastGraze = 0;
    this.beatStep = 0;
    this.beatTimer = 0;
    this.voices = new Set();
  }

  unlock() {
    if (!this.ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (AC) this.ctx = new AC();
    }
    if (this.ctx && this.ctx.state === "suspended") {
      this.ctx.resume().catch(() => {});
    }
  }

  tone(freq, dur, type = "square", vol = 0.08, slideTo = null) {
    if (this.muted || !this.ctx) return;
    if (this.voices.size >= 24) return;
    try {
      const now = this.ctx.currentTime;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, now);
      if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(30, slideTo), now + dur);
      gain.gain.setValueAtTime(vol, now);
      gain.gain.exponentialRampToValueAtTime(0.0008, now + dur);
      osc.connect(gain);
      gain.connect(this.ctx.destination);

      this.voices.add(osc);
      osc.onended = () => {
        this.voices.delete(osc);
        try {
          osc.disconnect();
          gain.disconnect();
        } catch (_) {}
      };

      osc.start(now);
      osc.stop(now + dur);
    } catch (_) {}
  }

  lightShoot(tier) {
    const now = performance.now();
    if (now - this.lastShoot < 90) return;
    this.lastShoot = now;
    this.tone(520 + tier * 36, 0.032, "triangle", 0.02, 280);
  }

  flipBlast(tier, superheated = false) {
    if (superheated) {
      this.tone(360 + tier * 35, 0.13, "sawtooth", 0.12, 95);
      this.tone(920, 0.11, "square", 0.085, 340);
    } else {
      this.tone(240 + tier * 24, 0.095, "sawtooth", 0.095, 78);
      this.tone(560 + tier * 45, 0.065, "square", 0.06, 220);
    }
  }

  dodgeSnap() {
    this.tone(420, 0.045, "sine", 0.045, 640);
  }

  // Triumphant 2-note brassy synth chime that climbs with Style Rank!
  perfectFlip(styleRank = 1) {
    const root = 523.25 * Math.pow(2, ((styleRank - 1) * 2) / 12);
    this.tone(root, 0.11, "sawtooth", 0.1, root * 1.03);
    this.tone(root * 0.5, 0.12, "triangle", 0.08);
    setTimeout(() => {
      this.tone(root * 1.5, 0.2, "sawtooth", 0.11, root * 1.52);
      this.tone(root * 1.5, 0.22, "square", 0.065);
    }, 65);
  }

  bubbleGain() {
    this.tone(520, 0.09, "sine", 0.08, 880);
    setTimeout(() => this.tone(880, 0.14, "sine", 0.08, 1320), 65);
  }

  bubblePop() {
    this.tone(980, 0.12, "triangle", 0.11, 240);
    this.tone(420, 0.16, "sine", 0.09, 140);
  }

  juiceSplat(chain = 1) {
    const pitch = 290 + chain * 75;
    this.tone(pitch, 0.15, "sine", 0.12, pitch * 2.3);
    this.tone(140, 0.14, "sawtooth", 0.085, 55);
    setTimeout(() => this.tone(pitch * 1.7, 0.12, "triangle", 0.09, 190), 45);
  }

  wingBreak() {
    this.tone(180, 0.28, "sawtooth", 0.14, 42);
    setTimeout(() => this.tone(520, 0.14, "square", 0.1, 880), 60);
    setTimeout(() => this.tone(880, 0.16, "triangle", 0.09, 1240), 130);
  }

  counterLaser() {
    this.tone(1100, 0.28, "sawtooth", 0.13, 320);
    this.tone(180, 0.34, "square", 0.12, 55);
    setTimeout(() => this.tone(1320, 0.18, "triangle", 0.09, 880), 60);
  }

  graze() {
    const now = performance.now();
    if (now - this.lastGraze < 45) return;
    this.lastGraze = now;
    this.tone(1420, 0.035, "sine", 0.05, 2150);
  }

  waveClear() {
    this.tone(523.2, 0.08, "triangle", 0.09);
    setTimeout(() => this.tone(659.2, 0.08, "triangle", 0.09), 65);
    setTimeout(() => this.tone(783.9, 0.09, "triangle", 0.095), 130);
    setTimeout(() => this.tone(1046.5, 0.2, "square", 0.09, 1174), 195);
  }

  bossFanfare() {
    const notes = [523.2, 659.2, 783.9, 1046.5, 1318.5];
    notes.forEach((n, idx) => {
      setTimeout(() => this.tone(n, 0.16, "square", 0.085), idx * 75);
    });
  }

  phaseBreak() {
    this.tone(140, 0.32, "sawtooth", 0.14, 42);
    setTimeout(() => this.tone(640, 0.18, "square", 0.09, 180), 80);
  }

  pop(comboStep = 0) {
    const semis = Math.min(comboStep, 14);
    const baseFreq = 195 * Math.pow(2, semis / 12);
    this.tone(baseFreq, 0.105, "sawtooth", 0.072, baseFreq * 0.45);
  }

  heavyHurt() {
    this.tone(210, 0.34, "sawtooth", 0.16, 36);
    this.tone(125, 0.38, "square", 0.14, 28);
    setTimeout(() => this.tone(92, 0.26, "sawtooth", 0.12, 32), 75);
  }

  ricochet() {
    this.tone(620, 0.06, "triangle", 0.055, 980);
  }

  critHit() {
    this.tone(780, 0.048, "square", 0.048, 1160);
  }

  shieldClink() {
    this.tone(1120, 0.032, "sine", 0.032, 840);
  }

  wallBounce() {
    this.tone(280, 0.055, "triangle", 0.05, 420);
  }

  shapeUp() {
    this.tone(440, 0.09, "square", 0.085);
    setTimeout(() => this.tone(554, 0.09, "square", 0.085), 65);
    setTimeout(() => this.tone(659, 0.09, "square", 0.085), 130);
    setTimeout(() => this.tone(880, 0.18, "square", 0.095, 1080), 195);
  }

  bigBoom(pitchBoost = 0) {
    this.tone(125 + pitchBoost * 18, 0.28, "sawtooth", 0.13, 34);
    setTimeout(() => this.tone(90 + pitchBoost * 12, 0.22, "square", 0.09, 28), 60);
  }

  cartridgeSlam() {
    this.tone(95, 0.14, "sawtooth", 0.12, 560);
    setTimeout(() => this.tone(560, 0.12, "square", 0.09, 280), 110);
    setTimeout(() => this.tone(740, 0.2, "square", 0.09, 1100), 210);
  }

  laserWarn() {
    this.tone(640, 0.05, "sine", 0.032, 780);
  }

  laserFire() {
    this.tone(760, 0.26, "sawtooth", 0.085, 160);
    this.tone(140, 0.22, "square", 0.07, 55);
  }

  updateMusic(dt, era, active) {
    if (!active || this.muted || !this.ctx) return;
    const stepDur = 60 / era.bpm / 2;
    this.beatTimer -= dt;
    if (this.beatTimer > 0) return;
    this.beatTimer += stepDur;

    const patterns = [
      [110, 0, 130.8, 110, 146.8, 0, 130.8, 98],
      [130.8, 261.6, 146.8, 293.6, 164.8, 329.6, 196.0, 261.6],
      [261.6, 329.6, 392, 523.2, 392, 329.6, 293.6, 349.2],
      [146.8, 293.6, 220, 311.1, 146.8, 349.2, 196, 440]
    ];
    const waves = ["triangle", "sawtooth", "sine", "square"];
    const note = patterns[era.id][this.beatStep % 8];
    if (note > 0) this.tone(note, stepDur * 0.72, waves[era.id], 0.03);
    this.beatStep++;
  }
}
