'use client';

import { useEffect, useRef, useCallback } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';

interface Vehicle3DViewerProps {
  vehicleModel?: string;
  components: Array<{
    id: string;
    name: string;
    category: string;
    position?: [number, number, number];
    rotation?: [number, number, number];
    scale?: [number, number, number];
    color?: string;
    modelPath?: string;
  }>;
  className?: string;
  onModelLoad?: () => void;
  onModelError?: (error: Error) => void;
}

// Warna bodi per model Yamaha (motor Indonesia)
const MODEL_COLORS: Array<[string, number]> = [
  ['nmax', 0x1e3a8a],     // Biru NMAX
  ['aerox', 0xdc2626],    // Merah Aerox
  ['mio', 0x0ea5e9],      // Biru Langit Mio
  ['xmax', 0x334155],     // Abu-abu XMAX
  ['r15', 0x1d4ed8],      // Biru Racing R15
  ['r25', 0x1e40af],      // Biru R25
  ['vixion', 0xb91c1c],   // Merah Vixion
  ['jupiter', 0x2563eb],  // Biru Jupiter Z1
  ['vega', 0x0284c7],     // Biru Vega Force
];

const PALETTE = [0x22d3ee, 0x34d399, 0xf59e0b, 0xf472b6, 0xa78bfa, 0xfb7185];

// Pemetaan model ke tipe geometri 3D (MAXI / SPORT / BEBEK)
const MODEL_TO_TYPE: Record<string, 'maxi' | 'sport' | 'bebek'> = {
  nmax: 'maxi',
  aerox: 'maxi',
  xmax: 'maxi',
  r15: 'sport',
  r25: 'sport',
  vixion: 'sport',
  mio: 'bebek',
  jupiter: 'bebek',
  vega: 'bebek',
};

// Pemetaan kategori spare_part ke bagian 3D motor
const PART_BY_CATEGORY: Record<string, string[]> = {
  Ban: ['ban-depan', 'ban-belakang'],
  Jok: ['jok'],
  Tangki: ['tangki'],
  Rangka: ['rangka'],
  Bodi: ['bodi', 'fairing'],
  Mesin: ['mesin', 'piston'],
  CVT: ['cvt'],
  Knalpot: ['knalpot'],
  Lampu: ['lampu', 'headlight'],
  Suspensi: ['suspensi', 'shock'],
};

type BikeParts = Record<string, THREE.Mesh[]>;

/** Material bawaan konsisten untuk semua tipe motor */
function makeMaterials(bodyColor: number) {
  return {
    body: new THREE.MeshStandardMaterial({ color: bodyColor, metalness: 0.6, roughness: 0.3 }),
    frame: new THREE.MeshStandardMaterial({ color: 0x1e293b, metalness: 0.85, roughness: 0.3 }),
    chrome: new THREE.MeshStandardMaterial({ color: 0x94a3b8, metalness: 0.95, roughness: 0.15 }),
    tire: new THREE.MeshStandardMaterial({ color: 0x0f172a, metalness: 0.1, roughness: 0.85 }),
    seat: new THREE.MeshStandardMaterial({ color: 0x090d16, roughness: 0.95 }),
    lamp: new THREE.MeshStandardMaterial({ color: 0xe0f2fe, emissive: 0x38bdf8, emissiveIntensity: 0.8, roughness: 0.1 }),
    windscreen: new THREE.MeshPhysicalMaterial({ color: 0xffffff, transparent: true, opacity: 0.35, roughness: 0.1, transmission: 0.9 }),
  };
}

