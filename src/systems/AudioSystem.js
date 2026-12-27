// All sound is synthesised: a mouth band (beatbox and vowels) for music, tuned effects on top.
// The AudioContext starts on the first tap, as browsers require.

import { HOLIDAY } from "../config.js";

const LOOKAHEAD = 0.14; // seconds of music scheduled ahead
const PENTATONIC = [0, 3, 5, 7, 10];
const VOWELS = { ah: [730, 1090, 2440], oh: [570, 840, 2410], oo: [300, 870, 2240], ee: [270, 2290, 3010], eh: [530, 1840, 2480] };

const hz = (semi) => 110 * 2 ** (semi / 12);
const penta = (i, scale = PENTATONIC) => scale[((i % 5) + 5) % 5] + 12 * Math.floor(i / 5);

// root: semitones from A2. scale: five notes, if not the usual ones. chords: one per bar. bass and riff: 16 steps, -1 is a rest.
// semitones: the riffs are semitones, not steps of the scale.
const SONGS = [
  { // jungle stomp
    bpm: 112, root: -2, chords: [0, 0, 5, 3], swing: 0.12, vowel: "oh", lead: "wood", perc: "log",
    bass: [0, -1, -1, 0, -1, -1, 7, -1, 0, -1, 0, -1, 10, -1, 7, -1],
    riffs: [[0, -1, 2, -1, 3, -1, 2, 0, -1, 3, -1, 4, 3, -1, 2, -1], [5, -1, 4, -1, 3, -1, 2, 3, -1, 2, -1, 0, -1, -1, 0, -1]]
  },
  { // disco
    bpm: 124, root: 0, chords: [0, -4, 3, -2], swing: 0, vowel: "ah", lead: "strings", perc: "disco",
    bass: [0, -1, 12, -1, 0, -1, 12, -1, 0, -1, 12, -1, 0, 7, 12, 10],
    riffs: [[4, -1, -1, 4, -1, -1, 5, -1, 4, -1, 3, -1, 2, -1, 3, -1], [7, -1, -1, 5, -1, -1, 4, -1, 5, -1, 4, -1, 3, 2, 0, -1]]
  },
  { // sleigh ride
    bpm: 134, root: 3, chords: [0, 5, 3, -2], swing: 0.1, vowel: "eh", lead: "bell", perc: "sleigh",
    bass: [0, -1, -1, -1, 7, -1, -1, -1, 0, -1, -1, 0, 7, -1, 10, -1],
    riffs: [[5, 5, 5, -1, 5, 5, 5, -1, 5, 7, 3, 4, 5, -1, -1, -1], [7, -1, 5, -1, 4, 5, 7, -1, 8, -1, 7, -1, 5, 4, 3, -1]]
  },
  { // meltdown
    bpm: 146, root: -5, chords: [0, 1, 0, -2], swing: 0, vowel: "ee", lead: "chip", perc: "break",
    bass: [0, 0, -1, 0, 0, -1, 0, 12, 0, 0, -1, 0, 1, -1, 10, -1],
    riffs: [[0, 2, 4, 5, 4, 2, 0, 2, 4, 5, 7, 5, 4, 2, 4, 0], [7, -1, 7, 5, 7, -1, 8, 7, 5, -1, 5, 4, 5, 7, 4, 2]]
  },
  { // bath-tub shuffle
    bpm: 128, root: 5, chords: [0, 5, -2, 3], swing: 0.3, vowel: "oo", lead: "drip", perc: "bubbles",
    bass: [0, -1, -1, 7, -1, -1, 0, -1, 0, -1, -1, 10, -1, 7, 5, -1],
    riffs: [[3, -1, -1, 5, -1, 3, 2, -1, 0, -1, 2, -1, -1, 3, -1, -1], [6, -1, 5, -1, 3, -1, -1, 5, -1, 2, -1, 3, 0, -1, -1, -1]]
  },
  { // tiptoe in the attic
    bpm: 134, root: -1, chords: [0, 1, 0, -4], swing: 0.4, vowel: "oo", lead: "organ", perc: "bones",
    bass: [0, -1, -1, -1, 6, -1, -1, -1, 7, -1, -1, -1, 6, -1, 3, -1],
    riffs: [[5, -1, -1, 5, -1, 4, -1, -1, 1, -1, -1, 2, -1, -1, 0, -1], [-1, 5, 6, -1, 7, -1, 6, 5, -1, 4, -1, 1, -1, 0, -1, -1]]
  },
  { // sand in my feathers
    bpm: 122, root: 0, scale: [0, 1, 4, 7, 8], chords: [0, 0, 1, 0], swing: 0.12, vowel: "ah", lead: "reed", perc: "clay",
    bass: [0, -1, -1, 0, -1, -1, 7, -1, 0, -1, 1, -1, 0, -1, -1, 7],
    riffs: [[3, -1, 4, 3, -1, 2, -1, 3, -1, -1, 1, -1, 2, 1, 0, -1], [5, -1, -1, 6, 5, -1, 4, -1, 3, 4, 3, -1, 2, -1, -1, -1]]
  },
  { // sticky fingers
    bpm: 150, root: 3, scale: [0, 2, 4, 7, 9], chords: [0, 9, 5, 7], swing: 0.22, vowel: "eh", lead: "whistle", perc: "whisk",
    bass: [0, -1, 7, -1, 4, -1, 7, -1, 0, -1, 7, -1, 4, 5, 6, -1],
    riffs: [[2, -1, 3, 4, -1, 4, -1, 6, 5, -1, 4, -1, 3, -1, -1, -1], [4, 4, -1, 3, -1, 2, 3, -1, 1, -1, 2, -1, 0, -1, -1, 1]]
  },
  { // an offer you should hear
    bpm: 116, root: -2, scale: [0, 2, 3, 7, 8], chords: [0, 0, 5, 7], swing: 0.36, vowel: "ah", lead: "mandolin", perc: "brushes",
    bass: [0, -1, -1, -1, 7, -1, -1, -1, 0, -1, -1, 3, 7, -1, 8, 7],
    riffs: [[3, -1, -1, 4, 3, -1, 2, -1, 3, -1, -1, 1, 0, -1, -1, -1], [5, -1, -1, 6, 5, -1, 4, 3, 4, -1, 3, -1, 2, 1, 0, -1]]
  },
  { // too many trousers
    bpm: 140, root: 3, scale: [0, 2, 4, 7, 9], chords: [0, 0, 7, 0], swing: 0, vowel: "eh", lead: "calliope", perc: "march", semitones: true,
    bass: [0, -1, -1, -1, 7, -1, -1, -1, 0, -1, -1, -1, 7, -1, 5, 4],
    riffs: [[7, 8, 9, 10, 9, -1, 7, -1, 4, 5, 6, 7, 4, -1, 0, -1], [12, -1, 11, 12, 11, 10, 9, -1, 7, -1, 6, 7, 6, 5, 4, -1],
      [11, -1, 7, -1, 8, 9, 10, 11, 14, -1, 11, -1, 7, -1, -1, -1], [12, 12, -1, 9, 8, 9, -1, 7, 4, -1, 7, -1, 0, -1, -1, -1]]
  },
  { // lullaby, dropped down the stairs
    bpm: 120, root: 1, scale: [0, 2, 5, 7, 9], chords: [0, 5, 0, 7], swing: 0.34, vowel: "oo", lead: "music_box", perc: "clock",
    bass: [12, -1, -1, 7, -1, -1, 5, -1, 0, -1, -1, 5, -1, 7, -1, -1],
    riffs: [[7, -1, 6, -1, 5, -1, -1, 3, 4, -1, 3, -1, 2, -1, -1, -1], [2, -1, 3, -1, 4, -1, -1, 6, 5, -1, 6, -1, 7, -1, -1, -1]]
  },
  { // skipping rope
    bpm: 132, root: -4, chords: [0, 0, 3, -2], swing: 0.18, vowel: "eh", lead: "brass", perc: "ring",
    bass: [0, -1, 0, -1, -1, 0, -1, 7, 0, -1, 0, -1, 10, -1, 12, -1],
    riffs: [[0, -1, -1, 2, 3, -1, 2, -1, 5, -1, -1, 4, -1, 3, -1, -1], [5, 5, -1, 4, -1, 3, 4, -1, 2, -1, 3, -1, 0, -1, -1, -1]]
  },
  { // lost in the kitchen, in orbit
    bpm: 126, root: 2, scale: [0, 2, 4, 6, 9], chords: [0, 2, 0, -3], swing: 0, vowel: "oo", lead: "theremin", perc: "beeps",
    bass: [0, -1, -1, 0, -1, -1, 7, -1, 0, -1, -1, 0, -1, 9, -1, 7],
    riffs: [[4, -1, -1, -1, 6, -1, 5, -1, 3, -1, -1, -1, 4, -1, -1, -1], [7, -1, -1, 6, -1, -1, 5, -1, 6, -1, 3, -1, 2, -1, 0, -1]]
  }
];

