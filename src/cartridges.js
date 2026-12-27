// Six tiny games you half remember, each played with one button on a 192x108 screen.
// new Game() starts one. tap() and step(dt) play it; over is "" until it is "won" or "lost". draw(pen) shows it.
export const SCREEN_W = 192;
export const SCREEN_H = 108;

const pick = (n) => Math.floor(Math.random() * n);
const wrap = (n, size) => ((n % size) + size) % size;
const near = (a, b, size) => Math.abs(wrap(a - b + size / 2, size) - size / 2);

class MiniGame {
  over = "";
  points = 0;
  time = 0;
  sounds = []; // [name, step], played and emptied by Cartridges.js

  beep(name, n = 0) {
    this.sounds.push([name, n]);
  }

  score() {
    this.points++;
    this.beep("good", this.points);
  }

  end(result) {
    this.over ||= result;
  }
}

// Your paddle moves by itself, like your ship. The hen on the other side gets tired.
class Rally extends MiniGame {
  you = { y: 54, dir: 1 };
  hen = 54;
  ball = { x: 150, y: 54, vx: -92, vy: 20 };
  misses = 0;

  tap() {
    this.you.dir *= -1;
  }

  step(dt) {
    const { you, ball } = this;
    you.y += you.dir * 62 * dt;
    if (you.y < 22 || you.y > 92) you.dir = you.y < 22 ? 1 : -1;
    const tired = this.points >= 4;
    this.hen += Math.max(-1, Math.min(1, ball.y - this.hen)) * (tired ? 8 : 90) * dt;
    ball.x += ball.vx * dt;
    ball.y += ball.vy * dt;
    if ((ball.y < 12 && ball.vy < 0) || (ball.y > 103 && ball.vy > 0)) {
      ball.vy *= -1;
      this.beep("tick");
    }
    if (ball.vx < 0 && ball.x < 18 && ball.x > 10 && Math.abs(ball.y - you.y) < 17) {
      ball.vx = Math.min(150, -ball.vx * 1.08);
      ball.vy = (ball.y - you.y) * 2.6 + (tired ? 60 : 0);
      this.score();
    } else if (ball.vx > 0 && ball.x > 172 && Math.abs(ball.y - this.hen) < 16) {
      ball.vx *= -1;
      ball.vy = (Math.random() - 0.5) * 70;
      this.beep("tick");
    }
    if (ball.x > 194) this.end("won");
    if (ball.x > -4) return;
    this.beep("bad");
    if (++this.misses === 3) this.end("lost");
    else this.ball = { x: 150, y: 54, vx: -92, vy: 20 };
  }

  draw(pen) {
    for (let y = 12; y < 106; y += 8) pen.box("#5f7a63", 95, y, 2, 4);
    pen.box("#d8f0c8", 10, this.you.y - 14, 6, 28);
    pen.box("#16241a", 13, this.you.y - 4, 2, 3);
    pen.sprite("hen", 172, this.hen - 14, { size: 2, flip: true });
    pen.sprite("egg", this.ball.x - 3, this.ball.y - 4);
    for (let i = this.misses; i < 3; i++) pen.sprite("egg", 4 + i * 8, 11);
  }
}

// Turn the piece until it fits the hole in the wall that is coming.
const PIECES = [["100", "110", "000"], ["110", "111", "000"], ["101", "111", "000"], ["100", "100", "111"]];
const turn = (rows) => rows.map((_, y) => rows.map((__, x) => rows[2 - x][y]).join(""));
class Gap extends MiniGame {
  constructor() {
    super();
    this.next();
  }

  next() {
    this.piece = PIECES[pick(PIECES.length)];
    this.hole = this.piece;
    this.color = ["#ff6f91", "#ffd23f", "#4fd0ff", "#7be07b"][this.points % 4];
    for (let i = 1 + pick(3); i > 0; i--) this.piece = turn(this.piece);
    this.x = 176;
  }

  tap() {
    this.piece = turn(this.piece);
    this.beep("tick");
  }