/** Roda lengkap dengan band (fender), disc rem, dan axle */
function createWheel(mats: ReturnType<typeof makeMaterials>) {
  const wheelGroup = new THREE.Group();

  // Ban luar
  const tire = new THREE.Mesh(new THREE.TorusGeometry(0.46, 0.14, 16, 40), mats.tire);
  tire.rotation.x = Math.PI / 2;
  wheelGroup.add(tire);

  // Velg dalam
  const rim = new THREE.Mesh(new THREE.TorusGeometry(0.33, 0.04, 12, 32), mats.chrome);
  rim.rotation.x = Math.PI / 2;
  wheelGroup.add(rim);

  // Hub
  const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.22, 16), mats.frame);
  hub.rotation.x = Math.PI / 2;
  wheelGroup.add(hub);

  // Spoke
  for (let i = 0; i < 6; i++) {
    const spoke = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.025, 0.025), mats.chrome);
    spoke.rotation.x = Math.PI / 2;
    spoke.rotation.z = (i * Math.PI * 2) / 6;
    wheelGroup.add(spoke);
  }

  // Disc rem depan (di sisi dalam)
  const disc = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.36, 0.05, 24), mats.chrome);
  disc.rotation.x = Math.PI / 2;
  disc.position.z = 0.11;
  wheelGroup.add(disc);

  // Axle (sumbu roda)
  const axle = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.35, 12), mats.chrome);
  axle.rotation.x = Math.PI / 2;
  wheelGroup.add(axle);

  return wheelGroup;
}

/** Fender (penutup roda) sederhana */
function createFender(mats: ReturnType<typeof makeMaterials>, rear = false) {
  const fender = new THREE.Mesh(
    new THREE.CylinderGeometry(0.28, 0.28, 0.16, 16, 1, true, 0, Math.PI),
    mats.body
  );
  fender.rotation.x = Math.PI / 2;
  if (rear) fender.position.z = -0.28; // fender belakang lebih ke bawah
  return fender;
}

type BuildResult = { group: THREE.Group; parts: BikeParts };

/**
 * Pindahkan mesh roda ke `parts` tanpa memutasi `group.children` saat `.traverse()`.
 * `group.add(mesh)` di dalam traverse akan memicu `removeFromParent` → menggeser array
 * children → traversal berikutnya membaca `undefined` → crash `traverse undefined`.
 */
function mountWheel(group: THREE.Group & { parts?: Array<{ key: string; mesh: THREE.Mesh }> }, wheel: THREE.Group, key: string) {
  wheel.traverse((c) => {
    if (!(c instanceof THREE.Mesh)) return;
    c.castShadow = true;
    c.receiveShadow = true;
    (group.parts ||= []).push({ key, mesh: c });
  });
  group.add(wheel);
}

/** Helper: tambah mesh ke group + parts, cast/receive shadow */
function addMesh(
  group: THREE.Group & { parts?: Array<{ key: string; mesh: THREE.Mesh }> },
  key: string,
  mesh: THREE.Mesh
) {
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  (group.parts ||= []).push({ key, mesh });
  group.add(mesh);
  return mesh;
}

