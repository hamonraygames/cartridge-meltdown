// Layered Stone Age scenery, built once and scrolled each frame.
import * as THREE from "three";

export const STONE_SKY = ["#1b1248", "#3d2568", "#6e4a85", "#a9789a"];
export const STONE_FOG = "#6f4f86";
const FLOOR = -258; // world y of the ground
const SPAN = 2800;

// [model, x, z, scale, scroll speed, y above ground, yaw]
const PROPS = [
  ["volcano", 520, -760, 150, 0.08], ["volcano", -900, -800, 110, 0.08],
  ["mesa", -760, -620, 120, 0.14], ["mesa", -250, -700, 80, 0.14], ["mesa", 130, -560, 95, 0.14],
  ["mesa", 940, -640, 135, 0.14], ["mesa", 1250, -520, 70, 0.14],
  ["cloud", -700, -560, 80, 0.06, 520], ["cloud", 60, -620, 62, 0.06, 450], ["cloud", 800, -500, 74, 0.06, 560],
  ["palm", -560, -300, 82, 0.35], ["palm", -70, -340, 64, 0.35], ["palm", 610, -260, 90, 0.35], ["palm", 1120, -320, 70, 0.35],
  ["rock", -330, -260, 55, 0.35], ["rock", 330, -330, 75, 0.35], ["rock", 900, -240, 48, 0.35],
  ["fern", -610, -90, 34, 0.8], ["rock", -420, -120, 26, 0.8], ["bone", -160, -40, 26, 0.8, 0, 0.5],
  ["fern", 120, -110, 28, 0.8], ["rock", 430, -70, 20, 0.8], ["fern", 690, -60, 36, 0.8],
  ["bone", 960, -100, 22, 0.8, 0, -0.4], ["rock", 1220, -90, 30, 0.8]
];

function ground() {
  const geo = new THREE.PlaneGeometry(6000, 1500, 200, 60).rotateX(-Math.PI / 2);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    pos.setY(i, Math.sin(pos.getX(i) * 0.031) * Math.sin(pos.getZ(i) * 0.047) * 5);
  }
  geo.computeVertexNormals();
  const mesh = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ color: "#5d3660", roughness: 0.95 }));
  mesh.position.set(0, FLOOR - 4, -150);
  mesh.receiveShadow = true;
  return mesh;
}

export class StoneAge {
  constructor(scene, library) {
    this.group = new THREE.Group();
    this.group.add(ground());
    this.props = PROPS.map(([name, x, z, scale, speed, lift = 0, yaw = 0]) => {
      const prop = library.get(name).clone(true);
      prop.position.set(x, FLOOR + lift, z);
      prop.scale.setScalar(scale);
      prop.rotation.y = yaw;
      prop.traverse((o) => { o.castShadow = o.receiveShadow = true; });
      this.group.add(prop);
      return { prop, x, speed };
    });
    scene.add(this.group);
  }

  update(scroll) {
    for (const { prop, x, speed } of this.props) {
      prop.position.x = ((((x - scroll * speed + SPAN / 2) % SPAN) + SPAN) % SPAN) - SPAN / 2;
    }
  }
}
