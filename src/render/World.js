// The 3D scenery of all four worlds, built from Blender props and scrolled each frame.
import * as THREE from "three";
import { CAM_Z, cloneMaterial } from "./Scene3D.js";
import { swayAt } from "../systems/springs.js";
import { GAME_W } from "../config.js";

const FLOOR = -262; // world y of the ground
const SPAN = 3800; // props wrap around after this many units, or more if the window shows more
const HAZE = -1200; // props further back are lost in the fog: no shadows
const TILE = 520; // ground texture size in world units

// How far each prop bends sideways and thumps up and down.
const LOOSE = {
  palm: [0.3, 0.1], fern: [0.4, 0.25], pine: [0.16, 0.1], snowman: [0.1, 0.12], cane: [0.12, 0.08],
  speaker: [0.03, 0.2], tower: [0.03, 0.08], arch: [0.04, 0.05], crt: [0.06, 0.15], chip: [0.05, 0.15],
  pylon: [0.08, 0.04], cartridge: [0.03, 0.06], house: [0.02, 0.05], rock: [0, 0.06], volcano: [0, 0.03]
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

// props: [model, z, scale, [x positions], { lift, speed, yaw }]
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
    this.eras = WORLDS.map((def) => this.build(def, library, materials));
  }

  build(def, library, materials) {
    const group = new THREE.Group();
    const map = canvasTexture(512, def.ground);
    map.wrapS = map.wrapT = THREE.RepeatWrapping;
    map.repeat.set(9000 / TILE, 2700 / TILE);
    map.anisotropy = 8;
    const ground = new THREE.Mesh(new THREE.PlaneGeometry(9000, 2700).rotateX(-Math.PI / 2),
      new THREE.MeshStandardMaterial({ map, roughness: 0.9 }));
    // Reaches almost to the camera, which tall windows can see.
    ground.position.set(0, FLOOR, -550);
    ground.receiveShadow = true;
    group.add(ground);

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
    for (const [name, z, scale, xs, { lift = 0, speed = 1, yaw = 0 } = {}] of def.props) {
      const shadow = !lift && z > HAZE;
      const key = name + shadow;
      if (!props.has(key)) props.set(key, { name, shadow, copies: [] });
      for (const [i, x] of xs.entries()) {
        copy.position.set(x, FLOOR + lift, z);
        copy.scale.setScalar(scale * (1 + (i % 3) * 0.12));
        copy.rotation.y = yaw + ((i % 3) - 1) * 0.25;
        copy.updateMatrix();
        const placed = { matrix: copy.matrix.clone(), x, z, speed, reach: scale * 2, size: copy.scale.y, lift, depth: (CAM_Z - z) / CAM_Z, screenX: 0, shown: false };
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
    });
    group.visible = false;
    this.scene.add(group);
    return { group, moon, props: [...props.values()], map, sky, light: def.light, fog: new THREE.Fog(def.fog, 820, 2250) };
  }

  // `width`: how much of the world the window shows, in game pixels.
  update(id, { bgScroll: scroll, sway, pulse }, width) {
    this.eras.forEach((era, i) => { era.group.visible = i === id; });
    const { props, moon, map, sky, fog, light: [sunColor, sunPower, skyColor, floorColor, fill] } = this.eras[id];
    this.sun.color.set(sunColor);
    this.sun.intensity = sunPower;
    this.air.color.set(skyColor);
    this.air.groundColor.set(floorColor);
    this.air.intensity = fill;
    this.scene.background = sky;
    this.scene.fog = fog;
    map.offset.x = ((scroll * 1.1) / TILE) % 1;
    const middle = swayAt(sway, GAME_W / 2).squash;
    moon.position.y = middle * 60;
    this.glow.color.setScalar(Math.max(0.25, 1 + middle * 1.1)); // screens and lamps flicker
    for (const { name, meshes, copies } of props) {
      const [bend, thump] = LOOSE[name] || RIGID;
      let count = 0;
      for (const placed of copies) {
        const { matrix, x, z, speed, reach, size, lift, depth } = placed;
        const edge = (width / 2) * ((CAM_Z - z) / CAM_Z) + reach;
        const span = Math.max(SPAN, edge * 2);
        matrix.elements[12] = THREE.MathUtils.euclideanModulo(x - scroll * 1.1 * speed + span / 2, span) - span / 2;
        placed.shown = Math.abs(matrix.elements[12]) <= edge;
        if (!placed.shown) continue;
        placed.screenX = GAME_W / 2 + matrix.elements[12] / depth;
        const { squash, tilt } = swayAt(sway, placed.screenX);
        const { elements } = this.copy.copy(matrix);
        elements[4] = size * bend * tilt; // leans, but its foot stays put
        elements[5] = size * (1 + thump * (squash - pulse * 0.2));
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