/** MAXI Scooter: NMAX, Aerox, XMAX — body gambot, deck rata, CVT terlihat, windscreen tinggi */
function buildMaxiGeometry(bodyColor: number): BuildResult {
  const mats = makeMaterials(bodyColor);
  const { body, frame, chrome, lamp, windscreen } = mats;
  const group = new THREE.Group() as THREE.Group & { parts?: Array<{ key: string; mesh: THREE.Mesh }> };
  group.name = 'yamaha-maxi';

  // Roda
  const fw = createWheel(mats);
  fw.position.set(1.05, 0.44, 0);
  mountWheel(group, fw, 'ban-depan');

  const rw = createWheel(mats);
  rw.position.set(-1.05, 0.44, 0);
  mountWheel(group, rw, 'ban-belakang');

  // Fender
  const ff = addMesh(group, 'bodi', createFender(mats, false));
  ff.position.set(0.95, 0.58, 0.12);
  ff.rotation.z = 0.15;

  const fr = addMesh(group, 'bodi', createFender(mats, true));
  fr.position.set(-0.95, 0.58, -0.24);

  // Rangka underbone + deck
  const spine = addMesh(group, 'rangka', new THREE.Mesh(new THREE.BoxGeometry(1.3, 0.1, 0.22), frame));
  spine.position.set(0, 0.8, 0);

  const deck = addMesh(group, 'bodi', new THREE.Mesh(new THREE.BoxGeometry(0.85, 0.14, 0.55), body));
  deck.position.set(-0.1, 0.5, 0);

  // Tangki / cover tengah (maxi: bodi melengkung)
  const tank = addMesh(group, 'tangki', new THREE.Mesh(new THREE.CapsuleGeometry(0.32, 0.7, 18, 26), body));
  tank.rotation.z = Math.PI / 2;
  tank.position.set(0.22, 0.98, 0);

  // Jok (dua tingkat: pengemudi + penumpang)
  const s1 = addMesh(group, 'jok', new THREE.Mesh(new THREE.BoxGeometry(0.78, 0.14, 0.38), body));
  s1.position.set(-0.5, 0.94, 0);
  s1.rotation.z = -0.04;

  const s2 = addMesh(group, 'jok', new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.12, 0.36), body));
  s2.position.set(-0.98, 1.0, 0);
  s2.rotation.z = 0.06;

  // Fairing depan + windscreen
  const f = addMesh(group, 'fairing', new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.65, 0.52), body));
  f.position.set(0.62, 0.84, 0);

  const ws = addMesh(group, 'bodi', new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.42, 0.42), windscreen));
  ws.position.set(0.8, 1.2, 0);
  ws.rotation.z = 0.4;

  // Mesin di bawah (maxi: mesin terpendam)
  const eng = addMesh(group, 'mesin', new THREE.Mesh(new THREE.BoxGeometry(0.8, 0.42, 0.45), frame));
  eng.position.set(0.05, 0.58, 0);

  // CVT kotak besar (khusus maxi)
  const cvt = addMesh(group, 'cvt', new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.26, 0.22), frame));
  cvt.position.set(-0.45, 0.52, 0.3);

  // Knalpot pendek (maxi)
  const ex = addMesh(group, 'knalpot', new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.07, 0.8, 16), chrome));
  ex.rotation.z = Math.PI / 2 - 0.12;
  ex.position.set(-0.92, 0.5, 0.26);

  // Suspensi depan (teleskopik)
  const fl = addMesh(group, 'suspensi', new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 1.1, 12), chrome));
  fl.position.set(0.9, 0.84, 0.14);
  fl.rotation.z = 0.3;

  const frkR = addMesh(group, 'suspensi', new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 1.1, 12), chrome));
  frkR.position.set(0.9, 0.84, -0.14);
  frkR.rotation.z = 0.3;

  const sa = addMesh(group, 'suspensi', new THREE.Mesh(new THREE.BoxGeometry(0.75, 0.07, 0.38), frame));
  sa.position.set(-0.62, 0.54, 0);
  sa.rotation.z = -0.18;

  // Setang dan lampu
  const hb = addMesh(group, 'lampu', new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.95, 12), chrome));
  hb.rotation.x = Math.PI / 2;
  hb.position.set(0.76, 1.18, 0);

  const hl = addMesh(group, 'lampu', new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.28, 0.38), lamp));
  hl.position.set(0.96, 0.98, 0);

  const parts: BikeParts = {};
  group.parts?.forEach(({ key, mesh }) => (parts[key] ||= []).push(mesh));
  if (group.parts) delete group.parts;

  return { group, parts };
}

