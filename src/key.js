import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { mountTravel } from './travel.js';

const DROP = 0.5; // scene units the cap moves over the full travel
const REST_Y = 0.74;

const CAP = { bottom: 0.92, top: 0.68, height: 0.95, dish: 0.085 };
const dishY = (x, z, half) => CAP.height - CAP.dish * (1 - (x / half) ** 2) * (1 - (z / half) ** 2);

/** Points around a rounded square, evenly spread on edges and corners. */
function outline(half, radius) {
  const points = [];
  const inner = half - radius;
  for (let side = 0; side < 4; side++) {
    const a = (side * Math.PI) / 2;
    const [c, s] = [Math.cos(a), Math.sin(a)];
    const add = (x, z) => points.push([x * c - z * s, x * s + z * c]);
    for (let i = 0; i < 14; i++) add(half, -inner + (2 * inner * i) / 14);
    for (let i = 0; i < 12; i++) {
      const t = (i / 12) * (Math.PI / 2);
      add(inner + radius * Math.cos(t), inner + radius * Math.sin(t));
    }
  }
  return points;
}

function capGeometry() {
  const { bottom, top, height } = CAP;
  const rings = [];
  const push = (half, y, radius) => rings.push(outline(half, radius).map(([x, z]) => [x, y, z]));
  push(bottom - 0.06, 0, 0.12);
  push(bottom - 0.015, 0, 0.16);
  push(bottom, 0.025, 0.17);
  const shoulder = 0.09;
  const wallTop = height - shoulder;
  const lean = (bottom - top - shoulder * 0.55) / wallTop;
  for (let i = 1; i <= 8; i++) push(bottom - lean * wallTop * (i / 8), 0.025 + (wallTop - 0.025) * (i / 8), 0.17 + 0.05 * (i / 8));
  const wallHalf = bottom - lean * wallTop;
  for (let i = 1; i <= 8; i++) {
    const t = (i / 8) * (Math.PI / 2);
    push(wallHalf - (wallHalf - top) * (1 - Math.cos(t)), wallTop + shoulder * Math.sin(t), 0.22);
  }
  const edge = outline(top, 0.22);
  for (let i = 1; i <= 20; i++) {
    const s = 1 - i / 20;
    rings.push(edge.map(([x, z]) => [x * s, dishY(x * s, z * s, top), z * s]));
  }
  const n = edge.length;
  const index = [];
  for (let r = 0; r < rings.length - 1; r++)
    for (let j = 0; j < n; j++) {
      const a = r * n + j, b = r * n + ((j + 1) % n);
      index.push(a, a + n, b, b, a + n, b + n);
    }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(rings.flat(2), 3));
  geometry.setIndex(index);
  geometry.computeVertexNormals();
  // The centre ring collapses to one point, so its normals need setting by hand.
  for (let j = 0; j < n; j++) geometry.attributes.normal.setXYZ((rings.length - 1) * n + j, 0, 1, 0);
  return geometry;
}

function legend(maxAnisotropy) {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 512;
  const ctx = canvas.getContext('2d');
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = maxAnisotropy;
  const half = 0.6;
  const geometry = new THREE.PlaneGeometry(half * 2, half * 2, 24, 24).rotateX(-Math.PI / 2);
  const p = geometry.attributes.position;
  for (let i = 0; i < p.count; i++) p.setY(i, dishY(p.getX(i), p.getZ(i), CAP.top) + 0.004);
  geometry.computeVertexNormals();
  const mesh = new THREE.Mesh(geometry, new THREE.MeshBasicMaterial({ map: texture, transparent: true, toneMapped: false }));
  let current;
  return {
    mesh,
    set(text) {
      if (text === current) return;
      current = text;
      ctx.clearRect(0, 0, 512, 512);
      ctx.fillStyle = '#f0f6fc';
      ctx.textAlign = 'center';
      let size = text.length === 1 ? 270 : 150;
      const font = () => (ctx.font = `600 ${size}px "Mona Sans Variable", system-ui, sans-serif`);
      font();
      const width = ctx.measureText(text).width;
      if (width > 400) { size *= 400 / width; font(); }
      const m = ctx.measureText(text);
      ctx.fillText(text, 256, 256 + (m.actualBoundingBoxAscent - m.actualBoundingBoxDescent) / 2);
      texture.needsUpdate = true;
    },
  };
}

