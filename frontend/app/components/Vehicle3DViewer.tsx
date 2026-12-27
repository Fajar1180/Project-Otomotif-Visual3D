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

const MODEL_COLORS: Array<[string, number]> = [
  ['nmax', 0x1e3a8a], ['aerox', 0xdc2626], ['mio', 0x0ea5e9],
  ['xmax', 0x334155], ['r15', 0x1d4ed8], ['r25', 0x1e40af],
  ['vixion', 0xb91c1c], ['jupiter', 0x2563eb], ['vega', 0x0284c7],
];

const PALETTE = [0x22d3ee, 0x34d399, 0xf59e0b, 0xf472b6, 0xa78bfa, 0xfb7185];

const MODEL_TO_TYPE: Record<string, 'maxi' | 'sport' | 'bebek'> = {
  nmax: 'maxi', aerox: 'maxi', xmax: 'maxi',
  r15: 'sport', r25: 'sport', vixion: 'sport',
  mio: 'bebek', jupiter: 'bebek', vega: 'bebek',
};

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

function makeMaterials(bodyColor: number) {
  return {
    body: new THREE.MeshStandardMaterial({ color: bodyColor, metalness: 0.8, roughness: 0.2 }),
    frame: new THREE.MeshStandardMaterial({ color: 0x111827, metalness: 0.9, roughness: 0.3 }),
    chrome: new THREE.MeshStandardMaterial({ color: 0xe2e8f0, metalness: 0.95, roughness: 0.1 }),
    tire: new THREE.MeshStandardMaterial({ color: 0x020617, roughness: 0.9 }),
    seat: new THREE.MeshStandardMaterial({ color: 0x090d16, roughness: 0.95 }),
    lamp: new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0x38bdf8, emissiveIntensity: 1.5 }),
    windscreen: new THREE.MeshPhysicalMaterial({ color: 0xffffff, transparent: true, opacity: 0.25, transmission: 0.9, roughness: 0.1 }),
    engine: new THREE.MeshStandardMaterial({ color: 0x334155, metalness: 0.85, roughness: 0.4 }),
  };
}

/** Roda Detail Model Sketchfab-Style (Palang 5 + Disc Brake + Hub) */
function createDetailedWheel(mats: ReturnType<typeof makeMaterials>) {
  const group = new THREE.Group();

  // Ban Luar
  const tire = new THREE.Mesh(new THREE.TorusGeometry(0.48, 0.13, 24, 48), mats.tire);
  tire.rotation.x = Math.PI / 2;
  group.add(tire);

  // Velg Lingkaran
  const rim = new THREE.Mesh(new THREE.TorusGeometry(0.35, 0.04, 16, 32), mats.chrome);
  rim.rotation.x = Math.PI / 2;
  group.add(rim);

  // Hub tengah
  const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.12, 0.22, 16), mats.frame);
  hub.rotation.x = Math.PI / 2;
  group.add(hub);

  // 5 Palang Velg (Star Spokes)
  for (let i = 0; i < 5; i++) {
    const angle = (i * Math.PI * 2) / 5;
    const spoke = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.035, 0.04), mats.chrome);
    spoke.position.set(Math.cos(angle) * 0.18, Math.sin(angle) * 0.18, 0);
    spoke.rotation.z = angle;
    group.add(spoke);
  }

  // Piringan Rem Cakram
  const disc = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.32, 0.03, 24), mats.chrome);
  disc.rotation.x = Math.PI / 2;
  disc.position.z = 0.09;
  group.add(disc);

  return group;
}

function mountWheel(group: THREE.Group & { parts?: Array<{ key: string; mesh: THREE.Mesh }> }, wheel: THREE.Group, key: string) {
  wheel.traverse((c) => {
    if (!(c instanceof THREE.Mesh)) return;
    c.castShadow = true;
    c.receiveShadow = true;
    (group.parts ||= []).push({ key, mesh: c });
  });
  group.add(wheel);
}

function addMesh(group: THREE.Group & { parts?: Array<{ key: string; mesh: THREE.Mesh }> }, key: string, mesh: THREE.Mesh) {
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  (group.parts ||= []).push({ key, mesh });
  group.add(mesh);
  return mesh;
}