  step(dt) {
    this.x -= (46 + this.points * 9) * dt;
    if (this.x > 34) return;
    if (this.piece.join() !== this.hole.join()) return this.end("lost");
    this.score();
    this.flash = this.time + 0.15;
    if (this.points === 6) this.end("won");
    else this.next();
  }

  draw(pen) {
    for (let y = 0; y < 9; y++) for (let x = 0; x < 3; x++) {
      if (this.hole[y - 3]?.[x] !== "1") pen.brick("#7a6bb8", this.x + x * 10, 14 + y * 10, 10);
    }
    this.piece.forEach((row, y) => [...row].forEach((on, x) => on === "1" && pen.brick(this.color, 14 + x * 10, 44 + y * 10, 10)));
    pen.box("#16102c", 27, 47, 1, 3);
    pen.box("#16102c", 30, 47, 1, 3);
    if (this.flash > this.time) pen.box("#ffffff", 0, 14, SCREEN_W, 90);
  }
}

// A hen that only turns right, and more and more chicks that follow it.
const CELL = 12, COLS = 16, ROWS = 8;
class Parade extends MiniGame {
  body = [[5, 4], [4, 4], [3, 4]];
  way = [1, 0];
  wait = 0;
  left = 24;
  seed = [10, 4];

  tap() {
    this.way = [-this.way[1], this.way[0]];
    this.beep("tick");
    this.wait = 0; // answers at once
  }

  step(dt) {
    this.left -= dt;
    if (this.left <= 0) return this.end("lost");
    this.wait -= dt;
    if (this.wait > 0) return;
    this.wait = 0.17;
    const head = [wrap(this.body[0][0] + this.way[0], COLS), wrap(this.body[0][1] + this.way[1], ROWS)];
    const on = ([x, y]) => this.body.some(([bx, by]) => bx === x && by === y);
    if (on(head)) return this.end("lost");
    this.body.unshift(head);
    if (head.join() !== this.seed.join()) return this.body.pop();
    this.score();
    if (this.points === 7) return this.end("won");
    do this.seed = [1 + pick(COLS - 2), 1 + pick(ROWS - 2)]; while (on(this.seed));
  }

  draw(pen) {
    for (let y = 0; y < ROWS; y++) for (let x = y % 2; x < COLS; x += 2) pen.box("#a2bf45", x * CELL, 12 + y * CELL, CELL, CELL);
    pen.sprite("seed", this.seed[0] * CELL + 2, 14 + this.seed[1] * CELL);
    this.body.forEach(([x, y], i) => pen.sprite(i ? "chick" : "hen", x * CELL + 2, 14 + y * CELL + ((i + Math.floor(this.time * 6)) % 2), { flip: this.way[0] < 0 }));
    pen.box("#33401a", 0, 11, (SCREEN_W * this.left) / 24, 2);
  }
}

// Round and round the hen house. Tap to turn back. A pepper makes the foxes run.
const LOOP = { x: 26, y: 26, w: 140, h: 62 };
const LONG = 2 * (LOOP.w + LOOP.h);
const spot = (at) => {
  const { x, y, w, h } = LOOP;
  if (at < w) return [x + at, y];
  if (at < w + h) return [x + w, y + at - w];
  if (at < 2 * w + h) return [x + w - (at - w - h), y + h];
  return [x, y + h - (at - 2 * w - h)];
};
class NightShift extends MiniGame {
  at = 0;
  dir = 1;
  hot = 0;
  foxes = [LONG * 0.4, LONG * 0.7].map((at, i) => ({ at, home: 0, dir: i ? 1 : -1 }));
  food = Array.from({ length: 32 }, (_, i) => ({ at: (i * LONG) / 32, pepper: i === 12 || i === 28 }));

  tap() {
    this.dir *= -1;
    this.beep("tick");
  }

