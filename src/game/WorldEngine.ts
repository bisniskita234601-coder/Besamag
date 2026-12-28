import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import {
  CharacterCustomization,
  GameLevelMeta,
  MultiplayerPlayerState,
} from '../../shared/types';
import { animateAvatarRig, AvatarRig, buildAvatarRig } from './AvatarBuilder';
import {
  createBadgeSprite,
  createContactShadowTexture,
  createGroundTexture,
  createSkyGradientTexture,
} from './ProceduralTextures';

export interface WorldCallbacks {
  onShardCollect: (totalCollected: number) => void;
  onNearKioskChange: (kioskIndex: number | null) => void;
  onNearPortalChange: (near: boolean, unlocked: boolean) => void;
  onMoveEmit: (state: {
    x: number;
    y: number;
    z: number;
    rotY: number;
    moving: boolean;
    jumping: boolean;
  }) => void;
}

interface KioskEntity {
  index: number;
  position: THREE.Vector3;
  group: THREE.Group;
  crystal: THREE.Mesh;
  ring: THREE.Mesh;
  badge: THREE.Sprite;
  solved: boolean;
}

interface ShardEntity {
  mesh: THREE.Mesh;
  baseY: number;
  collected: boolean;
  phase: number;
}

interface RemotePlayerEntity {
  state: MultiplayerPlayerState;
  rig: AvatarRig;
  targetPos: THREE.Vector3;
  targetRotY: number;
  emoteSprite: THREE.Sprite | null;
  emoteExpiresAt: number;
}

const _tmpVec = new THREE.Vector3();
const _desiredCamPos = new THREE.Vector3();
const _lookTarget = new THREE.Vector3();

export function detectSoftwareWebGL(): boolean {
  try {
    const probeCanvas = document.createElement('canvas');
    const gl = probeCanvas.getContext('webgl2') || probeCanvas.getContext('webgl');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param) || '');
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return true;
  }
}

export class WorldEngine {
  private container: HTMLElement;
  private level: GameLevelMeta;
  private callbacks: WorldCallbacks;
  private isSoftwareGl: boolean;
  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private clock = new THREE.Clock();
  private frameId = 0;
  private disposed = false;

  private playerRig: AvatarRig;
  private playerPos = new THREE.Vector3(0, 0, 12);
  private playerVelY = 0;
  private playerRotY = Math.PI;
  private isGrounded = true;
  private isMoving = false;
  private animTime = 0;

  private camYaw = 0;
  private camPitch = 0.28;
  private camDist = 11.5;
  private cameraPointerId: number | null = null;
  private lastPointerX = 0;
  private lastPointerY = 0;

  private keys = new Set<string>();
  private touchMove = { x: 0, z: 0 };
  private gameSpeed = 1.0;
  private inputLocked = false;

  private kiosks: KioskEntity[] = [];
  private shards: ShardEntity[] = [];
  private collectedShards = 0;
  private solvedKiosks = new Set<number>();
  private portalGroup!: THREE.Group;
  private portalRing!: THREE.Mesh;
  private portalCore!: THREE.Mesh;
  private portalUnlocked = false;
  private portalPos = new THREE.Vector3(0, 0, -14);

  private decorativeSpinners: Array<{ obj: THREE.Object3D; axis: 'x' | 'y' | 'z'; speed: number }> = [];
  private packetOrbs: Array<{ mesh: THREE.Mesh; start: THREE.Vector3; end: THREE.Vector3; speed: number; t: number }> = [];
  private remotePlayers = new Map<string, RemotePlayerEntity>();

  private lastEmitTime = 0;
  private nearKioskIndex: number | null = null;
  private nearPortal = false;
  private worldRadius = 22.5;
  private shadowTex: THREE.CanvasTexture;

