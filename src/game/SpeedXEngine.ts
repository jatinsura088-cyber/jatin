import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { RectAreaLightUniformsLib } from 'three/examples/jsm/lights/RectAreaLightUniformsLib.js';
import { buildPlayerCar, buildTrafficVehicle, CarModelHandles, TrafficKind } from './carBuilder';
import {
  createBarrierTexture,
  createContactShadowTexture,
  createRoadTexture,
  createShowroomFloorTexture,
} from './textures';
import {
  CameraMode,
  CAREER_LEVELS,
  CARS_CATALOG,
  CarSpec,
  CarUpgrades,
  EnvironmentId,
  GameModeId,
  getEffectiveCarStats,
  RaceResult,
  RaceTelemetry,
} from './types';
import { soundEngine } from './audio';

// Module-scope reusable math helpers (Zero GC inside animation loop)
const _v1 = new THREE.Vector3();
const _v2 = new THREE.Vector3();

const LANE_CENTERS = [-5.25, -1.75, 1.75, 5.25];
const ROAD_WIDTH = 15.2;
const ROAD_HALF_BOUND = 6.35;

export interface InputState {
  left: boolean;
  right: boolean;
  accelerate: boolean;
  brake: boolean;
  handbrake: boolean;
}

interface TrafficEntity {
  active: boolean;
  group: THREE.Group;
  lane: number;
  x: number;
  z: number;
  speedMs: number;
  width: number;
  length: number;
  nearMissed: boolean;
  isBarrier: boolean;
}

interface CoinEntity {
  active: boolean;
  mesh: THREE.Mesh;
  x: number;
  z: number;
  phase: number;
}

interface SparkParticle {
  active: boolean;
  mesh: THREE.Mesh;
  vx: number;
  vy: number;
  vz: number;
  life: number;
}

interface SceneryProp {
  group: THREE.Group;
  z: number;
}

export interface EngineCallbacks {
  onTelemetry: (t: RaceTelemetry) => void;
  onRaceFinish: (result: RaceResult) => void;
  onContextLost: () => void;
  onContextRestored: () => void;
}

export class SpeedXEngine {
  private container: HTMLElement;
  private callbacks: EngineCallbacks;
  private isSoftwareGl: boolean;
  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;

  private pmremGenerator: THREE.PMREMGenerator;
  private envTexture: THREE.Texture;
  private contactShadowTex: THREE.CanvasTexture;
  private barrierTex: THREE.CanvasTexture;
  private roadTex: THREE.CanvasTexture | null = null;

  // Lighting
  private hemiLight: THREE.HemisphereLight;
  private keyLight: THREE.DirectionalLight;
  private rimLight: THREE.DirectionalLight;
  private studioLights: THREE.RectAreaLight[] = [];

  // Scene groups
  private showroomGroup: THREE.Group;
  private showroomTurntable: THREE.Group;
  private showroomCar: CarModelHandles | null = null;
  private showroomTargetYaw = 0.55;
  private showroomCurrentYaw = 0.55;
  private isDraggingShowroom = false;
  private lastPointerX = 0;

  private raceGroup: THREE.Group;
  private roadMesh: THREE.Mesh | null = null;
  private groundMesh: THREE.Mesh | null = null;
  private guardRails: THREE.Mesh[] = [];
  private sceneryProps: SceneryProp[] = [];
  private finishBanner: THREE.Group | null = null;

  private playerCar: CarModelHandles | null = null;
  private trafficPool: TrafficEntity[] = [];
  private coinPool: CoinEntity[] = [];
  private sparkPool: SparkParticle[] = [];

  // Runtime mode & physics state
  private viewMode: 'showroom' | 'race' = 'showroom';
  private paused = false;
  private raceEnded = false;
  private currentCarSpec: CarSpec = CARS_CATALOG[0];
  private currentCarColor = CARS_CATALOG[0].defaultColor;
  private currentUpgrades: CarUpgrades = { speed: 0, acceleration: 0, handling: 0 };
  private currentEnv: EnvironmentId = 'night_city';
  private currentMode: GameModeId = 'endless';
  private currentCareerLevelId = 1;
  private cameraMode: CameraMode = 'chase';
  private previousBest = 0;

  // Vehicle state
  private playerX = 1.75;
  private playerVx = 0;
  private speedMs = 0;
  private maxSpeedMs = 70;
  private accelRate = 24;
  private handlingRate = 18;
  private distanceM = 0;
  private score = 0;
  private coinsCollected = 0;
  private nearMisses = 0;
  private timeElapsed = 0;
  private timeLimit: number | null = null;
  private targetDistance: number | null = null;
  private targetCoins: number | null = null;
  private trafficDensity = 1.0;
  private topSpeedReachedKmh = 0;
  private nearMissFlash = 0;
  private cameraShake = 0;
  private spawnTimer = 0;
  private coinSpawnTimer = 0;
  private lastTelemetryEmit = 0;

  public input: InputState = {
    left: false,
    right: false,
    accelerate: false,
    brake: false,
    handbrake: false,
  };

  private frameId = 0;
  private disposed = false;
  private lastTime = performance.now();