  step(dt) {
    this.at = wrap(this.at + this.dir * 66 * dt, LONG);
    this.hot = Math.max(0, this.hot - dt);
    this.food = this.food.filter((f) => {
      if (near(f.at, this.at, LONG) > 6) return true;
      if (f.pepper) this.hot = 4;
      this.score();
      return false;
    });
    for (const fox of this.foxes) {
      fox.home -= dt;
      if (fox.home > 0) continue;
      fox.at = wrap(fox.at + fox.dir * (this.hot ? 12 : 24) * dt, LONG);
      if (near(fox.at, this.at, LONG) > 10) continue;
      if (!this.hot) return this.end("lost");
      fox.home = 5;
      fox.at = wrap(this.at + LONG / 2, LONG);
      this.score();
      this.beep("bad");
    }
    if (!this.food.length) this.end("won");
  }

  draw(pen) {
    const { x, y, w, h } = LOOP;
    for (const [grow, color] of [[13, "#2f7a3f"], [10, "#1b2a1c"], [-10, "#2f7a3f"], [-13, "#1f5a30"]]) pen.box(color, x - grow, y - grow, w + grow * 2, h + grow * 2);
    pen.sprite("house", 84, 45, { size: 2 });
    for (const f of this.food) {
      const [fx, fy] = spot(f.at);
      if (f.pepper) pen.sprite("pepper", fx - 4, fy - 4);
      else pen.box("#ffe9b0", fx - 1, fy - 1, 2, 2);
    }
    for (const fox of this.foxes) {
      const [fx, fy] = spot(fox.at);
      if (fox.home <= 0) pen.sprite(this.hot && (this.hot > 1 || this.time % 0.2 < 0.1) ? "scared" : "fox", fx - 5, fy - 5);
    }
    const [hx, hy] = spot(this.at);
    pen.sprite("hen", hx - 4, hy - 4, { flip: this.dir < 0, tint: this.hot ? "#ff7a3c" : "" });
  }
}

// Why did the chicken?
const LANES = [0, 34, -46, 52, -38, 60, 0];
class Why extends MiniGame {
  lane = 0;
  left = 22;
  splats = 0;
  rest = 0;
  cars = LANES.map((speed, lane) => (speed ? [0, 1].map((i) => i * 104 + lane * 31) : []));

  tap() {
    if (this.rest > 0) return;
    this.lane++;
    this.rest = 0.12;
    this.beep("tick");
    if (this.lane < LANES.length - 1) return;
    this.score();
    this.lane = 0;
    if (this.points === 3) this.end("won");
  }

  step(dt) {
    this.left -= dt;
    this.rest -= dt;
    this.cars = this.cars.map((row, lane) => row.map((x) => wrap(x + LANES[lane] * dt, 208)));
    if (this.cars[this.lane].some((x) => Math.abs(x - 8 - 96) < 13)) {
      this.beep("bad");
      this.lane = 0;
      this.splats++;
    }
    if (this.left <= 0 || this.splats === 3) this.end("lost");
  }

  draw(pen) {
    const row = (lane) => 94 - lane * 13;
    pen.box("#4a4f63", 0, 26, SCREEN_W, 65);
    for (let lane = 1; lane < 5; lane++) for (let x = 0; x < SCREEN_W; x += 16) pen.box("#8b91a8", x, row(lane) - 3, 8, 1);
    this.cars.forEach((cars, lane) => cars.forEach((x) => pen.sprite(lane % 2 ? "car" : "truck", x - 18, row(lane), { flip: LANES[lane] < 0 })));
    pen.sprite("hen", 92, row(this.lane));
    for (let i = this.splats; i < 3; i++) pen.sprite("hen", 4 + i * 10, 95);
    pen.box("#ffe9b0", 0, 11, (SCREEN_W * this.left) / 22, 2);
  }
}

// Run, jump, and do not become lunch.
class Lunch extends MiniGame {
  y = 0;
  vy = 0;
  far = 0;
  things = [170, 250];

