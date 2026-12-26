// Every wave must end by itself, even if nobody shoots: node test/waves.mjs
import { tick } from "./headless.mjs";
const { STAGES } = await import("../src/config.js");
const { Game } = await import("../src/Game.js");
const { WAVES } = await import("../src/director/EvilGenius.js");

let stuck = 0;
// The first and last world have a fixed place; the others come second or third.
const places = [[0], [1, 2], [1, 2], [STAGES - 1]];
for (const [world, waves] of WAVES.entries()) for (const stage of places[world] || [1, 2]) {
  for (const [i, { pattern }] of waves.entries()) {
    if (pattern === "gunship") continue;
    const game = new Game({}, {});
    const s = game.state;
    game.startRun();
    game.director.route.splice(0, 9, ...Array(stage).fill(0), world);
    Object.assign(game.director, { beatIndex: i, waveDelayTimer: 0 });
    s.era = game.director.getCurrentEra();
    let frames = 0;
    do {
      tick();
      s.player.invuln = 1;
      game.updateFrame(1 / 60);
      frames++;
    } while (frames < 3600 && (frames < 60 || s.entities.enemies.length || s.hazards.swoopWarnings.length));
    if (frames < 3600) continue;
    stuck++;
    console.log(`STUCK: ${s.era.name} as world ${stage + 1}, wave ${i + 1} (${pattern})`);
  }
}
console.log(stuck ? `${stuck} waves never end` : "every wave ends");
process.exit(stuck ? 1 : 0);
