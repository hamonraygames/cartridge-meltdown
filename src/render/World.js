// The 3D scenery of every world, built from Blender props and scrolled each frame.
import * as THREE from "three";
import { CAM_Z, cloneMaterial } from "./Scene3D.js";
import { swayAt } from "../systems/springs.js";
import { GAME_W } from "../config.js";

const FLOOR = -262; // world y of the ground
const ROOM = -2 * FLOOR; // lift of what hangs from the ceiling
const SPAN = 3800; // props wrap around after this many units, or more if the window shows more
const HAZE = -1200; // props further back are lost in the fog: no shadows
const TILE = 520; // ground texture size in world units

// How far each prop bends sideways and thumps up and down.
const LOOSE = {
  palm: [0.3, 0.1], fern: [0.4, 0.25], pine: [0.16, 0.1], snowman: [0.1, 0.12], cane: [0.12, 0.08],
  speaker: [0.03, 0.2], tower: [0.03, 0.08], arch: [0.04, 0.05], crt: [0.06, 0.15], chip: [0.05, 0.15],
  pylon: [0.08, 0.04], cartridge: [0.03, 0.06], house: [0.02, 0.05], rock: [0, 0.06], volcano: [0, 0.03],
  bottle: [0.06, 0.15], brush_mug: [0.08, 0.12], loo_rolls: [0.05, 0.12], bathtub: [0, 0.04], faucet: [0.03, 0.04],
  dead_tree: [0.14, 0.05], pumpkin: [0.04, 0.2], grave: [0.05, 0.06], fence: [0.1, 0.04], castle: [0.02, 0.03],
  camel: [0.05, 0.12], obelisk: [0.04, 0.03], brazier: [0.05, 0.12], pillar: [0.02, 0.04], colossus: [0, 0.03],
  layer_cake: [0.05, 0.12], lollipop: [0.16, 0.06], oven: [0.02, 0.1], mixer: [0.04, 0.1], milk: [0.08, 0.14], candy_jar: [0.05, 0.14],
  stage: [0.03, 0.03], bar: [0.02, 0.05], booth: [0.03, 0.12], aquarium: [0.03, 0.1], upright: [0.04, 0.12], coat_rack: [0.14, 0.06],
  wing_chair: [0.02, 0.08], poster_bed: [0.02, 0.05], grandfather: [0.03, 0.04], dining_table: [0.01, 0.05], bookcase: [0.01, 0.03],
  fans: [0.01, 0.16], boxing_ring: [0.01, 0.04], big_cup: [0.05, 0.12], corner_stool: [0.06, 0.12], weight_rack: [0.02, 0.06],
  cheese_rock: [0.01, 0.08], milk_rocket: [0.05, 0.08], radar_dish: [0.08, 0.05], egg_flag: [0.12, 0.05], salt_tower: [0.02, 0.05], toaster_base: [0.02, 0.14],
  bleachers: [0.01, 0.12], tent_pole: [0.02, 0.01], fire_hoop: [0.08, 0.08], popcorn_cart: [0.05, 0.15], balloons: [0.25, 0.05], podium: [0.02, 0.1], high_dive: [0.08, 0.02]
};
const RIGID = [0, 0];