  constructor(container: HTMLElement, callbacks: EngineCallbacks) {
    this.container = container;
    this.callbacks = callbacks;

    this.isSoftwareGl = (() => {
      try {
        const probe = document.createElement('canvas').getContext('webgl2');
        if (!probe) return true;
        const ext = probe.getExtension('WEBGL_debug_renderer_info');
        const param = ext ? ext.UNMASKED_RENDERER_WEBGL : probe.RENDERER;
        const gpu = String(probe.getParameter(param));
        probe.getExtension('WEBGL_lose_context')?.loseContext();
        return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
      } catch {
        return true;
      }
    })();

    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl,
      powerPreference: 'high-performance',
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.12;
    this.renderer.setPixelRatio(this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
    this.renderer.shadowMap.enabled = !this.isSoftwareGl;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    const w = container.clientWidth || window.innerWidth;
    const h = container.clientHeight || window.innerHeight;
    this.renderer.setSize(w, h);
    container.appendChild(this.renderer.domElement);

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x060913);
    this.scene.fog = new THREE.FogExp2(0x060913, 0.0085);

    this.camera = new THREE.PerspectiveCamera(50, w / h, 0.2, 340);
    this.camera.position.set(0, 2.2, 6.2);

    this.pmremGenerator = new THREE.PMREMGenerator(this.renderer);
    this.envTexture = this.pmremGenerator.fromScene(new RoomEnvironment(), 0.04).texture;
    this.scene.environment = this.envTexture;
    this.pmremGenerator.dispose();

    this.contactShadowTex = createContactShadowTexture();
    this.barrierTex = createBarrierTexture();

    // 3-Point Lighting Rig
    this.hemiLight = new THREE.HemisphereLight(0x93c5fd, 0x0f172a, 0.75);
    this.scene.add(this.hemiLight);

    this.keyLight = new THREE.DirectionalLight(0xfff1e0, 1.8);
    this.keyLight.position.set(14, 24, 14);
    this.keyLight.castShadow = !this.isSoftwareGl;
    this.keyLight.shadow.mapSize.set(1024, 1024);
    this.keyLight.shadow.camera.near = 2;
    this.keyLight.shadow.camera.far = 85;
    const d = 22;
    this.keyLight.shadow.camera.left = -d;
    this.keyLight.shadow.camera.right = d;
    this.keyLight.shadow.camera.top = d;
    this.keyLight.shadow.camera.bottom = -d;
    this.keyLight.shadow.bias = -0.0005;
    this.keyLight.shadow.normalBias = 0.02;
    this.scene.add(this.keyLight);

    this.rimLight = new THREE.DirectionalLight(0x38bdf8, 0.85);
    this.rimLight.position.set(-12, 10, -18);
    this.scene.add(this.rimLight);

    if (!this.isSoftwareGl) {
      RectAreaLightUniformsLib.init();
      const topPanel = new THREE.RectAreaLight(0xe0f2fe, 3.2, 8, 3);
      topPanel.position.set(0, 5.2, 0);
      topPanel.lookAt(0, 0, 0);
      this.scene.add(topPanel);
      this.studioLights.push(topPanel);
    }

    this.showroomGroup = new THREE.Group();
    this.showroomTurntable = new THREE.Group();
    this.showroomGroup.add(this.showroomTurntable);
    this.scene.add(this.showroomGroup);

    this.raceGroup = new THREE.Group();
    this.raceGroup.visible = false;
    this.scene.add(this.raceGroup);

    this.initShowroomFloor();
    this.initParticlePool();
    this.bindEvents();

    if (!this.isSoftwareGl) {
      this.renderer.compile(this.scene, this.camera);
    }

    this.lastTime = performance.now();
    this.scheduleNextFrame();
  }

  private initShowroomFloor() {
    const floorTex = createShowroomFloorTexture(this.renderer.capabilities.getMaxAnisotropy());
    const floorGeo = new THREE.CircleGeometry(14, 64);
    floorGeo.rotateX(-Math.PI / 2);
    const floorMat = new THREE.MeshStandardMaterial({
      map: floorTex,
      roughness: 0.25,
      metalness: 0.55,
    });
    const floor = new THREE.Mesh(floorGeo, floorMat);
    floor.receiveShadow = true;
    this.showroomGroup.add(floor);

    // Subtle glowing showroom ring
    const ringGeo = new THREE.RingGeometry(3.35, 3.45, 64);
    ringGeo.rotateX(-Math.PI / 2);
    const ringMat = new THREE.MeshBasicMaterial({
      color: 0x06b6d4,
      transparent: true,
      opacity: 0.55,
    });
    const ring = new THREE.Mesh(ringGeo, ringMat);
    ring.position.y = 0.012;
    this.showroomGroup.add(ring);

    // Architectural studio backdrop pillars
    const pillarGeo = new THREE.BoxGeometry(0.45, 7, 0.45);
    const pillarMat = new THREE.MeshStandardMaterial({
      color: 0x111827,
      roughness: 0.5,
      metalness: 0.6,
    });
    for (let i = 0; i < 8; i++) {
      const ang = (i / 8) * Math.PI * 2;
      const p = new THREE.Mesh(pillarGeo, pillarMat);
      p.position.set(Math.cos(ang) * 12, 3.5, Math.sin(ang) * 12);
      this.showroomGroup.add(p);
    }
  }

  private initParticlePool() {
    const sparkGeo = new THREE.OctahedronGeometry(0.16, 0);
    for (let i = 0; i < 36; i++) {
      const mat = new THREE.MeshBasicMaterial({
        color: 0xfacc15,
        transparent: true,
        opacity: 1,
      });
      const mesh = new THREE.Mesh(sparkGeo, mat);
      mesh.visible = false;
      this.raceGroup.add(mesh);
      this.sparkPool.push({ active: false, mesh, vx: 0, vy: 0, vz: 0, life: 0 });
    }
  }

  private bindEvents() {
    window.addEventListener('resize', this.onResize);
    const canvas = this.renderer.domElement;
    canvas.addEventListener('pointerdown', this.onPointerDown);
    window.addEventListener('pointermove', this.onPointerMove);
    window.addEventListener('pointerup', this.onPointerUp);
    canvas.addEventListener('webglcontextlost', this.handleContextLost);
    canvas.addEventListener('webglcontextrestored', this.handleContextRestored);
  }

  private handleContextLost = (e: Event) => {
    e.preventDefault();
    this.callbacks.onContextLost();
  };

  private handleContextRestored = () => {
    this.callbacks.onContextRestored();
  };

  private onPointerDown = (e: PointerEvent) => {
    if (this.viewMode !== 'showroom') return;
    this.isDraggingShowroom = true;
    this.lastPointerX = e.clientX;
  };

  private onPointerMove = (e: PointerEvent) => {
    if (!this.isDraggingShowroom || this.viewMode !== 'showroom') return;
    const dx = e.clientX - this.lastPointerX;
    this.lastPointerX = e.clientX;
    this.showroomTargetYaw += dx * 0.01;
  };

  private onPointerUp = () => {
    this.isDraggingShowroom = false;
  };