/** SPORT Bike: R15, R25, Vixion — tanki depan, fairing full, clip-on handlebar, jok nungging */
function buildSportGeometry(bodyColor: number): BuildResult {
  const mats = makeMaterials(bodyColor);
  const { body, frame, chrome, lamp, windscreen } = mats;
  const group = new THREE.Group() as THREE.Group & { parts?: Array<{ key: string; mesh: THREE.Mesh }> };
  group.name = 'yamaha-sport';

  const fw = createWheel(mats);
  fw.position.set(1.2, 0.46, 0);
  mountWheel(group, fw, 'ban-depan');

  const rw = createWheel(mats);
  rw.position.set(-1.2, 0.46, 0);
  mountWheel(group, rw, 'ban-belakang');

  // Fender
  const ff = addMesh(group, 'bodi', createFender(mats, false));
  ff.position.set(1.1, 0.6, 0.14);
  ff.rotation.z = 0.2;

  const fr = addMesh(group, 'bodi', createFender(mats, true));
  fr.position.set(-1.1, 0.6, -0.26);

  // Rangka trellis/perimeter (sport: lebih rendah)
  const spine = addMesh(group, 'rangka', new THREE.Mesh(new THREE.BoxGeometry(1.2, 0.1, 0.2), frame));
  spine.position.set(0, 0.76, 0);
  spine.rotation.z = -0.04;

  // Tanki besar depan (sport karakteristik)
  const tank = addMesh(group, 'tangki', new THREE.Mesh(new THREE.CapsuleGeometry(0.3, 0.75, 18, 26), body));
  tank.rotation.z = Math.PI / 2;
  tank.position.set(0.2, 1.08, 0);

  // Fairing penuh depan
  const fairing = addMesh(group, 'fairing', new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.6, 0.5), body));
  fairing.position.set(0.56, 0.84, 0);

  const ws = addMesh(group, 'bodi', new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.35, 0.4), windscreen));
  ws.position.set(0.88, 1.28, 0);
  ws.rotation.z = 0.45;

  // Jok nungging (sport: rendah, satu bagian + rear hump)
  const seatMesh = addMesh(group, 'jok', new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.12, 0.34), body));
  seatMesh.position.set(-0.45, 0.98, 0);
  seatMesh.rotation.z = -0.06;

  const rearSeat = addMesh(group, 'jok', new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.11, 0.32), body));
  rearSeat.position.set(-0.95, 1.08, 0);
  rearSeat.rotation.z = 0.1;

  // Mesin exposed (sport: mesin di samping bawah)
  const eng = addMesh(group, 'mesin', new THREE.Mesh(new THREE.BoxGeometry(0.75, 0.46, 0.42), frame));
  eng.position.set(0.02, 0.6, 0);

  const cyl = addMesh(group, 'mesin', new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.18, 0.3, 16), chrome));
  cyl.rotation.z = Math.PI / 2;
  cyl.position.set(0.24, 0.7, 0);

  // Knalpot racing (sport: panjang, berbunyi)
  const ex = addMesh(group, 'knalpot', new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.08, 1.1, 18), chrome));
  ex.rotation.z = Math.PI / 2 - 0.18;
  ex.position.set(-0.8, 0.46, 0.3);

  const silencer = addMesh(group, 'knalpot', new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.1, 0.55, 18), body));
  silencer.rotation.z = Math.PI / 2 - 0.18;
  silencer.position.set(-1.12, 0.52, 0.32);

  // Suspensi depan upside-down (sport)
  const fl = addMesh(group, 'suspensi', new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 1.2, 12), chrome));
  fl.position.set(1.0, 0.88, 0.16);
  fl.rotation.z = 0.35;

  const frkR = addMesh(group, 'suspensi', new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 1.2, 12), chrome));
  frkR.position.set(1.0, 0.88, -0.16);
  frkR.rotation.z = 0.35;

  const sa = addMesh(group, 'suspensi', new THREE.Mesh(new THREE.BoxGeometry(0.8, 0.08, 0.38), frame));
  sa.position.set(-0.66, 0.5, 0);
  sa.rotation.z = -0.2;

  // Clip-on handlebar (sport: rendah, ke depan)
  const hb = addMesh(group, 'lampu', new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.9, 12), chrome));
  hb.rotation.x = Math.PI / 2;
  hb.position.set(0.86, 1.12, 0);

  const hl = addMesh(group, 'lampu', new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.26, 0.36), lamp));
  hl.position.set(0.98, 0.98, 0);

  const parts: BikeParts = {};
  group.parts?.forEach(({ key, mesh }) => (parts[key] ||= []).push(mesh));
  if (group.parts) delete group.parts;

  return { group, parts };
}

