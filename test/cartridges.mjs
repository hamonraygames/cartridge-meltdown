// Plays the six cartridge games: doing nothing and mashing must end but not win, playing well must win.
import { CARTRIDGES } from "../src/cartridges.js";

const wrap = (n, size) => ((n % size) + size) % size;
const PLAYERS = {
  "1972": (g) => (g.ball.vx < 0 ? g.ball.y : 54) * g.you.dir < g.you.y * g.you.dir - 8,
  "MIND THE GAP": (g, f) => f % 12 === 0 && g.piece.join() !== g.hole.join(),
  "HEN PARADE": (g, f) => {
    if (f % 8) return false;
    const [x, y] = g.body[0], [sx, sy] = g.seed, [dx, dy] = g.way;
    return dx ? x === sx && y !== sy : y === sy && x !== sx;
  },
  "NIGHT SHIFT": (g, f) => {
    const ahead = (at, dir) => wrap((at - g.at) * dir, 404);
    const awake = g.foxes.filter((fox) => fox.home <= 0.3);
    const pepper = g.food.find((x) => x.pepper);
    if (f === 1) return true; // the nearest pepper is behind you
    return f % 6 === 0 && g.hot < 0.5 && awake.some((fox) => ahead(fox.at, g.dir) < 45 && !(pepper && ahead(pepper.at, g.dir) < ahead(fox.at, g.dir)));
  },
  "WHY?": (g, f) => {
    const free = (lane, from, to) => !(g.cars[lane] || []).some((x) => [from, (from + to) / 2, to].some((t) => Math.abs(wrap(x + [0, 34, -46, 52, -38, 60, 0][lane] * t, 208) - 104) < 15));
    return f % 6 === 0 && free(g.lane + 1, 0, 0.45);
  },
  "RUN, LUNCH!": (g) => g.things.some((x) => x > 40 && x < 40 + (78 + g.points * 5) * 0.24)
};

function play(cart, taps) {
  const g = new cart.Game();
  let f = 0;
  while (!g.over && f++ < 60 * 90) {
    if (taps(g, f)) g.tap();
    g.time += 1 / 60;
    g.step(1 / 60);
  }
  return { over: g.over || "stuck", sec: f / 60 };
}

let bad = 0;
for (const cart of CARTRIDGES) {
  const line = [["idle", () => false], ["mash", (_, f) => f % 9 === 0], ["good", PLAYERS[cart.name]]].map(([who, taps]) => {
    const all = Array.from({ length: 200 }, () => play(cart, taps));
    const won = all.filter((r) => r.over === "won").length / 2;
    const longest = Math.max(...all.map((r) => r.sec));
    if (all.some((r) => r.over === "stuck") || (who === "good" ? won < 40 : won > 50)) bad++;
    return `${who} wins ${won}% (longest ${longest.toFixed(0)}s)`;
  });
  console.log(cart.name.padEnd(13), line.join(", "));
}
console.log(bad ? `${bad} PROBLEMS` : "every cartridge is fair");
process.exitCode = bad ? 1 : 0;