  constructor(
    container: HTMLElement,
    level: GameLevelMeta,
    selfProfile: { displayName: string; kelas: string; customization: CharacterCustomization },
    callbacks: WorldCallbacks
  ) {
    this.container = container;
    this.level = level;
    this.callbacks = callbacks;
    this.isSoftwareGl = detectSoftwareWebGL();
    this.shadowTex = createContactShadowTexture();

    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl,
      powerPreference: 'high-performance',
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.08;
    this.renderer.setPixelRatio(this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
    this.renderer.shadowMap.enabled = !this.isSoftwareGl;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    const width = Math.max(container.clientWidth, 320);
    const height = Math.max(container.clientHeight, 240);
    this.renderer.setSize(width, height);
    this.renderer.domElement.style.touchAction = 'none';
    container.innerHTML = '';
    container.appendChild(this.renderer.domElement);

    this.scene = new THREE.Scene();
    this.scene.fog = new THREE.Fog(new THREE.Color(level.fogHex), 28, 92);

    // Environment reflection via RoomEnvironment on all devices
    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    pmrem.dispose();

    // Sky dome gradient
    const skyTex = createSkyGradientTexture(level.skyTopHex, level.skyHorizonHex);
    const skyDome = new THREE.Mesh(
      new THREE.SphereGeometry(120, 24, 16),
      new THREE.MeshBasicMaterial({ map: skyTex, side: THREE.BackSide, fog: false })
    );
    this.scene.add(skyDome);

    this.camera = new THREE.PerspectiveCamera(56, width / height, 0.2, 220);
    this.camera.position.set(0, 7, 22);

    this.setupLighting();
    this.buildArena();
    this.buildKiosks();
    this.buildShards();
    this.buildPortal();

    // Local Player Avatar
    this.playerRig = buildAvatarRig(
      selfProfile.customization,
      selfProfile.displayName,
      selfProfile.kelas
    );
    this.playerRig.root.position.copy(this.playerPos);
    this.playerRig.root.rotation.y = this.playerRotY;
    this.scene.add(this.playerRig.root);

    if (!this.isSoftwareGl) {
      this.renderer.compile(this.scene, this.camera);
    }

    this.attachEvents();
    this.tick();
  }

  private setupLighting() {
    // Cool sky / warm ground hemisphere fill
    const hemi = new THREE.HemisphereLight('#DBEAFE', '#94A3B8', 0.95);
    this.scene.add(hemi);

    // Warm directional key sun
    const keyLight = new THREE.DirectionalLight('#FFF6E5', 1.65);
    keyLight.position.set(18, 28, 16);
    keyLight.castShadow = !this.isSoftwareGl;
    keyLight.shadow.mapSize.width = 2048;
    keyLight.shadow.mapSize.height = 2048;
    keyLight.shadow.camera.near = 4;
    keyLight.shadow.camera.far = 70;
    const d = 26;
    keyLight.shadow.camera.left = -d;
    keyLight.shadow.camera.right = d;
    keyLight.shadow.camera.top = d;
    keyLight.shadow.camera.bottom = -d;
    keyLight.shadow.bias = -0.0005;
    keyLight.shadow.normalBias = 0.02;
    this.scene.add(keyLight);

    // Crisp cool rim backlight
    const rimLight = new THREE.DirectionalLight('#BAE6FD', 0.72);
    rimLight.position.set(-16, 12, -20);
    this.scene.add(rimLight);
  }

  private buildArena() {
    const maxAniso = this.renderer.capabilities.getMaxAnisotropy();
    const groundTex = createGroundTexture(this.level.theme, maxAniso);

    // Main circular floating campus island (primary silhouette)
    const deckGeo = new THREE.CylinderGeometry(24, 21.5, 2.2, 48);
    const deckMat = new THREE.MeshStandardMaterial({
      map: groundTex,
      roughness: 0.76,
      metalness: 0.05,
    });
    const deck = new THREE.Mesh(deckGeo, deckMat);
    deck.position.y = -1.1;
    deck.receiveShadow = true;
    this.scene.add(deck);

    // Sculpted rocky underside cliff strata
    const cliffMat = new THREE.MeshStandardMaterial({
      color: this.level.theme === 'hardware' ? '#334155' : '#94A3B8',
      roughness: 0.88,
      metalness: 0.02,
    });
    const underCone = new THREE.Mesh(new THREE.CylinderGeometry(21.4, 8.5, 11, 20), cliffMat);
    underCone.position.y = -7.6;
    this.scene.add(underCone);

    // Accent perimeter rim ring
    const rimMat = new THREE.MeshStandardMaterial({
      color: this.level.accentHex,
      roughness: 0.28,
      metalness: 0.55,
    });
    const rim = new THREE.Mesh(new THREE.TorusGeometry(23.8, 0.22, 10, 64), rimMat);
    rim.rotation.x = Math.PI / 2;
    rim.position.y = -0.02;
    this.scene.add(rim);

    // Central plaza medallion (offset y=0.02 with polygonOffset to avoid z-fighting)
    const centerDisc = new THREE.Mesh(
      new THREE.CylinderGeometry(4.2, 4.4, 0.08, 36),
      new THREE.MeshStandardMaterial({
        color: '#FFFFFF',
        roughness: 0.5,
        metalness: 0.1,
        polygonOffset: true,
        polygonOffsetFactor: -1,
        polygonOffsetUnits: -1,
      })
    );
    centerDisc.position.y = 0.02;
    centerDisc.receiveShadow = true;
    this.scene.add(centerDisc);

    const centerRing = new THREE.Mesh(
      new THREE.TorusGeometry(3.6, 0.1, 8, 48),
      new THREE.MeshStandardMaterial({
        color: this.level.accentHex,
        emissive: this.level.accentHex,
        emissiveIntensity: 0.25,
        roughness: 0.22,
        metalness: 0.5,
      })
    );
    centerRing.rotation.x = Math.PI / 2;
    centerRing.position.y = 0.07;
    this.scene.add(centerRing);

    // Pathway tiles leading from spawn to center and portal
    const pathMat = new THREE.MeshStandardMaterial({
      color: this.level.theme === 'hardware' ? '#F59E0B' : '#FFFFFF',
      roughness: 0.65,
      metalness: 0.1,
    });
    for (let z = -12; z <= 12; z += 3.2) {
      if (Math.abs(z) < 3.6) continue;
      const slab = new THREE.Mesh(new THREE.BoxGeometry(2.8, 0.06, 1.8), pathMat);
      slab.position.set(0, 0.02, z);
      slab.receiveShadow = true;
      this.scene.add(slab);
    }

    // Natural outdoor perimeter: sculpted pine trees (composite 4-part) & low rocks
    const trunkMat = new THREE.MeshStandardMaterial({ color: '#785A40', roughness: 0.9 });
    const leafMats = [
      new THREE.MeshStandardMaterial({ color: '#2E7D5B', roughness: 0.78 }),
      new THREE.MeshStandardMaterial({ color: '#3B946B', roughness: 0.8 }),
      new THREE.MeshStandardMaterial({ color: '#1F6A4A', roughness: 0.75 }),
    ];

    const treeCount = 14;
    for (let i = 0; i < treeCount; i++) {
      const angle = (i / treeCount) * Math.PI * 2;
      // Leave clear gap behind portal and spawn
      if (Math.abs(Math.sin(angle)) > 0.92 && Math.cos(angle) > 0) continue;
      const r = 20.2 + (i % 2) * 1.4;
      const tx = Math.cos(angle) * r;
      const tz = Math.sin(angle) * r;
      if (Math.abs(tx) < 4.5 && (tz < -11 || tz > 10)) continue;

      const tree = new THREE.Group();
      tree.position.set(tx, 0, tz);
      const scaleVar = 0.88 + (i % 3) * 0.16;
      tree.scale.setScalar(scaleVar);

      const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.28, 1.2, 8), trunkMat);
      trunk.position.y = 0.6;
      trunk.castShadow = true;
      tree.add(trunk);

      const leafMat = leafMats[i % leafMats.length];
      const tier1 = new THREE.Mesh(new THREE.ConeGeometry(1.15, 1.8, 8), leafMat);
      tier1.position.y = 1.8;
      tier1.castShadow = true;
      const tier2 = new THREE.Mesh(new THREE.ConeGeometry(0.88, 1.5, 8), leafMat);
      tier2.position.y = 2.85;
      tier2.castShadow = true;
      const tier3 = new THREE.Mesh(new THREE.ConeGeometry(0.58, 1.2, 8), leafMat);
      tier3.position.y = 3.7;
      tier3.castShadow = true;
      tree.add(tier1, tier2, tier3);
      this.scene.add(tree);
    }