/** BEBEK / Underbone: Mio, Jupiter, Vega — rangka sederhana, jok bertingkat, body ramping */
function buildBebekGeometry(bodyColor: number): BuildResult {
  const mats = makeMaterials(bodyColor);
  const { body, frame, chrome, lamp, windscreen } = mats;
  const group = new THREE.Group() as THREE.Group & { parts?: Array<{ key: string; mesh: THREE.Mesh }> };
  group.name = 'yamaha-bebek';

  const fw = createWheel(mats);
  fw.position.set(1.05, 0.45, 0);
  mountWheel(group, fw, 'ban-depan');

  const rw = createWheel(mats);
  rw.position.set(-1.05, 0.45, 0);
  mountWheel(group, rw, 'ban-belakang');

  // Fender
  const ff = addMesh(group, 'bodi', createFender(mats, false));
  ff.position.set(0.95, 0.59, 0.13);
  ff.rotation.z = 0.18;

  const fr = addMesh(group, 'bodi', createFender(mats, true));
  fr.position.set(-0.95, 0.59, -0.25);

  // Rangka underbone sederhana
  const spine = addMesh(group, 'rangka', new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.09, 0.22), frame));
  spine.position.set(0, 0.82, 0);
  spine.rotation.z = -0.05;

  const downTube = addMesh(group, 'rangka', new THREE.Mesh(new THREE.BoxGeometry(0.85, 0.08, 0.18), frame));
  downTube.position.set(0.42, 0.62, 0);
  downTube.rotation.z = 0.7;

  // Tangki kecil / cover tengah
  const tank = addMesh(group, 'tangki', new THREE.Mesh(new THREE.CapsuleGeometry(0.24, 0.6, 14, 22), body));
  tank.rotation.z = Math.PI / 2.1;
  tank.position.set(0.2, 1.0, 0);

  // Jok bertingkat (bebek klasik)
  const s1 = addMesh(group, 'jok', new THREE.Mesh(new THREE.BoxGeometry(0.72, 0.14, 0.36), body));
  s1.position.set(-0.52, 0.96, 0);
  s1.rotation.z = -0.06;

  const s2 = addMesh(group, 'jok', new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.12, 0.34), body));
  s2.position.set(-0.96, 1.04, 0);
  s2.rotation.z = 0.08;

  // Bodi kecil depan
  const f = addMesh(group, 'fairing', new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.5, 0.42), body));
  f.position.set(0.52, 0.8, 0);

  const ws = addMesh(group, 'bodi', new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.3, 0.36), windscreen));
  ws.position.set(0.72, 1.14, 0);
  ws.rotation.z = 0.4;

  // Mesin sederhana
  const eng = addMesh(group, 'mesin', new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.44, 0.4), frame));
  eng.position.set(0.03, 0.6, 0);

  // Knalpot standar pendek
  const ex = addMesh(group, 'knalpot', new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.07, 0.9, 16), chrome));
  ex.rotation.z = Math.PI / 2 - 0.14;
  ex.position.set(-0.88, 0.5, 0.28);

  // Suspensi
  const fl = addMesh(group, 'suspensi', new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 1.05, 12), chrome));
  fl.position.set(0.88, 0.86, 0.14);
  fl.rotation.z = 0.32;

  const frkR = addMesh(group, 'suspensi', new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 1.05, 12), chrome));
  frkR.position.set(0.88, 0.86, -0.14);
  frkR.rotation.z = 0.32;

  const sa = addMesh(group, 'suspensi', new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.07, 0.36), frame));
  sa.position.set(-0.62, 0.54, 0);
  sa.rotation.z = -0.2;

  const hb = addMesh(group, 'lampu', new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.92, 12), chrome));
  hb.rotation.x = Math.PI / 2;
  hb.position.set(0.82, 1.18, 0);

  const hl = addMesh(group, 'lampu', new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.26, 0.34), lamp));
  hl.position.set(0.94, 1.0, 0);

  const parts: BikeParts = {};
  group.parts?.forEach(({ key, mesh }) => (parts[key] ||= []).push(mesh));
  if (group.parts) delete group.parts;

  return { group, parts };
}