export function mountKey() {
  const stage = document.getElementById('stage');

  const renderer = new THREE.WebGLRenderer({ canvas: document.getElementById('key'), antialias: true, alpha: true });
  renderer.shadowMap.enabled = true;
  renderer.toneMapping = THREE.NeutralToneMapping;
  const scene = new THREE.Scene();
  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environmentIntensity = 0.6;
  pmrem.dispose();

  const camera = new THREE.PerspectiveCamera(25, 1, 0.1, 50);
  camera.position.set(0, 6.3, 6.5);
  camera.lookAt(0, 0.24, 0);

  const key = new THREE.DirectionalLight('#ffffff', 2.6);
  key.position.set(-3, 6, 2.5);
  key.castShadow = true;
  key.shadow.mapSize.set(2048, 2048);
  key.shadow.radius = 5;
  key.shadow.normalBias = 0.02;
  Object.assign(key.shadow.camera, { left: -2.5, right: 2.5, top: 2.5, bottom: -2.5, near: 1, far: 14 });
  const rim = new THREE.DirectionalLight('#9ecbff', 1.6);
  rim.position.set(4, 2.5, -4);
  scene.add(key, rim);

  const model = new THREE.Group();
  scene.add(model);
  const add = (geometry, material, y, parent = model) => {
    const mesh = new THREE.Mesh(geometry, material);
    mesh.position.y = y;
    mesh.castShadow = mesh.receiveShadow = true;
    parent.add(mesh);
    return mesh;
  };
  const box = (w, h, r) => new RoundedBoxGeometry(w, h, w, 6, r);

  add(box(3.1, 0.34, 0.15), new THREE.MeshStandardMaterial({ color: '#2a313b', roughness: 0.6, metalness: 0.1 }), -0.17);
  const glowMaterial = new THREE.MeshStandardMaterial({ color: '#30363d', emissive: '#3fb950', emissiveIntensity: 0, roughness: 0.5 });
  add(box(2.14, 0.05, 0.024), glowMaterial, 0.005);
  add(box(2.04, 0.06, 0.028), new THREE.MeshStandardMaterial({ color: '#0d1117', roughness: 0.8 }), 0.012);
  add(box(1.5, 0.3, 0.06), new THREE.MeshStandardMaterial({ color: '#2b323c', roughness: 0.45 }), 0.17);
  add(box(1.26, 0.3, 0.08), new THREE.MeshPhysicalMaterial({ color: '#6e7681', roughness: 0.25, transparent: true, opacity: 0.55, clearcoat: 0.6 }), 0.42);

  const cap = new THREE.Group();
  model.add(cap);
  const capMaterial = new THREE.MeshPhysicalMaterial({ roughness: 0.42, clearcoat: 0.25, clearcoatRoughness: 0.5, emissive: '#2ea043', emissiveIntensity: 0 });
  add(capGeometry(), capMaterial, 0, cap);
  add(box(0.44, 1.1, 0.05), new THREE.MeshStandardMaterial({ color: '#4493f8', roughness: 0.4 }), 0.1, cap);
  const label = legend(renderer.capabilities.getMaxAnisotropy());
  label.mesh.renderOrder = 1;
  cap.add(label.mesh);

  const glow = new THREE.PointLight('#3fb950', 0, 5, 1.6);
  glow.position.y = 0.2;
  model.add(glow);

  const dark = new THREE.Color('#2b323c'), partial = new THREE.Color('#196c2e'), green = new THREE.Color('#2ea043');

  function draw({ travel, mm, actuation, lit, tilt }) {
    cap.position.y = REST_Y - travel * DROP;
    capMaterial.color.copy(dark).lerp(partial, Math.min(1, Math.max(0, mm / actuation)) * 0.7).lerp(green, lit);
    capMaterial.emissiveIntensity = lit * 0.06;
    glowMaterial.emissiveIntensity = lit * 1.1;
    glow.intensity = lit * 5;
    model.rotation.set(tilt.x, -0.3 + tilt.y, 0);
    renderer.render(scene, camera);
  }

  const travel = mountTravel({ setLabel: label.set, draw, tilts: true });
  new ResizeObserver(() => {
    const { clientWidth: w, clientHeight: h } = stage;
    if (!w) return;
    renderer.setPixelRatio(Math.min(2, devicePixelRatio));
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    travel.redraw();
  }).observe(stage);
}