    // Level-specific landmark hero props (multi-part composite architecture!)
    this.buildThemeLandmarks();

    // Distant floating companion islands + clouds
    this.buildCloudsAndIslands();
  }

  private buildThemeLandmarks() {
    if (this.level.theme === 'hardware') {
      // Composite CPU Tower monolith on the north-west deck
      const tower = new THREE.Group();
      tower.position.set(-14, 0, -10);
      const chassis = new THREE.Mesh(
        new THREE.BoxGeometry(3.6, 5.4, 2.4),
        new THREE.MeshStandardMaterial({ color: '#F8FAFC', roughness: 0.35, metalness: 0.25 })
      );
      chassis.position.y = 2.7;
      chassis.castShadow = true;
      tower.add(chassis);

      const glassSide = new THREE.Mesh(
        new THREE.BoxGeometry(0.12, 4.4, 1.8),
        new THREE.MeshStandardMaterial({ color: '#0EA5E9', roughness: 0.1, metalness: 0.4, transparent: true, opacity: 0.55 })
      );
      glassSide.position.set(1.82, 2.7, 0);
      tower.add(glassSide);

      // Spinning cooling fan
      const fanHub = new THREE.Group();
      fanHub.position.set(0, 3.3, 1.26);
      const hubCore = new THREE.Mesh(
        new THREE.CylinderGeometry(0.32, 0.32, 0.15, 16),
        new THREE.MeshStandardMaterial({ color: '#F59E0B', roughness: 0.25, metalness: 0.6 })
      );
      hubCore.rotation.x = Math.PI / 2;
      fanHub.add(hubCore);
      for (let b = 0; b < 5; b++) {
        const blade = new THREE.Mesh(
          new THREE.BoxGeometry(0.18, 0.85, 0.06),
          new THREE.MeshStandardMaterial({ color: '#38BDF8', roughness: 0.2 })
        );
        const a = (b / 5) * Math.PI * 2;
        blade.position.set(Math.cos(a) * 0.52, Math.sin(a) * 0.52, 0);
        blade.rotation.z = a + 0.4;
        fanHub.add(blade);
      }
      tower.add(fanHub);
      this.decorativeSpinners.push({ obj: fanHub, axis: 'z', speed: 4.5 });
      this.scene.add(tower);

      // RAM monolith rack on east side
      for (let r = 0; r < 4; r++) {
        const stick = new THREE.Mesh(
          new THREE.BoxGeometry(0.35, 3.8, 1.6),
          new THREE.MeshStandardMaterial({
            color: r % 2 === 0 ? '#0284C7' : '#F59E0B',
            roughness: 0.32,
            metalness: 0.55,
          })
        );
        stick.position.set(13.5 + r * 0.65, 1.9, -9);
        stick.castShadow = true;
        this.scene.add(stick);
      }
    } else if (this.level.theme === 'network') {
      // Twin glass relay towers with traveling data packets
      const positions = [new THREE.Vector3(-12, 0, -8), new THREE.Vector3(12, 0, -8), new THREE.Vector3(0, 0, 0)];
      positions.forEach((pos, idx) => {
        const relay = new THREE.Group();
        relay.position.copy(pos);
        if (idx === 2) relay.position.set(0, 0, -6);
        const base = new THREE.Mesh(
          new THREE.CylinderGeometry(1.1, 1.4, 0.6, 8),
          new THREE.MeshStandardMaterial({ color: '#334155', roughness: 0.45, metalness: 0.5 })
        );
        base.position.y = 0.3;
        relay.add(base);
        const spire = new THREE.Mesh(
          new THREE.CylinderGeometry(0.45, 0.72, idx === 2 ? 6.5 : 5.2, 8),
          new THREE.MeshStandardMaterial({
            color: '#0EA5E9',
            roughness: 0.15,
            metalness: 0.4,
            transparent: true,
            opacity: 0.78,
          })
        );
        spire.position.y = idx === 2 ? 3.5 : 2.9;
        spire.castShadow = true;
        relay.add(spire);
        const dish = new THREE.Mesh(
          new THREE.TorusGeometry(0.95, 0.08, 8, 24),
          new THREE.MeshStandardMaterial({ color: '#F59E0B', emissive: '#F59E0B', emissiveIntensity: 0.35 })
        );
        dish.position.y = idx === 2 ? 6.8 : 5.6;
        relay.add(dish);
        this.decorativeSpinners.push({ obj: dish, axis: 'y', speed: 1.8 });
        this.scene.add(relay);
      });

      // Packet orbs flying between towers
      const pairs: Array<[THREE.Vector3, THREE.Vector3]> = [
        [new THREE.Vector3(-12, 5.2, -8), new THREE.Vector3(0, 6.2, -6)],
        [new THREE.Vector3(0, 6.2, -6), new THREE.Vector3(12, 5.2, -8)],
        [new THREE.Vector3(12, 4.6, -8), new THREE.Vector3(-12, 4.6, -8)],
      ];
      pairs.forEach(([start, end], i) => {
        const orb = new THREE.Mesh(
          new THREE.SphereGeometry(0.28, 12, 12),
          new THREE.MeshStandardMaterial({
            color: '#14B8A6',
            emissive: '#2DD4BF',
            emissiveIntensity: 0.9,
          })
        );
        this.scene.add(orb);
        this.packetOrbs.push({ mesh: orb, start, end, speed: 0.45 + i * 0.1, t: i * 0.3 });
      });
    } else if (this.level.theme === 'algorithm') {
      // Glowing IF / ELSE loop archways
      const archMat = new THREE.MeshStandardMaterial({
        color: '#4F46E5',
        roughness: 0.28,
        metalness: 0.48,
      });
      const arch = new THREE.Mesh(new THREE.TorusGeometry(4.8, 0.32, 10, 32, Math.PI), archMat);
      arch.position.set(0, 0, -2.5);
      arch.castShadow = true;
      this.scene.add(arch);

      const arch2 = new THREE.Mesh(
        new THREE.TorusGeometry(3.4, 0.22, 10, 28, Math.PI),
        new THREE.MeshStandardMaterial({ color: '#06B6D4', roughness: 0.25, metalness: 0.5 })
      );
      arch2.position.set(0, 0, 5.5);
      this.scene.add(arch2);
    } else if (this.level.theme === 'data') {
      // 3D Bar Chart Monolith Sculpture
      const heights = [2.2, 3.6, 5.2, 4.1, 6.2];
      const colors = ['#059669', '#10B981', '#0284C7', '#F59E0B', '#047857'];
      heights.forEach((h, i) => {
        const bar = new THREE.Mesh(
          new THREE.BoxGeometry(1.15, h, 1.15),
          new THREE.MeshStandardMaterial({ color: colors[i], roughness: 0.3, metalness: 0.28 })
        );
        bar.position.set(-14.5 + i * 1.45, h / 2, -10.5);
        bar.castShadow = true;
        this.scene.add(bar);
      });
    } else {
      // Kampus Logika: Sleek modern pavilion columns & floating binary octahedron monument
      const colMat = new THREE.MeshStandardMaterial({ color: '#FFFFFF', roughness: 0.42, metalness: 0.1 });
      for (const x of [-12, 12]) {
        for (const z of [-10, -4]) {
          const pillar = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.55, 4.4, 12), colMat);
          pillar.position.set(x, 2.2, z);
          pillar.castShadow = true;
          this.scene.add(pillar);
        }
        const beam = new THREE.Mesh(
          new THREE.BoxGeometry(1.8, 0.45, 8.2),
          new THREE.MeshStandardMaterial({ color: '#0284C7', roughness: 0.3, metalness: 0.35 })
        );
        beam.position.set(x, 4.5, -7);
        beam.castShadow = true;
        this.scene.add(beam);
      }

      const heroCrystal = new THREE.Mesh(
        new THREE.OctahedronGeometry(1.15, 0),
        new THREE.MeshStandardMaterial({
          color: '#0284C7',
          emissive: '#38BDF8',
          emissiveIntensity: 0.45,
          roughness: 0.15,
          metalness: 0.65,
        })
      );
      heroCrystal.position.set(0, 4.4, 0);
      this.scene.add(heroCrystal);
      this.decorativeSpinners.push({ obj: heroCrystal, axis: 'y', speed: 1.1 });
    }
  }

  private buildCloudsAndIslands() {
    const cloudMat = new THREE.MeshStandardMaterial({ color: '#FFFFFF', roughness: 0.92, metalness: 0 });
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2;
      const dist = 38 + (i % 3) * 14;
      const cloud = new THREE.Group();
      cloud.position.set(Math.cos(a) * dist, -6 + (i % 4) * 5.5, Math.sin(a) * dist);
      for (let p = 0; p < 3; p++) {
        const puff = new THREE.Mesh(new THREE.SphereGeometry(2.8 - p * 0.5, 10, 8), cloudMat);
        puff.position.set((p - 1) * 2.4, p === 1 ? 0.8 : 0, 0);
        puff.scale.y = 0.55;
        cloud.add(puff);
      }
      this.scene.add(cloud);
    }

    // Companion floating mini-islands in distance
    for (let i = 0; i < 4; i++) {
      const a = i * (Math.PI / 2) + 0.7;
      const isle = new THREE.Group();
      isle.position.set(Math.cos(a) * 44, -2 + (i % 2) * 3, Math.sin(a) * 44);
      const top = new THREE.Mesh(
        new THREE.CylinderGeometry(5.5, 4.2, 1.4, 16),
        new THREE.MeshStandardMaterial({ color: '#86EFAC', roughness: 0.82 })
      );
      const rock = new THREE.Mesh(
        new THREE.ConeGeometry(4.2, 5.2, 10),
        new THREE.MeshStandardMaterial({ color: '#94A3B8', roughness: 0.9 })
      );
      rock.rotation.x = Math.PI;
      rock.position.y = -3.2;
      isle.add(top, rock);
      this.scene.add(isle);
    }
  }

  private buildKiosks() {
    const kioskSpots = [
      new THREE.Vector3(-8.5, 0, 4.5),
      new THREE.Vector3(8.5, 0, 4.5),
      new THREE.Vector3(-9.5, 0, -4.5),
      new THREE.Vector3(9.5, 0, -4.5),
    ];

    kioskSpots.forEach((pos, idx) => {
      const group = new THREE.Group();
      group.position.copy(pos);

      // Contact shadow
      const sh = new THREE.Mesh(
        new THREE.PlaneGeometry(2.8, 2.8),
        new THREE.MeshBasicMaterial({ map: this.shadowTex, transparent: true, depthWrite: false })
      );
      sh.rotation.x = -Math.PI / 2;
      sh.position.y = 0.025;
      group.add(sh);

      // Stepped pedestal base (composite 6-part kiosk)
      const base = new THREE.Mesh(
        new THREE.CylinderGeometry(1.15, 1.32, 0.36, 8),
        new THREE.MeshStandardMaterial({ color: '#334155', roughness: 0.45, metalness: 0.45 })
      );
      base.position.y = 0.18;
      base.castShadow = true;
      base.receiveShadow = true;
      group.add(base);

      const pillar = new THREE.Mesh(
        new THREE.BoxGeometry(0.95, 1.35, 0.65),
        new THREE.MeshStandardMaterial({ color: '#F8FAFC', roughness: 0.38, metalness: 0.18 })
      );
      pillar.position.y = 1.02;
      pillar.castShadow = true;
      group.add(pillar);

      const screen = new THREE.Mesh(
        new THREE.BoxGeometry(0.76, 0.56, 0.08),
        new THREE.MeshStandardMaterial({
          color: this.level.accentHex,
          emissive: this.level.accentHex,
          emissiveIntensity: 0.55,
          roughness: 0.18,
        })
      );
      screen.position.set(0, 1.25, 0.34);
      group.add(screen);

      // Floating holographic crystal indicator
      const crystal = new THREE.Mesh(
        new THREE.OctahedronGeometry(0.42, 0),
        new THREE.MeshStandardMaterial({
          color: '#F59E0B',
          emissive: '#F59E0B',
          emissiveIntensity: 0.65,
          roughness: 0.15,
          metalness: 0.55,
        })
      );
      crystal.position.y = 2.55;
      group.add(crystal);

      // Rotating ring around crystal
      const ring = new THREE.Mesh(
        new THREE.TorusGeometry(0.68, 0.055, 8, 28),
        new THREE.MeshStandardMaterial({
          color: '#F59E0B',
          emissive: '#F59E0B',
          emissiveIntensity: 0.35,
        })
      );
      ring.rotation.x = Math.PI / 2;
      ring.position.y = 2.55;
      group.add(ring);

      const badge = createBadgeSprite(`Pos Kuis ${idx + 1}`, '#0284C7');
      badge.position.set(0, 3.55, 0);
      group.add(badge);

      this.scene.add(group);
      this.kiosks.push({ index: idx, position: pos, group, crystal, ring, badge, solved: false });
    });
  }

  private buildShards() {
    const shardPositions = [
      [-4, 1.1, 8.5],
      [4, 1.1, 8.5],
      [-5.5, 1.1, 0],
      [5.5, 1.1, 0],
      [0, 1.1, -6.5],
      [-4.2, 1.1, -9.5],
      [4.2, 1.1, -9.5],
      [0, 1.8, 0],
    ];
    const shardMat = new THREE.MeshStandardMaterial({
      color: '#FBBF24',
      emissive: '#F59E0B',
      emissiveIntensity: 0.6,
      roughness: 0.15,
      metalness: 0.72,
    });
    const shardGeo = new THREE.OctahedronGeometry(0.36, 0);

    shardPositions.forEach(([x, y, z], i) => {
      const mesh = new THREE.Mesh(shardGeo, shardMat.clone());
      mesh.position.set(x, y, z);
      mesh.castShadow = true;
      this.scene.add(mesh);
      this.shards.push({ mesh, baseY: y, collected: false, phase: i * 0.9 });
    });
  }

  private buildPortal() {
    this.portalGroup = new THREE.Group();
    this.portalGroup.position.copy(this.portalPos);

    const plinth = new THREE.Mesh(
      new THREE.BoxGeometry(5.6, 0.45, 2.2),
      new THREE.MeshStandardMaterial({ color: '#334155', roughness: 0.5, metalness: 0.35 })
    );
    plinth.position.y = 0.22;
    plinth.receiveShadow = true;
    this.portalGroup.add(plinth);

    this.portalRing = new THREE.Mesh(
      new THREE.TorusGeometry(2.35, 0.28, 12, 42),
      new THREE.MeshStandardMaterial({
        color: '#D97706',
        emissive: '#D97706',
        emissiveIntensity: 0.35,
        roughness: 0.2,
        metalness: 0.6,
      })
    );
    this.portalRing.position.y = 2.6;
    this.portalRing.castShadow = true;
    this.portalGroup.add(this.portalRing);

    this.portalCore = new THREE.Mesh(
      new THREE.CircleGeometry(2.1, 32),
      new THREE.MeshStandardMaterial({
        color: '#94A3B8',
        emissive: '#64748B',
        emissiveIntensity: 0.15,
        transparent: true,
        opacity: 0.42,
        side: THREE.DoubleSide,
      })
    );
    this.portalCore.position.y = 2.6;
    this.portalGroup.add(this.portalCore);

    const badge = createBadgeSprite('Portal Level', '#475569');
    badge.position.set(0, 5.65, 0);
    this.portalGroup.add(badge);

    this.scene.add(this.portalGroup);
  }

  // ---------- PUBLIC CONTROLS ----------
  setGameSpeed(speed: number) {
    this.gameSpeed = Math.max(0.6, Math.min(1.5, speed));
  }

  setInputLocked(locked: boolean) {
    this.inputLocked = locked;
    if (locked) {
      this.keys.clear();
      this.touchMove.x = 0;
      this.touchMove.z = 0;
    }
  }

  setTouchMove(x: number, z: number) {
    this.touchMove.x = x;
    this.touchMove.z = z;
  }

  triggerJump() {
    if (this.inputLocked || !this.isGrounded) return;
    this.playerVelY = 8.4;
    this.isGrounded = false;
  }

  markKioskSolved(index: number) {
    this.solvedKiosks.add(index);
    const kiosk = this.kiosks[index];
    if (!kiosk || kiosk.solved) return;
    kiosk.solved = true;

    const cMat = kiosk.crystal.material as THREE.MeshStandardMaterial;
    cMat.color.set('#10B981');
    cMat.emissive.set('#059669');
    const rMat = kiosk.ring.material as THREE.MeshStandardMaterial;
    rMat.color.set('#10B981');
    rMat.emissive.set('#059669');

    kiosk.badge.material.map?.dispose();
    kiosk.badge.material.dispose();
    kiosk.group.remove(kiosk.badge);
    const doneBadge = createBadgeSprite(`Selesai #${index + 1}`, '#059669');
    doneBadge.position.set(0, 3.55, 0);
    kiosk.group.add(doneBadge);
    kiosk.badge = doneBadge;

    if (this.solvedKiosks.size >= Math.min(this.kiosks.length, 4)) {
      this.unlockPortal();
    }
  }

  unlockPortal() {
    if (this.portalUnlocked) return;
    this.portalUnlocked = true;
    const rMat = this.portalRing.material as THREE.MeshStandardMaterial;
    rMat.color.set('#10B981');
    rMat.emissive.set('#10B981');
    rMat.emissiveIntensity = 0.75;
    const cMat = this.portalCore.material as THREE.MeshStandardMaterial;
    cMat.color.set('#34D399');
    cMat.emissive.set('#10B981');
    cMat.emissiveIntensity = 0.8;
    cMat.opacity = 0.72;
  }

  updateSelfAvatar(displayName: string, kelas: string, customization: CharacterCustomization) {
    const pos = this.playerRig.root.position.clone();
    const rotY = this.playerRig.root.rotation.y;
    this.scene.remove(this.playerRig.root);
    this.playerRig.dispose();
    this.playerRig = buildAvatarRig(customization, displayName, kelas);
    this.playerRig.root.position.copy(pos);
    this.playerRig.root.rotation.y = rotY;
    this.scene.add(this.playerRig.root);
  }

  syncRemotePlayers(players: MultiplayerPlayerState[], selfId: string) {
    const aliveIds = new Set<string>();
    for (const p of players) {
      if (p.id === selfId) continue;
      aliveIds.add(p.id);
      const existing = this.remotePlayers.get(p.id);
      if (!existing) {
        const rig = buildAvatarRig(p.customization, p.displayName, p.kelas);
        rig.root.position.set(p.x, p.y, p.z);
        rig.root.rotation.y = p.rotY;
        this.scene.add(rig.root);
        this.remotePlayers.set(p.id, {
          state: { ...p },
          rig,
          targetPos: new THREE.Vector3(p.x, p.y, p.z),
          targetRotY: p.rotY,
          emoteSprite: null,
          emoteExpiresAt: 0,
        });
      } else {
        existing.state = { ...p };
        existing.targetPos.set(p.x, p.y, p.z);
        existing.targetRotY = p.rotY;
      }
    }
    for (const [id, entity] of Array.from(this.remotePlayers.entries())) {
      if (!aliveIds.has(id)) {
        this.scene.remove(entity.rig.root);
        entity.rig.dispose();
        this.remotePlayers.delete(id);
      }
    }
  }

  upsertRemotePlayer(p: MultiplayerPlayerState, selfId: string) {
    if (p.id === selfId) return;
    const existing = this.remotePlayers.get(p.id);
    if (existing) {
      this.scene.remove(existing.rig.root);
      existing.rig.dispose();
    }
    const rig = buildAvatarRig(p.customization, p.displayName, p.kelas);
    rig.root.position.set(p.x, p.y, p.z);
    rig.root.rotation.y = p.rotY;
    this.scene.add(rig.root);
    this.remotePlayers.set(p.id, {
      state: { ...p },
      rig,
      targetPos: new THREE.Vector3(p.x, p.y, p.z),
      targetRotY: p.rotY,
      emoteSprite: null,
      emoteExpiresAt: 0,
    });
  }

  removeRemotePlayer(playerId: string) {
    const existing = this.remotePlayers.get(playerId);
    if (!existing) return;
    this.scene.remove(existing.rig.root);
    existing.rig.dispose();
    this.remotePlayers.delete(playerId);
  }

  moveRemotePlayer(data: {
    playerId: string;
    x: number;
    y: number;
    z: number;
    rotY: number;
    moving: boolean;
    jumping: boolean;
  }) {
    const existing = this.remotePlayers.get(data.playerId);
    if (!existing) return;
    existing.targetPos.set(data.x, data.y, data.z);
    existing.targetRotY = data.rotY;
    existing.state.moving = data.moving;
    existing.state.jumping = data.jumping;
  }

  showEmoteOnPlayer(playerId: string | 'self', emote: 'wave' | 'cheer' | 'idea') {
    const labelMap = { wave: 'Halo!', cheer: 'Mantap!', idea: 'Aha!' };
    const colorMap = { wave: '#0284C7', cheer: '#059669', idea: '#D97706' };

    if (playerId === 'self') {
      if (this.playerRig.emoteSprite) {
        this.playerRig.root.remove(this.playerRig.emoteSprite);
        this.playerRig.emoteSprite.material.map?.dispose();
        this.playerRig.emoteSprite.material.dispose();
      }
      const spr = createBadgeSprite(labelMap[emote], colorMap[emote]);
      spr.position.set(0, 3.2, 0);
      this.playerRig.root.add(spr);
      this.playerRig.emoteSprite = spr;
      window.setTimeout(() => {
        if (this.playerRig.emoteSprite === spr) {
          this.playerRig.root.remove(spr);
          spr.material.map?.dispose();
          spr.material.dispose();
          this.playerRig.emoteSprite = null;
        }
      }, 2200);
      return;
    }

    const remote = this.remotePlayers.get(playerId);
    if (!remote) return;
    if (remote.emoteSprite) {
      remote.rig.root.remove(remote.emoteSprite);
      remote.emoteSprite.material.map?.dispose();
      remote.emoteSprite.material.dispose();
    }
    const spr = createBadgeSprite(labelMap[emote], colorMap[emote]);
    spr.position.set(0, 3.2, 0);
    remote.rig.root.add(spr);
    remote.emoteSprite = spr;
    remote.emoteExpiresAt = performance.now() + 2200;
  }

  // ---------- EVENTS ----------
  private onKeyDown = (e: KeyboardEvent) => {
    const code = e.code;
    if (this.inputLocked) return;
    if (
      document.activeElement &&
      ['INPUT', 'TEXTAREA', 'SELECT'].includes(document.activeElement.tagName)
    ) {
      return;
    }
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(code)) {
      e.preventDefault();
    }
    this.keys.add(code);
    if (code === 'Space' && this.isGrounded) {
      this.playerVelY = 8.4;
      this.isGrounded = false;
    }
  };

  private onKeyUp = (e: KeyboardEvent) => {
    this.keys.delete(e.code);
  };

  private onPointerDown = (e: PointerEvent) => {
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    if (this.cameraPointerId !== null) return;
    this.cameraPointerId = e.pointerId;
    this.lastPointerX = e.clientX;
    this.lastPointerY = e.clientY;
    try {
      this.renderer.domElement.setPointerCapture(e.pointerId);
    } catch {
      // Ignore if pointer capture is unavailable
    }
  };

  private onPointerMove = (e: PointerEvent) => {
    if (this.cameraPointerId !== e.pointerId) return;
    const dx = e.clientX - this.lastPointerX;
    const dy = e.clientY - this.lastPointerY;
    this.lastPointerX = e.clientX;
    this.lastPointerY = e.clientY;
    // Touch/drag look left, right, up, down WITHOUT walking the character
    this.camYaw -= dx * 0.0072;
    this.camPitch = THREE.MathUtils.clamp(this.camPitch + dy * 0.0058, -0.18, 1.15);
  };

  private onPointerUp = (e: PointerEvent) => {
    if (this.cameraPointerId === e.pointerId) {
      this.cameraPointerId = null;
    }
  };

  private onPointerCancel = (e: PointerEvent) => {
    if (this.cameraPointerId === e.pointerId) {
      this.cameraPointerId = null;
    }
  };

  private onResize = () => {
    if (this.disposed) return;
    const w = Math.max(this.container.clientWidth, 320);
    const h = Math.max(this.container.clientHeight, 240);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
  };

  private onContextLost = (e: Event) => {
    e.preventDefault();
  };

  private attachEvents() {
    window.addEventListener('keydown', this.onKeyDown);
    window.addEventListener('keyup', this.onKeyUp);
    window.addEventListener('resize', this.onResize);
    window.addEventListener('pointerup', this.onPointerUp);
    window.addEventListener('pointercancel', this.onPointerCancel);
    const dom = this.renderer.domElement;
    dom.addEventListener('pointerdown', this.onPointerDown);
    dom.addEventListener('pointermove', this.onPointerMove);
    dom.addEventListener('webglcontextlost', this.onContextLost);
  }

  // ---------- GAME LOOP ----------
  private afterDraw(cb: () => void) {
    const gl = this.renderer.getContext() as WebGL2RenderingContext;
    if (!gl || typeof gl.fenceSync !== 'function') {
      this.frameId = window.setTimeout(cb, 80);
      return;
    }
    const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    gl.flush();
    const poll = () => {
      if (this.disposed) {
        if (sync) gl.deleteSync(sync);
        return;
      }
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

  private tick = () => {
    if (this.disposed) return;
    const rawDelta = Math.min(this.clock.getDelta(), 0.05);
    const dt = rawDelta * this.gameSpeed;
    this.animTime += dt;

    // Keyboard camera yaw assist
    if (!this.inputLocked) {
      if (this.keys.has('KeyQ')) this.camYaw += 1.65 * rawDelta;
      if (this.keys.has('KeyE') && this.nearKioskIndex === null && !this.nearPortal) {
        this.camYaw -= 1.65 * rawDelta;
      }
    }

    // Player movement relative to camera yaw
    let inputX = this.touchMove.x;
    let inputZ = this.touchMove.z;
    if (!this.inputLocked) {
      if (this.keys.has('KeyW') || this.keys.has('ArrowUp')) inputZ -= 1;
      if (this.keys.has('KeyS') || this.keys.has('ArrowDown')) inputZ += 1;
      if (this.keys.has('KeyA') || this.keys.has('ArrowLeft')) inputX -= 1;
      if (this.keys.has('KeyD') || this.keys.has('ArrowRight')) inputX += 1;
    }

    const inputLen = Math.hypot(inputX, inputZ);
    this.isMoving = inputLen > 0.05;
    if (this.isMoving) {
      const nx = inputX / Math.max(1, inputLen);
      const nz = inputZ / Math.max(1, inputLen);
      const sin = Math.sin(this.camYaw);
      const cos = Math.cos(this.camYaw);
      const moveX = nx * cos + nz * sin;
      const moveZ = -nx * sin + nz * cos;

      const moveSpeed = 7.4;
      this.playerPos.x += moveX * moveSpeed * dt;
      this.playerPos.z += moveZ * moveSpeed * dt;

      // Keep inside circular campus deck
      const r = Math.hypot(this.playerPos.x, this.playerPos.z);
      if (r > this.worldRadius) {
        this.playerPos.x = (this.playerPos.x / r) * this.worldRadius;
        this.playerPos.z = (this.playerPos.z / r) * this.worldRadius;
      }

      const targetYaw = Math.atan2(moveX, moveZ);
      let diff = targetYaw - this.playerRotY;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      this.playerRotY += diff * Math.min(1, rawDelta * 12);
    }

    // Vertical jump physics
    if (!this.isGrounded || this.playerVelY !== 0) {
      this.playerPos.y += this.playerVelY * rawDelta;
      this.playerVelY -= 21 * rawDelta;
      if (this.playerPos.y <= 0) {
        this.playerPos.y = 0;
        this.playerVelY = 0;
        this.isGrounded = true;
      }
    }

    this.playerRig.root.position.copy(this.playerPos);
    this.playerRig.root.rotation.y = this.playerRotY;
    animateAvatarRig(this.playerRig, this.animTime, this.isMoving, !this.isGrounded);

    // Emit throttled position delta to WebSocket server (~14Hz)
    const nowMs = performance.now();
    if (nowMs - this.lastEmitTime > 72) {
      this.lastEmitTime = nowMs;
      this.callbacks.onMoveEmit({
        x: Number(this.playerPos.x.toFixed(2)),
        y: Number(this.playerPos.y.toFixed(2)),
        z: Number(this.playerPos.z.toFixed(2)),
        rotY: Number(this.playerRotY.toFixed(2)),
        moving: this.isMoving,
        jumping: !this.isGrounded,
      });
    }

    // Smooth remote players interpolation
    for (const remote of this.remotePlayers.values()) {
      remote.rig.root.position.x = THREE.MathUtils.damp(
        remote.rig.root.position.x,
        remote.targetPos.x,
        10,
        rawDelta
      );
      remote.rig.root.position.y = THREE.MathUtils.damp(
        remote.rig.root.position.y,
        remote.targetPos.y,
        10,
        rawDelta
      );
      remote.rig.root.position.z = THREE.MathUtils.damp(
        remote.rig.root.position.z,
        remote.targetPos.z,
        10,
        rawDelta
      );
      remote.rig.root.rotation.y = remote.targetRotY;
      animateAvatarRig(remote.rig, this.animTime, remote.state.moving, remote.state.jumping);

      if (remote.emoteSprite && nowMs > remote.emoteExpiresAt) {
        remote.rig.root.remove(remote.emoteSprite);
        remote.emoteSprite.material.map?.dispose();
        remote.emoteSprite.material.dispose();
        remote.emoteSprite = null;
      }
    }

    // Animate kiosks & detect proximity
    let closestKiosk: number | null = null;
    let closestDist = 3.2;
    for (const k of this.kiosks) {
      k.crystal.rotation.y += dt * 1.4;
      k.crystal.position.y = 2.55 + Math.sin(this.animTime * 2.5 + k.index) * 0.14;
      k.ring.rotation.z += dt * 1.1;

      const dist = this.playerPos.distanceTo(k.position);
      if (dist < closestDist) {
        closestDist = dist;
        closestKiosk = k.index;
      }
    }
    if (closestKiosk !== this.nearKioskIndex) {
      this.nearKioskIndex = closestKiosk;
      this.callbacks.onNearKioskChange(closestKiosk);
    }

    // Collect Data Keping shards
    for (const s of this.shards) {
      if (s.collected) continue;
      s.mesh.rotation.y += dt * 2.2;
      s.mesh.position.y = s.baseY + Math.sin(this.animTime * 3.1 + s.phase) * 0.18;
      if (this.playerPos.distanceTo(s.mesh.position) < 1.55) {
        s.collected = true;
        s.mesh.visible = false;
        this.collectedShards += 1;
        this.callbacks.onShardCollect(this.collectedShards);
      }
    }

    // Animate portal & proximity check
    this.portalRing.rotation.z += dt * (this.portalUnlocked ? 1.8 : 0.35);
    const pDist = this.playerPos.distanceTo(this.portalPos);
    const isNearPortal = pDist < 3.6;
    if (isNearPortal !== this.nearPortal) {
      this.nearPortal = isNearPortal;
      this.callbacks.onNearPortalChange(isNearPortal, this.portalUnlocked);
    }

    // Animate landmark spinners & network packet orbs
    for (const sp of this.decorativeSpinners) {
      sp.obj.rotation[sp.axis] += dt * sp.speed;
    }
    for (const orb of this.packetOrbs) {
      orb.t = (orb.t + dt * orb.speed) % 1;
      _tmpVec.lerpVectors(orb.start, orb.end, orb.t);
      _tmpVec.y += Math.sin(orb.t * Math.PI) * 1.6;
      orb.mesh.position.copy(_tmpVec);
    }

    // Smooth third-person damped camera (supports full left/right/up/down look without walking)
    const horizDist = Math.cos(this.camPitch) * this.camDist;
    const vertDist = Math.sin(this.camPitch) * this.camDist;
    const camHeight = Math.max(0.85, this.playerPos.y + vertDist + 2.0);
    _desiredCamPos.set(
      this.playerPos.x + Math.sin(this.camYaw) * horizDist,
      camHeight,
      this.playerPos.z + Math.cos(this.camYaw) * horizDist
    );
    this.camera.position.lerp(_desiredCamPos, Math.min(1, rawDelta * 10));
    const lookVerticalOffset = this.camPitch < 0 ? 1.85 + Math.abs(this.camPitch) * 7.5 : 1.6;
    _lookTarget.set(this.playerPos.x, this.playerPos.y + lookVerticalOffset, this.playerPos.z);
    this.camera.lookAt(_lookTarget);

    this.renderer.render(this.scene, this.camera);

    if (this.isSoftwareGl) {
      this.afterDraw(this.tick);
    } else {
      this.frameId = requestAnimationFrame(this.tick);
    }
  };

  dispose() {
    this.disposed = true;
    cancelAnimationFrame(this.frameId);
    window.clearTimeout(this.frameId);

    window.removeEventListener('keydown', this.onKeyDown);
    window.removeEventListener('keyup', this.onKeyUp);
    window.removeEventListener('resize', this.onResize);
    window.removeEventListener('pointerup', this.onPointerUp);
    window.removeEventListener('pointercancel', this.onPointerCancel);
    const dom = this.renderer.domElement;
    dom.removeEventListener('pointerdown', this.onPointerDown);
    dom.removeEventListener('pointermove', this.onPointerMove);
    dom.removeEventListener('webglcontextlost', this.onContextLost);

    this.playerRig.dispose();
    for (const remote of this.remotePlayers.values()) {
      remote.rig.dispose();
    }
    this.shadowTex.dispose();
    this.renderer.dispose();
  }
}