/** Knalpot Detail dengan Silencer melengkung */
function createDetailedExhaust(mats: ReturnType<typeof makeMaterials>) {
  const group = new THREE.Group();
  const silencer = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.12, 0.85, 24), mats.frame);
  silencer.rotation.z = Math.PI / 2;
  group.add(silencer);

  const tip = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.09, 0.12, 24), mats.chrome);
  tip.rotation.z = Math.PI / 2;
  tip.position.x = -0.45;
  group.add(tip);

  const pipe = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 0.6, 12), mats.chrome);
  pipe.rotation.z = Math.PI / 2 - 0.4;
  pipe.position.set(0.5, -0.15, 0);
  group.add(pipe);

  return group;
}

type BuildResult = { group: THREE.Group; parts: BikeParts };

/** MAXI: NMAX / XMAX / Aerox - Bodi besar, aerodinamis, dek rata */
function buildMaxiGeometry(bodyColor: number): BuildResult {
  const mats = makeMaterials(bodyColor);
  const group = new THREE.Group() as THREE.Group & { parts?: Array<{ key: string; mesh: THREE.Mesh }> };

  mountWheel(group, createDetailedWheel(mats), 'ban-depan');
  group.children[0].position.set(1.15, 0.48, 0);

  mountWheel(group, createDetailedWheel(mats), 'ban-belakang');
  group.children[1].position.set(-1.15, 0.48, 0);

  // Bodi depan aerodinamis
  const front = addMesh(group, 'bodi', new THREE.Mesh(new THREE.CapsuleGeometry(0.42, 0.65, 20, 24), mats.body));
  front.position.set(0.65, 0.88, 0);
  front.rotation.z = 0.25;

  // Bodi tengah/samping
  const body = addMesh(group, 'bodi', new THREE.Mesh(new THREE.CapsuleGeometry(0.38, 1.1, 20, 24), mats.body));
  body.position.set(-0.15, 0.82, 0);
  body.rotation.z = Math.PI / 2;

  // Dek kaki rata
  const deck = addMesh(group, 'bodi', new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.12, 0.6), mats.body));
  deck.position.set(0.1, 0.48, 0);

  // Jok bertingkat (Step-up seat)
  const s1 = addMesh(group, 'jok', new THREE.Mesh(new THREE.BoxGeometry(0.75, 0.14, 0.4), mats.seat));
  s1.position.set(-0.45, 1.0, 0);
  s1.rotation.z = -0.04;

  const s2 = addMesh(group, 'jok', new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.15, 0.38), mats.seat));
  s2.position.set(-0.95, 1.08, 0);
  s2.rotation.z = 0.08;

  // Windscreen tinggi khas Maxi
  const ws = addMesh(group, 'bodi', new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.48, 0.45), mats.windscreen));
  ws.position.set(0.8, 1.35, 0);
  ws.rotation.z = 0.38;

  // Mesin & CVT Box besar
  const eng = addMesh(group, 'mesin', new THREE.Mesh(new THREE.BoxGeometry(0.75, 0.45, 0.45), mats.engine));
  eng.position.set(0.05, 0.58, 0);

  const cvt = addMesh(group, 'cvt', new THREE.Mesh(new THREE.BoxGeometry(0.85, 0.28, 0.24), mats.frame));
  cvt.position.set(-0.48, 0.52, 0.32);

  // Knalpot
  const exGroup = createDetailedExhaust(mats);
  exGroup.position.set(-0.85, 0.48, 0.32);
  exGroup.rotation.z = 0.15;
  exGroup.traverse(c => { if(c instanceof THREE.Mesh) addMesh(group, 'knalpot', c); });

  // Suspensi Teleskopik Depan
  const fl = addMesh(group, 'suspensi', new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 1.15, 12), mats.chrome));
  fl.position.set(0.95, 0.85, 0.15);
  fl.rotation.z = 0.32;
  const frk = addMesh(group, 'suspensi', new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 1.15, 12), mats.chrome));
  frk.position.set(0.95, 0.85, -0.15);
  frk.rotation.z = 0.32;

  // Lampu utama LED
  const lamp = addMesh(group, 'lampu', new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.3, 0.45), mats.lamp));
  lamp.position.set(0.98, 0.98, 0);

  const parts: BikeParts = {};
  group.parts?.forEach(({ key, mesh }) => (parts[key] ||= []).push(mesh));
  delete group.parts;
  return { group, parts };
}