  private onResize = () => {
    if (this.disposed) return;
    const w = this.container.clientWidth || window.innerWidth;
    const h = this.container.clientHeight || window.innerHeight;
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
    this.renderer.setPixelRatio(this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
  };

  public setShowroomCar(car: CarSpec, colorHex: string) {
    this.currentCarSpec = car;
    this.currentCarColor = colorHex;

    if (this.showroomCar) {
      this.showroomTurntable.remove(this.showroomCar.group);
      this.disposeGroup(this.showroomCar.group);
      this.showroomCar = null;
    }

    this.showroomCar = buildPlayerCar(
      car.bodyStyle,
      colorHex,
      car.stripeColor,
      this.contactShadowTex
    );
    this.showroomTurntable.add(this.showroomCar.group);
  }

  public enterShowroom(car: CarSpec, colorHex: string) {
    this.viewMode = 'showroom';
    this.paused = false;
    soundEngine.pauseRaceAudio();

    this.raceGroup.visible = false;
    this.showroomGroup.visible = true;
    for (const sl of this.studioLights) sl.visible = true;

    this.scene.background = new THREE.Color(0x060913);
    this.scene.fog = new THREE.FogExp2(0x060913, 0.025);
    this.hemiLight.color.setHex(0x93c5fd);
    this.hemiLight.groundColor.setHex(0x0f172a);
    this.hemiLight.intensity = 0.85;
    this.keyLight.color.setHex(0xfff1e0);
    this.keyLight.intensity = 1.9;
    this.keyLight.position.set(8, 14, 10);
    this.rimLight.color.setHex(0x06b6d4);
    this.rimLight.intensity = 1.2;

    this.camera.fov = 44;
    this.camera.updateProjectionMatrix();
    this.camera.position.set(0.4, 2.05, 6.2);
    this.camera.lookAt(0, 0.65, 0);

    this.setShowroomCar(car, colorHex);
  }

  public setCameraMode(mode: CameraMode) {
    this.cameraMode = mode;
  }

  public setPaused(paused: boolean) {
    this.paused = paused;
    if (paused) {
      soundEngine.pauseRaceAudio();
    } else if (this.viewMode === 'race' && !this.raceEnded) {
      soundEngine.startRaceAudio();
    }
  }

  public startRace(params: {
    car: CarSpec;
    colorHex: string;
    upgrades: CarUpgrades;
    mode: GameModeId;
    environment: EnvironmentId;
    careerLevelId?: number;
    cameraMode: CameraMode;
    previousBest: number;
  }) {
    this.currentCarSpec = params.car;
    this.currentCarColor = params.colorHex;
    this.currentUpgrades = params.upgrades;
    this.currentMode = params.mode;
    this.cameraMode = params.cameraMode;
    this.previousBest = params.previousBest;

    let env = params.environment;
    this.timeLimit = null;
    this.targetDistance = null;
    this.targetCoins = null;
    this.trafficDensity = 1.0;

    if (params.mode === 'timetrial') {
      this.timeLimit = 60;
      this.targetDistance = 2500;
      this.trafficDensity = 0.85;
    } else if (params.mode === 'traffic') {
      this.trafficDensity = 1.45;
    } else if (params.mode === 'career') {
      const lvl = CAREER_LEVELS.find((l) => l.id === (params.careerLevelId || 1)) || CAREER_LEVELS[0];
      this.currentCareerLevelId = lvl.id;
      env = lvl.environment;
      this.timeLimit = lvl.timeLimit;
      this.targetDistance = lvl.targetDistance;
      this.targetCoins = lvl.targetCoins;
      this.trafficDensity = lvl.trafficDensity;
    }
    this.currentEnv = env;

    const effective = getEffectiveCarStats(params.car, params.upgrades);
    this.maxSpeedMs = effective.topSpeed / 3.6;
    this.accelRate = 14 + (effective.acceleration / 100) * 18;
    this.handlingRate = 12 + (effective.handling / 100) * 12;

    this.viewMode = 'race';
    this.paused = false;
    this.raceEnded = false;

    this.showroomGroup.visible = false;
    for (const sl of this.studioLights) sl.visible = false;
    this.raceGroup.visible = true;

    this.rebuildRaceWorld(env);

    // Reset race counters
    this.playerX = LANE_CENTERS[2];
    this.playerVx = 0;
    this.speedMs = 22; // rolling start (~80 km/h)
    this.distanceM = 0;
    this.score = 0;
    this.coinsCollected = 0;
    this.nearMisses = 0;
    this.timeElapsed = 0;
    this.topSpeedReachedKmh = 80;
    this.nearMissFlash = 0;
    this.cameraShake = 0;
    this.spawnTimer = 0.4;
    this.coinSpawnTimer = 0.2;
    this.input = { left: false, right: false, accelerate: false, brake: false, handbrake: false };

    soundEngine.startRaceAudio();
  }

  private rebuildRaceWorld(env: EnvironmentId) {
    // Clean old race meshes
    for (let i = this.raceGroup.children.length - 1; i >= 0; i--) {
      const child = this.raceGroup.children[i];
      // Keep spark pool intact
      if (this.sparkPool.some((s) => s.mesh === child)) continue;
      this.raceGroup.remove(child);
      this.disposeGroup(child);
    }
    this.sceneryProps = [];
    this.trafficPool = [];
    this.coinPool = [];
    this.guardRails = [];
    this.finishBanner = null;

    // Configure Atmosphere & Lighting per Environment
    if (env === 'night_city') {
      this.scene.background = new THREE.Color(0x060a14);
      this.scene.fog = new THREE.FogExp2(0x060a14, 0.0085);
      this.hemiLight.color.setHex(0x38bdf8);
      this.hemiLight.groundColor.setHex(0x090d16);
      this.hemiLight.intensity = 0.75;
      this.keyLight.color.setHex(0xcbd5e1);
      this.keyLight.intensity = 1.45;
      this.keyLight.position.set(16, 28, 12);
      this.rimLight.color.setHex(0xf97316);
      this.rimLight.intensity = 0.9;
    } else if (env === 'desert_sunset') {
      this.scene.background = new THREE.Color(0x2a1822);
      this.scene.fog = new THREE.FogExp2(0x2a1822, 0.0078);
      this.hemiLight.color.setHex(0xfb923c);
      this.hemiLight.groundColor.setHex(0x451a03);
      this.hemiLight.intensity = 0.9;
      this.keyLight.color.setHex(0xfdba74);
      this.keyLight.intensity = 2.0;
      this.keyLight.position.set(-22, 18, -10);
      this.rimLight.color.setHex(0xf43f5e);
      this.rimLight.intensity = 0.7;
    } else {
      // alpine_day
      this.scene.background = new THREE.Color(0x6fa8dc);
      this.scene.fog = new THREE.FogExp2(0x6fa8dc, 0.0068);
      this.hemiLight.color.setHex(0xe0f2fe);
      this.hemiLight.groundColor.setHex(0x1e3a2f);
      this.hemiLight.intensity = 0.95;
      this.keyLight.color.setHex(0xfffbeb);
      this.keyLight.intensity = 2.1;
      this.keyLight.position.set(20, 32, 14);
      this.rimLight.color.setHex(0x93c5fd);
      this.rimLight.intensity = 0.65;
    }

    // Extended Ground Plane (no floating void!)
    const groundColor =
      env === 'night_city' ? 0x090d16 : env === 'desert_sunset' ? 0x5c331e : 0x264b36;
    const groundGeo = new THREE.PlaneGeometry(360, 360);
    groundGeo.rotateX(-Math.PI / 2);
    const groundMat = new THREE.MeshStandardMaterial({
      color: groundColor,
      roughness: 0.95,
      metalness: 0.0,
    });
    this.groundMesh = new THREE.Mesh(groundGeo, groundMat);
    this.groundMesh.position.set(0, -0.04, -100);
    this.groundMesh.receiveShadow = true;
    this.raceGroup.add(this.groundMesh);

    // Asphalt Road Surface (offset Y >= 0.02 above ground)
    if (this.roadTex) this.roadTex.dispose();
    this.roadTex = createRoadTexture(env, this.renderer.capabilities.getMaxAnisotropy());
    const roadGeo = new THREE.PlaneGeometry(ROAD_WIDTH, 340);
    roadGeo.rotateX(-Math.PI / 2);
    const roadMat = new THREE.MeshStandardMaterial({
      map: this.roadTex,
      roughness: env === 'night_city' ? 0.35 : 0.72,
      metalness: env === 'night_city' ? 0.18 : 0.05,
    });
    this.roadMesh = new THREE.Mesh(roadGeo, roadMat);
    this.roadMesh.position.set(0, 0, -100);
    this.roadMesh.receiveShadow = true;
    this.raceGroup.add(this.roadMesh);

    // Metallic Highway Guardrails
    const railGeo = new THREE.BoxGeometry(0.28, 0.72, 340);
    const railMat = new THREE.MeshStandardMaterial({
      color: env === 'night_city' ? 0x334155 : 0x94a3b8,
      metalness: 0.7,
      roughness: 0.35,
    });
    for (const side of [-1, 1]) {
      const rail = new THREE.Mesh(railGeo, railMat);
      rail.position.set(side * (ROAD_WIDTH / 2 + 0.35), 0.36, -100);
      this.raceGroup.add(rail);
      this.guardRails.push(rail);
    }

    // Build Roadside Scenery Props (18 pairs along Z)
    this.buildSceneryProps(env);

    // Build Player Car
    this.playerCar = buildPlayerCar(
      this.currentCarSpec.bodyStyle,
      this.currentCarColor,
      this.currentCarSpec.stripeColor,
      this.contactShadowTex
    );
    this.playerCar.group.position.set(LANE_CENTERS[2], 0, 0);
    this.raceGroup.add(this.playerCar.group);

    // Build Traffic & Barrier Pool
    const trafficPalette = [0xe2e8f0, 0x3b82f6, 0x10b981, 0xf97316, 0x64748b, 0xef4444, 0xfacc15];
    const kinds: TrafficKind[] = ['sedan', 'sedan', 'suv', 'van', 'truck'];
    for (let i = 0; i < 16; i++) {
      const isBarrier = i >= 13; // 3 construction barriers in pool
      if (isBarrier) {
        const bGroup = new THREE.Group();
        const block = new THREE.Mesh(
          new THREE.BoxGeometry(2.5, 0.95, 0.75),
          new THREE.MeshStandardMaterial({ map: this.barrierTex, roughness: 0.55 })
        );
        block.position.y = 0.48;
        block.castShadow = true;
        bGroup.add(block);

        const beacon = new THREE.Mesh(
          new THREE.BoxGeometry(0.26, 0.16, 0.26),
          new THREE.MeshStandardMaterial({
            color: 0xf97316,
            emissive: 0xf97316,
            emissiveIntensity: 2.0,
          })
        );
        beacon.position.set(0, 1.04, 0);
        bGroup.add(beacon);

        bGroup.visible = false;
        this.raceGroup.add(bGroup);
        this.trafficPool.push({
          active: false,
          group: bGroup,
          lane: 0,
          x: 0,
          z: -200,
          speedMs: 0,
          width: 2.4,
          length: 0.8,
          nearMissed: false,
          isBarrier: true,
        });
      } else {
        const kind = kinds[i % kinds.length];
        const color = trafficPalette[i % trafficPalette.length];
        const built = buildTrafficVehicle(kind, color, this.contactShadowTex);
        built.group.visible = false;
        this.raceGroup.add(built.group);
        this.trafficPool.push({
          active: false,
          group: built.group,
          lane: 0,
          x: 0,
          z: -200,
          speedMs: 18,
          width: built.width,
          length: built.length,
          nearMissed: false,
          isBarrier: false,
        });
      }
    }

    // Build Collectible Coin Pool
    const coinGeo = new THREE.CylinderGeometry(0.55, 0.55, 0.14, 20);
    coinGeo.rotateX(Math.PI / 2);
    const coinMat = new THREE.MeshStandardMaterial({
      color: 0xfacc15,
      emissive: 0xb45309,
      emissiveIntensity: 0.45,
      metalness: 0.85,
      roughness: 0.18,
    });
    for (let i = 0; i < 24; i++) {
      const coinMesh = new THREE.Mesh(coinGeo, coinMat);
      coinMesh.visible = false;
      coinMesh.castShadow = true;
      this.raceGroup.add(coinMesh);
      this.coinPool.push({
        active: false,
        mesh: coinMesh,
        x: 0,
        z: -200,
        phase: i * 0.4,
      });
    }
  }

  private buildSceneryProps(env: EnvironmentId) {
    const count = 16;
    const spacing = 17;

    for (let i = 0; i < count; i++) {
      const z = 25 - i * spacing;
      const row = new THREE.Group();

      // Streetlight / Overhead Gantry every 2nd row
      if (env === 'night_city' || i % 2 === 0) {
        const poleMat = new THREE.MeshStandardMaterial({ color: 0x334155, metalness: 0.7, roughness: 0.35 });
        const lampColor = env === 'night_city' ? 0x38bdf8 : env === 'desert_sunset' ? 0xfdba74 : 0xe2e8f0;
        const lampMat = new THREE.MeshBasicMaterial({ color: lampColor });

        for (const side of [-1, 1]) {
          const post = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.14, 6.2, 8), poleMat);
          post.position.set(side * (ROAD_WIDTH / 2 + 0.9), 3.1, 0);
          row.add(post);

          const arm = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.12, 0.14), poleMat);
          arm.position.set(side * (ROAD_WIDTH / 2 - 0.05), 6.1, 0);
          row.add(arm);

          const bulb = new THREE.Mesh(new THREE.BoxGeometry(0.65, 0.12, 0.24), lampMat);
          bulb.position.set(side * (ROAD_WIDTH / 2 - 0.85), 6.02, 0);
          row.add(bulb);
        }
      }

      // Flanking environment geometry
      for (const side of [-1, 1]) {
        const distOut = 12 + ((i * 7 + (side > 0 ? 3 : 0)) % 9);

        if (env === 'night_city') {
          const bh = 12 + ((i * 5 + (side > 0 ? 7 : 2)) % 22);
          const bw = 6 + (i % 4) * 1.5;
          const bMat = new THREE.MeshStandardMaterial({
            color: 0x0f172a,
            roughness: 0.45,
            metalness: 0.4,
          });
          const bldg = new THREE.Mesh(new THREE.BoxGeometry(bw, bh, 8), bMat);
          bldg.position.set(side * (distOut + bw / 2), bh / 2, 0);
          row.add(bldg);

          // Neon window accent strip
          const neonMat = new THREE.MeshBasicMaterial({
            color: (i + (side > 0 ? 1 : 0)) % 2 === 0 ? 0x06b6d4 : 0xf97316,
          });
          const strip = new THREE.Mesh(new THREE.BoxGeometry(0.22, bh * 0.78, 0.4), neonMat);
          strip.position.set(side * distOut - side * 0.05, bh * 0.5, 3.85);
          row.add(strip);
        } else if (env === 'desert_sunset') {
          const rockH = 6 + ((i * 3 + (side > 0 ? 4 : 1)) % 14);
          const rockW = 7 + (i % 3) * 3;
          const rockMat = new THREE.MeshStandardMaterial({
            color: i % 2 === 0 ? 0x9a3412 : 0x7c2d12,
            roughness: 0.92,
            metalness: 0.02,
          });
          const mesa = new THREE.Mesh(new THREE.CylinderGeometry(rockW * 0.65, rockW, rockH, 7), rockMat);
          mesa.position.set(side * (distOut + rockW * 0.6), rockH / 2 - 0.4, 0);
          row.add(mesa);

          // Desert cactus / scrub near shoulder
          const cactusMat = new THREE.MeshStandardMaterial({ color: 0x3f6212, roughness: 0.85 });
          const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.26, 2.8, 8), cactusMat);
          trunk.position.set(side * 10.2, 1.4, 2);
          row.add(trunk);
        } else {
          // alpine_day: Pine tree clusters + distant rocky peaks
          const treeScale = 0.85 + ((i * 3) % 5) * 0.14;
          const trunkMat = new THREE.MeshStandardMaterial({ color: 0x5c4033, roughness: 0.9 });
          const foliageMat = new THREE.MeshStandardMaterial({
            color: i % 2 === 0 ? 0x166534 : 0x14532d,
            roughness: 0.82,
          });

          const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.3, 1.8 * treeScale, 7), trunkMat);
          trunk.position.set(side * (distOut - 1.5), 0.9 * treeScale, 0);
          row.add(trunk);

          const cone1 = new THREE.Mesh(new THREE.ConeGeometry(1.7 * treeScale, 3.8 * treeScale, 8), foliageMat);
          cone1.position.set(side * (distOut - 1.5), 3.4 * treeScale, 0);
          row.add(cone1);

          const cone2 = new THREE.Mesh(new THREE.ConeGeometry(1.25 * treeScale, 2.8 * treeScale, 8), foliageMat);
          cone2.position.set(side * (distOut - 1.5), 5.0 * treeScale, 0);
          row.add(cone2);

          if (i % 3 === 0) {
            const mtnH = 22 + (i % 4) * 6;
            const mtn = new THREE.Mesh(
              new THREE.ConeGeometry(14, mtnH, 6),
              new THREE.MeshStandardMaterial({ color: 0x475569, roughness: 0.9 })
            );
            mtn.position.set(side * 34, mtnH / 2 - 1, 0);
            row.add(mtn);
          }
        }
      }

      row.position.z = z;
      this.raceGroup.add(row);
      this.sceneryProps.push({ group: row, z });
    }
  }

  private scheduleNextFrame() {
    if (this.disposed) return;
    const tick = () => {
      if (this.disposed) return;
      const now = performance.now();
      const dt = Math.min((now - this.lastTime) / 1000, 0.05);
      this.lastTime = now;

      this.update(dt, now);
      this.renderer.render(this.scene, this.camera);

      if (this.isSoftwareGl) {
        this.afterDraw(tick);
      } else {
        this.frameId = requestAnimationFrame(tick);
      }
    };

    if (this.isSoftwareGl) {
      this.afterDraw(tick);
    } else {
      this.frameId = requestAnimationFrame(tick);
    }
  }

  private afterDraw(cb: () => void) {
    const gl = this.renderer.getContext() as WebGL2RenderingContext;
    if (!gl || !gl.fenceSync) {
      this.frameId = window.setTimeout(cb, 80);
      return;
    }
    const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    gl.flush();
    const poll = () => {
      if (this.disposed) return;
      const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
      if (state === gl.UNSIGNALED) {
        this.frameId = window.setTimeout(poll, 5);
      } else {
        if (sync) gl.deleteSync(sync);
        this.frameId = window.setTimeout(cb, 80);
      }
    };
    this.frameId = window.setTimeout(poll, 5);
  }

  private update(dt: number, now: number) {
    if (this.viewMode === 'showroom') {
      if (!this.isDraggingShowroom) {
        this.showroomTargetYaw += dt * 0.32;
      }
      this.showroomCurrentYaw = THREE.MathUtils.damp(
        this.showroomCurrentYaw,
        this.showroomTargetYaw,
        6,
        dt
      );
      this.showroomTurntable.rotation.y = this.showroomCurrentYaw;
      return;
    }

    if (this.paused || this.raceEnded) {
      return;
    }

    this.timeElapsed += dt;

    // 1. Speed & Acceleration Physics
    const handbraking = this.input.handbrake;
    const braking = this.input.brake;
    const accelerating = this.input.accelerate;

    // Gentle auto-cruise minimum so mobile / new players stay moving forward smoothly
    const cruiseMin = 15;
    if (accelerating && !braking) {
      this.speedMs += this.accelRate * dt;
    } else if (braking) {
      this.speedMs -= 38 * dt;
    } else if (handbraking) {
      this.speedMs -= 22 * dt;
    } else {
      // Coasting deceleration toward cruise speed
      if (this.speedMs > cruiseMin) {
        this.speedMs = THREE.MathUtils.damp(this.speedMs, cruiseMin, 0.7, dt);
      } else {
        this.speedMs = THREE.MathUtils.damp(this.speedMs, cruiseMin, 2.5, dt);
      }
    }

    // Endless mode escalates max speed slightly over distance
    const endlessBonus = this.currentMode === 'endless' ? Math.min(18, this.distanceM / 350) : 0;
    const activeMax = this.maxSpeedMs + endlessBonus;
    this.speedMs = THREE.MathUtils.clamp(this.speedMs, 6, activeMax);

    const speedKmh = Math.round(this.speedMs * 3.6);
    if (speedKmh > this.topSpeedReachedKmh) {
      this.topSpeedReachedKmh = speedKmh;
    }

    // 2. Lateral Steering with Drift/Handbrake Response
    const steerDir = (this.input.right ? 1 : 0) - (this.input.left ? 1 : 0);
    const speedSteerFactor = THREE.MathUtils.clamp(this.speedMs / 24, 0.45, 1.15);
    const driftMultiplier = handbraking ? 1.38 : 1.0;
    const targetVx = steerDir * this.handlingRate * speedSteerFactor * driftMultiplier;
    this.playerVx = THREE.MathUtils.damp(this.playerVx, targetVx, handbraking ? 6 : 11, dt);
    this.playerX += this.playerVx * dt;

    // Clamp within guardrails with slight wall-scrape speed penalty
    if (this.playerX < -ROAD_HALF_BOUND) {
      this.playerX = -ROAD_HALF_BOUND;
      this.playerVx = 0;
      this.speedMs *= 0.985;
    } else if (this.playerX > ROAD_HALF_BOUND) {
      this.playerX = ROAD_HALF_BOUND;
      this.playerVx = 0;
      this.speedMs *= 0.985;
    }

    // Update Player Car Transform, Body Roll, Pitch & Wheel Spin
    if (this.playerCar) {
      this.playerCar.group.position.x = this.playerX;
      // Subtle steering yaw & suspension roll
      const targetYaw = -this.playerVx * 0.022;
      const targetRoll = this.playerVx * 0.012;
      const targetPitch = braking ? -0.022 : accelerating ? 0.014 : 0;

      this.playerCar.group.rotation.y = THREE.MathUtils.damp(
        this.playerCar.group.rotation.y,
        targetYaw,
        12,
        dt
      );
      this.playerCar.group.rotation.z = THREE.MathUtils.damp(
        this.playerCar.group.rotation.z,
        targetRoll,
        12,
        dt
      );
      this.playerCar.group.rotation.x = THREE.MathUtils.damp(
        this.playerCar.group.rotation.x,
        targetPitch,
        10,
        dt
      );

      // Brake light intensity
      this.playerCar.brakeLights.emissiveIntensity = braking || handbraking ? 3.8 : 1.3;

      // Wheel rotation
      const wheelAngular = (this.speedMs / 0.35) * dt;
      for (let i = 0; i < this.playerCar.wheels.length; i++) {
        const w = this.playerCar.wheels[i];
        w.rotation.x -= wheelAngular;
        if (i < 2) {
          w.rotation.y = THREE.MathUtils.damp(w.rotation.y, -steerDir * 0.25, 14, dt);
        }
      }
    }

    // 3. Distance, Score & Road Texture Scrolling
    const deltaDist = this.speedMs * dt;
    this.distanceM += deltaDist;
    this.score += deltaDist * (1 + (this.speedMs / this.maxSpeedMs) * 1.5);

    if (this.roadTex) {
      // Road plane is 340m long, repeat.y = 14 -> 1 repeat = 24.28m
      this.roadTex.offset.y += deltaDist / (340 / 14);
    }

    // Scroll roadside scenery
    const totalScenerySpan = 16 * 17;
    for (const prop of this.sceneryProps) {
      prop.z += deltaDist;
      if (prop.z > 32) {
        prop.z -= totalScenerySpan;
      }
      prop.group.position.z = prop.z;
    }

    // 4. Spawn & Update Traffic + Barriers
    this.spawnTimer -= dt;
    const difficultyScale =
      this.currentMode === 'endless' ? 1 + Math.min(0.85, this.distanceM / 3000) : 1;
    const spawnInterval = Math.max(0.45, (1.15 / this.trafficDensity) / difficultyScale);
    if (this.spawnTimer <= 0) {
      this.spawnTimer = spawnInterval * (0.75 + Math.random() * 0.5);
      this.spawnTrafficEntity();
    }

    for (const t of this.trafficPool) {
      if (!t.active) continue;
      // Relative movement toward player: player moves forward (+deltaDist), traffic moves forward at t.speedMs
      const relDz = (this.speedMs - t.speedMs) * dt;
      t.z += relDz;
      t.group.position.set(t.x, 0, t.z);

      // Spin traffic wheels if vehicle
      if (!t.isBarrier) {
        t.group.children.forEach((c) => {
          if (c instanceof THREE.Group) {
            c.rotation.x -= (t.speedMs / 0.35) * dt;
          }
        });
      }

      // Collision Check (Player box: width ~1.65, length ~4.1 at z=0)
      const dx = Math.abs(this.playerX - t.x);
      const dz = Math.abs(t.z);
      const hitW = (1.58 + t.width) * 0.44;
      const hitL = (4.05 + t.length) * 0.45;

      if (dx < hitW && dz < hitL) {
        this.triggerCrash();
        return;
      }

      // Near Miss Check
      if (!t.nearMissed && !t.isBarrier && dz < hitL + 0.8 && dx >= hitW && dx < hitW + 1.35 && speedKmh > 95) {
        t.nearMissed = true;
        this.nearMisses += 1;
        const pts = this.currentMode === 'traffic' ? 200 : 100;
        this.score += pts;
        if (this.currentMode === 'traffic') {
          this.coinsCollected += 2;
        }
        this.nearMissFlash = now;
        soundEngine.playNearMiss();
      }

      if (t.z > 24 || t.z < -290) {
        t.active = false;
        t.group.visible = false;
      }
    }

    // 5. Spawn & Collect Coins
    this.coinSpawnTimer -= dt;
    if (this.coinSpawnTimer <= 0) {
      const coinInterval = this.currentMode === 'traffic' ? 0.95 : 1.5;
      this.coinSpawnTimer = coinInterval * (0.8 + Math.random() * 0.4);
      this.spawnCoinLine();
    }

    for (const c of this.coinPool) {
      if (!c.active) continue;
      c.z += deltaDist;
      c.phase += dt * 4.5;
      c.mesh.position.set(c.x, 0.72 + Math.sin(c.phase) * 0.14, c.z);
      c.mesh.rotation.y += dt * 3.8;

      // Pickup check (generous magnetic radius)
      const dx = Math.abs(this.playerX - c.x);
      const dz = Math.abs(c.z);
      if (dx < 1.45 && dz < 2.2) {
        c.active = false;
        c.mesh.visible = false;
        this.coinsCollected += 1;
        this.score += 50;
        soundEngine.playCoin();
        this.emitSparks(c.x, 0.8, 0, 8);
      } else if (c.z > 18) {
        c.active = false;
        c.mesh.visible = false;
      }
    }

    // Update Spark Particles
    for (const s of this.sparkPool) {
      if (!s.active) continue;
      s.life -= dt * 2.2;
      if (s.life <= 0) {
        s.active = false;
        s.mesh.visible = false;
      } else {
        s.mesh.position.x += s.vx * dt;
        s.mesh.position.y += s.vy * dt;
        s.mesh.position.z += s.vz * dt;
        s.vy -= 9.8 * dt;
        s.mesh.scale.setScalar(s.life);
      }
    }

    // 6. Camera Choreography & Dynamic Speed FOV
    this.updateCamera(dt, now);

    // 7. Audio Engine RPM
    const speedRatio = THREE.MathUtils.clamp(this.speedMs / this.maxSpeedMs, 0, 1);
    const gear = Math.min(6, Math.max(1, Math.floor(speedRatio * 5.99) + 1));
    const gearSpan = 1 / 6;
    const rpmRatio = THREE.MathUtils.clamp(((speedRatio % gearSpan) / gearSpan) * 0.7 + speedRatio * 0.3, 0.15, 1);
    soundEngine.updateEngine(speedRatio, rpmRatio, handbraking && Math.abs(steerDir) > 0);

    // 8. Check Time Trial / Career Win & Timeout Conditions
    if (this.targetDistance !== null && this.distanceM >= this.targetDistance) {
      const coinsOk = this.targetCoins === null || this.coinsCollected >= this.targetCoins;
      if (coinsOk) {
        this.finishRace(true, 'completed');
        return;
      }
    }

    if (this.timeLimit !== null && this.timeElapsed >= this.timeLimit) {
      this.finishRace(false, 'timeout');
      return;
    }

    // 9. Emit HUD Telemetry (~20 Hz to keep React ultra-fast)
    if (now - this.lastTelemetryEmit > 48) {
      this.lastTelemetryEmit = now;
      this.callbacks.onTelemetry({
        speedKmh,
        maxSpeedKmh: Math.round(activeMax * 3.6),
        rpmRatio,
        gear,
        distance: Math.floor(this.distanceM),
        score: Math.floor(this.score),
        coinsCollected: this.coinsCollected,
        nearMisses: this.nearMisses,
        timeElapsed: this.timeElapsed,
        timeRemaining: this.timeLimit !== null ? Math.max(0, this.timeLimit - this.timeElapsed) : null,
        targetDistance: this.targetDistance,
        targetCoins: this.targetCoins,
        nitroCharge: Math.round(speedRatio * 100),
        isBraking: braking,
        isDrifting: handbraking,
        nearMissFlash: this.nearMissFlash,
      });
    }
  }

  private spawnTrafficEntity() {
    // Prevent blocking all 4 lanes around the same Z window (-175 to -205)
    const occupiedLanes = new Set<number>();
    for (const t of this.trafficPool) {
      if (t.active && t.z < -145 && t.z > -225) {
        occupiedLanes.add(t.lane);
      }
    }
    if (occupiedLanes.size >= 3) return; // Always leave at least 1 clear lane!

    const availableLanes = [0, 1, 2, 3].filter((l) => !occupiedLanes.has(l));
    if (availableLanes.length === 0) return;
    const lane = availableLanes[Math.floor(Math.random() * availableLanes.length)];

    const allowBarriers = this.currentMode === 'traffic' || (this.currentMode === 'career' && this.currentCareerLevelId >= 3);
    const wantBarrier = allowBarriers && Math.random() < 0.22;

    const candidate = this.trafficPool.find(
      (t) => !t.active && (wantBarrier ? t.isBarrier : !t.isBarrier)
    ) || this.trafficPool.find((t) => !t.active);

    if (!candidate) return;

    candidate.active = true;
    candidate.lane = lane;
    candidate.x = LANE_CENTERS[lane];
    candidate.z = -195 - Math.random() * 25;
    candidate.nearMissed = false;
    candidate.speedMs = candidate.isBarrier ? 0 : 12 + Math.random() * 14;
    candidate.group.position.set(candidate.x, 0, candidate.z);
    candidate.group.visible = true;
  }

  private spawnCoinLine() {
    const lane = Math.floor(Math.random() * 4);
    const count = 3 + Math.floor(Math.random() * 3);
    const startZ = -175;

    // Avoid spawning inside an active barrier/traffic around -175
    const blocked = this.trafficPool.some(
      (t) => t.active && t.lane === lane && Math.abs(t.z - startZ) < 16
    );
    if (blocked) return;

    let spawned = 0;
    for (const c of this.coinPool) {
      if (!c.active) {
        c.active = true;
        c.x = LANE_CENTERS[lane];
        c.z = startZ - spawned * 4.5;
        c.mesh.position.set(c.x, 0.72, c.z);
        c.mesh.visible = true;
        spawned++;
        if (spawned >= count) break;
      }
    }
  }

  private emitSparks(x: number, y: number, z: number, count: number) {
    let emitted = 0;
    for (const s of this.sparkPool) {
      if (!s.active) {
        s.active = true;
        s.life = 1;
        s.mesh.position.set(x, y, z);
        s.vx = (Math.random() - 0.5) * 6;
        s.vy = 2 + Math.random() * 4;
        s.vz = (Math.random() - 0.5) * 4;
        s.mesh.scale.setScalar(1);
        s.mesh.visible = true;
        emitted++;
        if (emitted >= count) break;
      }
    }
  }

  private updateCamera(dt: number, now: number) {
    const speedRatio = THREE.MathUtils.clamp(this.speedMs / this.maxSpeedMs, 0, 1);
    const targetFov = this.cameraMode === 'hood' ? 68 + speedRatio * 14 : 58 + speedRatio * 15;
    this.camera.fov = THREE.MathUtils.damp(this.camera.fov, targetFov, 6, dt);
    this.camera.updateProjectionMatrix();

    if (this.cameraShake > 0) {
      this.cameraShake = Math.max(0, this.cameraShake - dt * 3);
    }
    const shakeX = this.cameraShake > 0 ? Math.sin(now * 0.08) * this.cameraShake * 0.45 : 0;
    const shakeY = this.cameraShake > 0 ? Math.cos(now * 0.11) * this.cameraShake * 0.35 : 0;

    if (this.cameraMode === 'hood') {
      _v1.set(this.playerX + shakeX, 1.34 + shakeY, -0.45);
      _v2.set(this.playerX * 0.96, 1.05, -24);
    } else if (this.cameraMode === 'far') {
      _v1.set(this.playerX * 0.72 + shakeX, 4.6 + shakeY, 9.8);
      _v2.set(this.playerX * 0.85, 0.8, -16);
    } else {
      // Chase cam
      _v1.set(this.playerX * 0.78 + shakeX, 2.85 + shakeY, 6.9 + speedRatio * 0.75);
      _v2.set(this.playerX * 0.9, 0.95, -14);
    }

    this.camera.position.x = THREE.MathUtils.damp(this.camera.position.x, _v1.x, 10, dt);
    this.camera.position.y = THREE.MathUtils.damp(this.camera.position.y, _v1.y, 10, dt);
    this.camera.position.z = THREE.MathUtils.damp(this.camera.position.z, _v1.z, 10, dt);
    this.camera.lookAt(_v2);
  }

  private triggerCrash() {
    this.cameraShake = 1.0;
    soundEngine.playCrash();
    this.emitSparks(this.playerX, 0.7, -1.2, 18);
    this.finishRace(false, 'crashed');
  }

  private finishRace(victory: boolean, reason: 'crashed' | 'completed' | 'timeout') {
    this.raceEnded = true;
    soundEngine.pauseRaceAudio();
    if (victory) {
      soundEngine.playVictory();
    }

    const finalScore = Math.floor(this.score) + (victory ? 500 : 0);
    let bonusCoins = 0;
    if (victory && this.currentMode === 'career') {
      const lvl = CAREER_LEVELS.find((l) => l.id === this.currentCareerLevelId);
      bonusCoins = lvl ? lvl.rewardCoins : 100;
    } else if (victory && this.currentMode === 'timetrial') {
      bonusCoins = 120;
    }

    const isNewRecord = finalScore > this.previousBest;

    this.callbacks.onRaceFinish({
      mode: this.currentMode,
      careerLevelId: this.currentMode === 'career' ? this.currentCareerLevelId : undefined,
      victory,
      reason,
      score: finalScore,
      distance: Math.floor(this.distanceM),
      coinsCollected: this.coinsCollected,
      bonusCoins,
      nearMisses: this.nearMisses,
      topSpeedReached: this.topSpeedReachedKmh,
      isNewRecord,
      previousBest: this.previousBest,
      carName: this.currentCarSpec.name,
    });
  }

  private disposeGroup(obj: THREE.Object3D) {
    obj.traverse((child) => {
      if (child instanceof THREE.Mesh) {
        child.geometry.dispose();
        if (Array.isArray(child.material)) {
          child.material.forEach((m) => m.dispose());
        } else if (child.material) {
          child.material.dispose();
        }
      }
    });
  }

  public dispose() {
    this.disposed = true;
    cancelAnimationFrame(this.frameId);
    clearTimeout(this.frameId);
    soundEngine.pauseRaceAudio();

    window.removeEventListener('resize', this.onResize);
    window.removeEventListener('pointermove', this.onPointerMove);
    window.removeEventListener('pointerup', this.onPointerUp);
    const canvas = this.renderer.domElement;
    canvas.removeEventListener('pointerdown', this.onPointerDown);
    canvas.removeEventListener('webglcontextlost', this.handleContextLost);
    canvas.removeEventListener('webglcontextrestored', this.handleContextRestored);

    this.disposeGroup(this.scene);
    this.envTexture.dispose();
    this.contactShadowTex.dispose();
    this.barrierTex.dispose();
    if (this.roadTex) this.roadTex.dispose();
    this.renderer.dispose();
    if (canvas.parentElement === this.container) {
      this.container.removeChild(canvas);
    }
  }
}