// Jingle Bells (James Lord Pierpont, 1857; in the public domain), played whole instead of in snatches.
if (HOLIDAY) Object.assign(SONGS[2], {
  bpm: 112, scale: [0, 2, 4, 5, 7], chords: [0, 0, 5, 7, 0, 0, 5, 0], swing: 0, whole: true,
  riffs: [
    [2, -1, 2, -1, 2, -1, -1, -1, 2, -1, 2, -1, 2, -1, -1, -1], [2, -1, 4, -1, 0, -1, -1, 1, 2, -1, -1, -1, -1, -1, -1, -1],
    [3, -1, 3, -1, 3, -1, -1, 3, 3, -1, 2, -1, 2, -1, 2, 2], [2, -1, 1, -1, 1, -1, 2, -1, 1, -1, -1, -1, 4, -1, -1, -1],
    [2, -1, 2, -1, 2, -1, -1, -1, 2, -1, 2, -1, 2, -1, -1, -1], [2, -1, 4, -1, 0, -1, -1, 1, 2, -1, -1, -1, -1, -1, -1, -1],
    [3, -1, 3, -1, 3, -1, -1, 3, 3, -1, 2, -1, 2, -1, 2, 2], [4, -1, 4, -1, 3, -1, 1, -1, 0, -1, -1, -1, -1, -1, -1, -1]
  ]
});

export class SoundFX {
  constructor() {
    this.ctx = null;
    this.isMuted = false;
    this.levels = { music: 1, sound: 1 };
    this.lastGraze = 0;
    this.step = 0;
    this.nextTime = 0;
    this.beat = 0.5; // whole numbers are on the kick drum
    this.world = 0;
  }

  get muted() {
    return this.isMuted;
  }

  set muted(value) {
    this.isMuted = value;
    if (this.ctx) this.master.gain.setTargetAtTime(value ? 0 : 0.85, this.ctx.currentTime, 0.02);
  }

  sleep(hidden) {
    if (hidden) this.ctx?.suspend();
    else this.ctx?.resume().catch(() => {});
  }

  setLevels(music, sound) {
    this.levels = { music, sound };
    if (!this.ctx) return;
    this.music.gain.setTargetAtTime(0.62 * music, this.ctx.currentTime, 0.02);
    this.fx.gain.setTargetAtTime(2.6 * sound, this.ctx.currentTime, 0.02);
  }

  unlock() {
    if (!this.ctx) this.build();
    if (this.ctx?.state === "suspended") this.ctx.resume().catch(() => {});
  }

  // effects ─┐
  // music ─ lowpass ─ duck ─┴─ master ─ compressor ─ out, plus a short room on both
  build() {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    const ctx = (this.ctx = new AC());
    const gain = (value, to) => {
      const node = ctx.createGain();
      node.gain.value = value;
      node.connect(to);
      return node;
    };
    const squash = ctx.createDynamicsCompressor();
    squash.threshold.value = -16;
    squash.ratio.value = 5;
    squash.attack.value = 0.004;
    squash.release.value = 0.16;
    squash.connect(ctx.destination);
    this.master = gain(this.isMuted ? 0 : 0.85, squash);
    this.fx = gain(2.6 * this.levels.sound, this.master);
    this.duckNode = gain(1, this.master);
    this.lowpass = ctx.createBiquadFilter();
    this.lowpass.type = "lowpass";
    this.lowpass.frequency.value = 18000;
    this.lowpass.connect(this.duckNode);
    this.music = gain(0.62 * this.levels.music, this.lowpass);

    this.noiseBuffer = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
    const data = this.noiseBuffer.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;

    const room = ctx.createConvolver();
    const tail = ctx.createBuffer(2, ctx.sampleRate * 1.1, ctx.sampleRate);
    for (let c = 0; c < 2; c++) {
      const wet = tail.getChannelData(c);
      for (let i = 0; i < wet.length; i++) wet[i] = (Math.random() * 2 - 1) * (1 - i / wet.length) ** 3.2;
    }
    room.buffer = tail;
    room.connect(gain(0.2, this.master));
    this.music.connect(gain(0.35, room));
    this.fx.connect(gain(0.3, room));
  }