  tap() {
    if (this.y > (this.vy < 0 ? 6 : 0)) return;
    this.vy = 132;
    this.y = 0.1;
    this.beep("jump");
  }

  step(dt) {
    const speed = 78 + this.points * 5;
    this.far += speed * dt;
    if (this.y > 0) {
      this.vy -= 400 * dt;
      this.y = Math.max(0, this.y + this.vy * dt);
    }
    this.things = this.things.map((x) => x - speed * dt);
    if (this.things.some((x) => Math.abs(x - 40) < 8) && this.y < 9) return this.end("lost");
    if (this.things[0] > 22) return;
    this.things.shift();
    this.things.push(this.things[0] + 78 + pick(60));
    this.score();
    if (this.points === 9) this.end("won");
  }

  draw(pen) {
    pen.box("#fff0b8", 150, 20, 16, 16);
    for (let i = 0; i < 5; i++) pen.box("#d98a5f", wrap(i * 50 - this.far * 0.3, 250) - 40, 62 - (i % 3) * 8, 34, 40);
    pen.box("#8a4a3a", 0, 88, SCREEN_W, 20);
    for (let i = 0; i < 9; i++) pen.box("#6a3328", wrap(i * 24 - this.far, 216) - 12, 93 + (i % 3) * 4, 8, 2);
    this.things.forEach((x, i) => pen.sprite((i + this.points) % 2 ? "pan" : "cactus", x - 5, 76));
    pen.sprite("hen", 36, 80 - this.y - (this.y ? 0 : Math.floor(this.time * 12) % 2));
    pen.sprite("chef", 2, 72 + (Math.floor(this.time * 8) % 2), { size: 2 });
  }
}

// boot: what the old machine says while it starts.
export const CARTRIDGES = [
  { name: "1972", hint: "TAP TO TURN", boot: "TWO COLOURS! WOW!", color: "#d8f0c8", back: "#16241a", won: "GAME, SET, OMELETTE", lost: "BEATEN BY A HEN", Game: Rally },
  { name: "MIND THE GAP", hint: "TAP TO ROTATE", boot: "PRESS PLAY ON TAPE", color: "#c0b2ff", back: "#16102c", won: "IT FITS! IT SITS!", lost: "THAT WAS NOT THE GAP", Game: Gap },
  { name: "HEN PARADE", hint: "TAP TO TURN RIGHT", boot: "BATTERY: STILL FULL", color: "#33401a", back: "#aac94c", won: "MUM OF THE YEAR", lost: "TRIPPED OVER THE KIDS", Game: Parade },
  { name: "NIGHT SHIFT", hint: "TAP TO TURN BACK", boot: "INSERT 1 SEED", color: "#ffe14a", back: "#101a12", won: "SHIFT OVER", lost: "OUTFOXED", Game: NightShift },
  { name: "WHY?", hint: "TAP TO HOP", boot: "DISK 1 OF 47", color: "#ffffff", back: "#3f7a3a", won: "TO GET TO THE OTHER SIDE", lost: "NOBODY KNOWS WHY", Game: Why },
  { name: "RUN, LUNCH!", hint: "TAP TO JUMP", boot: "REWINDING... 99%", color: "#fff4d0", back: "#e8a86a", won: "LUNCH IS CANCELLED", lost: "LUNCH IS SERVED", Game: Lunch }
];

// Three octal digits' worth of dots per letter: 4 is the left dot, 1 the right one.
const FONT = Object.fromEntries("A25755 B65656 C34443 D65556 E74647 F74644 G34553 H55755 I72227 J11152 K55655 L44447 M57755 N65555 O25552 P65644 Q25563 R65655 S34216 T72222 U55557 V55552 W55775 X55255 Y55222 Z71247 075557 126227 261247 361216 455711 574616 634757 771122 875757 975716 !22202 ?61202 .00002 ,00024 :02020 %51245"
  .split(" ").map((g) => [g[0], [...g.slice(1)].map(Number)]));