/** SPORT: R15 / R25 / Vixion - Tangki besar, fairing sport, jok nungging */
function buildSportGeometry(bodyColor: number): BuildResult {
  const mats = makeMaterials(bodyColor);
  const group = new THREE.Group() as THREE.Group & { parts?: Array<{ key: string; mesh: THREE.Mesh }> };

  mountWheel(group, createDetailedWheel(mats), 'ban-depan');
  group.children[0].position.set(1.25, 0.48, 0);

  mountWheel(group, createDetailedWheel(mats), 'ban-belakang');
  group.children[1].position.set(-1.25, 0.48, 0);

  // Tangki bensin besar di depan pengendara
  const tank = addMesh(group, 'tangki', new THREE.Mesh(new THREE.CapsuleGeometry(0.36, 0.75, 20, 24), mats.body));
  tank.position.set(0.2, 1.15, 0);
  tank.rotation.z = Math.PI / 2;

  // Rangka Trellis / Deltabox
  const frame = addMesh(group, 'rangka', new THREE.Mesh(new THREE.BoxGeometry(1.25, 0.18, 0.45), mats.frame));
  frame.position.set(0.05, 0.82, 0);

  // Fairing full balap
  const fairing = addMesh(group, 'fairing', new THREE.Mesh(new THREE.BoxGeometry(0.85, 0.68, 0.55), mats.body));
  fairing.position.set(0.72, 0.88, 0);

  // Jok split (nungging)
  const s1 = addMesh(group, 'jok', new THREE.Mesh(new THREE.BoxGeometry(0.65, 0.12, 0.35), mats.seat));
  s1.position.set(-0.45, 1.02, 0);
  s1.rotation.z = -0.06;

  const s2 = addMesh(group, 'jok', new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.14, 0.3), mats.seat));
  s2.position.set(-1.0, 1.18, 0);
  s2.rotation.z = 0.15;

  // Mesin exposed
  const eng = addMesh(group, 'mesin', new THREE.Mesh(new THREE.BoxGeometry(0.8, 0.5, 0.45), mats.engine));
  eng.position.set(0.15, 0.62, 0);

  // Knalpot Racing panjang
  const exGroup = createDetailedExhaust(mats);
  exGroup.scale.set(1.1, 1.1, 1.1);
  exGroup.position.set(-0.8, 0.48, 0.35);
  exGroup.rotation.z = 0.25;
  exGroup.traverse(c => { if(c instanceof THREE.Mesh) addMesh(group, 'knalpot', c); });

  // Suspensi Upside-Down (USD)
  const fl = addMesh(group, 'suspensi', new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, 1.25, 12), mats.chrome));
  fl.position.set(1.05, 0.9, 0.16);
  fl.rotation.z = 0.35;
  const frk = addMesh(group, 'suspensi', new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, 1.25, 12), mats.chrome));
  frk.position.set(1.05, 0.9, -0.16);
  frk.rotation.z = 0.35;

  const parts: BikeParts = {};
  group.parts?.forEach(({ key, mesh }) => (parts[key] ||= []).push(mesh));
  delete group.parts;
  return { group, parts };
}

/** BEBEK: Jupiter / Mio / Vega - Rangka underbone ramping */
function buildBebekGeometry(bodyColor: number): BuildResult {
  const mats = makeMaterials(bodyColor);
  const group = new THREE.Group() as THREE.Group & { parts?: Array<{ key: string; mesh: THREE.Mesh }> };

  mountWheel(group, createDetailedWheel(mats), 'ban-depan');
  group.children[0].position.set(1.1, 0.48, 0);

  mountWheel(group, createDetailedWheel(mats), 'ban-belakang');
  group.children[1].position.set(-1.1, 0.48, 0);

  // Rangka Underbone
  const spine = addMesh(group, 'rangka', new THREE.Mesh(new THREE.BoxGeometry(1.3, 0.1, 0.18), mats.frame));
  spine.position.set(0, 0.85, 0);
  spine.rotation.z = -0.06;

  // Bodi ramping
  const body = addMesh(group, 'bodi', new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.38, 0.35), mats.body));
  body.position.set(-0.2, 0.88, 0);

  // Jok standar
  const seat = addMesh(group, 'jok', new THREE.Mesh(new THREE.BoxGeometry(1.0, 0.12, 0.36), mats.seat));
  seat.position.set(-0.4, 1.02, 0);

  // Sayap / Fairing depan
  const shield = addMesh(group, 'fairing', new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.65, 0.5), mats.body));
  shield.position.set(0.55, 0.82, 0);

  // Mesin underbone
  const eng = addMesh(group, 'mesin', new THREE.Mesh(new THREE.BoxGeometry(0.65, 0.4, 0.38), mats.engine));
  eng.position.set(0.1, 0.6, 0);

  // Knalpot standar
  const exGroup = createDetailedExhaust(mats);
  exGroup.position.set(-0.85, 0.5, 0.3);
  exGroup.traverse(c => { if(c instanceof THREE.Mesh) addMesh(group, 'knalpot', c); });

  const parts: BikeParts = {};
  group.parts?.forEach(({ key, mesh }) => (parts[key] ||= []).push(mesh));
  delete group.parts;
  return { group, parts };
}