  // ---------------------------------------------------------------- voices
  envelope(node, t, dur, vol, out, attack = 0.003) {
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(Math.max(0.0002, vol), t + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    node.connect(g);
    g.connect(out);
    return g;
  }

  osc(freq, dur, type, vol, slideTo, t, out) {
    const o = this.ctx.createOscillator();
    o.type = type;
    o.frequency.setValueAtTime(freq, t);
    if (slideTo) o.frequency.exponentialRampToValueAtTime(Math.max(24, slideTo), t + dur);
    this.envelope(o, t, dur, vol, out);
    o.start(t);
    o.stop(t + dur + 0.02);
  }

  hiss(dur, vol, freq, type, t, out, slideTo) {
    const n = this.ctx.createBufferSource();
    const f = this.ctx.createBiquadFilter();
    n.buffer = this.noiseBuffer;
    n.loop = true;
    f.type = type;
    f.frequency.setValueAtTime(freq, t);
    if (slideTo) f.frequency.exponentialRampToValueAtTime(slideTo, t + dur);
    n.connect(f);
    this.envelope(f, t, dur, vol, out);
    n.start(t, Math.random() * 0.8);
    n.stop(t + dur + 0.02);
  }

  // A buzz through three vowel resonances: something between a synth and a mouth.
  sing(freq, dur, vowel, vol, t, out, slideTo = null) {
    const o = this.ctx.createOscillator();
    o.type = "sawtooth";
    o.frequency.setValueAtTime(freq * 0.94, t);
    o.frequency.exponentialRampToValueAtTime(freq, t + 0.05);
    if (slideTo) o.frequency.exponentialRampToValueAtTime(slideTo, t + dur);
    const mouth = this.ctx.createGain();
    VOWELS[vowel].forEach((formant, i) => {
      const f = this.ctx.createBiquadFilter();
      const g = this.ctx.createGain();
      f.type = "bandpass";
      f.frequency.value = formant;
      f.Q.value = 7;
      g.gain.value = [1, 0.6, 0.3][i];
      o.connect(f);
      f.connect(g);
      g.connect(mouth);
    });
    this.envelope(mouth, t, dur, vol * 2.6, out, 0.02);
    o.start(t);
    o.stop(t + dur + 0.02);
  }

  // Effects, `delay` seconds from now.
  tone(freq, dur, type = "square", vol = 0.08, slideTo = null, delay = 0) {
    if (!this.ctx || this.isMuted) return;
    this.osc(freq, dur, type, vol, slideTo, this.ctx.currentTime + delay, this.fx);
  }

  noise(dur, vol, freq, type = "lowpass", slideTo = null, delay = 0) {
    if (!this.ctx || this.isMuted) return;
    this.hiss(dur, vol, freq, type, this.ctx.currentTime + delay, this.fx, slideTo);
  }

  voice(freq, dur, vowel, vol, slideTo = null, delay = 0) {
    if (!this.ctx || this.isMuted) return;
    this.sing(freq, dur, vowel, vol, this.ctx.currentTime + delay, this.fx, slideTo);
  }

  // The hero's own voice: every character has its pitch.
  speak(freq, dur, vowel, vol, slideTo, delay) {
    const pitch = 2 ** ((this.hero?.voice || 0) / 12);
    this.voice(freq * pitch, dur, vowel, vol, slideTo && slideTo * pitch, delay);
  }

  // What the hero is made of, when it is hit.
  bodyHit(kind) {
    if (kind === "crunch") for (const t of [0, 0.05, 0.11]) this.noise(0.05, 0.4, 2600 - t * 9000, "bandpass", 1200, t);
    else if (kind === "clack") for (const t of [0, 0.08, 0.14]) this.tone(620 - t * 1500, 0.05, "square", 0.12, 300, t);
    else if (kind === "clink") for (const t of [0, 0.07]) this.tone(2300 + t * 6000, 0.4, "triangle", 0.14, null, t);
    else if (kind === "beep") for (const t of [0, 0.09, 0.18]) this.tone(900 - t * 3000, 0.07, "square", 0.09, null, t);
    else if (kind === "splash") this.noise(0.4, 0.4, 700, "bandpass", 3200);
    else if (kind === "squish") this.tone(180, 0.22, "sine", 0.3, 520);
  }

  // A note in the key of the song that is playing.
  note(i, octave = 24) {
    return hz(SONGS[this.world].root + octave + penta(i, SONGS[this.world].scale));
  }

  // The band goes underwater: pause, slow motion, hits.
  muffle(freq, seconds) {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    const f = this.lowpass.frequency;
    f.cancelScheduledValues(t);
    f.setTargetAtTime(freq, t, 0.03);
    if (seconds) f.setTargetAtTime(18000, t + seconds, 0.12);
  }

  setCalm(calm) {
    this.muffle(calm ? 420 : 18000);
  }

  // ---------------------------------------------------------------- effects
  flipBlast(tier, superheated = false) {
    if (superheated) {
      this.tone(420, 0.1, "sawtooth", 0.13, 80);
      this.noise(0.07, 0.2, 3800, "bandpass", 900);
    } else if (tier === 0) { // a cough
      this.tone(240, 0.09, "sawtooth", 0.08, 90);
      this.noise(0.07, 0.12, 2200, "bandpass", 700);
    } else if (tier === 1) { // pfft-pfft
      for (const at of [0, 0.03]) this.noise(0.05, 0.16, 6200, "bandpass", 2600, at);
      this.tone(1300, 0.06, "triangle", 0.07, 520);
    } else if (tier === 2) { // a heavy thud
      this.tone(170, 0.16, "square", 0.12, 62);
      this.noise(0.09, 0.22, 700, "lowpass", 200);
    } else if (tier === 3) { // whoomp
      this.noise(0.2, 0.2, 500, "bandpass", 2600);
      this.tone(210, 0.18, "sine", 0.2, 440);
    } else if (tier === 4) { // a blade
      this.tone(720, 0.16, "sawtooth", 0.05, 1240);
      this.tone(731, 0.16, "sawtooth", 0.05, 1262);
      this.noise(0.1, 0.12, 7000, "highpass");
    } else { // twinkle
      [7, 9, 11].forEach((n, i) => this.tone(this.note(n), 0.13, "triangle", 0.08, null, i * 0.025));
      this.tone(320, 0.1, "sawtooth", 0.07, 90);
    }
  }

  dodgeSnap() {
    this.tone(420, 0.045, "sine", 0.05, 640);
  }

  zap() {
    this.crackle(0.16);
    this.noise(0.35, 0.16, 900, "lowpass", 90);
  }

  perfectFlip(rank = 1) {
    [0, 2, 4].forEach((n, i) => this.tone(this.note(n + rank), 0.22, "triangle", 0.13, null, i * 0.05));
    this.voice(this.note(rank, 12), 0.3, "ah", 0.12);
  }

  bubbleGain() {
    this.tone(520, 0.1, "sine", 0.12, 880);
    this.tone(880, 0.16, "sine", 0.12, 1320, 0.06);
  }

  bubblePop() {
    this.tone(980, 0.14, "triangle", 0.16, 200);
    this.noise(0.16, 0.25, 2600, "highpass");
    this.muffle(900, 0.4);
  }

  juiceSplat(chain = 1) {
    this.noise(0.3, 0.42, 1500, "lowpass", 180);
    this.tone(190 + chain * 30, 0.2, "sine", 0.24, 60);
    this.voice(this.note(chain), 0.16, "oo", 0.12, this.note(chain + 4));
  }

  wingBreak() {
    this.noise(0.32, 0.4, 2400, "lowpass", 200);
    this.tone(150, 0.3, "sine", 0.35, 40);
    this.tone(640, 0.2, "square", 0.06, 1240, 0.05);
  }

  // Electric snaps, each a little quieter.
  crackle(vol) {
    [0, 0.03, 0.055, 0.1, 0.13].forEach((t, i) => this.noise(0.03, vol * (1 - i * 0.15), 7000 - i * 900, "highpass", 2500, t));
  }

  thunder() {
    this.crackle(0.3);
    this.noise(0.9, 0.42, 1400, "lowpass", 60, 0.03);
    this.tone(85, 0.6, "sine", 0.32, 30, 0.02);
  }

  graze() {
    const now = performance.now();
    if (now - this.lastGraze < 45) return;
    this.lastGraze = now;
    this.tone(1420, 0.05, "sine", 0.06, 2300);
    this.noise(0.09, 0.09, 5000, "bandpass", 9000);
  }

  waveClear() {
    [0, 2, 4, 5].forEach((n, i) => this.tone(this.note(n), 0.16, "triangle", 0.14, null, i * 0.06));
    this.voice(this.note(5, 12), 0.34, "ah", 0.12, null, 0.2);
  }

  bossFanfare() {
    [0, 2, 4, 5, 7, 10].forEach((n, i) => {
      this.tone(this.note(n), 0.24, "square", 0.08, null, i * 0.08);
      this.voice(this.note(n, 12), 0.22, i % 2 ? "eh" : "ah", 0.12, null, i * 0.08);
    });
  }

  // The hit that ends a boss: one blow, then the band holds its breath.
  finalBlow() {
    this.bigBoom(4);
    this.shatter();
    this.muffle(300, 0.6);
  }

  phaseBreak() {
    this.bigBoom();
    this.voice(hz(-8), 0.7, "ah", 0.26, hz(-20));
    this.muffle(500, 0.5);
  }

  pop(combo = 0) {
    this.tone(this.note(Math.min(combo, 13), 12), 0.1, "square", 0.075, 90);
    this.noise(0.1, 0.2, 1700, "lowpass", 300);
  }

  bowl(chain) {
    this.tone(380 + chain * 90, 0.09, "triangle", 0.2, 170);
    this.noise(0.07, 0.24, 1300 + chain * 250, "bandpass");
  }

  strike() {
    this.noise(0.4, 0.3, 3000, "bandpass", 600);
    [0, 4, 7, 9].forEach((n, i) => this.voice(this.note(n, 12), 0.3, "eh", 0.12, null, i * 0.05));
  }

  heavyHurt() {
    this.noise(0.35, 0.45, 900, "lowpass", 90);
    this.tone(210, 0.36, "sawtooth", 0.17, 36);
    this.speak(420, 0.3, "oh", 0.2, 170);
    this.muffle(450, 0.7);
    this.bodyHit(this.hero?.hurt);
  }

  ricochet() {
    this.tone(620, 0.06, "triangle", 0.07, 980);
  }

  critHit() {
    this.tone(780, 0.05, "square", 0.05, 1160);
    this.noise(0.04, 0.1, 3200, "bandpass");
  }

  shieldClink() {
    this.tone(1320, 0.06, "sine", 0.05, 1100);
  }

  wallBounce() {
    this.tone(170, 0.08, "sine", 0.13, 320);
  }

  uppercut() {
    this.tone(120, 0.35, "sawtooth", 0.14, 900);
    this.noise(0.3, 0.25, 600, "bandpass", 5200);
    this.voice(this.note(2), 0.3, "ah", 0.2, this.note(9), 0.05);
  }

  spinKick() {
    for (const t of [0, 0.09, 0.18]) this.noise(0.11, 0.24, 900, "bandpass", 3600, t);
    this.voice(this.note(7), 0.22, "ee", 0.18, this.note(4));
  }

  counter() {
    this.tone(1760, 0.5, "triangle", 0.14, 1720);
    this.tone(2640, 0.4, "sine", 0.08, null, 0.02);
    this.noise(0.12, 0.25, 7000, "highpass");
    this.bigBoom(3);
  }

  // Higher with every corner.
  grow(tier) {
    this.bigBoom(tier);
    [0, 2, 4, 7].forEach((n, i) => this.tone(this.note(n + tier), 0.2, "square", 0.09, null, 0.08 + i * 0.06));
    this.voice(this.note(4 + tier, 12), 0.45, "ah", 0.16, this.note(7 + tier, 12), 0.2);
  }

  shapeUp() {
    [0, 2, 4, 7].forEach((n, i) => this.tone(this.note(n), 0.18, "square", 0.08, null, i * 0.065));
    this.voice(this.note(4, 12), 0.35, "ee", 0.12, this.note(7, 12), 0.12);
  }

  bigBoom(boost = 0) {
    this.noise(0.5, 0.5, 1200 + boost * 120, "lowpass", 70);
    this.tone(120 + boost * 14, 0.42, "sine", 0.42, 30);
  }

  cartridgeSlam() {
    this.bigBoom(2);
    this.voice(hz(0), 0.5, "oh", 0.24, hz(12), 0.08);
  }

  laserWarn() {
    this.tone(640, 0.08, "sine", 0.05, 780);
    this.tone(640, 0.08, "sine", 0.05, 780, 0.12);
    this.noise(0.5, 0.14, 160, "lowpass", 320);
  }

  laserFire() {
    this.crackle(0.24);
    this.noise(0.6, 0.34, 1100, "lowpass", 70, 0.02);
  }

  fruit(chain) {
    const n = Math.min(chain - 1, 17);
    this.tone(this.note(n), 0.13, "triangle", 0.24);
    this.voice(this.note(n), 0.09, "oo", 0.07);
  }

  starChange(i) {
    this.tone(this.note(i * 2, 36), 0.1, "square", 0.06);
  }

  power() {
    [0, 2, 4, 5, 7].forEach((n, i) => this.tone(this.note(n), 0.24, "triangle", 0.13, null, i * 0.045));
    this.noise(0.4, 0.14, 900, "bandpass", 7000);
  }

  door() {
    this.noise(0.35, 0.26, 500, "bandpass", 6000);
    this.voice(this.note(4, 12), 0.5, "ah", 0.2, this.note(7, 12));
    this.tone(90, 0.3, "sine", 0.3, 45);
  }

  // The crank clicks round, then the capsule rolls out and rattles.
  crank() {
    for (let i = 0; i < 6; i++) this.tone(300 + i * 40, 0.04, "square", 0.08, 160, i * 0.07);
    this.noise(0.3, 0.2, 700, "bandpass", 300, 0.5);
    [0, 2, 4, 6].forEach((n, i) => this.tone(this.note(n), 0.1, "triangle", 0.14, null, 0.8 + i * 0.18));
  }

  gunShot() {
    this.noise(0.07, 0.3, 2400, "lowpass", 300);
    this.tone(190, 0.06, "square", 0.1, 55);
  }

  slash(hits) {
    this.noise(0.16, 0.3, 2200, "bandpass", 9000);
    if (!hits) return;
    this.tone(2300, 0.28, "triangle", 0.09, 1900, 0.02);
    this.noise(0.12, 0.34, 5200, "highpass", 1600, 0.03);
    this.tone(150, 0.16, "sine", 0.26, 50, 0.03);
  }

  throwKunai() {
    for (const t of [0, 0.03, 0.06]) this.noise(0.06, 0.16, 3200, "bandpass", 8000, t);
  }

  stick() {
    this.tone(1150, 0.05, "triangle", 0.1, 500);
  }

  kunaiBurst() {
    this.noise(0.16, 0.24, 2600, "lowpass", 200);
    this.tone(240, 0.12, "sine", 0.18, 60);
  }

  // A good heavy pan rings when it hits something.
  pan(hits) {
    this.noise(0.12, 0.18, 700, "bandpass", 2600);
    if (!hits) return;
    for (const [f, vol] of [[523, 0.2], [1247, 0.12], [1980, 0.07]]) this.tone(f, 0.45, "triangle", vol, f * 0.97);
    this.noise(0.05, 0.3, 3000, "bandpass");
  }

  revolver() {
    this.noise(0.18, 0.36, 3000, "lowpass", 160);
    this.tone(210, 0.14, "square", 0.12, 45);
  }

  lasso() {
    this.noise(0.2, 0.2, 900, "bandpass", 4200);
    this.voice(this.note(3, 12), 0.22, "ee", 0.14, this.note(6, 12), 0.04);
  }

  violin() {
    [0, 0.09, 0.18].forEach((t, i) => this.tone(this.note(4 + i, 12), 0.1, "sawtooth", 0.06, null, t));
  }

  piano() {
    this.noise(0.3, 0.4, 1200, "lowpass", 120);
    for (const f of [65, 98, 104, 185, 277, 294, 415, 622]) this.tone(f, 1 + Math.random() * 0.4, "triangle", 0.09, f * 0.99, Math.random() * 0.05);
  }

  slap(n) {
    this.noise(0.07, 0.5, 2400, "bandpass", 900);
    this.tone(300 + n * 90, 0.08, "square", 0.08, 120);
  }

  horn() {
    this.tone(this.note(0, 0), 0.5, "sawtooth", 0.12, this.note(4, 0));
    this.noise(0.4, 0.12, 700, "lowpass", 300, 0.1);
  }

  honk() {
    this.tone(330, 0.09, "sawtooth", 0.12, 300);
    this.tone(240, 0.13, "sawtooth", 0.12, 200, 0.1);
  }

  splat() {
    this.noise(0.18, 0.4, 900, "lowpass", 200);
  }

  rainbow() {
    [0, 1, 2, 3, 4, 5].forEach((n) => this.tone(this.note(n, 24), 0.25, "sine", 0.07, null, n * 0.035));
  }

  monkey() {
    [0, 0.09, 0.18].forEach((t, i) => this.voice(420 + i * 130, 0.08, i % 2 ? "ah" : "oh", 0.16, 560 + i * 130, t));
  }

  chew() {
    for (const t of [0, 0.1, 0.2]) this.noise(0.05, 0.3, 1700, "bandpass", 700, t);
    this.voice(200, 0.2, "oh", 0.14, 260, 0.3);
  }

  burp() {
    this.voice(105, 1.1, "ah", 0.45, 62);
    this.tone(74, 1.1, "sawtooth", 0.2, 40);
    this.noise(0.9, 0.22, 420, "lowpass", 140);
  }

  costumeOff() {
    this.voice(this.note(4, 12), 0.35, "oh", 0.18, this.note(0, 12));
    this.noise(0.2, 0.16, 1800, "lowpass", 300);
  }

  // A checked cloth, cracked like a whip.
  clothCrack(big) {
    this.noise(0.13, 0.16, 500, "bandpass", 3600);
    this.noise(0.035, big ? 0.7 : 0.5, 4200, "highpass", null, 0.1);
    this.noise(0.09, big ? 0.5 : 0.3, 2600, "bandpass", 700, 0.11);
    if (big) this.tone(190, 0.16, "triangle", 0.2, 60, 0.1);
  }

  stoneRise() {
    this.noise(0.24, 0.4, 160, "lowpass", 900);
    this.tone(58, 0.2, "triangle", 0.24, 130);
    [0, 2].forEach((n, i) => this.tone(this.note(n, 24), 0.22, "sawtooth", 0.05, null, 0.12 + i * 0.05));
  }

  unroll() {
    for (let i = 0; i < 6; i++) this.noise(0.05, 0.16, 500 + i * 160, "bandpass", 300, i * 0.045);
  }

  yank(hits) {
    this.noise(0.16, 0.3, 700, "bandpass", 5200);
    for (let i = 0; i < Math.min(4, hits); i++) this.voice(480 + i * 90, 0.18, "ah", 0.14, 900 + i * 90, 0.05 + i * 0.06);
  }

  // The smaller, the higher.
  dollPop(size) {
    this.tone(1100 - size * 230, 0.07, "triangle", 0.2, 700 - size * 130);
    this.noise(0.04, 0.24, 2400 - size * 400, "bandpass");
  }

  whack(n) {
    this.noise(0.08, 0.45, 900, "bandpass", 300);
    this.tone(150 + n * 40, 0.1, "square", 0.1, 90);
    this.noise(0.14, 0.12, 5200, "highpass", null, 0.04);
  }

  pinataBurst() {
    this.noise(0.3, 0.5, 1600, "lowpass", 200);
    for (let i = 0; i < 9; i++) this.tone(this.note(i % 5 + 2, 36), 0.09, "triangle", 0.1, null, 0.05 + i * 0.05);
  }

  // Deep, deep, high, and all at once.
  dhol(beat) {
    if (beat !== 2) this.tone(120, 0.26, "sine", 0.5, 58);
    if (beat >= 2) {
      this.tone(420, 0.07, "triangle", 0.24, 330);
      this.noise(0.05, 0.4, 2600, "bandpass", 1400);
    }
    if (beat === 3) this.noise(0.4, 0.3, 3200, "highpass", 6000);
  }

  dragon() {
    this.voice(190, 0.3, "ah", 0.2, 330);
    for (const t of [0, 0.07, 0.14]) this.noise(0.05, 0.14, 4200, "bandpass", 3000, t);
  }

  chomp() {
    this.noise(0.05, 0.5, 1500, "bandpass", 500);
    this.tone(170, 0.09, "square", 0.12, 80);
  }

  // Wide soft wings and a kind call.
  simorgh() {
    for (const t of [0, 0.28, 0.56, 0.84]) this.noise(0.26, 0.3, 240, "lowpass", 900, t);
    [0, 2, 4, 7, 9].forEach((n, i) => this.voice(this.note(n, 24), 0.32, "ah", 0.13, this.note(n + 1, 24), 0.1 + i * 0.12));
    [0, 2, 4, 5, 7, 9].forEach((n, i) => this.tone(this.note(n, 36), 0.5, "triangle", 0.06, null, i * 0.07));
  }

  crust(left) {
    for (const t of [0, 0.03, 0.07, 0.12, 0.16]) this.noise(0.035, 0.45, 3400 - t * 7000, "bandpass", 1500, t);
    this.tone(this.note(4 - left * 2, 36), 0.18, "triangle", 0.12, null, 0.05);
  }

  // A boss is coming.
  roar() {
    this.voice(hz(-10), 1.1, "ah", 0.34, hz(-22), 0.2);
    this.tone(70, 1.1, "sawtooth", 0.14, 34, 0.2);
  }

  // Smash: winds up, clicks into place, then hits.
  chargeTick(k) {
    this.tone(140 + k * 420, 0.09, "sawtooth", 0.05 + k * 0.05, 180 + k * 520);
  }

  chargeFull() {
    this.tone(1320, 0.18, "triangle", 0.2);
    this.tone(1980, 0.24, "triangle", 0.14, null, 0.05);
  }

  smashGo(perfect) {
    this.noise(0.26, 0.4, 700, "bandpass", 5200);
    this.speak(perfect ? 330 : 260, 0.24, "ah", 0.24, perfect ? 760 : 420);
    if (perfect) this.tone(this.note(7), 0.3, "square", 0.07, this.note(12));
  }

  smashHit(n) {
    this.noise(0.12, 0.6, 1500 + n * 260, "lowpass", 140);
    this.tone(190 + n * 28, 0.2, "sine", 0.5, 42);
    this.noise(0.05, 0.36, 3600, "bandpass", 1200);
    if (n) this.tone(this.note(n * 2, 24), 0.14, "square", 0.06);
  }

  juggle(n) {
    this.tone(this.note(n * 2), 0.16, "triangle", 0.2, this.note(n * 2 + 2));
    this.noise(0.05, 0.24, 1800 + n * 300, "bandpass");
  }

  dizzyBoss() {
    this.bigBoom(2);
    [7, 9, 7, 9, 5].forEach((n, i) => this.tone(this.note(n, 36), 0.16, "triangle", 0.13, null, 0.15 + i * 0.11));
    this.voice(this.note(4, 0), 0.9, "oh", 0.3, this.note(-2, 0), 0.05);
  }

  ringBell() {
    for (const t of [0, 0.2, 0.4]) for (const [f, vol] of [[1180, 0.16], [1770, 0.1], [2960, 0.05]]) this.tone(f, 0.7, "triangle", vol, null, t);
  }

  countUp(n) {
    this.voice(hz(3 + n), 0.24, ["ah", "oo", "ee", "oh"][n % 4], 0.26, hz(1 + n));
    this.tone(hz(15 + n), 0.08, "square", 0.05);
  }

  whistle() {
    for (const f of [2350, 2440]) this.tone(f, 0.34, "square", 0.045, f * 1.02);
    this.noise(0.3, 0.1, 2600, "bandpass");
  }

  grunt() {
    this.voice(hz(-6), 0.3, "eh", 0.3, hz(2));
    this.noise(0.12, 0.2, 500, "lowpass", 160, 0.1);
  }

  moo() {
    this.voice(hz(-5), 0.7, "oo", 0.3, hz(-9));
    this.voice(hz(7), 0.5, "oo", 0.08, hz(2), 0.05);
  }

  beam() {
    for (let i = 0; i < 6; i++) this.tone(420 + (i % 2) * 180, 0.22, "sine", 0.1, 620 - (i % 2) * 200, i * 0.13);
  }

  shatter() {
    this.noise(0.5, 0.36, 5200, "highpass", 1800);
    [12, 9, 7, 3].forEach((n, i) => this.tone(this.note(n, 36), 0.35, "triangle", 0.09, null, i * 0.05));
  }

  giant() {
    this.bigBoom(1);
    this.voice(hz(-12), 1.0, "ah", 0.34, hz(7));
    this.tone(60, 0.9, "sawtooth", 0.16, 240);
  }

  eggHit(n) {
    this.tone(260 * 1.16 ** n, 0.14, "triangle", 0.26, 520 * 1.16 ** n);
    this.noise(0.08, 0.26, 1400 + n * 300, "bandpass");
    this.voice(this.note(n, 12), 0.14, n % 2 ? "oh" : "ah", 0.14);
  }

  stareWarn() {
    for (const t of [0, 0.3, 0.6]) this.voice(this.note(0, 12), 0.2, "oh", 0.2, this.note(-1, 12), t);
    this.tone(90, 1.1, "sawtooth", 0.1, 45);
  }

  // Near silence, a held breath and a clock.
  stare() {
    for (let t = 0; t < 2; t += 0.4) this.tone(t % 0.8 < 0.1 ? 1900 : 1500, 0.025, "square", 0.05, null, t);
    this.tone(1240, 1.9, "sine", 0.018, 1420);
  }

  mash(k) {
    this.noise(0.12, 0.34, 1200 + k * 2600, "bandpass", 300);
    this.tone(130 + k * 420, 0.12, "square", 0.12, 60);
    this.voice(hz(k * 24), 0.12, "ah", 0.18);
  }

  pump(k) {
    this.noise(0.12, 0.3, 600 + k * 1800, "bandpass", 1500 + k * 3000);
    this.tone(180 + k * 380, 0.14, "sine", 0.24, 260 + k * 620);
  }

  // A balloon that got away.
  deflate() {
    this.noise(1.2, 0.3, 2600, "bandpass", 500);
    for (let i = 0; i < 9; i++) this.voice(620 - i * 46, 0.1, "eh", 0.16, 760 - i * 60, i * 0.11);
  }

  slip() {
    this.tone(500, 0.16, "sine", 0.14, 1500);
  }

  bubble() {
    this.tone(320, 0.16, "sine", 0.12, 900);
  }

  plop() {
    this.tone(420, 0.09, "sine", 0.2, 110);
    this.noise(0.05, 0.16, 900, "bandpass");
  }

  squeak() {
    this.voice(1500, 0.09, "eh", 0.08, 2100);
  }

  spit() {
    this.noise(0.35, 0.2, 6000, "highpass", 3500);
  }

  rattle(up = 0) {
    for (let i = 0; i < 6; i++) this.tone(700 + (up ? i : 5 - i) * 130, 0.05, "triangle", 0.16, 400, i * 0.045);
  }

  hoot() {
    this.voice(330, 0.2, "oo", 0.2, 300);
    this.voice(330, 0.45, "oo", 0.22, 250, 0.26);
  }

  knock(i, vol = 1) {
    this.tone(170 + i * 14, 0.11, "sine", 0.5 * vol, 80);
    this.noise(0.05, 0.4 * vol, 1100, "bandpass", 300);
  }

  pluck(i) {
    this.tone(this.note(i, 24), 0.12, "triangle", 0.2, this.note(i, 24) * 0.98);
    this.noise(0.04, 0.2, 2400, "bandpass");
  }

  // Coo, coo: over there!
  tattle() {
    for (const t of [0, 0.13, 0.26]) this.voice(520 + t * 500, 0.1, "oo", 0.2, 640 + t * 500, t);
  }

  slurp() {
    this.noise(0.35, 0.18, 700, "bandpass", 3600);
    this.tone(260, 0.35, "sine", 0.1, 900);
  }

  boing() {
    this.tone(140, 0.24, "sine", 0.22, 420);
  }

  raspberry() {
    this.tone(210, 0.7, "sawtooth", 0.2, 70);
    this.noise(0.7, 0.2, 1400, "bandpass", 300);
  }

  arf() {
    for (const t of [0, 0.15]) this.voice(360, 0.12, "ah", 0.3, 250, t);
  }

  whee() {
    this.voice(420, 0.4, "ee", 0.16, 1100);
  }

  tick(high) {
    this.tone(high ? 1500 : 1100, 0.04, "triangle", 0.2, 700);
  }

  cuckoo() {
    this.tone(this.note(4, 24), 0.16, "sine", 0.2);
    this.tone(this.note(2, 24), 0.24, "sine", 0.2, null, 0.2);
  }

  batSnore() {
    this.noise(0.45, 0.2, 240, "lowpass", 700);
    this.voice(150, 0.4, "oo", 0.14, 420, 0.45);
  }

  bonk() {
    this.tone(520, 0.18, "sine", 0.35, 130);
    this.noise(0.05, 0.3, 1800, "bandpass");
  }

  mumble() {
    for (const [i, t] of [0, 0.22, 0.4, 0.66, 0.9].entries()) this.voice(hz(-9 + (i % 3) * 2), 0.2, ["oh", "ah", "eh"][i % 3], 0.3, hz(-12), t);
  }

  meow() {
    this.voice(620, 0.5, "ee", 0.2, 380);
    this.voice(760, 0.3, "ah", 0.14, 460, 0.12);
  }

  purr(k) {
    for (let i = 0; i < 5; i++) this.noise(0.03, 0.3, 240 + k * 200, "lowpass", 120, i * 0.035);
    this.tone(this.note(Math.round(k * 10)), 0.12, "sine", 0.12);
  }

  growl() {
    this.voice(150, 0.5, "eh", 0.3, 230);
  }

  catHiss() {
    this.noise(0.45, 0.4, 5200, "highpass", 2600);
    this.voice(900, 0.25, "ah", 0.24, 1300);
  }

  freeze() {
    [7, 5, 4, 2, 0].forEach((n, i) => this.tone(this.note(n, 36), 0.5, "sine", 0.09, null, i * 0.05));
    this.noise(0.5, 0.2, 9000, "highpass", 3000);
  }

  // The bandit is very pleased with itself.
  sneer() {
    [4, 2, 4, 2, 0].forEach((n, i) => this.voice(this.note(n, 12), 0.1, "eh", 0.2, this.note(n - 1, 12), i * 0.12));
  }

  dizzy() {
    [0, 2, 4, 2, 0, -2].forEach((n, i) => this.speak(this.note(n + 2, 12), 0.36, i % 2 ? "oh" : "oo", 0.2, this.note(n + (i % 2 ? 0 : 4), 12), i * 0.3));
  }

  queasy() {
    this.speak(hz(14), 0.5, "eh", 0.2, hz(6), 0.7);
    this.speak(hz(4), 0.9, "oo", 0.24, hz(9), 1.3);
  }

  eep() {
    this.voice(hz(36), 0.14, "ee", 0.22, hz(43));
  }

  // The bigger the character, the lower it grumbles.
  complain(size, count, isHero = false) {
    const low = 34 - size * 0.22 + (isHero && this.hero ? this.hero.voice : 0);
    this.voice(hz(low), 0.16, "eh", 0.24, hz(low + 5));
    this.voice(hz(low + 3), 0.28, ["oh", "ah", "ee"][count % 3], 0.24, hz(low - 5), 0.17);
  }

  yawn() {
    this.voice(hz(4), 0.7, "ah", 0.3, hz(9));
    this.voice(hz(9), 1.1, "oh", 0.26, hz(-8), 0.6);
  }

  snore() {
    this.speak(hz(-10), 1, "oh", 0.1, hz(-6));
    this.tone(700, 1, "sine", 0.025, 1150, 1.2);
  }

  sniff() {
    for (const [i, t] of [0, 0.5].entries()) this.speak(hz(12 + i * 4), 0.34, "ah", 0.18, hz(19 + i * 4), t);
  }

  sneeze() {
    this.noise(0.3, 0.4, 4200, "bandpass", 900);
    this.speak(hz(22), 0.34, "oo", 0.3, hz(5));
  }

  // Slow and steady.
  tortoise() {
    [0, 2, 4, 2, 5].forEach((n, i) => this.tone(this.note(n, 36), 0.5, "triangle", 0.09, null, i * 0.32));
  }

  zapChannel() {
    this.noise(0.16, 0.3, 5200, "highpass");
    this.tone(1200, 0.05, "square", 0.08, 500, 0.12);
  }

  stonks() {
    [0, 2, 4, 7, 9, 12].forEach((n, i) => this.tone(this.note(n), 0.22, "sawtooth", 0.07, this.note(n + 1), i * 0.16));
  }

  wow() {
    this.voice(hz(4), 0.9, "ah", 0.3, hz(11));
    this.voice(hz(11), 0.6, "oh", 0.24, hz(2), 0.5);
  }

  scratch() {
    this.noise(0.12, 0.5, 900, "bandpass", 4200);
    this.noise(0.3, 0.5, 4600, "bandpass", 500, 0.12);
    this.tone(500, 0.3, "sawtooth", 0.08, 90, 0.12);
  }

  dramatic(shot) {
    const low = [0, 3, 0, 6][shot];
    for (const n of [-12, 0, 3, 6]) this.tone(hz(low + n), shot === 3 ? 1.2 : 0.5, "sawtooth", 0.09);
    this.noise(0.25, 0.4, 500, "lowpass", 70);
  }

  sadViolin() {
    [12, 11, 7, 3, 2, 0].forEach((n, i) => {
      this.tone(hz(n + 12), i === 5 ? 1.2 : 0.42, "sawtooth", 0.05, hz(n + 11.7), i * 0.38);
      this.tone(hz(n + 12.1), i === 5 ? 1.2 : 0.42, "triangle", 0.06, null, i * 0.38);
    });
  }

  cool() {
    [0, 0, 3, 5, 6, 5, 3, 0].forEach((n, i) => this.tone(hz(n - 12), 0.16, "square", 0.1, null, i * 0.14));
  }

  airHorn() {
    for (const [t, dur] of [[0, 0.12], [0.16, 0.12], [0.32, 0.12], [0.48, 0.7]]) {
      for (const f of [466, 470, 587]) this.tone(f, dur, "sawtooth", 0.09, f * 0.97, t);
    }
  }

  gasp() {
    this.noise(0.35, 0.3, 700, "bandpass", 3400);
    [7, 10, 14].forEach((n, i) => this.voice(hz(n), 0.6, "oh", 0.14, hz(n - 4), 0.3 + i * 0.03));
  }

  nope() {
    this.voice(hz(5), 0.2, "oh", 0.3, hz(1));
    this.tone(hz(-7), 0.1, "square", 0.1, null, 0.22);
  }

  worldFlip() {
    this.noise(0.9, 0.3, 300, "bandpass", 5000);
    this.voice(hz(12), 0.9, "oo", 0.24, hz(-12));
  }

  // The band stops; only your heart is left.
  lastCorner() {
    this.muffle(160, 1.2);
    this.noise(0.2, 0.4, 700, "lowpass", 60);
    for (const t of [0, 0.42, 0.78, 1.05]) {
      this.tone(74, 0.13, "sine", 0.3, 40, t);
      this.tone(60, 0.13, "sine", 0.22, 36, t + 0.14);
    }
    this.tone(220, 1.2, "sine", 0.09, 880);
  }

  rescued() {
    this.muffle(18000);
    this.bigBoom(5);
    [0, 2, 4, 5, 7, 9].forEach((n, i) => {
      this.voice(this.note(n, 12), 0.6, "ah", 0.15, null, i * 0.045);
      this.tone(this.note(n), 0.5, "triangle", 0.1, null, i * 0.045);
    });
  }

  gameOver() {
    this.shatter();
    [7, 5, 4, 0].forEach((n, i) => this.voice(this.note(n, 0), i === 3 ? 0.8 : 0.24, i === 3 ? "oh" : "eh", 0.22, this.note(n - 1, 0), 0.25 + i * 0.22));
  }

  // ---------------------------------------------------------------- the band
  duck(t) {
    const g = this.duckNode.gain;
    g.setValueAtTime(0.45, t);
    g.linearRampToValueAtTime(1, t + 0.17);
  }

  kick(t, vol) {
    this.osc(165, 0.17, "sine", vol, 42, t, this.master);
    this.hiss(0.02, vol * 0.3, 2600, "highpass", t, this.master);
    this.duck(t);
  }

  snare(t, vol) {
    this.hiss(0.14, vol, 1900, "highpass", t, this.music);
    this.hiss(0.09, vol * 0.9, 900, "bandpass", t, this.music);
    this.osc(210, 0.08, "triangle", vol * 0.7, 120, t, this.music);
  }

  percussion(kind, s, t, energy) {
    const { music } = this;
    if (kind === "log") {
      if ([3, 6, 11, 14].includes(s)) this.osc(s === 6 || s === 14 ? 420 : 310, 0.07, "sine", 0.32, 200, t, music);
      if (s % 2 === 0) this.hiss(0.05, 0.07, 5200, "bandpass", t, music);
    } else if (kind === "disco") {
      if (s % 4 === 2) this.hiss(0.13, 0.2, 7600, "highpass", t, music);
      else if (energy > 1) this.hiss(0.03, 0.08, 9000, "highpass", t, music);
    } else if (kind === "sleigh") {
      if (s % 2 === 0) for (const f of [5200, 6700]) this.osc(f, 0.07, "sine", s % 4 ? 0.022 : 0.04, null, t, music);
      if (s % 2 === 0) this.hiss(0.05, 0.08, 8200, "highpass", t, music);
    } else if (kind === "clay") {
      if ([0, 6, 8].includes(s)) this.osc(190, 0.16, "sine", 0.34, 120, t, music);
      else if ([3, 4, 10, 12, 13].includes(s)) this.osc(620, 0.04, "triangle", 0.14, 480, t, music);
      if (s % 2) this.hiss(0.025, 0.05, 7400, "bandpass", t, music);
    } else if (kind === "whisk") {
      this.hiss(0.03, s % 4 === 2 ? 0.14 : 0.05, 6400, "bandpass", t, music);
      if (s === 7 || s === 15) this.osc(1500, 0.06, "sine", 0.08, null, t, music);
    } else if (kind === "brushes") {
      if (s % 4 === 0 || s % 4 === 3) this.hiss(0.09, s % 8 === 4 ? 0.13 : 0.07, 4800, "bandpass", t, music, 7600);
      if (s === 10 && energy > 1) this.osc(1650, 0.03, "triangle", 0.1, null, t, music);
    } else if (kind === "march") {
      if (s % 4 === 2) for (const n of [12, 16, 19]) this.osc(hz(SONGS[this.world].root + n), 0.07, "sawtooth", 0.05, null, t, music); // the "pah"
      if (s % 2 === 0) this.hiss(0.03, 0.08, 8200, "highpass", t, music);
      if (s === 0 && energy > 1) this.hiss(0.4, 0.1, 6200, "highpass", t, music);
    } else if (kind === "clock") {
      if (s % 4 === 0) this.osc(s % 8 ? 1500 : 2100, 0.03, "triangle", 0.2, 900, t, music);
      if (s % 4 === 3) this.hiss(0.04, 0.08, 6200, "bandpass", t, music);
    } else if (kind === "ring") {
      if (s % 2 === 0) this.hiss(0.04, s % 4 === 2 ? 0.14 : 0.07, 5600, "bandpass", t, music, 8200); // the rope
      if (s === 0 && energy > 1) for (const f of [1180, 1770]) this.osc(f, 0.5, "sine", 0.04, null, t, music);
      if (s === 6 || s === 14) this.hiss(0.05, 0.2, 1500, "bandpass", t, music);
    } else if (kind === "beeps") {
      if ([0, 3, 6, 10].includes(s)) this.osc(900 + ((s * 7) % 5) * 190, 0.05, "square", 0.045, null, t, music);
      if (s % 4 === 2) this.hiss(0.04, 0.12, 8400, "highpass", t, music);
    } else if (kind === "bones") {
      if ([2, 3, 6, 10, 11, 14].includes(s)) this.osc(900 + (s % 4) * 260, 0.035, "triangle", 0.16, 700, t, music);
      if (s === 0 && energy > 1) this.osc(1240, 0.7, "sine", 0.03, 1180, t, music);
    } else if (kind === "bubbles") {
      if ([2, 5, 10, 13, 15].includes(s)) this.osc(300 + s * 40, 0.08, "sine", 0.16, 800 + s * 60, t, music);
      if (s % 4 === 2) this.hiss(0.05, 0.12, 7000, "highpass", t, music);
    } else {
      this.hiss(0.03, s % 4 === 2 ? 0.17 : 0.08, 8800, "highpass", t, music);
      if (energy > 1 && (s === 7 || s === 10)) this.snare(t, 0.12);
    }
  }

  lead(kind, freq, t, dur) {
    const { music } = this;
    if (kind === "wood") {
      this.osc(freq, 0.16, "triangle", 0.2, null, t, music);
      this.osc(freq * 4, 0.04, "sine", 0.09, null, t, music);
    } else if (kind === "strings") {
      for (const d of [0.995, 1.005]) this.osc(freq * d, dur * 1.8, "sawtooth", 0.055, null, t, music);
    } else if (kind === "bell") {
      this.osc(freq * 2, 0.4, "sine", 0.11, null, t, music);
      this.osc(freq * 5.4, 0.16, "sine", 0.03, null, t, music);
    } else if (kind === "whistle") {
      this.osc(freq * 1.94, dur * 1.3, "sine", 0.12, freq * 2, t, music);
    } else if (kind === "mandolin") {
      for (let i = 0; i < 4; i++) this.osc(freq * (i % 2 ? 1.004 : 1), 0.11, "triangle", 0.15 - i * 0.02, null, t + i * 0.062, music);
      this.osc(freq * 2, 0.05, "sawtooth", 0.03, null, t, music);
    } else if (kind === "calliope") {
      this.osc(freq, dur * 1.2, "square", 0.045, freq * 1.012, t, music);
      this.osc(freq * 2.01, dur * 1.2, "sine", 0.07, freq * 1.99, t, music);
    } else if (kind === "music_box") {
      this.osc(freq * 2, 0.5, "sine", 0.12, null, t, music);
      this.osc(freq * 6.1, 0.12, "sine", 0.035, null, t, music);
    } else if (kind === "brass") {
      for (const d of [1, 1.006]) this.osc(freq * d * 0.98, dur * 1.3, "sawtooth", 0.05, freq * d, t, music);
      this.osc(freq / 2, dur, "square", 0.03, null, t, music);
    } else if (kind === "theremin") {
      this.osc(freq * 0.95, dur * 2.6, "sine", 0.15, freq * 1.01, t, music);
      this.osc(freq * 1.9, dur * 2, "sine", 0.03, freq * 2.03, t, music);
    } else if (kind === "reed") {
      this.osc(freq * 0.97, dur * 1.6, "sawtooth", 0.05, freq, t, music);
      this.osc(freq, dur * 1.6, "square", 0.03, null, t, music);
    } else if (kind === "organ") {
      for (const [k, vol] of [[0.5, 0.07], [1, 0.08], [2, 0.035], [3, 0.03]]) this.osc(freq * k, dur * 1.5, "sine", vol, null, t, music);
    } else if (kind === "drip") {
      this.osc(freq * 0.94, 0.2, "sine", 0.2, freq * 1.02, t, music);
      this.osc(freq * 3, 0.05, "sine", 0.05, null, t, music);
    } else {
      this.osc(freq, dur * 1.1, "square", 0.065, null, t, music);
    }
  }

  // Call every frame. energy: -1 silence, 0 title, 1 groove, 2 full band, 3 boss.
  updateMusic({ world, energy, giant }) {
    this.world = world;
    if (!this.ctx || this.ctx.state !== "running") return;
    const now = this.ctx.currentTime;
    if (this.nextTime < now - 0.2) this.nextTime = now + 0.05;
    const song = SONGS[world];
    const dur = 60 / (song.bpm * (giant ? 1.12 : energy === 3 ? 1.06 : 1)) / 4;
    while (this.nextTime < now + LOOKAHEAD) {
      if (!this.isMuted && energy >= 0) this.playStep(song, this.step, this.nextTime + (this.step % 2) * song.swing * dur, dur, energy, giant);
      this.nextTime += dur;
      this.step++;
    }
    this.beat = (this.step - (this.nextTime - now) / dur) / 4;
  }

  playStep(song, step, t, dur, energy, giant) {
    const s = step % 16;
    const bar = Math.floor(step / 16);
    const root = song.root + song.chords[bar % song.chords.length];
    const fill = bar % 8 === 7 && s >= 12;

    if (energy > 0 || s % 8 === 0) {
      if (s % 4 === 0 && !fill) this.kick(t, energy > 0 ? 0.62 : 0.3);
      if (energy === 3 && (s === 14 || s === 7)) this.kick(t, 0.4);
    }
    if (energy > 0 && (s === 4 || s === 12)) this.snare(t, 0.3);
    if (fill && energy > 0) this.snare(t, 0.1 + (s - 12) * 0.07);
    if (energy > 0) this.percussion(song.perc, s, t, energy);

    const b = song.bass[s];
    if (b >= 0) this.sing(hz(root + b - 12), dur * 1.7, s % 4 ? "oo" : "oh", energy > 0 ? 0.3 : 0.16, t, this.music);
    if (s === 0) for (const n of [0, 7, 12]) this.sing(hz(root + n + 12), dur * 14, song.vowel, 0.03, t, this.music);

    // The tune comes in with the full band, and rests every other phrase until the boss.
    const riff = song.riffs[bar % song.riffs.length];
    if (riff[s] >= 0 && (song.whole || energy === 3 || (energy === 2 && bar % 8 < 6) || (energy === 0 && bar % 4 >= 2))) {
      this.lead(song.lead, hz(song.root + (song.semitones ? riff[s] : penta(riff[s], song.scale)) + 24), t, dur);
    }
    if (energy >= 2 && s === 8 && bar % 4 === 3) this.sing(hz(root + 24), dur * 2.5, "eh", 0.13, t, this.music, hz(root + 19));
    if ((giant || energy === 3) && s % 2 === 0) this.osc(hz(root + 24 + [0, 7, 12, 19][(s >> 1) % 4]), dur, "square", 0.025, null, t, this.music);
  }
}