function blotches(ctx, colors, count, min, max) {
  for (let i = 0; i < count; i++) {
    // Fixed pseudo-random spots, drawn twice so the texture tiles sideways.
    const x = (i * 197) % 512, y = (i * 331) % 512, r = min + ((i * 53) % (max - min));
    ctx.fillStyle = colors[i % colors.length];
    for (const dx of [-512, 0, 512]) for (const dy of [-512, 0, 512]) {
      ctx.beginPath();
      ctx.ellipse(x + dx, y + dy, r, r * 0.6, 0, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}

function tiles(ctx, gap, colors, n = 4) {
  const size = 512 / n;
  ctx.fillStyle = gap;
  ctx.fillRect(0, 0, 512, 512);
  for (let i = 0; i < n * n; i++) {
    ctx.fillStyle = colors[((i % n) + Math.floor(i / n)) % colors.length];
    ctx.fillRect((i % n) * size + 4, Math.floor(i / n) * size + 4, size - 8, size - 8);
  }
}

// flakes: [colour, how fast they fall, size]
// props: [model, z, scale, [x positions], { lift, speed, yaw, bob, sway, spin }]
// paint: draws over the sky
export const WORLDS = [
  {
    sky: ["#2f86cf", "#7ccbdc", "#ffdca6"], fog: "#f3cfa8", rim: "#8a6238",
    disc: ["#fff3cd", 330, 70, 105], light: ["#ffe9c4", 2.6, "#d9f0ff", "#a8685a", 1.1],
    ground(ctx) {
      ctx.fillStyle = "#cf9566";
      ctx.fillRect(0, 0, 512, 512);
      blotches(ctx, ["#c58a5d", "#d9a273"], 26, 26, 70);
      blotches(ctx, ["#a9713f"], 14, 4, 9);
    },
    props: [
      ["volcano", -1500, 290, [500, -1300], { speed: 0.55 }],
      ["mesa", -1250, 210, [-820, 60, 1250, 1720], { speed: 0.75 }], ["mesa", -1000, 130, [-380, 760], { yaw: 1 }],
      ["cloud", -1300, 105, [-900, 1050], { lift: 640, speed: 0.25 }], ["cloud", -1450, 80, [-100, 1700], { lift: 760, speed: 0.2 }],
      ["palm", -640, 125, [-700, 300, 1400]], ["palm", -480, 100, [-590, 980, 1500], { yaw: 1.2 }],
      ["rock", -560, 80, [-250, 700, 1750]], ["rock", -300, 38, [120, 1150, -1050], { yaw: 2 }],
      ["fern", -420, 60, [-420, 520, 1230]], ["fern", -230, 40, [-850, 330, 860, 1650], { yaw: 1 }]
    ]
  },
  {
    sky: ["#0e0830", "#35186e", "#a03a94"], fog: "#54267f", rim: "#a03fd0",
    flakes: ["#cdb8ff", 0, 0.6],
    disc: null, light: ["#ffc4f2", 1.7, "#8f8cff", "#6a2a86", 1.5],
    ground(ctx) {
      for (let i = 0; i < 16; i++) {
        const x = i % 4, y = Math.floor(i / 4);
        ctx.fillStyle = (x + y) % 2 ? "#2c1660" : ["#5c2a94", "#7a2f8a", "#33509c"][(i * 7) % 3];
        ctx.fillRect(x * 128 + 3, y * 128 + 3, 122, 122);
      }
    },
    props: [
      ["tower", -1450, 150, [-1200, -500, 250, 900, 1600], { speed: 0.5 }],
      ["arch", -1050, 240, [-150, 1500], { speed: 0.8 }],
      ["hanging_ball", -900, 64, [-650, 500, 1250], { lift: 640 }],
      ["speaker", -620, 105, [-820, 330, 1050]], ["speaker", -430, 72, [-560, 760, 1550], { yaw: -0.4 }]
    ]
  },
  {
    sky: ["#14316e", "#3f7ab8", "#bfe0f2"], fog: "#a9cde6", rim: "#4f86b8",
    flakes: ["#ffffff", 0.6, 1.1],
    disc: ["#fdf8e6", -340, 210, 52], light: ["#fff1dc", 2.1, "#dcecff", "#7f9ccc", 1.3],
    ground(ctx) {
      ctx.fillStyle = "#e6f0fa";
      ctx.fillRect(0, 0, 512, 512);
      blotches(ctx, ["#d6e4f4", "#f4f9ff"], 24, 30, 80);
    },
    props: [
      ["pine", -1350, 260, [-1300, -900, -520, -60, 330, 800, 1150, 1650], { speed: 0.7 }],
      ["house", -820, 120, [-300, 1200]], ["pine", -680, 140, [-760, 420, 780, 1650]],
      ["snowman", -470, 78, [80, 1450]], ["cane", -400, 80, [-520, 980]], ["pine", -330, 74, [-1000, 620, 1230]]
    ]
  },
  {
    sky: ["#16081f", "#541640", "#e0603a"], fog: "#6e2340", rim: "#c04a20",
    flakes: ["#ff9a4d", -0.5, 0.6],
    disc: ["#ffb45a", 260, 40, 120], light: ["#ffb98a", 2.0, "#d98cff", "#5a1f3f", 1.3],
    ground(ctx) {
      ctx.fillStyle = "#33203f";
      ctx.fillRect(0, 0, 512, 512);
      ctx.strokeStyle = "#b5642e";
      ctx.lineWidth = 6;
      for (const [y, bend] of [[60, 70], [200, -60], [330, 80], [450, -50]]) {
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(170, y);
        ctx.lineTo(230, y + bend);
        ctx.lineTo(360, y + bend);
        ctx.lineTo(420, y);
        ctx.lineTo(512, y);
        ctx.stroke();
      }
    },
    props: [
      ["cartridge", -1350, 230, [-1150, -250, 700, 1500], { speed: 0.6 }],
      ["pylon", -900, 160, [-700, 350, 1250]], ["cartridge", -760, 110, [-300, 900], { yaw: 0.5 }],
      ["crt", -560, 80, [-900, 120, 1500]], ["chip", -420, 74, [-420, 620, 1100]]
    ]
  },
  {
    sky: ["#5fc3dc", "#a5e4ea", "#e9fbf6"], fog: "#c4eef0", rim: "#58b7cf",
    flakes: ["#ffffff", -0.5, 1.5],
    disc: null, light: ["#fff6e4", 2.1, "#e6fbff", "#6fb6c8", 1.3],
    ground: (ctx) => tiles(ctx, "#eafcff", ["#5fcbd8", "#7ad8dc"]),
    paint(ctx) {
      ctx.fillStyle = "#ffffff40";
      for (let i = 0; i < 16; i++) ctx.fillRect(i * 32, 0, 2, 512);
      for (let i = 0; i < 9; i++) ctx.fillRect(0, i * 57, 512, 4);
    },
    props: [
      ["faucet", -1400, 230, [-1150, 500, 1650], { speed: 0.6 }], ["bathtub", -1050, 210, [-420, 1180], { speed: 0.8 }],
      ["shower", -950, 120, [-900, 330, 1000], { lift: 640, sway: 0.09 }],
      ["bottle", -720, 120, [-800, 60, 800]], ["brush_mug", -560, 88, [-330, 560, 1500]],
      ["toy_boat", -420, 66, [-640, 260, 1150], { bob: 12, sway: 0.12 }], ["loo_rolls", -340, 58, [-60, 860, 1720]]
    ]
  },
  {
    sky: ["#0b1d2e", "#1d4a4a", "#7fae5a"], fog: "#2f5a50", rim: "#5fae7a",
    flakes: ["#d8ff6a", 0, 0.9],
    disc: ["#f6ffd0", -250, 150, 78], light: ["#e2ffd2", 1.9, "#a9d8ff", "#3f6a4a", 1.4],
    ground(ctx) {
      ctx.fillStyle = "#33564a";
      ctx.fillRect(0, 0, 512, 512);
      blotches(ctx, ["#2c4c43", "#3d6552"], 26, 26, 70);
      blotches(ctx, ["#56805a", "#274239"], 16, 5, 12);
    },
    props: [
      ["castle", -1400, 210, [-1050, 450, 1650], { speed: 0.6 }], ["dead_tree", -1000, 170, [-560, 900], { speed: 0.8 }],
      ["chandelier", -900, 90, [-300, 1150], { lift: 560, sway: 0.1 }], ["ghost_lamp", -820, 80, [-900, 250, 1500], { lift: 90, bob: 22 }],
      ["fence", -640, 95, [-760, -480, 620, 1400]], ["grave", -500, 74, [-250, 330, 1050]],
      ["dead_tree", -430, 84, [-1050, 780], { yaw: 0.5 }], ["pumpkin", -330, 48, [-560, 80, 560, 1330]]
    ]
  },
  {
    sky: ["#123a7a", "#2fa3b0", "#ffd9a0"], fog: "#e0b48c", rim: "#b87a3a",
    flakes: ["#ffe9b0", 0.12, 0.6],
    disc: ["#fff0c2", 300, 95, 88], light: ["#ffe2b0", 2.4, "#bfe6ff", "#b0744a", 1.2],
    ground(ctx) {
      ctx.fillStyle = "#e3b26c";
      ctx.fillRect(0, 0, 512, 512);
      blotches(ctx, ["#d9a660", "#edc182"], 26, 30, 90);
      ctx.strokeStyle = "#cf9a55";
      ctx.lineWidth = 5;
      for (let y = 32; y < 512; y += 64) {
        ctx.beginPath();
        for (let x = 0; x <= 512; x += 16) ctx.lineTo(x, y + Math.sin((x / 512) * Math.PI * 4 + y) * 12);
        ctx.stroke();
      }
    },
    props: [
      ["pyramid", -1450, 300, [-1100, 250, 1500], { speed: 0.5 }], ["pyramid", -1200, 150, [-350, 900], { speed: 0.7 }],
      ["colossus", -900, 150, [-750, 620]], ["obelisk", -780, 125, [-200, 1250]], ["pillar", -640, 92, [-980, 380, 1560]],
      ["camel", -480, 64, [-480, 980]], ["brazier", -380, 58, [-780, 100, 760, 1450]]
    ]
  },
  {
    sky: ["#f58bb4", "#ffbdd0", "#fff0d8"], fog: "#ffd3d6", rim: "#e87aa6",
    flakes: ["#ffffff", 0.35, 1],
    disc: null, light: ["#fff2dc", 2.2, "#ffe6f2", "#d98aa8", 1.3],
    ground: (ctx) => tiles(ctx, "#fff8ec", ["#8fdcc4", "#fff1dc"]),
    paint(ctx) {
      ctx.fillStyle = "#ffffff30";
      for (let x = 0; x < 512; x += 32) ctx.fillRect(x, 0, 16, 512);
    },
    props: [
      ["layer_cake", -1350, 250, [-1000, 350, 1600], { speed: 0.6 }], ["pans", -1000, 130, [-500, 850], { lift: 800, sway: 0.05 }],
      ["oven", -900, 140, [-650, 700, 1750], { speed: 0.85 }], ["lollipop", -700, 120, [-250, 420, 1250]],
      ["mixer", -520, 92, [-900, 60, 980]], ["milk", -430, 72, [-420, 620, 1480]], ["candy_jar", -340, 60, [-120, 1200]]
    ]
  },
  {
    sky: ["#101c3c", "#1f5068", "#dca262"], fog: "#3b5c6c", rim: "#d8a060",
    flakes: ["#ffd98a", -0.1, 0.6],
    disc: null, light: ["#ffd9a0", 2.3, "#b8d8f0", "#5a3a5a", 1.6],
    ground: (ctx) => tiles(ctx, "#241a38", ["#46305c", "#b39a94"]),
    paint(ctx) {
      ctx.fillStyle = "#ffb07014";
      for (let x = 0; x < 512; x += 32) ctx.fillRect(x, 0, 14, 512);
    },
    props: [
      ["stage", -880, 165, [-900, 900], { speed: 0.7 }], ["bar", -900, 135, [0, 1750], { speed: 0.8 }],
      ["portrait", -820, 80, [-450, 460, 1330], { lift: 440, speed: 0.85 }], ["tiffany", -800, 95, [-820, -80, 700, 1420], { lift: 560, sway: 0.05 }],
      ["upright", -640, 100, [-560, 1180]], ["coat_rack", -560, 95, [120, 1560]],
      ["aquarium", -450, 74, [-160, 860]], ["booth", -340, 72, [-900, 420, 1330]]
    ]
  },
  {
    sky: ["#f7a93c", "#ffd873", "#fff1c4"], fog: "#ffe09a", rim: "#e08a2e",
    flakes: ["#ff7fa8", 0.4, 1.2],
    disc: null, light: ["#fff4d8", 2.2, "#fff0d0", "#d9a060", 1.4],
    ground(ctx) {
      ctx.fillStyle = "#e8bd78";
      ctx.fillRect(0, 0, 512, 512);
      blotches(ctx, ["#dcae68", "#f2cd90"], 26, 30, 90);
      blotches(ctx, ["#c99a58", "#fff0cc"], 30, 3, 7);
    },
    paint(ctx) {
      ctx.fillStyle = "#ff8a3c50";
      for (let i = -9; i < 9; i++) {
        ctx.beginPath();
        ctx.moveTo(256, -90);
        ctx.lineTo(256 + i * 110, 512);
        ctx.lineTo(256 + i * 110 + 55, 512);
        ctx.fill();
      }
    },
    props: [
      ["bleachers", -820, 135, [-1250, -420, 420, 1300], { speed: 0.8 }], ["tent_pole", -760, 165, [-900, 950], { speed: 0.85 }],
      ["trapeze", -640, 88, [-350, 620, 1500], { lift: 470, sway: 0.16 }], ["high_dive", -580, 100, [-620, 1200]],
      ["fire_hoop", -500, 88, [240, 1650]], ["popcorn_cart", -470, 74, [-250, 800]],
      ["balloons", -400, 66, [-820, 480, 1420], { sway: 0.05 }], ["podium", -340, 60, [60, 1080]]
    ]
  },
  { // the floor is on the ceiling
    sky: ["#7f78cf", "#a79be6", "#a79be6"], fog: "#9a8fdc", rim: "#6f5fc0",
    flakes: ["#ffffff", -0.35, 0.7],
    disc: null, light: ["#fff0dc", 1.9, "#f0e8ff", "#e8c8b0", 1.9],
    ground: (ctx) => tiles(ctx, "#cfc6ee", ["#e9e4fb"], 2),
    ceiling(ctx) {
      tiles(ctx, "#5f3a2e", ["#9a6242", "#8d583b", "#a56b48"], 8);
      ctx.fillStyle = "#2c7484";
      ctx.fillRect(0, 150, 512, 190);
      ctx.fillStyle = "#ffd98a";
      for (const y of [162, 316]) ctx.fillRect(0, y, 512, 12);
    },
    paint(ctx) {
      ctx.fillStyle = "#ffffff16";
      for (let x = 0; x < 512; x += 32) ctx.fillRect(x, 0, 14, 512);
    },
    props: [
      ["bookcase", -900, 120, [-1150, 150, 1450], { lift: ROOM, turned: true, speed: 0.8 }], ["portrait", -900, 78, [-560, 800], { lift: 270, turned: true, speed: 0.8 }],
      ["poster_bed", -680, 92, [-700, 560, 1700], { lift: ROOM, turned: true }], ["grandfather", -560, 80, [-250, 1080], { lift: ROOM, turned: true }],
      ["dining_table", -440, 66, [60, 1400], { lift: ROOM, turned: true }], ["wing_chair", -380, 66, [-960, 780], { lift: ROOM, turned: true }],
      ["tiffany", -520, 80, [-820, -60, 980], { lift: 165, turned: true }], ["ceiling_fan", -420, 105, [-440, 420, 1550], { spin: 5 }]
    ]
  },
  {
    sky: ["#1d1450", "#5a2a86", "#ff7a6a"], fog: "#6a3280", rim: "#e0607a",
    flakes: ["#ffe9a0", 0.25, 0.8],
    disc: null, light: ["#fff0d0", 2.3, "#d8c4ff", "#7a3a70", 1.6],
    ground: (ctx) => tiles(ctx, "#43286e", ["#6a4aa8", "#5c3e98"], 2),
    paint(ctx) {
      ctx.fillStyle = "#fff3b01c";
      for (const [x, lean] of [[60, 90], [200, -70], [330, 80], [470, -90]]) {
        ctx.beginPath();
        ctx.moveTo(x - 8, 0);
        ctx.lineTo(x + 8, 0);
        ctx.lineTo(x + lean + 70, 512);
        ctx.lineTo(x + lean - 70, 512);
        ctx.fill();
      }
    },
    props: [
      ["fans", -880, 112, [-1250, -620, 40, 680, 1330], { speed: 0.8 }], ["jumbo_screen", -720, 98, [-330, 1010], { lift: 450, speed: 0.8, sway: 0.02 }],
      ["boxing_ring", -600, 92, [-300, 1050]], ["light_rig", -620, 100, [-880, 380, 1560], { lift: 520, sway: 0.03 }],
      ["big_cup", -480, 72, [420, 1600]], ["weight_rack", -420, 78, [-1000, 180, 1330]], ["corner_stool", -340, 62, [-680, 720]]
    ]
  },
  {
    sky: ["#0c0a34", "#3b2a86", "#c05ac8"], fog: "#5a3a9c", rim: "#b06ae0",
    flakes: ["#ffffff", 0, 0.7],
    disc: null, light: ["#f0e4ff", 2.2, "#c8d8ff", "#7a4a9c", 1.5],
    ground(ctx) {
      ctx.fillStyle = "#8a7fc4";
      ctx.fillRect(0, 0, 512, 512);
      blotches(ctx, ["#8075ba", "#968bd0"], 24, 30, 80);
      blotches(ctx, ["#6a5fa6"], 9, 16, 34);
      blotches(ctx, ["#a79de0"], 14, 4, 9);
    },
    paint(ctx) {
      for (let i = 0; i < 90; i++) {
        ctx.fillStyle = ["#ffffff", "#ffe9a0", "#9fe6ff"][i % 3];
        ctx.fillRect((i * 197) % 512, (i * 83) % 330, 1 + (i % 3), 1 + (i % 3));
      }
    },
    props: [
      ["pie_planet", -720, 62, [-420, 760], { lift: 470, speed: 0.4, spin: 0.2 }], ["salt_tower", -1150, 150, [-1000, 420, 1200], { speed: 0.7 }],
      ["toaster_base", -860, 105, [-560, 860], { speed: 0.85 }], ["milk_rocket", -700, 100, [-150, 1450], { bob: 8 }],
      ["radar_dish", -560, 88, [-880, 560]], ["cheese_rock", -430, 68, [-420, 260, 1120]], ["egg_flag", -350, 62, [30, 860, 1650]]
    ]
  }
];

function canvasTexture(size, paint) {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = size;
  paint(canvas.getContext("2d"));
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

// Rocks, floats or turns a prop where it stands.
function move({ object, y, yaw, bob, sway, spin }, matrix, time) {
  object.position.y = y + Math.sin(time * 1.7) * bob;
  object.rotation.set(0, yaw + time * spin, Math.sin(time * 1.3) * sway);
  object.updateMatrix();
  matrix.copy(object.matrix);
}

export class World {
  constructor(library, clay, glow) {
    this.scene = new THREE.Scene();
    // Own copies: these are fogged, the characters' materials are not.
    this.glow = glow.clone();
    this.pines = [];
    this.copy = new THREE.Matrix4();
    const materials = new Map([[clay, cloneMaterial(clay)], [glow, this.glow]]);
    this.sun = new THREE.DirectionalLight();
    this.sun.position.set(-700, 1100, 500);
    this.sun.target.position.set(0, FLOOR, -700);
    this.sun.castShadow = true;
    this.sun.shadow.mapSize.set(2048, 2048);
    this.sun.shadow.bias = -0.002;
    Object.assign(this.sun.shadow.camera, { left: -1700, right: 1700, top: 1100, bottom: -900, near: 50, far: 4000 });
    this.air = new THREE.HemisphereLight();
    this.scene.add(this.sun, this.sun.target, this.air);
    this.library = library;
    this.materials = materials;
    this.eras = [];
  }

  add(id) {
    this.eras[id] ||= this.build(WORLDS[id], this.library, this.materials);
  }

  build(def, library, materials) {
    const group = new THREE.Group();
    const maps = [def.ground, def.ceiling].filter(Boolean).map((paint) => {
      const map = canvasTexture(512, paint);
      map.wrapS = map.wrapT = THREE.RepeatWrapping;
      map.repeat.set(9000 / TILE, 2700 / TILE);
      map.anisotropy = 8;
      return map;
    });
    // Reaches almost to the camera, which tall windows can see.
    const plane = (texture, y, turn) => {
      const mesh = new THREE.Mesh(new THREE.PlaneGeometry(9000, 2700).rotateX(turn), new THREE.MeshStandardMaterial({ map: texture, roughness: 0.9 }));
      mesh.position.set(0, y, -550);
      group.add(mesh);
      return mesh;
    };
    plane(maps[0], FLOOR, -Math.PI / 2).receiveShadow = true;
    if (maps[1]) plane(maps[1], -FLOOR, Math.PI / 2);

    const moon = new THREE.Group();
    group.add(moon);
    if (def.disc) {
      const [color, x, y, r] = def.disc;
      for (const [size, opacity] of [[1.5, 0.2], [1.22, 0.3], [1, 1]]) {
        const mesh = new THREE.Mesh(new THREE.CircleGeometry(r * size * 2.9, 48),
          new THREE.MeshBasicMaterial({ color, fog: false, toneMapped: false, transparent: true, opacity }));
        mesh.position.set(x * 2.9, y * 2.9, -1640 + (1.5 - size));
        moon.add(mesh);
      }
    }

    // Copies of the same model are drawn together, in one go.
    const props = new Map();
    const copy = new THREE.Object3D();
    for (const [name, z, scale, xs, { lift = 0, speed = 1, yaw = 0, bob = 0, sway = 0, spin = 0, turned = false } = {}] of def.props) {
      const shadow = !lift && z > HAZE;
      const key = name + shadow;
      if (!props.has(key)) props.set(key, { name, shadow, copies: [] });
      for (const [i, x] of xs.entries()) {
        copy.position.set(x, FLOOR + lift, z);
        copy.scale.setScalar(scale * (1 + (i % 3) * 0.12));
        copy.rotation.set(0, yaw + ((i % 3) - 1) * 0.25, turned ? Math.PI : 0);
        copy.updateMatrix();
        const moves = bob || sway || spin ? { object: copy.clone(), y: FLOOR + lift, yaw: copy.rotation.y, bob, sway, spin } : null;
        const placed = { matrix: copy.matrix.clone(), x, z, speed, reach: scale * 2, size: copy.scale.y, lift, depth: (CAM_Z - z) / CAM_Z, screenX: 0, shown: false, moves };
        props.get(key).copies.push(placed);
        if (name === "pine") this.pines.push(placed);
      }
    }
    for (const prop of props.values()) {
      prop.meshes = library.get(prop.name).children.map(({ geometry, material }) => {
        const mesh = new THREE.InstancedMesh(geometry, materials.get(material) || material, prop.copies.length);
        mesh.castShadow = mesh.receiveShadow = prop.shadow;
        mesh.frustumCulled = false;
        group.add(mesh);
        return mesh;
      });
    }

    const sky = canvasTexture(512, (ctx) => {
      const gradient = ctx.createLinearGradient(0, 0, 0, 512);
      def.sky.forEach((color, i) => gradient.addColorStop([0, 0.38, 0.68][i], color));
      ctx.fillStyle = gradient;
      ctx.fillRect(0, 0, 512, 512);
      def.paint?.(ctx);
    });
    group.visible = false;
    this.scene.add(group);
    return { group, moon, props: [...props.values()], maps, sky, light: def.light, fog: new THREE.Fog(def.fog, 820, 2250) };
  }

  // `width`: how much of the world the window shows, in game pixels.
  update(id, { bgScroll: scroll, sway, pulse }, width, time = 0) {
    this.eras.forEach((era, i) => { era.group.visible = i === id; });
    const { props, moon, maps, sky, fog, light: [sunColor, sunPower, skyColor, floorColor, fill] } = this.eras[id];
    this.sun.color.set(sunColor);
    this.sun.intensity = sunPower;
    this.air.color.set(skyColor);
    this.air.groundColor.set(floorColor);
    this.air.intensity = fill;
    this.scene.background = sky;
    this.scene.fog = fog;
    for (const map of maps) map.offset.x = ((scroll * 1.1) / TILE) % 1;
    const middle = swayAt(sway, GAME_W / 2).squash;
    moon.position.y = middle * 60;
    this.glow.color.setScalar(Math.max(0.25, 1 + middle * 1.1)); // screens and lamps flicker
    for (const { name, meshes, copies } of props) {
      const [bend, thump] = LOOSE[name] || RIGID;
      let count = 0;
      for (const placed of copies) {
        const { matrix, x, z, speed, reach, size, lift, depth, moves } = placed;
        if (moves) move(moves, matrix, time + x);
        const edge = (width / 2) * ((CAM_Z - z) / CAM_Z) + reach;
        const span = Math.max(SPAN, edge * 2);
        matrix.elements[12] = THREE.MathUtils.euclideanModulo(x - scroll * 1.1 * speed + span / 2, span) - span / 2;
        placed.shown = Math.abs(matrix.elements[12]) <= edge;
        if (!placed.shown) continue;
        placed.screenX = GAME_W / 2 + matrix.elements[12] / depth;
        const { squash, tilt } = swayAt(sway, placed.screenX);
        const { elements } = this.copy.copy(matrix);
        elements[4] += size * bend * tilt; // leans, but its foot stays put
        elements[5] += size * thump * (squash - pulse * 0.2);
        elements[13] += lift * 0.06 * (squash - pulse * 0.1);
        for (const mesh of meshes) mesh.setMatrixAt(count, this.copy);
        count++;
      }
      for (const mesh of meshes) {
        mesh.count = count;
        mesh.instanceMatrix.needsUpdate = true;
      }
    }
  }
}