function buildByType(type: 'maxi' | 'sport' | 'bebek', bodyColor: number): BuildResult {
  if (type === 'sport') return buildSportGeometry(bodyColor);
  if (type === 'bebek') return buildBebekGeometry(bodyColor);
  return buildMaxiGeometry(bodyColor);
}

export default function Vehicle3DViewer({
  vehicleModel,
  components,
  className = '',
  onModelLoad,
  onModelError,
}: Vehicle3DViewerProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const animationIdRef = useRef<number | null>(null);
  const isInitializedRef = useRef(false);
  const paintRef = useRef<(() => void) | null>(null);
  const componentsRef = useRef(components);
  componentsRef.current = components;

  const key = (vehicleModel || '').toLowerCase();
  const type = MODEL_TO_TYPE[Object.keys(MODEL_TO_TYPE).find((k) => key.includes(k)) ?? ''] ?? 'maxi';
  const modelColor = MODEL_COLORS.find(([name]) => key.includes(name))?.[1] ?? 0x1e3a8a;

  const initScene = useCallback(() => {
    if (!containerRef.current || isInitializedRef.current) return;

    const container = containerRef.current;
    const width = container.clientWidth || 600;
    const height = Math.max(container.clientHeight || 450, 420);

    const scene = new THREE.Scene();
    
    // Warna background dinamis sesuai tema model
    const themeColor = new THREE.Color(modelColor).lerp(new THREE.Color(0x0f172a), 0.85);
    scene.background = themeColor;
    scene.fog = new THREE.Fog(themeColor, 5, 15);

    const camera = new THREE.PerspectiveCamera(42, width / height, 0.1, 1000);
    camera.position.set(2.6, 1.7, 4.2);

    const renderer = new THREE.WebGLRenderer({
      antialias: true,
      alpha: true,
      powerPreference: 'high-performance',
    });
    renderer.setSize(width, height);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.15;
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    container.appendChild(renderer.domElement);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.dampingFactor = 0.05;
    controls.enablePan = true;
    controls.enableZoom = true;
    controls.enableRotate = true;
    controls.minDistance = 2.0;
    controls.maxDistance = 8.0;
    controls.maxPolarAngle = Math.PI / 2 - 0.04;
    controls.minPolarAngle = 0.1;
    controls.target.set(0, 0.75, 0);
    controls.autoRotate = true;
    controls.autoRotateSpeed = 0.4;

    scene.add(new THREE.AmbientLight(0xffffff, 0.7));

    const keyLight = new THREE.DirectionalLight(0xffffff, 2.0);
    keyLight.position.set(6, 9, 5);
    keyLight.castShadow = true;
    keyLight.shadow.mapSize.width = 2048;
    keyLight.shadow.mapSize.height = 2048;
    keyLight.shadow.bias = -0.001;
    scene.add(keyLight);

    const fillLight = new THREE.DirectionalLight(0x93c5fd, 0.8);
    fillLight.position.set(-5, 4, -4);
    scene.add(fillLight);

    const rimLight = new THREE.DirectionalLight(0xffffff, 1.0);
    rimLight.position.set(0, 6, -7);
    scene.add(rimLight);

    const accentLight1 = new THREE.PointLight(0x38bdf8, 2.0, 7);
    accentLight1.position.set(3, 2, 3);
    scene.add(accentLight1);

    const ground = new THREE.Mesh(
      new THREE.PlaneGeometry(25, 25),
      new THREE.MeshStandardMaterial({
        color: 0x090d16,
        metalness: 0.15,
        roughness: 0.75,
        transparent: true,
        opacity: 0.6,
      })
    );
    ground.rotation.x = -Math.PI / 2;
    ground.position.y = -0.05;
    ground.receiveShadow = true;
    scene.add(ground);

    const { group: bikeGroup, parts } = buildByType(type, modelColor);
    scene.add(bikeGroup);

    const baseMats = new WeakMap<THREE.Mesh, THREE.Material | THREE.Material[]>();
    Object.values(parts).flat().forEach((m) => baseMats.set(m, m.material));

    const paint = () => {
      Object.values(parts).flat().forEach((m) => {
        const base = baseMats.get(m);
        if (base) m.material = base;
      });

      const painted = new Set<string>();
      componentsRef.current.forEach((comp, i) => {
        const keys = PART_BY_CATEGORY[comp.category];
        if (!keys) return;
        const color = new THREE.Color(comp.color || `#${PALETTE[i % PALETTE.length].toString(16).padStart(6, '0')}`);
        keys.forEach((key) =>
          (parts[key] || []).forEach((m) => {
            if (painted.has(m.uuid)) return;
            painted.add(m.uuid);
            const base = baseMats.get(m);
            const mat = base instanceof THREE.MeshStandardMaterial ? base.clone() : new THREE.MeshStandardMaterial();
            mat.color.copy(color);
            mat.emissive = color.clone();
            mat.emissiveIntensity = 0.4;
            m.material = mat;
          })
        );
      });
    };
    paintRef.current = paint;
    paint();

    onModelLoad?.();

    function animate() {
      animationIdRef.current = requestAnimationFrame(animate);
      controls.update();
      const time = Date.now() * 0.001;
      accentLight1.intensity = 1.8 + Math.sin(time * 0.8) * 0.4;
      
      // Animasi part yang dimodifikasi (glow pulse)
      const paintedUuids = new Set<string>();
      componentsRef.current.forEach((comp, i) => {
        const keys = PART_BY_CATEGORY[comp.category];
        if (!keys) return;
        keys.forEach(key => {
          (parts[key] || []).forEach(m => {
            if (paintedUuids.has(m.uuid)) return;
            paintedUuids.add(m.uuid);
            if (m.material instanceof THREE.MeshStandardMaterial) {
              const pulse = 0.3 + Math.sin(time * 3 + i) * 0.15;
              m.material.emissiveIntensity = pulse;
            }
          });
        });
      });

      renderer.render(scene, camera);
    }
    animate();
    isInitializedRef.current = true;

    function onResize() {
      if (!containerRef.current) return;
      const w = containerRef.current.clientWidth || 600;
      const h = Math.max(containerRef.current.clientHeight || 450, 420);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    }
    window.addEventListener('resize', onResize);

    return () => {
      window.removeEventListener('resize', onResize);
      if (animationIdRef.current) cancelAnimationFrame(animationIdRef.current);
      controls.dispose();
      renderer.dispose();
      // Hapus elemen canvas secara spesifik (bukan innerHTML yang berisi konten container lain)
      renderer.domElement.remove();
      scene.traverse((obj) => {
        if (obj instanceof THREE.Mesh) {
          obj.geometry.dispose();
          if (Array.isArray(obj.material)) obj.material.forEach((m) => m.dispose());
          else obj.material.dispose();
        }
      });
      isInitializedRef.current = false;
      paintRef.current = null;
    };
  }, [type, modelColor, onModelLoad, onModelError]);

  useEffect(() => {
    if (containerRef.current) {
      const cleanup = initScene();
      return cleanup;
    }
  }, [initScene]);

  useEffect(() => {
    paintRef.current?.();
  }, [components]);

  return (
    <div
      ref={containerRef}
      className={`w-full h-full min-h-[420px] rounded-xl overflow-hidden shadow-inner ${className}`}
      role="img"
      aria-label={`Tampilan 3D Motor Yamaha ${vehicleModel || 'NMAX'} (tipe ${type}) dengan ${components.length} komponen aktif`}
      tabIndex={0}
    >
      <div className="absolute inset-0 pointer-events-none" aria-hidden="true" />
    </div>
  );
}
