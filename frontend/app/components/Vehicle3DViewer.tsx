'use client';

import { useEffect, useRef, useMemo, useCallback } from 'react';
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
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

const VEHICLE_MODELS: Record<string, string> = {
  'supra-mk4': '/models/vehicles/supra-mk4.glb',
  'civic-type-r': '/models/vehicles/civic-type-r.glb',
  'gt-r35': '/models/vehicles/gt-r35.glb',
  'mustang-gt': '/models/vehicles/mustang-gt.glb',
  'camaro-zl1': '/models/vehicles/camaro-zl1.glb',
  'default': '/models/vehicles/default-car.glb',
};

const COMPONENT_MODELS: Record<string, string> = {
  'spoiler-carbon': '/models/components/spoiler-carbon.glb',
  'body-kit-wide': '/models/components/body-kit-wide.glb',
  'rims-forged': '/models/components/rims-forged.glb',
  'exhaust-titanium': '/models/components/exhaust-titanium.glb',
  'diffuser-rear': '/models/components/diffuser-rear.glb',
  'hood-vented': '/models/components/hood-vented.glb',
  'side-skirt': '/models/components/side-skirt.glb',
  'brake-caliper': '/models/components/brake-caliper.glb',
  'default': '/models/components/default-part.glb',
};

export default function Vehicle3DViewer({
  vehicleModel,
  components,
  className = '',
  onModelLoad,
  onModelError,
}: Vehicle3DViewerProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const sceneRef = useRef<THREE.Scene | null>(null);
  const cameraRef = useRef<THREE.PerspectiveCamera | null>(null);
  const rendererRef = useRef<THREE.WebGLRenderer | null>(null);
  const controlsRef = useRef<OrbitControls | null>(null);
  const vehicleRef = useRef<THREE.Group | null>(null);
  const componentRefs = useRef<Map<string, THREE.Object3D>>(new Map());
  const animationIdRef = useRef<number | null>(null);
  const isInitializedRef = useRef(false);

  const modelPath = useMemo(() => {
    return vehicleModel && VEHICLE_MODELS[vehicleModel] ? VEHICLE_MODELS[vehicleModel] : VEHICLE_MODELS.default;
  }, [vehicleModel]);

  const initScene = useCallback(() => {
    if (!containerRef.current || isInitializedRef.current) return;

    const container = containerRef.current;
    const width = container.clientWidth;
    const height = Math.max(container.clientHeight, 400);

    // Scene
    const scene = new THREE.Scene();
    sceneRef.current = scene;

    // Camera - positioned for automotive viewing
    const camera = new THREE.PerspectiveCamera(45, width / height, 0.1, 1000);
    camera.position.set(0, 1.2, 4.5);
    cameraRef.current = camera;

    // Renderer with automotive-optimized settings
    const renderer = new THREE.WebGLRenderer({
      antialias: true,
      alpha: true,
      powerPreference: 'high-performance',
      preserveDrawingBuffer: false,
    });
    renderer.setSize(width, height);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.1;
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    container.appendChild(renderer.domElement);
    rendererRef.current = renderer;

    // Controls - OrbitControls for 3D interaction
    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.dampingFactor = 0.05;
    controls.enablePan = true;
    controls.enableZoom = true;
    controls.enableRotate = true;
    controls.minDistance = 2.5;
    controls.maxDistance = 12;
    controls.maxPolarAngle = Math.PI / 2 - 0.05;
    controls.minPolarAngle = 0.15;
    controls.target.set(0, 0.6, 0);
    controls.autoRotate = true;
    controls.autoRotateSpeed = 0.3;
    controlsRef.current = controls;

    // Lighting - Automotive studio lighting setup
    const ambientLight = new THREE.AmbientLight(0xffffff, 0.6);
    scene.add(ambientLight);

    // Key light - Main directional (simulating sun/studio key)
    const keyLight = new THREE.DirectionalLight(0xffffff, 1.8);
    keyLight.position.set(5, 8, 5);
    keyLight.castShadow = true;
    keyLight.shadow.mapSize.width = 2048;
    keyLight.shadow.mapSize.height = 2048;
    keyLight.shadow.camera.near = 0.5;
    keyLight.shadow.camera.far = 20;
    keyLight.shadow.camera.left = -6;
    keyLight.shadow.camera.right = 6;
    keyLight.shadow.camera.top = 6;
    keyLight.shadow.camera.bottom = -6;
    keyLight.shadow.bias = -0.001;
    keyLight.shadow.normalBias = 0.02;
    scene.add(keyLight);

    // Fill light - Softer, opposite side
    const fillLight = new THREE.DirectionalLight(0x88ccff, 0.6);
    fillLight.position.set(-4, 4, -3);
    scene.add(fillLight);

    // Rim light - Edge highlight for automotive contours
    const rimLight = new THREE.DirectionalLight(0xffffff, 0.8);
    rimLight.position.set(0, 5, -6);
    scene.add(rimLight);

    // Accent lights - Cyan hologram accent
    const accentLight1 = new THREE.PointLight(0x06b6d4, 1.5, 8);
    accentLight1.position.set(3, 2, 3);
    scene.add(accentLight1);

    const accentLight2 = new THREE.PointLight(0x22d3ee, 1, 6);
    accentLight2.position.set(-3, 1.5, -3);
    scene.add(accentLight2);

    // Ground plane with subtle reflection
    const groundGeometry = new THREE.PlaneGeometry(20, 20);
    const groundMaterial = new THREE.MeshStandardMaterial({
      color: 0x0a0f1a,
      metalness: 0.1,
      roughness: 0.8,
      transparent: true,
      opacity: 0.4,
    });
    const ground = new THREE.Mesh(groundGeometry, groundMaterial);
    ground.rotation.x = -Math.PI / 2;
    ground.position.y = -0.1;
    ground.receiveShadow = true;
    scene.add(ground);

    // Gradient sky backdrop
    const skyGeometry = new THREE.SphereGeometry(50, 32, 32);
    const skyMaterial = new THREE.ShaderMaterial({
      uniforms: {
        topColor: { value: new THREE.Color(0x020617) },
        bottomColor: { value: new THREE.Color(0x0c1a2e) },
        offset: { value: 0.5 },
        exponent: { value: 0.6 },
      },
      vertexShader: `
        varying vec3 vWorldPosition;
        void main() {
          vec4 worldPosition = modelMatrix * vec4(position, 1.0);
          vWorldPosition = worldPosition.xyz;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: `
        uniform vec3 topColor;
        uniform vec3 bottomColor;
        uniform float offset;
        uniform float exponent;
        varying vec3 vWorldPosition;
        void main() {
          float h = normalize(vWorldPosition + offset).y;
          gl_FragColor = vec4(mix(bottomColor, topColor, max(pow(max(h, 0.0), exponent), 0.0)), 1.0);
        }
      `,
      side: THREE.BackSide,
      depthWrite: false,
    });
    const sky = new THREE.Mesh(skyGeometry, skyMaterial);
    scene.add(sky);

    // Vehicle group
    const vehicleGroup = new THREE.Group();
    vehicleGroup.name = 'vehicle-group';
    scene.add(vehicleGroup);
    vehicleRef.current = vehicleGroup;

    // Load vehicle model
    const loader = new GLTFLoader();
    loader.load(
      modelPath,
      (gltf) => {
        const model = gltf.scene;
        model.traverse((child) => {
          if (child instanceof THREE.Mesh) {
            child.castShadow = true;
            child.receiveShadow = true;
            // Enhance materials for automotive look
            if (child.material) {
              const materials = Array.isArray(child.material) ? child.material : [child.material];
              materials.forEach((mat) => {
                if (mat instanceof THREE.MeshStandardMaterial) {
                  mat.metalness = Math.min(mat.metalness + 0.1, 1);
                  mat.roughness = Math.max(mat.roughness - 0.05, 0);
                }
              });
            }
          }
        });
        // Center and scale vehicle
        const box = new THREE.Box3().setFromObject(model);
        const center = box.getCenter(new THREE.Vector3());
        const size = box.getSize(new THREE.Vector3());
        const maxDim = Math.max(size.x, size.y, size.z);
        const scale = 3 / maxDim;
        model.scale.setScalar(scale);
        model.position.sub(center.clone().multiplyScalar(scale));
        model.position.y += 0.1;
        vehicleGroup.add(model);

        // Load components after vehicle
        loadComponents();

        onModelLoad?.();
      },
      undefined,
      (error) => {
        console.error('Failed to load vehicle model:', error);
        onModelError?.(error instanceof Error ? error : new Error('Failed to load vehicle model'));
        // Create fallback vehicle
        createFallbackVehicle();
        loadComponents();
      }
    );

    function createFallbackVehicle() {
      // Simple car shape as fallback
      const carGroup = new THREE.Group();

      // Body
      const bodyGeo = new THREE.BoxGeometry(2.5, 0.8, 4.5);
      const bodyMat = new THREE.MeshStandardMaterial({
        color: 0x06b6d4,
        metalness: 0.7,
        roughness: 0.3,
      });
      const body = new THREE.Mesh(bodyGeo, bodyMat);
      body.position.y = 0.4;
      body.castShadow = true;
      body.receiveShadow = true;
      carGroup.add(body);

      // Cabin
      const cabinGeo = new THREE.BoxGeometry(1.6, 0.7, 2);
      const cabinMat = new THREE.MeshStandardMaterial({
        color: 0x112240,
        metalness: 0.3,
        roughness: 0.2,
      });
      const cabin = new THREE.Mesh(cabinGeo, cabinMat);
      cabin.position.y = 1.05;
      cabin.position.z = -0.2;
      cabin.castShadow = true;
      carGroup.add(cabin);

      // Wheels
      const wheelGeo = new THREE.CylinderGeometry(0.4, 0.4, 0.25, 16);
      const wheelMat = new THREE.MeshStandardMaterial({
        color: 0x1a1a2e,
        metalness: 0.8,
        roughness: 0.2,
      });
      const wheelPositions: [number, number, number][] = [
        [-1.2, 0.4, 1.5],
        [1.2, 0.4, 1.5],
        [-1.2, 0.4, -1.5],
        [1.2, 0.4, -1.5],
      ];
      wheelPositions.forEach((pos) => {
        const wheel = new THREE.Mesh(wheelGeo, wheelMat);
        wheel.rotation.z = Math.PI / 2;
        wheel.position.set(pos[0], pos[1], pos[2]);
        wheel.castShadow = true;
        carGroup.add(wheel);
      });

      vehicleGroup.add(carGroup);
    }

    function loadComponents() {
      const loader = new GLTFLoader();
      components.forEach((comp) => {
        const compPath = comp.modelPath || COMPONENT_MODELS[comp.id] || COMPONENT_MODELS.default;
        loader.load(
          compPath,
          (gltf) => {
            const model = gltf.scene;
            model.traverse((child) => {
              if (child instanceof THREE.Mesh) {
                child.castShadow = true;
                child.receiveShadow = true;
                // Apply component color if specified
                if (comp.color && child.material) {
                  const materials = Array.isArray(child.material) ? child.material : [child.material];
                  materials.forEach((mat) => {
                    if (mat instanceof THREE.MeshStandardMaterial && comp.color) {
                      mat.color.set(comp.color);
                      if (mat.emissive) {
                        mat.emissive.set(comp.color);
                        mat.emissiveIntensity = 0.1;
                      }
                    }
                  });
                }
              }
            });

            // Position component
            if (comp.position) model.position.set(...comp.position);
            if (comp.rotation) model.rotation.set(...comp.rotation);
            if (comp.scale) model.scale.set(...comp.scale);

            model.name = `component-${comp.id}`;
            vehicleGroup.add(model);
            componentRefs.current.set(comp.id, model);

            // Add hologram outline effect
            addHologramOutline(model, comp.id);
          },
          undefined,
          (error) => {
            console.warn(`Failed to load component ${comp.id}:`, error);
          }
        );
      });
    }

    function addHologramOutline(object: THREE.Object3D, compId: string) {
      object.traverse((child) => {
        if (child instanceof THREE.Mesh) {
          const outlineMaterial = new THREE.MeshBasicMaterial({
            color: 0x06b6d4,
            side: THREE.BackSide,
            transparent: true,
            opacity: 0.3,
            depthWrite: false,
          });
          const outline = child.clone();
          outline.material = outlineMaterial;
          outline.scale.multiplyScalar(1.02);
          outline.name = `outline-${compId}`;
          child.add(outline);
        }
      });
    }

    // Animation loop
    function animate() {
      animationIdRef.current = requestAnimationFrame(animate);
      controls.update();

      // Subtle vehicle idle animation
      if (vehicleGroup) {
        vehicleGroup.rotation.y += 0.0002;
        vehicleGroup.children.forEach((child) => {
          if (child.name.startsWith('outline-') && child instanceof THREE.Mesh) {
            child.material.opacity = 0.15 + Math.sin(Date.now() * 0.003) * 0.1;
          }
        });
      }

      // Animate accent lights
      const time = Date.now() * 0.001;
      accentLight1.intensity = 1.5 + Math.sin(time * 0.7) * 0.3;
      accentLight2.intensity = 1 + Math.cos(time * 0.5) * 0.2;

      renderer.render(scene, camera);
    }
    animate();

    // Handle resize
    function onResize() {
      if (!containerRef.current || !cameraRef.current || !rendererRef.current) return;
      const width = containerRef.current.clientWidth;
      const height = Math.max(containerRef.current.clientHeight, 400);
      cameraRef.current.aspect = width / height;
      cameraRef.current.updateProjectionMatrix();
      rendererRef.current.setSize(width, height);
    }
    window.addEventListener('resize', onResize);

    // Cleanup function
    return () => {
      window.removeEventListener('resize', onResize);
      if (animationIdRef.current) {
        cancelAnimationFrame(animationIdRef.current);
      }
      controls.dispose();
      renderer.dispose();
      scene.traverse((object) => {
        if (object instanceof THREE.Mesh) {
          object.geometry.dispose();
          if (Array.isArray(object.material)) {
            object.material.forEach((m) => m.dispose());
          } else {
            object.material.dispose();
          }
        }
      });
      if (containerRef.current) {
        containerRef.current.innerHTML = '';
      }
      isInitializedRef.current = false;
    };
  }, [modelPath, components, onModelLoad, onModelError]);

  // Initialize on mount and when vehicle/model changes
  useEffect(() => {
    if (containerRef.current) {
      const cleanup = initScene();
      return cleanup;
    }
  }, [initScene]);

  // Update components when they change (without full re-init)
  useEffect(() => {
    if (!vehicleRef.current || !sceneRef.current) return;

    const currentIds = new Set(components.map((c) => c.id));
    const existingIds = new Set(componentRefs.current.keys());

    // Remove components no longer in list
    existingIds.forEach((id) => {
      if (!currentIds.has(id)) {
        const obj = componentRefs.current.get(id);
        if (obj) {
          vehicleRef.current?.remove(obj);
          obj.traverse((child) => {
            if (child instanceof THREE.Mesh) {
              child.geometry.dispose();
              if (Array.isArray(child.material)) {
                child.material.forEach((m) => m.dispose());
              } else {
                child.material.dispose();
              }
            }
          });
          componentRefs.current.delete(id);
        }
      }
    });

    // Add new components
    const loader = new GLTFLoader();
    components.forEach((comp) => {
      if (!componentRefs.current.has(comp.id)) {
        const compPath = comp.modelPath || COMPONENT_MODELS[comp.id] || COMPONENT_MODELS.default;
        loader.load(
          compPath,
          (gltf) => {
            const model = gltf.scene;
            model.traverse((child) => {
              if (child instanceof THREE.Mesh) {
                child.castShadow = true;
                child.receiveShadow = true;
                if (comp.color && child.material) {
                  const materials = Array.isArray(child.material) ? child.material : [child.material];
                  materials.forEach((mat) => {
                    if (mat instanceof THREE.MeshStandardMaterial && comp.color) {
                      mat.color.set(comp.color);
                      if (mat.emissive) {
                        mat.emissive.set(comp.color);
                        mat.emissiveIntensity = 0.1;
                      }
                    }
                  });
                }
              }
            });
            if (comp.position) model.position.set(...comp.position);
            if (comp.rotation) model.rotation.set(...comp.rotation);
            if (comp.scale) model.scale.set(...comp.scale);
            model.name = `component-${comp.id}`;
            vehicleRef.current?.add(model);
            componentRefs.current.set(comp.id, model);

            // Add hologram outline
            model.traverse((child) => {
              if (child instanceof THREE.Mesh) {
                const outlineMaterial = new THREE.MeshBasicMaterial({
                  color: 0x06b6d4,
                  side: THREE.BackSide,
                  transparent: true,
                  opacity: 0.3,
                  depthWrite: false,
                });
                const outline = child.clone();
                outline.material = outlineMaterial;
                outline.scale.multiplyScalar(1.02);
                outline.name = `outline-${comp.id}`;
                child.add(outline);
              }
            });
          },
          undefined,
          (error) => console.warn(`Failed to load component ${comp.id}:`, error)
        );
      }
    });
  }, [components]);

  return (
    <div
      ref={containerRef}
      className={`w-full h-full min-h-[60vh] ${className}`}
      role="img"
      aria-label={`Tampilan 3D ${vehicleModel ? vehicleModel.replace(/-/g, ' ') : 'kendaraan'} dengan ${components.length} komponen`}
      tabIndex={0}
    >
      <div className="absolute inset-0" aria-hidden="true" />
    </div>
  );
}