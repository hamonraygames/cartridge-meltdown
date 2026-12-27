// How the things of systems/Regional.js look. Called every frame with the scene and the thing.
import { GAME_W, GAME_H } from "../config.js";

const PROPS = {
  // Whirls through its arc and snaps straight halfway.
  cloth(scene, k, p) {
    const at = Math.min(1, k.age / 0.2);
    const long = k.reach * Math.sin(Math.min(1, at * 1.6 + 0.2) * Math.PI / 2) * (1 - Math.max(0, at - 0.7) * 2);
    const rot = k.tilt + k.up * (0.55 - at * 1.1);
    const size = long / 2.5;
    scene.model("dastmal", p.x + Math.cos(rot) * size * 0.3, p.y + 8 + Math.sin(rot) * size * 0.3, 50, size, { rot, sy: 0.5 * k.up });
    scene.batch.halo.add("#ffd9de", p.x + Math.cos(rot) * long, p.y + Math.sin(rot) * long, 40, 60 * (1 - at));
  },

  column(scene, k) {
    const size = 40;
    scene.model("bull_capital", k.x, k.top, -70, size, { yaw: 0.25 });
    const from = k.top + size * 0.5, long = GAME_H + 80 - from;
    if (long > 0) scene.model("column", k.x, from + long / 2, -75, size, { sy: long / 2 / size, sx: 0.9 });
  },

  rug(scene, k) {
    const piece = 148;
    for (let x = k.x; x < Math.min(k.end, GAME_W + 200); x += piece) {
      const share = Math.min(1, (k.end - x) / piece);
      const wave = k.pulled ? Math.sin(x * 0.03) * 16 : 0;
      scene.model("rug", x + piece * share / 2, k.y + 14 + wave, -80, piece / 3.3, { sx: share, sy: 0.8 });
    }
    if (!k.pulled && k.end < GAME_W + 40) scene.model("rug_roll", k.end, k.y, 20, 40, { rot: Math.PI / 2 });
  },

  pinata(scene, k, p) {
    const { bolt, halo } = scene.batch;
    const x = k.x + Math.sin(k.swing * 0.5) * 60;
    const top = k.y - 34, pieces = 20;
    for (let i = 0; i < pieces; i++) {
      const at = (i + 0.5) / pieces;
      bolt.add("#fff0b0", k.x + (x - k.x) * at, -80 + (top + 80) * at, -6, (top + 80) / pieces / 2 + 1, 3, Math.atan2(top + 80, x - k.x));
    }
    halo.add("#ff8fc4", x, k.y, -20, 80);
    const hurt = 1 + k.hits * 0.06;
    scene.model("pinata", x, k.y, 30, 44 * hurt, { rot: k.swing * 0.5, yaw: 0.2, mode: k.hitAge < 0.05 ? "flash" : "" });
    if (k.hitAge < 0.16) scene.model("party_stick", x - 78, k.y + 34, 60, 36, { rot: -1.2 + k.hitAge * 11 });
  },

  dragon(scene, k) {
    k.body.forEach(({ x, y, turn }, i) => {
      const wave = Math.sin(k.age * 11 - i * 0.8) * 5;
      scene.model("dragon_part", x - Math.sin(turn) * wave, y + Math.cos(turn) * wave, -4 - i, 25 * (1 - (i / k.parts) ** 3 * 0.55), { rot: turn, sy: Math.cos(turn) < 0 ? -1 : 1 });
    });
    scene.batch.halo.add("#ffb03a", k.x, k.y, -30, 70);
    scene.model("dragon", k.x, k.y, 20, 36, { rot: k.turn, sy: Math.cos(k.turn) < 0 ? -1 : 1, yaw: 0.15 });
  },

  simorgh(scene, k) {
    scene.batch.halo.add("#ffd98a", k.x, k.y, -60, 190);
    const flap = Math.sin(k.age * 9);
    const { wings, flaps } = scene.model("simorgh", k.x, k.y, 90, 92, { yaw: -0.15, rot: Math.cos(k.age * 3) * 0.12 });
    for (const wing of wings) {
      wing.scale.y = 0.35 + flap * 0.75;
      wing.rotation.z = -0.15;
    }
    flaps.forEach((tail, i) => { tail.rotation.z = Math.sin(k.age * 6 - i * 0.7) * 0.18; });
  },

  guest(scene, k) {
    const bow = Math.max(0, 1 - Math.abs(k.age - (k.bow || -9) - 0.35) / 0.35);
    scene.foe("coat_hen", k.x, k.y + bow * 6, 40, 27, 0, { rot: -bow * 0.7, blink: 1 });
  }
};

export function drawProps(scene, p) {
  for (const k of p.props) PROPS[k.kind]?.(scene, k, p);
  if (p.weapon?.id === "carpet") {
    const y = p.y + 30 + Math.sin(scene.time * 5) * 2;
    scene.model("rug", p.x - p.recoilX, y, -20, 30, { sy: 0.55, rot: p.dir * 0.12 + Math.sin(scene.time * 6) * 0.05 });
  }
  const { left, bites } = p.tahdig;
  if (!left || (left < 2 && left % 0.3 < 0.12)) return;
  scene.batch.halo.add("#ffb52e", p.x, p.y, -40, 78);
  const { flaps } = scene.model("tahdig", p.x, p.y, -26, 45 + Math.sin(scene.time * 5), { rot: scene.time * 0.8 });
  flaps.forEach((piece, i) => { piece.visible = i < bites; });
}
