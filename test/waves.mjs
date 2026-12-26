// Every wave must end by itself, even if nobody shoots: node test/waves.mjs
import { tick } from "./headless.mjs";
const { Game } = await import("../src/Game.js");
const { WAVES } = await import("../src/director/EvilGenius.js");

let stuck = 0;
for (const [world, waves] of WAVES.entries()) {
  for (const [i, { pattern }] of waves.entries()) {
    if (pattern === "gunship") continue;
    const game = new Game({}, {});
    const s = game.state;
    game.startRun();
    Object.assign(game.director, { eraIndex: world, beatIndex: i, waveDelayTimer: 0 });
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
    console.log(`STUCK: world ${world + 1}, wave ${i + 1} (${pattern})`);
  }
}
console.log(stuck ? `${stuck} waves never end` : "every wave ends");
process.exit(stuck ? 1 : 0);