function buildByType(type: 'maxi' | 'sport' | 'bebek', bodyColor: number): BuildResult {
  if (type === 'sport') return buildSportGeometry(bodyColor);
  if (type === 'bebek') return buildBebekGeometry(bodyColor);
  return buildMaxiGeometry(bodyColor);
}

export default function Vehicle3DViewer({
  vehicleModel, components, className = '', onModelLoad,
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
    const themeColor = new THREE.Color(modelColor).lerp(new THREE.Color(0x020617), 0.88);
    scene.background = themeColor;
    scene.fog = new THREE.Fog(themeColor, 4, 14);

    const camera = new THREE.PerspectiveCamera(40, width / height, 0.1, 1000);
    camera.position.set(3.2, 1.8, 4.8);

    const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    renderer.setSize(width, height);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    container.appendChild(renderer.domElement);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.dampingFactor = 0.05;
    controls.autoRotate = true;
    controls.autoRotateSpeed = 0.6;
    controls.target.set(0, 0.8, 0);

    // Cinematic Studio Lights
    scene.add(new THREE.AmbientLight(0xffffff, 0.6));
    const mainLight = new THREE.DirectionalLight(0xffffff, 2.5);
    mainLight.position.set(6, 10, 5);
    mainLight.castShadow = true;
    scene.add(mainLight);

    const rimLight = new THREE.DirectionalLight(0x38bdf8, 2.0);
    rimLight.position.set(-6, 6, -6);
    scene.add(rimLight);

    const floor = new THREE.Mesh(
      new THREE.PlaneGeometry(30, 30),
      new THREE.MeshStandardMaterial({ color: 0x020617, roughness: 0.8, metalness: 0.2 })
    );
    floor.rotation.x = -Math.PI / 2;
    floor.position.y = -0.05;
    floor.receiveShadow = true;
    scene.add(floor);

    const { group: bikeGroup, parts } = buildByType(type, modelColor);
    scene.add(bikeGroup);

    const baseMats = new WeakMap<THREE.Mesh, THREE.Material | THREE.Material[]>();
    Object.values(parts).flat().forEach((m) => baseMats.set(m, m.material));

    const paint = () => {
      Object.values(parts).flat().forEach((m) => {
        const base = baseMats.get(m);
        if (base) m.material = base;
      });
      componentsRef.current.forEach((comp, i) => {
        const keys = PART_BY_CATEGORY[comp.category];
        if (!keys) return;
        const color = new THREE.Color(comp.color || `#${PALETTE[i % PALETTE.length].toString(16).padStart(6, '0')}`);
        keys.forEach((key) => (parts[key] || []).forEach((m) => {
          const mat = (m.material as THREE.MeshStandardMaterial).clone();
          mat.color.copy(color);
          mat.emissive.copy(color).multiplyScalar(0.3);
          m.material = mat;
        }));
      });
    };
    paintRef.current = paint;
    paint();
    onModelLoad?.();

    function animate() {
      animationIdRef.current = requestAnimationFrame(animate);
      controls.update();
      renderer.render(scene, camera);
    }
    animate();
    isInitializedRef.current = true;

    return () => {
      if (animationIdRef.current) cancelAnimationFrame(animationIdRef.current);
      renderer.dispose();
      renderer.domElement.remove();
      scene.traverse(obj => {
        if (obj instanceof THREE.Mesh) {
          obj.geometry.dispose();
          (Array.isArray(obj.material) ? obj.material : [obj.material]).forEach(m => m.dispose());
        }
      });
      isInitializedRef.current = false;
    };
  }, [type, modelColor, onModelLoad]);

  useEffect(() => { initScene(); }, [initScene]);
  useEffect(() => { paintRef.current?.(); }, [components]);

  return <div ref={containerRef} className={`w-full h-full min-h-[450px] relative ${className}`} />;
}