const INK = { w: "#fff8ec", r: "#ff4a5f", o: "#ff9a2e", y: "#ffd92e", k: "#1a1230", g: "#58b84a", b: "#58c8ff", n: "#8a5230", s: "#b8bdd0", p: "#c08bff", d: "#4a4f63" };
const ART = {
  hen: "..rr....,.wwww..,.wkwwoo.,.wwwwr..,wwwwww..,wwwwww..,.wwww...,..o.o...",
  chick: "........,..yyy...,..ykyo..,.yyyy...,.yyyyy..,..yyy...,..o.o...,........",
  egg: "..ww..,.wwww.,wwwwww,wwwwww,wwwwww,.wwww.,..ww..",
  seed: "........,...ny...,..nyyn..,.nyyyyn.,.nyyyyn.,.nnyynn.,..nnnn..,........",
  pepper: "....g...,...gg...,..rrr...,..rwrr..,..rrrr..,...rrr..,....rr..,.....r..",
  fox: "o......o..,oo....oo..,oooooooo..,okoooko...,oooooooo..,.wwkkww...,..wwww....,.oooooo.oo,.oooooooow,.k.k.k....",
  scared: "p......p..,pp....pp..,pppppppp..,pwkppwk...,pppppppp..,.ppkkpp...,..pkkp....,.pppppp.pp,.ppppppppw,.k.k.k....",
  house: ".....rr.....,....rrrr....,...rrrrrr...,..rrrrrrrr..,.rrrrrrrrrr.,..wwwwwwww..,..wwkkwwww..,..wwkkwwww..",
  car: "................,....rrrrrr......,...rbbrbbr.....,.rrrrrrrrrrrrr..,yrrrrrrrrrrrrrr.,rrrrrrrrrrrrrrr.,..kkk....kkk....,...k......k.....",
  truck: "pppppppppp......,ppppppppppsss...,ppppppppppsbbs..,ppppppppppsbbss.,ppppppppppsssss.,ddddddddddddddd.,..kkk....kkk....,...k......k.....",
  cactus: "....gg....,....gg....,.g..gg....,.g..gg..g.,.g..gg..g.,.gggggggg.,....gggg..,....gg....,....gg....,....gg....,....gg....,....gg....",
  pan: "..........,...r..r...,..r..r....,...r..r...,..........,dddddddddd,ddwwyywwdd,ddddddddd.,.r.o.r.o..,.oror.oro.,.nnnnnnnn.,nnnnnnnnnn",
  chef: "..www...,.wwwww..,.wwwww..,..sss...,..skso..,.wwwwws.,.wrwwwss,..d.d..."
};

/** Draws on the small screen. */
export class Pen {
  constructor(ctx) {
    this.ctx = ctx;
  }

  box(color, x, y, w, h) {
    this.ctx.fillStyle = color;
    this.ctx.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h));
  }

  brick(color, x, y, size) {
    this.box(color, x, y, size - 1, size - 1);
    this.box("rgba(255, 255, 255, 0.45)", x, y, size - 1, 2);
    this.box("rgba(0, 0, 0, 0.25)", x, y + size - 3, size - 1, 2);
  }

  sprite(name, x, y, { size = 1, flip = false, tint = "" } = {}) {
    const rows = ART[name].split(",");
    const wide = rows[0].length;
    rows.forEach((row, j) => [...row].forEach((dot, i) => {
      if (dot !== ".") this.box(tint && dot === "w" ? tint : INK[dot], Math.round(x) + (flip ? wide - 1 - i : i) * size, Math.round(y) + j * size, size, size);
    }));
  }

  // y is the top of the letters. Always in the middle.
  text(words, y, color, size = 1) {
    let x = Math.round((SCREEN_W - (words.length * 4 - 1) * size) / 2);
    for (const letter of words) {
      FONT[letter]?.forEach((bits, j) => [4, 2, 1].forEach((bit, i) => bits & bit && this.box(color, x + i * size, y + j * size, size, size)));
      x += 4 * size;
    }
  }
}
