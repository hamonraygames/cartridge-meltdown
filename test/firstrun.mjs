// The first run teaches, goes on by itself, and teaches again if you die too early: node test/firstrun.mjs
import assert from "node:assert";
import { tick } from "./headless.mjs";

const { Game } = await import("../src/Game.js");
const { setTutorialDone, tutorialDone, STEP } = await import("../src/systems/Tutorial.js");

const game = new Game({}, {});
const s = game.state;
const frame = () => { tick(); game.tick(performance.now()); };

// Taps twice a second. Holds in the last lesson, if it knows how.
function lessons(holds) {
  game.startRun();
  assert(s.tutorial, "the lessons start");
  let hit = false;
  for (let i = 0; s.tutorial; i++) {
    assert(i < 60 * 60, `stuck in lesson ${s.tutorial.step}`);
    hit ||= s.player.tier === 0;
    if (holds && s.tutorial.step === STEP.smash) {
      if (i % 90 === 0) { game.smash.hold(true); game.onTap(); };
      if (i % 90 === 45) game.smash.hold(false);
    } else if (i % 30 === 0) game.onTap();
    frame();
  }
  assert(hit, "the ambush costs a life");
  assert(s.ui.cardTimer > 0, "the first world is announced");
  assert(s.phase === "PLAYING" && s.player.tier >= 1 && s.player.hasBubble, "the run goes on, whole again");
}

for (const holds of [true, false]) {
  setTutorialDone(false);
  lessons(holds);
  game.enterGameOver();
  assert(!tutorialDone() && s.funny.quip === null, "an early death repeats the lessons, without a joke");
}
lessons(true);
for (let i = 0; !tutorialDone(); i++) {
  assert(i < 60 * 60, "the first wave ends");
  s.player.invuln = 1;
  frame();
}
game.enterGameOver();
assert.equal(s.funny.quip, "SKILL ISSUE?");
game.startRun();
assert(!s.tutorial, "learned once is enough");
console.log("the first run works");
process.exit(0);
