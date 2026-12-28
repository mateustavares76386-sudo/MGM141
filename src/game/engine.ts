import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import {
  CharacterId,
  getBestSwordFromItems,
  getCharacterMeta,
  ItemId,
  SummonAllyKind,
  SummonSelection,
  WeaponType,
} from '../firebase/catalog';
import { VoxelAudio } from './audio';
import { createSteveRig, createZombieRig, SteveRig, ZombieRig } from './models';
import { createVoxelTextures, VoxelTextureLibrary } from './textures';
import {
  AnalogInputState,
  CameraMode,
  EnchantmentId,
  EnchantmentOption,
  FloatingBanner,
  GameMode,
  GamePhase,
  HudSnapshot,
  TimePreset,
  TutorialStepInfo,
  ZombieKind,
} from './types';
import { EASY_MAX_WAVES, getMaxWavesForMode, SpawnTicket, WaveManager } from './waveManager';
import { buildVoxelWorld, VoxelWorld } from './world';
import type {
  MpBannerEvent,
  MpGameSnapshot,
  MpHitKind,
  MpMode,
  MpScoreboardEntry,
} from '../multiplayer/protocol';

interface RemotePlayerEntity {
  id: string;
  name: string;
  characterId: CharacterId;
  rig: SteveRig;
  labelCanvas: HTMLCanvasElement;
  labelCtx: CanvasRenderingContext2D;
  labelTex: THREE.CanvasTexture;
  labelSprite: THREE.Sprite;
  labelKey: string;
  x: number;
  y: number;
  z: number;
  tx: number;
  ty: number;
  tz: number;
  yaw: number;
  tYaw: number;
  hp: number;
  maxHp: number;
  downed: boolean;
  reviveProgress: number;
  sprinting: boolean;
  flying: boolean;
  coreActive: boolean;
  swingSeq: number;
  blasterSeq: number;
  swingTimer: number;
  walkPhase: number;
}

interface MultiplayerEngineCallbacks {
  onSendState: (state: {
    x: number;
    y: number;
    z: number;
    yaw: number;
    sprinting: boolean;
    flying: boolean;
    coreActive: boolean;
    swingSeq: number;
    blasterSeq: number;
  }) => void;
  onSendHit: (hit: {
    zombieId: number;
    damage: number;
    knockback: number;
    isCrit: boolean;
    ignite: boolean;
    hitKind?: MpHitKind;
  }) => void;
  onSkipCountdown: () => void;
}

const STORAGE_BEST_SCORE = 'bloco_vivo_best_score_v1';
const STORAGE_BEST_WAVE = 'bloco_vivo_best_wave_v1';

const ENCHANT_CATALOG: Record<
  EnchantmentId,
  { name: string; desc: (nextLvl: number) => string; max: number }
> = {
  sharpness: {
    name: 'Afiação',
    desc: (lvl) => `+${lvl * 32}% de dano nos ataques.`,
    max: 5,
  },
  fire_aspect: {
    name: 'Aspecto Flamejante',
    desc: (lvl) => `Incendeia zumbis por ${2 + lvl}s causando dano contínuo.`,
    max: 3,
  },
  sweeping: {
    name: 'Lâmina Larga',
    desc: (lvl) => `+${lvl * 22}% alcance da espada ou velocidade das flechas.`,
    max: 3,
  },
  knockback: {
    name: 'Repulsão',
    desc: (lvl) => `Empurra os zumbis ${lvl * 40}% mais longe a cada golpe.`,
    max: 3,
  },
  swiftness: {
    name: 'Agilidade',
    desc: (lvl) => `+${lvl * 14}% velocidade e recarga mais rápida de energia.`,
    max: 4,
  },
  vitality: {
    name: 'Vitalidade',
    desc: () => '+40 HP máximo e recupera todo o HP atual.',
    max: 4,
  },
};

function toRoman(n: number): string {
  return ['I', 'II', 'III', 'IV', 'V'][Math.max(0, Math.min(4, n - 1))];
}

// Reusable scratch objects (zero GC inside render loop)
const _vecA = new THREE.Vector3();
const _camTarget = new THREE.Vector3();
const _camGoal = new THREE.Vector3();
const _skyDay = new THREE.Color(0x78b9f2);
const _skySunset = new THREE.Color(0xe5905a);
const _skyNight = new THREE.Color(0x131d36);
const _skyWinterDay = new THREE.Color(0xaecbe6);
const _skyWinterSunset = new THREE.Color(0xc2a1ba);
const _skyWinterNight = new THREE.Color(0x182745);
const _skyCurrent = new THREE.Color();
const _fogDay = new THREE.Color(0xa6d2f5);
const _fogSunset = new THREE.Color(0xdc8b5e);
const _fogNight = new THREE.Color(0x17223d);
const _fogWinterDay = new THREE.Color(0xd5e5f4);
const _fogWinterSunset = new THREE.Color(0xc5a7bc);
const _fogWinterNight = new THREE.Color(0x1e2e4f);
const _fogCurrent = new THREE.Color();
const _sunDay = new THREE.Color(0xfff4d6);
const _sunSunset = new THREE.Color(0xffb16e);
const _sunNight = new THREE.Color(0x88a9e6);
const _hemiSkyDay = new THREE.Color(0x9ed2ff);
const _hemiSkyNight = new THREE.Color(0x2d4375);
const _hemiGroundDay = new THREE.Color(0x4b6e35);
const _hemiGroundWinterDay = new THREE.Color(0x9eb2c4);
const _hemiGroundNight = new THREE.Color(0x172019);
const _hitTint = new THREE.Color(0xff4238);
const _creeperFlashTint = new THREE.Color(0xffffff);
const _dummy = new THREE.Object3D();

interface ZombieEntity {
  id: number;
  kind: ZombieKind;
  rig: ZombieRig;
  x: number;
  y: number;
  z: number;
  vx: number;
  vz: number;
  vy: number;
  yaw: number;
  hp: number;
  maxHp: number;
  speed: number;
  speedMultiplier: number;
  damage: number;
  radius: number;
  attackCooldown: number;
  hitFlash: number;
  burnTimer: number;
  burnTick: number;
  intenseBurn?: boolean;
  walkPhase: number;
  slamCooldown: number;
  summonCooldown?: number;
  teleportCooldown: number;
  rangedCooldown: number;
  groanTimer: number;
  creeperFuseTimer: number;
  creeperFusing: boolean;
  isSummoned?: boolean;
  isDemo?: boolean;
  demoAngle?: number;
  demoRadius?: number;
  mpTargetX?: number;
  mpTargetY?: number;
  mpTargetZ?: number;
  mpTargetYaw?: number;
}

type PickupKind = 'xp' | 'heart';

interface PickupEntity {
  kind: PickupKind;
  value: number;
  mesh: THREE.Mesh;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  age: number;
  maxAge: number;
}

interface ArrowEntity {
  group: THREE.Group;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  damage: number;
  knockback: number;
  isCrit: boolean;
  hasFire: boolean;
  isBolt?: boolean;
  isOrangeBlast?: boolean;
  isCannonShell?: boolean;
  age: number;
  maxAge: number;
}

interface EnemyArrowEntity {
  group: THREE.Group;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  damage: number;
  age: number;
  maxAge: number;
}

interface EnemyBlasterBoltEntity {
  group: THREE.Group;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  damage: number;
  age: number;
  maxAge: number;
}

interface TntBlastEntity {
  mesh: THREE.Mesh;
  marker: THREE.Mesh;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  targetX: number;
  targetZ: number;
  damage: number;
  age: number;
  flightTime: number;
}

interface VoxelParticle {
  active: boolean;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  size: number;
  age: number;
  maxAge: number;
  gravity: number;
  rot: number;
  vrot: number;
  color: THREE.Color;
}

interface ShockwaveRing {
  mesh: THREE.Mesh;
  age: number;
  maxAge: number;
  maxScale: number;
}

const SUMMON_ROTATION: SummonAllyKind[] = ['steve', 'large_steve', 'ninja_steve', 'bow_steve'];

interface AllyEntity {
  id: number;
  kind: SummonAllyKind;
  rig: SteveRig | ZombieRig;
  isConvertedRed?: boolean;
  zombieKind?: ZombieKind;
  hpBarBg: THREE.Mesh;
  hpBarFill: THREE.Mesh;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  yaw: number;
  hp: number;
  maxHp: number;
  speed: number;
  damage: number;
  radius: number;
  scale: number;
  walkPhase: number;
  swingTimer: number;
  swingDuration: number;
  attackCooldown: number;
  hitFlash: number;
}

function detectSoftwareWebGL(): boolean {
  try {
    const probe = document.createElement('canvas');
    const gl = probe.getContext('webgl2');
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

export class SteveVsZombiesEngine {
  private container: HTMLElement;
  private onHudUpdate: (snapshot: HudSnapshot) => void;
  private isSoftwareGl: boolean;
  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private keyLight: THREE.DirectionalLight;
  private hemiLight: THREE.HemisphereLight;
  private rimLight: THREE.DirectionalLight;
  private textures: VoxelTextureLibrary;
  private world: VoxelWorld;
  private steve: SteveRig;
  private audio: VoxelAudio;
  private waveManager: WaveManager;

  // Pooled particle system (InstancedMesh)
  private readonly maxParticles = 220;
  private particles: VoxelParticle[] = [];
  private particleMesh: THREE.InstancedMesh;

  // Shared pickup resources
  private xpGeo = new THREE.BoxGeometry(0.22, 0.22, 0.22);
  private heartGeo = new THREE.BoxGeometry(0.3, 0.28, 0.22);
  private xpMat = new THREE.MeshStandardMaterial({
    color: 0x7eff4d,
    emissive: 0x5be028,
    emissiveIntensity: 0.65,
    roughness: 0.25,
    metalness: 0.15,
  });
  private heartMat = new THREE.MeshStandardMaterial({
    color: 0xff3b52,
    emissive: 0xd91a32,
    emissiveIntensity: 0.55,
    roughness: 0.28,
    metalness: 0.1,
  });

  // Shared voxel arrow projectile resources (for Bow Steve)
  private arrowShaftGeo = new THREE.BoxGeometry(0.05, 0.05, 0.72);
  private arrowTipGeo = new THREE.BoxGeometry(0.11, 0.11, 0.16);
  private arrowFletchHGeo = new THREE.BoxGeometry(0.16, 0.03, 0.15);
  private arrowFletchVGeo = new THREE.BoxGeometry(0.03, 0.16, 0.15);
  private arrowShaftMat = new THREE.MeshStandardMaterial({ color: 0xa37343, roughness: 0.8 });
  private arrowTipMat = new THREE.MeshStandardMaterial({
    color: 0xdce4ec,
    roughness: 0.2,
    metalness: 0.85,
  });
  private arrowFireTipMat = new THREE.MeshStandardMaterial({
    color: 0xffa640,
    emissive: 0xff5a1f,
    emissiveIntensity: 0.9,
    roughness: 0.25,
  });
  private arrowFeatherMat = new THREE.MeshStandardMaterial({ color: 0xf7f9fb, roughness: 0.85 });
  private enemyArrowTipMat = new THREE.MeshStandardMaterial({
    color: 0xff4e4e,
    emissive: 0x9b1818,
    emissiveIntensity: 0.55,
    roughness: 0.3,
  });

  // Shared energy bolt projectile resources (for Blaster Steve)
  private blasterBoltGeo = new THREE.BoxGeometry(0.16, 0.16, 0.88);
  private blasterBoltCoreGeo = new THREE.BoxGeometry(0.09, 0.09, 0.96);
  private blasterBoltMat = new THREE.MeshBasicMaterial({ color: 0x3ef2ff });
  private blasterFireBoltMat = new THREE.MeshBasicMaterial({ color: 0xff7b2e });
  private blasterCoreMat = new THREE.MeshBasicMaterial({ color: 0xe6ffff });
  private enemyBlasterBoltMat = new THREE.MeshBasicMaterial({ color: 0x26e8ff });
  private enemyBlasterCoreMat = new THREE.MeshBasicMaterial({ color: 0xd9ffff });

  // Shared Enderman-style arm cannon plasma blast resources (for Cannon Steve)
  private cannonBoltGeo = new THREE.BoxGeometry(0.24, 0.24, 1.05);
  private cannonBoltCoreGeo = new THREE.BoxGeometry(0.13, 0.13, 1.16);
  private cannonBoltMat = new THREE.MeshBasicMaterial({ color: 0xff7714 });
  private cannonBoltCoreMat = new THREE.MeshBasicMaterial({ color: 0xfff0a6 });

  // Shared tank cannon shell resources (for Tank Steve)
  private tankShellGeo = new THREE.BoxGeometry(0.28, 0.28, 0.68);
  private tankShellCoreGeo = new THREE.BoxGeometry(0.16, 0.16, 0.78);
  private tankShellMat = new THREE.MeshBasicMaterial({ color: 0x262d36 });
  private tankShellCoreMat = new THREE.MeshBasicMaterial({ color: 0xff8b2b });

  // Shared TNT Blaster projectile resources
  private tntProjGeo = new THREE.BoxGeometry(0.42, 0.42, 0.42);
  private tntMarkerGeo = (() => {
    const geo = new THREE.RingGeometry(2.0, 2.45, 24);
    geo.rotateX(-Math.PI / 2);
    return geo;
  })();
  private tntProjSideMat!: THREE.MeshStandardMaterial;
  private tntProjTopMat!: THREE.MeshStandardMaterial;

  // Dynamic entities
  private zombies: ZombieEntity[] = [];
  private allies: AllyEntity[] = [];
  private pickups: PickupEntity[] = [];
  private arrows: ArrowEntity[] = [];
  private enemyArrows: EnemyArrowEntity[] = [];
  private enemyBlasterBolts: EnemyBlasterBoltEntity[] = [];
  private tntBlasts: TntBlastEntity[] = [];
  private shockwaves: ShockwaveRing[] = [];
  private nextZombieId = 1;
  private nextAllyId = 1;

  // Player state
  private phase: GamePhase = 'title';
  private mode: GameMode = 'easy';
  private tutorialStepIndex = 0; // 0: move, 1: sprint, 2: jump, 3: dodge, 4: attack
  private tutorialMoveDist = 0;
  private tutorialSprintTime = 0;
  private tutorialKills = 0;
  private readonly tutorialTargets = 2;
  private tutorialZombiesSpawned = false;
  private tutorialCompleteTimer = 0;
  private px = 0;
  private py = 0;
  private pz = 1.6;
  private pvx = 0;
  private pvy = 0;
  private pvz = 0;
  private pYaw = 0;
  private pWalkPhase = 0;
  private pSwingTimer = 0;
  private pSwingDuration = 0.24;
  private pAttackCooldown = 0;
  private pBlasterTimer = 0;
  private pBlasterDuration = 0.22;
  private pBlasterCooldown = 0;
  private blasterMode: 'shot' | 'laser' = 'shot';
  private pBlasterLaserTimer = 0;
  private pBlasterLaserTickTimer = 0;
  private pCoreActiveTimer = 0;
  private pCoreCooldown = 0;
  private pCoreTickTimer = 0;
  private readonly pCoreDuration = 5.0;
  private readonly pCoreMaxCooldown = 30.0;
  private pFlightActiveTimer = 0;
  private pFlightCooldown = 0;
  private pFlightTrailTimer = 0;
  private readonly pFlightDuration = 10.0;
  private readonly pFlightMaxCooldown = 15.0;
  private pHurtInvuln = 0;
  private pHurtFlash = 0;
  private pDodgeTimer = 0;
  private pDodgeDirX = 0;
  private pDodgeDirZ = 0;
  private sprintToggled = false;
  private sprintDustTimer = 0;
  private hp = 100;
  private maxHp = 100;
  private stamina = 100;
  private score = 0;
  private bestScore = 0;
  private bestWave = 1;
  private zombiesKilled = 0;
  private xp = 0;
  private xpToNext = 45;
  private level = 1;
  private enchantLevels: Record<EnchantmentId, number> = {
    sharpness: 0,
    fire_aspect: 0,
    sweeping: 0,
    knockback: 0,
    swiftness: 0,
    vitality: 0,
  };
  private enchantChoices: EnchantmentOption[] = [];
  private combo = 0;
  private comboTimer = 0;
  private banner: FloatingBanner | null = null;
  private bannerTimer = 0;
  private damageFlash = 0;
  private healFlash = 0;
  private screenShake = 0;
  private critCounter = 0;
  private critPopup: { id: number; text: string } | null = null;
  private critPopupTimer = 0;

  // Account loadout synced from Firestore (character HP/damage/weapon + items)
  private activeCharacterId: CharacterId = 'steve';
  private activeSwordId: ItemId = 'diamond_sword';
  private activeSwordLabel = 'Espada de Diamante';
  private playerBaseHp = 100;
  private playerBaseDamage = 20;
  private playerSwordBaseDamage = 20;
  private playerCoreBaseDamage = 600;
  private playerWeaponType: WeaponType = 'sword';
  private playerArmCannonStyle: 'blaster' | 'enderman' = 'blaster';
  private playerDualWield = false;
  private playerHasCoreAttack = false;
  private playerHasFlight = false;
  private playerHasSummons = false;
  private playerMaxSummons = 10;
  private playerHasTransformAbility = false;
  private oioioiMode: 'burn' | 'transform' = 'burn';
  private playerMaxConvertedAllies = 14;
  private pSummonCooldown = 0;
  private readonly pSummonMaxCooldown = 1.6;
  private selectedSummonKind: SummonSelection = 'auto';
  private summonRotateIndex = 0;
  private swordDamageMult = 1.0;
  private swordCooldownMult = 1.0;
  private rewardMult = 1.0;
  private hasInnateFire = false;
  private bonusMaxHp = 0;
  private itemSpeedMult = 1.0;
  private characterSpeedMult = 1.0;
  private damageReduction = 0;
  private playerScale = 1.0;
  private savedAccountLoadout: { characterId: CharacterId; items: ItemId[] } | null = null;
  private isBanned = false;
  private syncedScoreInMatch = 0;
  private scoreSyncTimer = 0;
  private onScoreSync:
    | ((payload: {
        deltaPoints: number;
        matchScore: number;
        reachedWave: number;
        isFinal: boolean;
        wonNormalMode: boolean;
        wonHardMode: boolean;
        wonChristmasMode: boolean;
        wonCrossover01Mode: boolean;
      }) => void)
    | null = null;

  // Co-op Multiplayer State
  private isMultiplayer = false;
  private mpPlayerId: string | null = null;
  private mpSnapshot: MpGameSnapshot | null = null;
  private mpStateSendTimer = 0;
  private mpSwingSeq = 0;
  private mpBlasterSeq = 0;
  private mpDowned = false;
  private mpReviveProgress = 0;
  private mpCallbacks: MultiplayerEngineCallbacks | null = null;
  private remotePlayers = new Map<string, RemotePlayerEntity>();

  // Camera & Time
  private cameraMode: CameraMode = 'action';
  private timePreset: TimePreset = 'auto';
  private camOrbitYaw = 0;
  private camZoom = 1.0;
  private titleOrbitAngle = 0.42;
  private isDraggingOrbit = false;
  private lastDragX = 0;
  private elapsed = 0;
  private lastFrameMs = 0;
  private hudEmitAccum = 0;
  private dayCycleValue = 0.14;
  private dayPhaseLabel = 'Dia';
  private webglLost = false;

  // Input state
  private keys = new Set<string>();
  private canvasAttackDown = false;
  private analogState: AnalogInputState = {
    moveX: 0,
    moveZ: 0,
    attacking: false,
    blasting: false,
  };

  // Lifecycle
  private frameId = 0;
  private disposed = false;

  // Bound listeners
  private onResizeBound: () => void;
  private onKeyDownBound: (e: KeyboardEvent) => void;
  private onKeyUpBound: (e: KeyboardEvent) => void;
  private onPointerMoveBound: (e: PointerEvent) => void;
  private onPointerDownBound: (e: PointerEvent) => void;
  private onPointerUpBound: (e: PointerEvent) => void;
  private onWheelBound: (e: WheelEvent) => void;
  private onContextMenuBound: (e: MouseEvent) => void;
  private onContextLostBound: (e: Event) => void;
  private onContextRestoredBound: () => void;

  constructor(container: HTMLElement, onHudUpdate: (snapshot: HudSnapshot) => void) {
    this.container = container;
    this.onHudUpdate = onHudUpdate;
    this.isSoftwareGl = detectSoftwareWebGL();
    this.audio = new VoxelAudio();
    this.waveManager = new WaveManager();

    try {
      this.bestScore = Number(localStorage.getItem(STORAGE_BEST_SCORE) || 0) || 0;
      this.bestWave = Math.max(1, Number(localStorage.getItem(STORAGE_BEST_WAVE) || 1) || 1);
    } catch {
      this.bestScore = 0;
      this.bestWave = 1;
    }

    // Renderer configured per software-WebGL guard
    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl,
      powerPreference: 'high-performance',
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.08;
    this.renderer.setPixelRatio(this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.shadowMap.enabled = !this.isSoftwareGl;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    const w = Math.max(1, container.clientWidth);
    const h = Math.max(1, container.clientHeight);
    this.renderer.setSize(w, h);
    this.renderer.domElement.style.display = 'block';
    this.renderer.domElement.style.width = '100%';
    this.renderer.domElement.style.height = '100%';
    container.appendChild(this.renderer.domElement);

    // Scene + Fog
    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x78b9f2);
    this.scene.fog = new THREE.Fog(0xa6d2f5, 24, 68);

    // Studio IBL environment map via RoomEnvironment on all devices
    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    this.scene.environmentIntensity = 0.52;
    pmrem.dispose();

    // Camera
    this.camera = new THREE.PerspectiveCamera(48, w / h, 0.2, 160);
    this.camera.position.set(4.5, 6.2, 11.2);
    this.camera.lookAt(0, 1.2, 0);

    // Warm/cool 3-point outdoor lighting rig
    this.hemiLight = new THREE.HemisphereLight(0x9ed2ff, 0x4b6e35, 0.85);
    this.scene.add(this.hemiLight);

    this.keyLight = new THREE.DirectionalLight(0xfff4d6, 1.9);
    this.keyLight.position.set(18, 28, 16);
    this.keyLight.castShadow = !this.isSoftwareGl;
    this.keyLight.shadow.mapSize.width = 2048;
    this.keyLight.shadow.mapSize.height = 2048;
    this.keyLight.shadow.camera.near = 2;
    this.keyLight.shadow.camera.far = 80;
    const d = 24;
    this.keyLight.shadow.camera.left = -d;
    this.keyLight.shadow.camera.right = d;
    this.keyLight.shadow.camera.top = d;
    this.keyLight.shadow.camera.bottom = -d;
    this.keyLight.shadow.bias = -0.0005;
    this.keyLight.shadow.normalBias = 0.03;
    this.scene.add(this.keyLight);

    this.rimLight = new THREE.DirectionalLight(0x7db7ff, 0.55);
    this.rimLight.position.set(-16, 12, -18);
    this.scene.add(this.rimLight);

    // Procedural voxel textures
    const maxAniso = this.renderer.capabilities.getMaxAnisotropy();
    this.textures = createVoxelTextures(maxAniso);
    this.tntProjSideMat = new THREE.MeshStandardMaterial({
      map: this.textures.tntSide,
      roughness: 0.65,
      emissive: 0x551208,
      emissiveIntensity: 0.25,
    });
    this.tntProjTopMat = new THREE.MeshStandardMaterial({
      map: this.textures.tntTop,
      roughness: 0.65,
      emissive: 0x551208,
      emissiveIntensity: 0.25,
    });

    // World & Steve (Diamond Sword only!)
    this.world = buildVoxelWorld(this.textures, this.isSoftwareGl);
    this.scene.add(this.world.group);

    this.steve = createSteveRig(this.textures);
    this.steve.root.position.set(this.px, this.py, this.pz);
    this.scene.add(this.steve.root);

    // Instanced particle pool
    const pGeo = new THREE.BoxGeometry(1, 1, 1);
    const pMat = new THREE.MeshStandardMaterial({ roughness: 0.75, metalness: 0.05 });
    this.particleMesh = new THREE.InstancedMesh(pGeo, pMat, this.maxParticles);
    this.particleMesh.frustumCulled = false;
    this.particleMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    for (let i = 0; i < this.maxParticles; i++) {
      this.particles.push({
        active: false,
        x: 0,
        y: -50,
        z: 0,
        vx: 0,
        vy: 0,
        vz: 0,
        size: 0.1,
        age: 0,
        maxAge: 1,
        gravity: 14,
        rot: 0,
        vrot: 0,
        color: new THREE.Color(0xffffff),
      });
      _dummy.position.set(0, -50, 0);
      _dummy.scale.setScalar(0.001);
      _dummy.updateMatrix();
      this.particleMesh.setMatrixAt(i, _dummy.matrix);
      this.particleMesh.setColorAt(i, this.particles[i].color);
    }
    this.particleMesh.instanceMatrix.needsUpdate = true;
    if (this.particleMesh.instanceColor) this.particleMesh.instanceColor.needsUpdate = true;
    this.scene.add(this.particleMesh);

    // Scenic opening frame
    this.spawnTitleShowcase();

    if (!this.isSoftwareGl) {
      this.renderer.compile(this.scene, this.camera);
    }

    // Bind DOM listeners
    this.onResizeBound = () => this.handleResize();
    this.onKeyDownBound = (e) => this.handleKeyDown(e);
    this.onKeyUpBound = (e) => this.handleKeyUp(e);
    this.onPointerMoveBound = (e) => this.handlePointerMove(e);
    this.onPointerDownBound = (e) => this.handlePointerDown(e);
    this.onPointerUpBound = (e) => this.handlePointerUp(e);
    this.onWheelBound = (e) => this.handleWheel(e);
    this.onContextMenuBound = (e) => e.preventDefault();
    this.onContextLostBound = (e) => {
      e.preventDefault();
      this.webglLost = true;
      this.emitHud();
    };
    this.onContextRestoredBound = () => {
      this.webglLost = false;
      this.emitHud();
    };

    window.addEventListener('resize', this.onResizeBound);
    window.addEventListener('keydown', this.onKeyDownBound);
    window.addEventListener('keyup', this.onKeyUpBound);
    const dom = this.renderer.domElement;
    dom.addEventListener('pointermove', this.onPointerMoveBound);
    dom.addEventListener('pointerdown', this.onPointerDownBound);
    window.addEventListener('pointerup', this.onPointerUpBound);
    dom.addEventListener('wheel', this.onWheelBound, { passive: false });
    dom.addEventListener('contextmenu', this.onContextMenuBound);
    dom.addEventListener('webglcontextlost', this.onContextLostBound);
    dom.addEventListener('webglcontextrestored', this.onContextRestoredBound);

    this.applyAtmosphere(0.14);
    this.emitHud();

    this.lastFrameMs = performance.now();
    this.tick();
  }

  private spawnTitleShowcase() {
    this.clearDynamicEntities();
    const specs: Array<{ kind: ZombieKind; angle: number; radius: number }> = [
      { kind: 'normal', angle: 0.72, radius: 6.4 },
      { kind: 'runner', angle: -0.95, radius: 7.2 },
      { kind: 'armored', angle: 2.35, radius: 7.6 },
      { kind: 'normal', angle: -2.15, radius: 8.4 },
    ];
    for (const s of specs) {
      const rig = createZombieRig(s.kind, this.textures);
      const zx = Math.cos(s.angle) * s.radius;
      const zz = Math.sin(s.angle) * s.radius;
      rig.root.position.set(zx, 0, zz);
      this.scene.add(rig.root);
      this.zombies.push({
        id: this.nextZombieId++,
        kind: s.kind,
        rig,
        x: zx,
        y: 0,
        z: zz,
        vx: 0,
        vz: 0,
        vy: 0,
        yaw: Math.atan2(this.px - zx, this.pz - zz),
        hp: 40,
        maxHp: 40,
        speed: 1.4,
        speedMultiplier: 1,
        damage: 2,
        radius: 0.5,
        attackCooldown: 0,
        hitFlash: 0,
        burnTimer: 0,
        burnTick: 0,
        walkPhase: Math.random() * Math.PI * 2,
        slamCooldown: 6,
        teleportCooldown: 6,
        rangedCooldown: 2.5,
        groanTimer: 99,
        creeperFuseTimer: 0,
        creeperFusing: false,
        isDemo: true,
        demoAngle: s.angle,
        demoRadius: s.radius,
      });
    }
    this.px = 0;
    this.py = 0;
    this.pz = 1.4;
    this.pYaw = 0.25;
    this.steve.root.position.set(this.px, 0, this.pz);
    this.steve.root.rotation.y = this.pYaw;
    this.steve.bodyGroup.rotation.x = 0;
    this.steve.setEnchantGlow(false, this.hasInnateFire);
  }

  private clearDynamicEntities() {
    for (const z of this.zombies) {
      this.scene.remove(z.rig.root);
      z.rig.dispose();
    }
    this.zombies = [];

    for (const p of this.pickups) {
      this.scene.remove(p.mesh);
    }
    this.pickups = [];

    for (const a of this.arrows) {
      this.scene.remove(a.group);
    }
    this.arrows = [];

    for (const ea of this.enemyArrows) {
      this.scene.remove(ea.group);
    }
    this.enemyArrows = [];

    for (const eb of this.enemyBlasterBolts) {
      this.scene.remove(eb.group);
    }
    this.enemyBlasterBolts = [];

    for (const tb of this.tntBlasts) {
      this.scene.remove(tb.mesh);
      this.scene.remove(tb.marker);
      (tb.marker.material as THREE.Material).dispose();
    }
    this.tntBlasts = [];

    for (const sw of this.shockwaves) {
      this.scene.remove(sw.mesh);
      sw.mesh.geometry.dispose();
      (sw.mesh.material as THREE.Material).dispose();
    }
    this.shockwaves = [];

    for (const a of this.allies) {
      this.scene.remove(a.rig.root);
      a.rig.dispose();
    }
    this.allies = [];

    this.clearRemotePlayers();
  }

  private clearRemotePlayers() {
    for (const rp of this.remotePlayers.values()) {
      this.scene.remove(rp.rig.root);
      this.scene.remove(rp.labelSprite);
      rp.labelTex.dispose();
      (rp.labelSprite.material as THREE.SpriteMaterial).dispose();
      rp.rig.dispose();
    }
    this.remotePlayers.clear();
  }

  public setMultiplayerCallbacks(callbacks: MultiplayerEngineCallbacks | null) {
    this.mpCallbacks = callbacks;
  }

  public getMultiplayerLoadoutMeta(): { characterId: CharacterId; maxHp: number } {
    return {
      characterId: this.activeCharacterId,
      maxHp: this.playerBaseHp + this.bonusMaxHp,
    };
  }

  public startMultiplayerMatch(mode: MpMode, myId: string, initialSnapshot: MpGameSnapshot) {
    if (this.isBanned) return;
    if (this.phase === 'playing' || this.phase === 'paused' || this.phase === 'enchant') {
      this.flushScoreSync(true);
    }
    this.audio.unlock();
    this.clearDynamicEntities();

    this.isMultiplayer = true;
    this.mpPlayerId = myId;
    this.mpSnapshot = initialSnapshot;
    this.mpStateSendTimer = 0;
    this.mpSwingSeq = 0;
    this.mpBlasterSeq = 0;
    this.mpDowned = false;
    this.mpReviveProgress = 0;

    this.mode = mode;
    this.world.setWinterTheme(mode === 'christmas');
    this.phase = 'playing';
    if (mode === 'crossover_01') {
      this.applyLoadoutInternal('steve', ['diamond_sword']);
    } else {
      this.restoreSavedAccountLoadout();
    }

    const me = initialSnapshot.players.find((p) => p.id === myId);
    this.px = me?.x ?? 0;
    this.py = me?.y ?? 0;
    this.pz = me?.z ?? 1.6;
    this.pvx = 0;
    this.pvy = 0;
    this.pvz = 0;
    this.pYaw = 0;
    this.steve.root.rotation.z = 0;
    this.pSwingTimer = 0;
    this.pAttackCooldown = 0;
    this.pBlasterTimer = 0;
    this.pBlasterCooldown = 0;
    this.pBlasterLaserTimer = 0;
    this.pBlasterLaserTickTimer = 0;
    this.steve.setBlasterLaserVisual(false, this.elapsed, false);
    this.pCoreActiveTimer = 0;
    this.pCoreCooldown = 0;
    this.pCoreTickTimer = 0;
    this.pFlightActiveTimer = 0;
    this.pFlightCooldown = 0;
    this.pFlightTrailTimer = 0;
    this.pSummonCooldown = 0;
    this.summonRotateIndex = 0;
    this.steve.setCoreAttackVisual(false, this.elapsed, false);
    this.steve.coreBeamGroup.rotation.x = 0;
    this.pHurtInvuln = 1.0;
    this.pHurtFlash = 0;
    this.damageFlash = 0;
    this.healFlash = 0;
    this.pDodgeTimer = 0;
    this.sprintToggled = false;
    this.maxHp = mode === 'crossover_01' ? 100 : (me?.maxHp ?? this.playerBaseHp + this.bonusMaxHp);
    this.hp = Math.min(this.maxHp, me?.hp ?? this.maxHp);
    this.stamina = 100;
    this.score = 0;
    this.syncedScoreInMatch = 0;
    this.scoreSyncTimer = 0;
    this.zombiesKilled = 0;
    this.xp = 0;
    this.level = 1;
    this.xpToNext = 55;
    this.enchantLevels = {
      sharpness: 0,
      fire_aspect: 0,
      sweeping: 0,
      knockback: 0,
      swiftness: 0,
      vitality: 0,
    };
    this.combo = 0;
    this.comboTimer = 0;
    this.enchantChoices = [];
    this.banner = null;
    this.bannerTimer = 0;
    this.canvasAttackDown = false;
    this.analogState = { moveX: 0, moveZ: 0, attacking: false, blasting: false };
    this.keys.clear();

    this.applyMultiplayerSnapshot(initialSnapshot);
    this.emitHud();
  }

  private getActiveWaveNumber(): number {
    if (this.isMultiplayer && this.mpSnapshot) {
      return this.mpSnapshot.wave.wave;
    }
    return this.waveManager.getCurrentWaveNumber();
  }

  public stopMultiplayerMatch() {
    if (this.isMultiplayer && this.phase === 'playing') {
      this.flushScoreSync(true);
    }
    this.isMultiplayer = false;
    this.mpPlayerId = null;
    this.mpSnapshot = null;
    this.mpDowned = false;
    this.mpReviveProgress = 0;
    this.steve.root.rotation.z = 0;
    this.clearRemotePlayers();
  }

  public applyMultiplayerSnapshot(snapshot: MpGameSnapshot) {
    if (!this.isMultiplayer) return;
    this.mpSnapshot = snapshot;

    const me = snapshot.players.find((p) => p.id === this.mpPlayerId);
    if (me) {
      this.maxHp = this.mode === 'crossover_01' ? 100 : me.maxHp;
      this.hp = Math.min(this.maxHp, me.hp);
      this.mpDowned = me.downed;
      this.mpReviveProgress = me.reviveProgress;
      this.score = me.score;
      this.zombiesKilled = me.kills;
      if (Math.floor(this.score) > this.syncedScoreInMatch && this.scoreSyncTimer <= 0) {
        this.scoreSyncTimer = 2.5;
      }
    }

    // Reconcile remote players
    const seenPlayers = new Set<string>();
    for (const ps of snapshot.players) {
      if (ps.id === this.mpPlayerId) continue;
      seenPlayers.add(ps.id);
      let rp = this.remotePlayers.get(ps.id);
      if (!rp) {
        rp = this.createRemotePlayer(ps);
        this.remotePlayers.set(ps.id, rp);
      } else {
        if (ps.characterId !== rp.characterId) {
          rp.characterId = ps.characterId as CharacterId;
          rp.rig.setCharacterAppearance(rp.characterId);
        }
        if (ps.swingSeq > rp.swingSeq || ps.blasterSeq > rp.blasterSeq) {
          rp.swingTimer = 0.24;
        }
        rp.swingSeq = ps.swingSeq;
        rp.blasterSeq = ps.blasterSeq;
        rp.name = ps.name;
        rp.tx = ps.x;
        rp.ty = ps.y;
        rp.tz = ps.z;
        rp.tYaw = ps.yaw;
        rp.hp = ps.hp;
        rp.maxHp = ps.maxHp;
        rp.downed = ps.downed;
        rp.reviveProgress = ps.reviveProgress;
        rp.sprinting = ps.sprinting;
        rp.flying = ps.flying;
        rp.coreActive = ps.coreActive;
        this.refreshRemotePlayerLabel(rp);
      }
    }
    for (const [id, rp] of this.remotePlayers.entries()) {
      if (!seenPlayers.has(id)) {
        this.scene.remove(rp.rig.root);
        this.scene.remove(rp.labelSprite);
        rp.labelTex.dispose();
        (rp.labelSprite.material as THREE.SpriteMaterial).dispose();
        rp.rig.dispose();
        this.remotePlayers.delete(id);
      }
    }

    // Reconcile authoritative server zombies
    const seenZombies = new Set<number>();
    for (const zs of snapshot.zombies) {
      seenZombies.add(zs.id);
      let existing = this.zombies.find((z) => z.id === zs.id);
      if (!existing) {
        const rig = createZombieRig(zs.kind as ZombieKind, this.textures);
        rig.root.position.set(zs.x, zs.y, zs.z);
        this.scene.add(rig.root);
        existing = {
          id: zs.id,
          kind: zs.kind as ZombieKind,
          rig,
          x: zs.x,
          y: zs.y,
          z: zs.z,
          vx: 0,
          vz: 0,
          vy: 0,
          yaw: zs.yaw,
          hp: zs.hp,
          maxHp: zs.maxHp,
          speed: 3,
          speedMultiplier: snapshot.wave.speedMultiplier,
          damage: 20,
          radius: zs.radius,
          attackCooldown: 0,
          hitFlash: zs.hitFlash,
          burnTimer: zs.burning ? 1 : 0,
          burnTick: 0,
          walkPhase: Math.random() * Math.PI * 2,
          slamCooldown: 4,
          teleportCooldown: 4,
          rangedCooldown: 2,
          groanTimer: 6 + Math.random() * 6,
          creeperFuseTimer: 0,
          creeperFusing: false,
          mpTargetX: zs.x,
          mpTargetY: zs.y,
          mpTargetZ: zs.z,
          mpTargetYaw: zs.yaw,
        };
        this.zombies.push(existing);
      } else {
        existing.mpTargetX = zs.x;
        existing.mpTargetY = zs.y;
        existing.mpTargetZ = zs.z;
        existing.mpTargetYaw = zs.yaw;
        existing.hp = zs.hp;
        existing.maxHp = zs.maxHp;
        existing.hitFlash = Math.max(existing.hitFlash, zs.hitFlash);
        existing.burnTimer = zs.burning ? 1 : 0;
      }
    }
    for (let i = this.zombies.length - 1; i >= 0; i--) {
      const z = this.zombies[i];
      if (!seenZombies.has(z.id)) {
        this.scene.remove(z.rig.root);
        z.rig.dispose();
        this.zombies.splice(i, 1);
      }
    }
  }

  public applyMultiplayerBanner(banner: MpBannerEvent) {
    if (!this.isMultiplayer) return;
    if (banner.kind === 'wave' || banner.kind === 'boss') {
      this.audio.playWaveStart(banner.kind === 'boss');
    } else {
      this.audio.playLevelUp();
    }
    this.showBanner(banner.title, banner.subtitle, banner.kind, banner.duration);
  }

  public applyMultiplayerHitFx(fx: {
    zombieId: number;
    x: number;
    y: number;
    z: number;
    isCrit: boolean;
    ignite: boolean;
    killed: boolean;
    attackerId: string;
  }) {
    if (!this.isMultiplayer) return;
    if (fx.attackerId === 'creeper') {
      this.audio.playExplosion();
      this.screenShake = Math.max(this.screenShake, 0.45);
      this.spawnShockwave(fx.x, fx.z, 4.3, 0x7bff4d);
      this.spawnBurst(fx.x, fx.y + 0.95, fx.z, 0x7bff4d, 22, 6.2);
      this.spawnBurst(fx.x, fx.y + 0.85, fx.z, 0xffffff, 12, 5.0);
      return;
    }
    if (fx.attackerId !== this.mpPlayerId) {
      this.spawnBurst(fx.x, fx.y + 1.0, fx.z, fx.isCrit ? 0xffe45e : fx.ignite ? 0xff7729 : 0x62a844, fx.killed ? 12 : 5, fx.killed ? 4.2 : 2.6);
    } else if (fx.killed) {
      this.spawnBurst(fx.x, fx.y + 1.0, fx.z, 0x9dff5c, 12, 4.4);
      this.audio.playHit(true);
    }
  }

  public applyMultiplayerPlayerHurt(evt: {
    playerId: string;
    amount: number;
    srcX: number;
    srcZ: number;
    hp: number;
    downed: boolean;
  }) {
    if (!this.isMultiplayer) return;
    if (evt.playerId === this.mpPlayerId) {
      this.hp = Math.min(this.maxHp, evt.hp);
      this.mpDowned = evt.downed;
      this.pHurtFlash = 0.25;
      this.damageFlash = 0.8;
      this.screenShake = Math.max(this.screenShake, 0.35);
      const dx = this.px - evt.srcX;
      const dz = this.pz - evt.srcZ;
      const d = Math.max(0.01, Math.hypot(dx, dz));
      this.pvx += (dx / d) * 6.0;
      this.pvz += (dz / d) * 6.0;
      this.audio.playPlayerHurt();
      if (evt.downed) {
        this.canvasAttackDown = false;
        this.analogState = { moveX: 0, moveZ: 0, attacking: false, blasting: false };
        this.keys.clear();
        this.sprintToggled = false;
        this.pCoreActiveTimer = 0;
        this.pBlasterLaserTimer = 0;
        this.showBanner('Você caiu!', 'Aguarde um aliado ficar perto para reviver', 'boss', 3.0);
      }
      this.emitHud();
    }
  }

  public applyMultiplayerPlayerRevived(evt: { playerId: string; reviverId: string; hp: number }) {
    if (!this.isMultiplayer) return;
    if (evt.playerId === this.mpPlayerId) {
      this.mpDowned = false;
      this.mpReviveProgress = 0;
      this.hp = evt.hp;
      this.healFlash = 0.7;
      this.steve.root.rotation.z = 0;
      this.audio.playLevelUp();
      this.emitHud();
    }
  }

  public applyMultiplayerEnd(
    status: 'gameover' | 'victory',
    scoreboard: MpScoreboardEntry[],
    wave: number,
    _maxWaves: number | null,
  ) {
    if (!this.isMultiplayer) return;
    const me = scoreboard.find((s) => s.id === this.mpPlayerId);
    if (me) {
      this.score = me.score;
      this.zombiesKilled = me.kills;
    }
    this.phase = status;
    this.canvasAttackDown = false;
    this.analogState = { moveX: 0, moveZ: 0, attacking: false, blasting: false };
    this.keys.clear();
    if (wave > this.bestWave) this.bestWave = wave;
    if (this.score > this.bestScore) this.bestScore = this.score;
    this.saveRecords();
    if (status === 'victory') {
      this.audio.playLevelUp();
    }
    this.emitHud();
    this.flushScoreSync(true);
  }

  private createRemotePlayer(ps: MpGameSnapshot['players'][number]): RemotePlayerEntity {
    const rig = createSteveRig(this.textures);
    const charId = (ps.characterId || 'steve') as CharacterId;
    try {
      rig.setCharacterAppearance(charId);
    } catch {
      rig.setCharacterAppearance('steve');
    }
    rig.root.position.set(ps.x, ps.y, ps.z);
    rig.root.rotation.y = ps.yaw;
    this.scene.add(rig.root);

    const labelCanvas = document.createElement('canvas');
    labelCanvas.width = 256;
    labelCanvas.height = 68;
    const labelCtx = labelCanvas.getContext('2d')!;
    const labelTex = new THREE.CanvasTexture(labelCanvas);
    labelTex.minFilter = THREE.LinearFilter;
    labelTex.magFilter = THREE.LinearFilter;
    const labelMat = new THREE.SpriteMaterial({
      map: labelTex,
      transparent: true,
      depthTest: false,
    });
    const labelSprite = new THREE.Sprite(labelMat);
    labelSprite.scale.set(2.5, 0.66, 1);
    labelSprite.position.set(ps.x, ps.y + 2.65, ps.z);
    this.scene.add(labelSprite);

    const rp: RemotePlayerEntity = {
      id: ps.id,
      name: ps.name,
      characterId: charId,
      rig,
      labelCanvas,
      labelCtx,
      labelTex,
      labelSprite,
      labelKey: '',
      x: ps.x,
      y: ps.y,
      z: ps.z,
      tx: ps.x,
      ty: ps.y,
      tz: ps.z,
      yaw: ps.yaw,
      tYaw: ps.yaw,
      hp: ps.hp,
      maxHp: ps.maxHp,
      downed: ps.downed,
      reviveProgress: ps.reviveProgress,
      sprinting: ps.sprinting,
      flying: ps.flying,
      coreActive: ps.coreActive,
      swingSeq: ps.swingSeq,
      blasterSeq: ps.blasterSeq,
      swingTimer: 0,
      walkPhase: 0,
    };
    this.refreshRemotePlayerLabel(rp);
    return rp;
  }

  private refreshRemotePlayerLabel(rp: RemotePlayerEntity) {
    const pct = Math.max(0, Math.min(1, rp.hp / Math.max(1, rp.maxHp)));
    const key = `${rp.name}|${Math.round(pct * 100)}|${rp.downed ? 1 : 0}|${Math.round(rp.reviveProgress * 20)}`;
    if (key === rp.labelKey) return;
    rp.labelKey = key;

    const ctx = rp.labelCtx;
    ctx.clearRect(0, 0, 256, 68);
    ctx.fillStyle = rp.downed ? 'rgba(130, 24, 24, 0.88)' : 'rgba(15, 22, 16, 0.82)';
    ctx.fillRect(14, 6, 228, 34);
    ctx.strokeStyle = rp.downed ? 'rgba(255, 130, 120, 0.9)' : 'rgba(255, 255, 255, 0.35)';
    ctx.lineWidth = 2;
    ctx.strokeRect(14, 6, 228, 34);

    ctx.font = 'bold 20px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = rp.downed ? '#ffd0cc' : '#ffffff';
    const label = rp.downed ? `CAÍDO · ${rp.name.slice(0, 10)}` : rp.name.slice(0, 16);
    ctx.fillText(label, 128, 24);

    // Mini HP bar or revive bar
    ctx.fillStyle = 'rgba(0,0,0,0.75)';
    ctx.fillRect(28, 46, 200, 12);
    if (rp.downed) {
      ctx.fillStyle = '#ffe066';
      ctx.fillRect(30, 48, Math.round(196 * Math.max(0.02, rp.reviveProgress)), 8);
    } else {
      ctx.fillStyle = pct > 0.5 ? '#5fe35c' : pct > 0.25 ? '#f5a623' : '#ff4038';
      ctx.fillRect(30, 48, Math.round(196 * pct), 8);
    }
    rp.labelTex.needsUpdate = true;
  }

  private updateRemotePlayers(dt: number) {
    const blend = 1 - Math.exp(-14 * dt);
    for (const rp of this.remotePlayers.values()) {
      const prevX = rp.x;
      const prevZ = rp.z;
      rp.x = THREE.MathUtils.lerp(rp.x, rp.tx, blend);
      rp.y = THREE.MathUtils.lerp(rp.y, rp.ty, blend);
      rp.z = THREE.MathUtils.lerp(rp.z, rp.tz, blend);
      let dYaw = rp.tYaw - rp.yaw;
      while (dYaw > Math.PI) dYaw -= Math.PI * 2;
      while (dYaw < -Math.PI) dYaw += Math.PI * 2;
      rp.yaw += dYaw * blend;

      const moved = Math.hypot(rp.x - prevX, rp.z - prevZ) / Math.max(0.001, dt);
      rp.rig.root.position.set(rp.x, rp.downed ? rp.y + 0.35 : rp.y, rp.z);
      rp.rig.root.rotation.y = rp.yaw;
      rp.rig.root.rotation.z = THREE.MathUtils.damp(rp.rig.root.rotation.z, rp.downed ? Math.PI * 0.46 : 0, 10, dt);

      if (!rp.downed && moved > 0.45 && !rp.flying) {
        rp.walkPhase += dt * moved * 2.0;
        const swing = Math.sin(rp.walkPhase) * (rp.sprinting ? 0.9 : 0.65);
        rp.rig.leftLegPivot.rotation.x = swing;
        rp.rig.rightLegPivot.rotation.x = -swing;
        rp.rig.leftArmPivot.rotation.x = -swing * 0.7;
      } else {
        rp.rig.leftLegPivot.rotation.x = THREE.MathUtils.damp(rp.rig.leftLegPivot.rotation.x, rp.flying ? 0.3 : 0, 10, dt);
        rp.rig.rightLegPivot.rotation.x = THREE.MathUtils.damp(rp.rig.rightLegPivot.rotation.x, rp.flying ? 0.25 : 0, 10, dt);
        rp.rig.leftArmPivot.rotation.x = THREE.MathUtils.damp(rp.rig.leftArmPivot.rotation.x, 0, 10, dt);
      }

      if (rp.swingTimer > 0) {
        rp.swingTimer = Math.max(0, rp.swingTimer - dt);
        const t = 1 - rp.swingTimer / 0.24;
        rp.rig.rightArmPivot.rotation.x = -Math.sin(t * Math.PI) * 1.45;
      } else {
        rp.rig.rightArmPivot.rotation.x = THREE.MathUtils.damp(rp.rig.rightArmPivot.rotation.x, 0, 10, dt);
      }

      rp.rig.setCoreAttackVisual(rp.coreActive, this.elapsed, rp.flying || rp.y > 0.2);
      rp.labelSprite.position.set(rp.x, rp.y + (rp.downed ? 1.8 : 2.65), rp.z);
    }
  }

  private updateMultiplayerZombies(dt: number) {
    const blend = 1 - Math.exp(-14 * dt);
    for (const z of this.zombies) {
      const prevX = z.x;
      const prevZ = z.z;
      if (z.mpTargetX !== undefined) z.x = THREE.MathUtils.lerp(z.x, z.mpTargetX, blend);
      if (z.mpTargetY !== undefined) z.y = THREE.MathUtils.lerp(z.y, z.mpTargetY, blend);
      if (z.mpTargetZ !== undefined) z.z = THREE.MathUtils.lerp(z.z, z.mpTargetZ, blend);
      if (z.mpTargetYaw !== undefined) {
        let dYaw = z.mpTargetYaw - z.yaw;
        while (dYaw > Math.PI) dYaw -= Math.PI * 2;
        while (dYaw < -Math.PI) dYaw += Math.PI * 2;
        z.yaw += dYaw * blend;
      }
      z.hitFlash = Math.max(0, z.hitFlash - dt);
      const speed = Math.hypot(z.x - prevX, z.z - prevZ) / Math.max(0.001, dt);
      z.walkPhase += dt * Math.max(1.2, speed * 2.1);
      const swing = Math.sin(z.walkPhase) * (speed > 0.35 ? 0.65 : 0.08);
      z.rig.root.position.set(z.x, z.y, z.z);
      z.rig.root.rotation.y = z.yaw;
      z.rig.leftLegPivot.rotation.x = swing;
      z.rig.rightLegPivot.rotation.x = -swing;
      z.rig.fireMesh.visible = z.burnTimer > 0;
      if (z.burnTimer > 0) z.rig.fireMesh.rotation.y += dt * 7;
      if (z.hitFlash > 0) {
        for (let m = 0; m < z.rig.flashMaterials.length; m++) {
          z.rig.flashMaterials[m].color.copy(_hitTint);
        }
      } else {
        for (let m = 0; m < z.rig.flashMaterials.length; m++) {
          z.rig.flashMaterials[m].color.copy(z.rig.baseColors[m]);
        }
      }
    }
  }

  // --- Public API for React UI ---

  public setOnScoreSync(
    cb:
      | ((payload: {
          deltaPoints: number;
          matchScore: number;
          reachedWave: number;
          isFinal: boolean;
          wonNormalMode: boolean;
          wonHardMode: boolean;
          wonChristmasMode: boolean;
          wonCrossover01Mode: boolean;
        }) => void)
      | null,
  ) {
    this.onScoreSync = cb;
  }

  public flushScoreSync(isFinal = false) {
    this.scoreSyncTimer = 0;
    if (this.mode === 'tutorial' || this.isBanned || !this.onScoreSync) return;
    const delta = Math.max(0, Math.floor(this.score) - this.syncedScoreInMatch);
    const wave = this.getActiveWaveNumber();
    const wonNormalMode = this.mode === 'normal' && this.phase === 'victory';
    const wonHardMode = this.mode === 'hard' && this.phase === 'victory';
    const wonChristmasMode = this.mode === 'christmas' && this.phase === 'victory';
    const wonCrossover01Mode = this.mode === 'crossover_01' && this.phase === 'victory';
    if (
      delta <= 0 &&
      !isFinal &&
      !wonNormalMode &&
      !wonHardMode &&
      !wonChristmasMode &&
      !wonCrossover01Mode
    ) {
      return;
    }
    if (
      delta <= 0 &&
      this.score <= 0 &&
      wave <= 1 &&
      !wonNormalMode &&
      !wonHardMode &&
      !wonChristmasMode &&
      !wonCrossover01Mode
    ) {
      return;
    }
    this.syncedScoreInMatch += delta;
    this.onScoreSync({
      deltaPoints: delta,
      matchScore: Math.floor(this.score),
      reachedWave: wave,
      isFinal,
      wonNormalMode,
      wonHardMode,
      wonChristmasMode,
      wonCrossover01Mode,
    });
  }

  public setBanned(banned: boolean) {
    this.isBanned = banned;
    if (banned && this.phase !== 'title') {
      this.forceReturnToTitle();
    }
  }

  public forceReturnToTitle() {
    this.isMultiplayer = false;
    this.mpPlayerId = null;
    this.mpSnapshot = null;
    this.mpDowned = false;
    this.mpReviveProgress = 0;
    this.steve.root.rotation.z = 0;
    this.clearRemotePlayers();
    this.phase = 'title';
    this.canvasAttackDown = false;
    this.analogState = { moveX: 0, moveZ: 0, attacking: false, blasting: false };
    this.keys.clear();
    this.sprintToggled = false;
    this.pCoreActiveTimer = 0;
    this.pCoreCooldown = 0;
    this.pCoreTickTimer = 0;
    this.pFlightActiveTimer = 0;
    this.pFlightCooldown = 0;
    this.pFlightTrailTimer = 0;
    this.pBlasterLaserTimer = 0;
    this.pBlasterLaserTickTimer = 0;
    this.steve.setCoreAttackVisual(false, this.elapsed, false);
    this.steve.setBlasterLaserVisual(false, this.elapsed, false);
    this.steve.coreBeamGroup.rotation.x = 0;
    this.banner = null;
    this.bannerTimer = 0;
    this.enchantChoices = [];
    this.world.setWinterTheme(false);
    this.restoreSavedAccountLoadout();
    this.spawnTitleShowcase();
    this.emitHud();
  }

  private restoreSavedAccountLoadout() {
    if (this.savedAccountLoadout) {
      this.applyLoadoutInternal(
        this.savedAccountLoadout.characterId,
        this.savedAccountLoadout.items,
      );
    }
  }

  public applyAccountLoadout(characterId: CharacterId, items: ItemId[]) {
    this.savedAccountLoadout = { characterId, items: [...items] };
    if (
      this.mode === 'crossover_01' &&
      (this.phase === 'playing' || this.phase === 'paused' || this.phase === 'enchant')
    ) {
      // Crossover 01 forces classic Steve while the match is active
      this.applyLoadoutInternal('steve', ['diamond_sword']);
      return;
    }
    this.applyLoadoutInternal(characterId, items);
  }

  private applyLoadoutInternal(characterId: CharacterId, items: ItemId[]) {
    const rawMeta = getCharacterMeta(characterId);
    const meta = rawMeta.hidePhoto ? getCharacterMeta('steve') : rawMeta;
    this.activeCharacterId = meta.id;
    this.steve.setCharacterAppearance(meta.id);
    this.playerScale = meta.scale || 1.0;
    this.playerBaseHp = meta.baseHp;
    this.playerBaseDamage = meta.baseDamage;
    this.playerSwordBaseDamage =
      meta.swordBaseDamage ??
      (meta.weaponType === 'blaster' ? (meta.hasCoreAttack ? 475 : 100) : meta.baseDamage);
    this.playerCoreBaseDamage = meta.coreBaseDamage ?? 600;
    this.characterSpeedMult = meta.speedMult ?? 1.0;
    this.playerWeaponType = meta.weaponType;
    this.playerArmCannonStyle = meta.armCannonStyle ?? 'blaster';
    this.playerDualWield = Boolean(meta.dualWield);
    this.playerHasCoreAttack = Boolean(meta.hasCoreAttack);
    this.playerHasFlight = Boolean(meta.hasFlight);
    this.playerHasSummons = Boolean(meta.hasSummons);
    this.playerMaxSummons = meta.maxSummons ?? 10;
    this.playerHasTransformAbility = Boolean(meta.hasTransformAbility);
    this.playerMaxConvertedAllies = meta.maxConvertedAllies ?? 14;
    if (meta.id !== 'blaster_steve') {
      this.blasterMode = 'shot';
      this.pBlasterLaserTimer = 0;
      this.pBlasterLaserTickTimer = 0;
      this.steve.setBlasterLaserVisual(false, this.elapsed, false);
    }
    if (!this.playerHasCoreAttack) {
      this.pCoreActiveTimer = 0;
      this.pCoreCooldown = 0;
      this.pCoreTickTimer = 0;
      this.steve.setCoreAttackVisual(false, this.elapsed, false);
      this.steve.coreBeamGroup.rotation.x = 0;
    }
    if (!this.playerHasFlight) {
      this.pFlightActiveTimer = 0;
      this.pFlightCooldown = 0;
      this.pFlightTrailTimer = 0;
    }
    if (!this.playerHasSummons && !this.playerHasTransformAbility) {
      this.pSummonCooldown = 0;
      for (const a of this.allies) {
        this.scene.remove(a.rig.root);
        a.rig.dispose();
      }
      this.allies = [];
    }

    const bestSword = getBestSwordFromItems(items);
    this.activeSwordId = bestSword.id;
    this.activeSwordLabel = meta.hasTransformAbility
      ? this.oioioiMode === 'transform'
        ? 'Conversão Vermelha'
        : 'Chamas do Oioioi'
      : meta.hasCoreAttack
      ? meta.weaponType === 'blaster'
        ? 'Núcleo + Blaster + Espada'
        : 'Espada + Núcleo'
      : meta.weaponType === 'cannon'
      ? 'Canhão do Tanque'
      : meta.weaponType === 'blaster'
      ? meta.armCannonStyle === 'enderman'
        ? 'Canhão + Espada'
        : 'Blaster + Espada'
      : meta.weaponType === 'bow'
      ? 'Arco e Flecha'
      : meta.weaponType === 'fists'
      ? 'Punhos de Ferro'
      : meta.dualWield
      ? 'Espadas Duplas'
      : bestSword.label;
    this.steve.tankGroup.position.y = 0;
    this.steve.tankGroup.rotation.x = 0;
    this.steve.tankBarrelGroup.position.z = 0.56;
    this.swordDamageMult = bestSword.damageMult;
    this.swordCooldownMult = bestSword.cooldownMult;
    this.rewardMult = bestSword.rewardMult;
    this.hasInnateFire = items.includes('flame_blade');
    this.itemSpeedMult = items.includes('swift_boots') ? 1.16 : 1.0;
    this.damageReduction = items.includes('iron_crest') ? 5 : 0;

    this.bonusMaxHp = items.includes('vitality_charm') ? 40 : 0;
    const prevMaxHp = this.maxHp;
    const targetMaxHp = this.playerBaseHp + this.bonusMaxHp + this.enchantLevels.vitality * 40;
    if (targetMaxHp !== prevMaxHp) {
      this.maxHp = targetMaxHp;
      if (this.phase === 'title' || this.phase === 'modes') {
        this.hp = this.maxHp;
      } else {
        const diff = targetMaxHp - prevMaxHp;
        this.hp = Math.min(this.maxHp, Math.max(1, this.hp + Math.max(0, diff)));
      }
    }

    this.steve.setSwordVisual(
      bestSword.bladeColor,
      bestSword.edgeColor,
      bestSword.emissiveColor,
    );

    const hasSwordEnchant =
      this.enchantLevels.sharpness > 0 ||
      this.enchantLevels.sweeping > 0 ||
      this.enchantLevels.knockback > 0;
    this.steve.setEnchantGlow(
      hasSwordEnchant,
      this.enchantLevels.fire_aspect > 0 || this.hasInnateFire,
    );
    this.emitHud();
  }

  public previewCharacterAppearance(characterId: CharacterId) {
    const rawMeta = getCharacterMeta(characterId);
    const meta = rawMeta.hidePhoto ? getCharacterMeta('steve') : rawMeta;
    this.activeCharacterId = meta.id;
    this.steve.setCharacterAppearance(meta.id);
    this.steve.tankGroup.position.y = 0;
    this.steve.tankGroup.rotation.x = 0;
    this.steve.tankBarrelGroup.position.z = 0.56;
    this.playerScale = meta.scale || 1.0;
  }

  public openModeSelect() {
    if (this.isBanned) return;
    this.audio.unlock();
    const wasPlaying = this.phase !== 'title' && this.phase !== 'modes';
    if (wasPlaying) {
      this.flushScoreSync(true);
    }
    this.phase = 'modes';
    this.canvasAttackDown = false;
    this.analogState = { moveX: 0, moveZ: 0, attacking: false, blasting: false };
    this.keys.clear();
    this.sprintToggled = false;
    this.banner = null;
    this.bannerTimer = 0;
    this.enchantChoices = [];
    this.world.setWinterTheme(false);
    this.restoreSavedAccountLoadout();
    if (wasPlaying) {
      this.waveManager.reset(this.mode);
      this.spawnTitleShowcase();
    }
    this.emitHud();
  }

  public returnToTitle() {
    this.phase = 'title';
    this.world.setWinterTheme(false);
    this.restoreSavedAccountLoadout();
    this.emitHud();
  }

  public startGame() {
    this.startMode(this.mode);
  }

  public startMode(mode: GameMode) {
    if (this.isBanned) return;
    // Save any unsynced points before restarting from an active or paused match
    if (this.phase === 'playing' || this.phase === 'paused' || this.phase === 'enchant') {
      this.flushScoreSync(true);
    }
    this.audio.unlock();
    this.clearDynamicEntities();

    this.mode = mode;
    this.world.setWinterTheme(mode === 'christmas');
    this.phase = 'playing';
    if (mode === 'crossover_01') {
      this.applyLoadoutInternal('steve', ['diamond_sword']);
    } else {
      this.restoreSavedAccountLoadout();
    }
    this.px = 0;
    this.py = 0;
    this.pz = 1.6;
    this.pvx = 0;
    this.pvy = 0;
    this.pvz = 0;
    this.pYaw = 0;
    this.pSwingTimer = 0;
    this.pAttackCooldown = 0;
    this.pBlasterTimer = 0;
    this.pBlasterCooldown = 0;
    this.pBlasterLaserTimer = 0;
    this.pBlasterLaserTickTimer = 0;
    this.steve.setBlasterLaserVisual(false, this.elapsed, false);
    this.pCoreActiveTimer = 0;
    this.pCoreCooldown = 0;
    this.pCoreTickTimer = 0;
    this.pFlightActiveTimer = 0;
    this.pFlightCooldown = 0;
    this.pFlightTrailTimer = 0;
    this.pSummonCooldown = 0;
    this.summonRotateIndex = 0;
    this.steve.setCoreAttackVisual(false, this.elapsed, false);
    this.steve.coreBeamGroup.rotation.x = 0;
    this.pHurtInvuln = 0.8;
    this.pHurtFlash = 0;
    this.pDodgeTimer = 0;
    this.sprintToggled = false;
    this.maxHp = this.playerBaseHp + this.bonusMaxHp;
    this.hp = this.maxHp;
    this.stamina = 100;
    this.score = 0;
    this.syncedScoreInMatch = 0;
    this.scoreSyncTimer = 0;
    this.zombiesKilled = 0;
    this.xp = 0;
    this.xpToNext = 45;
    this.level = 1;
    this.enchantLevels = {
      sharpness: 0,
      fire_aspect: 0,
      sweeping: 0,
      knockback: 0,
      swiftness: 0,
      vitality: 0,
    };
    this.enchantChoices = [];
    this.combo = 0;
    this.comboTimer = 0;
    this.damageFlash = 0;
    this.healFlash = 0;
    this.screenShake = 0;
    this.critPopup = null;
    this.camOrbitYaw = 0;
    this.analogState = { moveX: 0, moveZ: 0, attacking: false, blasting: false };
    this.canvasAttackDown = false;

    // Reset tutorial state
    this.tutorialStepIndex = 0;
    this.tutorialMoveDist = 0;
    this.tutorialSprintTime = 0;
    this.tutorialKills = 0;
    this.tutorialZombiesSpawned = false;
    this.tutorialCompleteTimer = 0;

    this.steve.root.position.set(this.px, 0, this.pz);
    this.steve.bodyGroup.rotation.x = 0;
    this.steve.setEnchantGlow(false, this.hasInnateFire);

    this.waveManager.startGame(mode);
    if (mode === 'tutorial') {
      this.banner = null;
      this.bannerTimer = 0;
    } else if (mode === 'normal') {
      this.showBanner(
        'Modo Normal · 20 Ondas',
        'Onda 1/20 começando · 2 chefes (Ondas 10 e 20)',
        'wave',
        2.5,
      );
    } else if (mode === 'hard') {
      this.showBanner(
        'Modo Difícil · 30 Ondas',
        'Onda 1/30 começando · 3 chefes (Ondas 10, 20 e 30)',
        'wave',
        2.6,
      );
    } else if (mode === 'crossover_01') {
      this.showBanner(
        'Crossover 01 · Oioioi',
        '1 onda única · Personagem obrigatório: Steve',
        'boss',
        2.9,
      );
    } else if (mode === 'christmas') {
      this.showBanner(
        'Evento Natalino · 10 Ondas',
        'Onda 1/10 começando · Chefão: Zumbi Gigante Natalino',
        'wave',
        2.5,
      );
    } else {
      this.showBanner(
        'Modo Fácil · 10 Ondas',
        'Onda 1/10 começando · 4 zumbis · Chefão na onda 10',
        'wave',
        2.3,
      );
    }
    if (this.playerHasTransformAbility) {
      this.audio.playOioioiChant(true);
    }
    this.emitHud();
  }

  public advanceTutorialStep() {
    if (this.phase !== 'playing' || this.mode !== 'tutorial') return;
    this.audio.unlock();
    this.completeCurrentTutorialStep();
  }

  private completeCurrentTutorialStep() {
    if (this.mode !== 'tutorial' || this.tutorialCompleteTimer > 0) return;
    this.audio.playXpPickup();
    this.spawnBurst(this.px, this.py + 1.1, this.pz, 0x8dff5c, 12, 3.4);

    if (this.tutorialStepIndex < 4) {
      this.tutorialStepIndex += 1;
      if (this.tutorialStepIndex === 4 && !this.tutorialZombiesSpawned) {
        this.spawnTutorialZombies();
      }
      this.emitHud();
    } else {
      // Finished all 5 tutorial steps
      this.clearDynamicEntities();
      this.audio.playLevelUp();
      this.spawnBurst(this.px, this.py + 1.3, this.pz, 0xffe066, 24, 5.0);
      this.phase = 'victory';
      this.canvasAttackDown = false;
      this.analogState = { moveX: 0, moveZ: 0, attacking: false, blasting: false };
      this.keys.clear();
      this.emitHud();
    }
  }

  private spawnTutorialZombies() {
    this.tutorialZombiesSpawned = true;
    const angles = [-0.45, 0.55];
    for (const ang of angles) {
      const dist = 6.2;
      const zx = this.px + Math.sin(this.pYaw + ang) * dist;
      const zz = this.pz + Math.cos(this.pYaw + ang) * dist;
      const clampedDist = Math.hypot(zx, zz);
      const maxR = this.world.playableRadius - 1.5;
      const fx = clampedDist > maxR ? (zx / clampedDist) * maxR : zx;
      const fz = clampedDist > maxR ? (zz / clampedDist) * maxR : zz;

      const rig = createZombieRig('normal', this.textures);
      rig.root.position.set(fx, 0, fz);
      this.scene.add(rig.root);
      this.zombies.push({
        id: this.nextZombieId++,
        kind: 'normal',
        rig,
        x: fx,
        y: 0,
        z: fz,
        vx: 0,
        vz: 0,
        vy: 0,
        yaw: Math.atan2(this.px - fx, this.pz - fz),
        hp: 60,
        maxHp: 60,
        speed: 1.75,
        speedMultiplier: 0.6,
        damage: 10,
        radius: 0.48,
        attackCooldown: 0.9,
        hitFlash: 0,
        burnTimer: 0,
        burnTick: 0,
        walkPhase: Math.random() * Math.PI * 2,
        slamCooldown: 9,
        teleportCooldown: 9,
        rangedCooldown: 4,
        groanTimer: 4,
        creeperFuseTimer: 0,
        creeperFusing: false,
      });
      this.spawnBurst(fx, 0.35, fz, 0x62a844, 10, 2.8);
    }
    this.audio.playWaveStart(false);
  }

  private buildTutorialHudInfo(): TutorialStepInfo | null {
    if (this.mode !== 'tutorial') return null;
    const totalSteps = 5;
    switch (this.tutorialStepIndex) {
      case 0: {
        const pct = Math.min(100, Math.round((this.tutorialMoveDist / 3.0) * 100));
        return {
          step: 1,
          totalSteps,
          actionKey: 'move',
          title: 'Andar pela vila',
          instruction: 'Arraste o analógico à esquerda (ou use WASD) para caminhar.',
          progressText: `${pct}%`,
        };
      }
      case 1: {
        const pct = Math.min(100, Math.round((this.tutorialSprintTime / 0.55) * 100));
        return {
          step: 2,
          totalSteps,
          actionKey: 'sprint',
          title: 'Correr mais rápido',
          instruction: 'Toque no botão Correr (ou tecla C) e mova-se para disparar.',
          progressText: `${pct}%`,
        };
      }
      case 2:
        return {
          step: 3,
          totalSteps,
          actionKey: 'jump',
          title: 'Pular e golpe crítico',
          instruction: 'Toque em Pular (ou Espaço). Atacar enquanto cai dá dano crítico!',
        };
      case 3:
        return {
          step: 4,
          totalSteps,
          actionKey: 'dodge',
          title: 'Esquivar de ataques',
          instruction: 'Toque em Esquivar (ou Shift) para dar um avanço invulnerável.',
        };
      default:
        return {
          step: 5,
          totalSteps,
          actionKey: 'attack',
          title: 'Atacar com a espada',
          instruction: 'Toque em Atacar (ou clique/J) para derrotar os zumbis de treino.',
          progressText: `${Math.min(this.tutorialTargets, this.tutorialKills)}/${this.tutorialTargets} zumbis`,
        };
    }
  }

  public togglePause() {
    if (this.isMultiplayer) return;
    if (this.phase === 'playing') {
      this.flushScoreSync(false);
      this.phase = 'paused';
      this.canvasAttackDown = false;
      this.analogState = { moveX: 0, moveZ: 0, attacking: false, blasting: false };
      this.keys.clear();
      this.emitHud();
    } else if (this.phase === 'paused') {
      this.phase = 'playing';
      this.lastFrameMs = performance.now();
      this.emitHud();
    }
  }

  public skipWaveCountdown() {
    if (this.phase !== 'playing') return;
    this.audio.unlock();
    if (this.isMultiplayer) {
      this.mpCallbacks?.onSkipCountdown();
      return;
    }
    if (this.waveManager.skipCountdown()) {
      this.emitHud();
    }
  }

  public setCameraMode(mode: CameraMode) {
    this.cameraMode = mode;
    this.steve.bodyGroup.visible = mode !== 'first';
    this.emitHud();
  }

  public cycleCameraMode() {
    const order: CameraMode[] = ['action', 'chase', 'first'];
    const idx = (order.indexOf(this.cameraMode) + 1) % order.length;
    this.setCameraMode(order[idx]);
  }

  public setTimePreset(preset: TimePreset) {
    this.timePreset = preset;
    this.emitHud();
  }

  public toggleMute() {
    this.audio.unlock();
    this.audio.setMuted(!this.audio.isMuted());
    this.emitHud();
  }

  public applyEnchantment(id: EnchantmentId) {
    if (this.phase !== 'enchant') return;
    this.audio.unlock();
    const cur = this.enchantLevels[id];
    const meta = ENCHANT_CATALOG[id];
    if (cur < meta.max) {
      this.enchantLevels[id] = cur + 1;
    }

    if (id === 'vitality') {
      this.maxHp += 40;
      this.hp = this.maxHp;
      this.healFlash = 0.7;
    }

    const hasSwordEnchant =
      this.enchantLevels.sharpness > 0 ||
      this.enchantLevels.sweeping > 0 ||
      this.enchantLevels.knockback > 0;
    const hasFire = this.enchantLevels.fire_aspect > 0 || this.hasInnateFire;
    this.steve.setEnchantGlow(hasSwordEnchant, hasFire);

    this.audio.playLevelUp();
    this.spawnBurst(this.px, this.py + 1.2, this.pz, 0xc28cff, 20, 4.8);
    this.showBanner(
      `${meta.name} ${toRoman(this.enchantLevels[id])}`,
      'Encantamento aplicado!',
      'level',
      2.1,
    );

    this.enchantChoices = [];
    this.phase = 'playing';
    this.lastFrameMs = performance.now();
    this.emitHud();
  }

  public setAnalogInput(partial: Partial<AnalogInputState>) {
    this.analogState = { ...this.analogState, ...partial };
  }

  public toggleSprint() {
    this.audio.unlock();
    if (this.phase !== 'playing') return;
    if (!this.sprintToggled && this.stamina < 4) return;
    this.sprintToggled = !this.sprintToggled;
    this.emitHud();
  }

  public setSprint(active: boolean) {
    this.audio.unlock();
    if (this.phase !== 'playing') return;
    if (active) {
      if (this.stamina < 4) return;
      if (!this.sprintToggled) {
        this.sprintToggled = true;
        this.emitHud();
      }
    } else if (this.sprintToggled) {
      this.sprintToggled = false;
      this.emitHud();
    }
  }

  public triggerJump() {
    this.audio.unlock();
    if (this.phase !== 'playing' || this.mpDowned) return;
    if (this.py <= 0.04) {
      this.pvy = 8.6;
      this.spawnBurst(this.px, 0.08, this.pz, 0xd2c49e, 6, 2.1);
      if (this.mode === 'tutorial' && this.tutorialStepIndex === 2) {
        this.completeCurrentTutorialStep();
      }
    }
  }

  public triggerDodge() {
    this.audio.unlock();
    if (this.phase !== 'playing' || this.mpDowned) return;
    if (this.stamina >= 32 && this.pDodgeTimer <= 0) {
      this.stamina = Math.max(0, this.stamina - 34);
      this.pDodgeTimer = 0.21;
      // Grant invulnerability frames during dodge so player can evade lunges & boss slams!
      this.pHurtInvuln = Math.max(this.pHurtInvuln, 0.34);

      const moveLen = Math.hypot(this.pvx, this.pvz);
      if (moveLen > 0.35) {
        this.pDodgeDirX = this.pvx / moveLen;
        this.pDodgeDirZ = this.pvz / moveLen;
      } else {
        this.pDodgeDirX = Math.sin(this.pYaw);
        this.pDodgeDirZ = Math.cos(this.pYaw);
      }
      this.pYaw = Math.atan2(this.pDodgeDirX, this.pDodgeDirZ);
      this.audio.playDash();
      this.spawnBurst(this.px, 0.3, this.pz, 0x9cf6ff, 12, 3.6);
      if (this.mode === 'tutorial' && this.tutorialStepIndex === 3) {
        this.completeCurrentTutorialStep();
      } else {
        this.emitHud();
      }
    }
  }

  public triggerAttack() {
    this.audio.unlock();
    if (this.phase !== 'playing' || this.mpDowned) return;
    this.swingSword();
  }

  public triggerBlaster() {
    this.audio.unlock();
    if (this.phase !== 'playing' || this.mpDowned || this.playerWeaponType !== 'blaster') return;
    if (this.activeCharacterId === 'blaster_steve' && this.blasterMode === 'laser') {
      this.triggerBlasterLaser();
      return;
    }
    this.shootBlaster();
  }

  public toggleBlasterMode() {
    this.audio.unlock();
    if (this.activeCharacterId !== 'blaster_steve') return;
    this.blasterMode = this.blasterMode === 'shot' ? 'laser' : 'shot';
    this.pBlasterLaserTimer = 0;
    this.pBlasterLaserTickTimer = 0;
    this.steve.setBlasterLaserVisual(false, this.elapsed, false);
    this.activeSwordLabel =
      this.blasterMode === 'laser' ? 'Laser do Blaster + Espada' : 'Blaster + Espada';
    this.audio.playCoreBeamStart();
    const fxColor = this.blasterMode === 'laser' ? 0x4ef3ff : 0x8efaff;
    this.spawnShockwave(this.px, this.pz, 1.9, fxColor);
    this.spawnBurst(this.px, this.py + 1.2 * this.playerScale, this.pz, fxColor, 10, 3.8);
    this.emitHud();
  }

  private triggerBlasterLaser() {
    const wasActive = this.pBlasterLaserTimer > 0;
    this.pBlasterLaserTimer = Math.max(this.pBlasterLaserTimer, 0.52);
    if (!wasActive) {
      this.pBlasterLaserTickTimer = 0;
      this.audio.playCoreBeamStart();
      this.spawnBurst(
        this.px + Math.sin(this.pYaw) * 0.55,
        this.py + 1.28 * this.playerScale,
        this.pz + Math.cos(this.pYaw) * 0.55,
        0x4ef3ff,
        8,
        3.2,
      );
    }
  }

  public triggerCoreAttack() {
    this.audio.unlock();
    if (
      this.phase !== 'playing' ||
      this.mpDowned ||
      !this.playerHasCoreAttack ||
      this.pCoreActiveTimer > 0 ||
      this.pCoreCooldown > 0
    ) {
      return;
    }
    this.pCoreActiveTimer = this.pCoreDuration;
    this.pCoreCooldown = this.pCoreMaxCooldown;
    this.pCoreTickTimer = 0;
    this.audio.playCoreBeamStart();
    this.spawnShockwave(this.px, this.pz, 2.4, 0x3ce4ef);
    this.spawnBurst(
      this.px + Math.sin(this.pYaw) * 0.45,
      this.py + 1.15 * this.playerScale,
      this.pz + Math.cos(this.pYaw) * 0.45,
      0x4ef3ff,
      14,
      4.4,
    );
    this.emitHud();
  }

  public triggerFlight() {
    this.audio.unlock();
    if (
      this.phase !== 'playing' ||
      this.mpDowned ||
      !this.playerHasFlight ||
      this.pFlightActiveTimer > 0 ||
      this.pFlightCooldown > 0
    ) {
      return;
    }
    this.pFlightActiveTimer = this.pFlightDuration;
    this.pFlightCooldown = this.pFlightMaxCooldown;
    this.pFlightTrailTimer = 0;
    this.pvy = 4.2;
    this.audio.playFlightStart();
    this.spawnShockwave(this.px, this.pz, 2.2, 0x4ef3ff);
    this.spawnBurst(this.px, this.py + 0.4, this.pz, 0x8efaff, 16, 4.6);
    this.emitHud();
  }

  public cycleSummonKind() {
    if (!this.playerHasSummons) return;
    const order: SummonSelection[] = ['auto', 'steve', 'large_steve', 'ninja_steve', 'bow_steve'];
    const idx = order.indexOf(this.selectedSummonKind);
    this.selectedSummonKind = order[(idx + 1) % order.length];
    this.emitHud();
  }

  public toggleOioioiMode() {
    this.audio.unlock();
    if (!this.playerHasTransformAbility) return;
    this.oioioiMode = this.oioioiMode === 'burn' ? 'transform' : 'burn';
    this.activeSwordLabel =
      this.oioioiMode === 'transform' ? 'Conversão Vermelha' : 'Chamas do Oioioi';
    this.audio.playOioioiChant(true);
    const fxColor = this.oioioiMode === 'transform' ? 0xe61919 : 0xff7729;
    this.spawnShockwave(this.px, this.pz, 2.2, fxColor);
    this.spawnBurst(this.px, this.py + 1.2 * this.playerScale, this.pz, fxColor, 14, 4.2);
    this.emitHud();
  }

  private isSteveAllyRig(rig: SteveRig | ZombieRig): rig is SteveRig {
    return 'hitMaterials' in rig;
  }

  private convertZombieToRedAlly(z: ZombieEntity) {
    const idx = this.zombies.indexOf(z);
    if (idx === -1) return;

    // Respect cap by releasing the oldest converted red ally if full
    const convertedAllies = this.allies.filter((a) => a.isConvertedRed);
    if (convertedAllies.length >= this.playerMaxConvertedAllies) {
      const oldest = convertedAllies[0];
      const aIdx = this.allies.indexOf(oldest);
      if (aIdx !== -1) {
        this.allies.splice(aIdx, 1);
      }
      this.scene.remove(oldest.rig.root);
      oldest.rig.dispose();
      this.spawnBurst(oldest.x, 1.0 * oldest.scale, oldest.z, 0xe61919, 10, 3.2);
    }

    const zx = z.x;
    const zy = z.y;
    const zz = z.z;
    const zYaw = z.yaw;
    const zKind = z.kind;
    const zMaxHp = z.maxHp;
    const zDmg = z.damage;
    const zSpeed = z.speed;
    const zRadius = z.radius;

    this.zombies.splice(idx, 1);
    this.scene.remove(z.rig.root);
    z.rig.dispose();

    const redRig = createZombieRig(zKind, this.textures, true);
    redRig.root.position.set(zx, zy, zz);
    redRig.root.rotation.y = zYaw;
    redRig.hpBarBg.visible = true;
    this.scene.add(redRig.root);

    const allyMaxHp = Math.max(220, Math.round(zMaxHp * 1.4));
    const allyDamage = Math.max(95, Math.round(zDmg * 3.4));
    const allySpeed = Math.max(3.65, zSpeed * 1.25);

    this.allies.push({
      id: this.nextAllyId++,
      kind: 'steve',
      rig: redRig,
      isConvertedRed: true,
      zombieKind: zKind,
      hpBarBg: redRig.hpBarBg,
      hpBarFill: redRig.hpBarFill,
      x: zx,
      y: zy,
      z: zz,
      vx: 0,
      vy: 0,
      vz: 0,
      yaw: zYaw,
      hp: allyMaxHp,
      maxHp: allyMaxHp,
      speed: allySpeed,
      damage: allyDamage,
      radius: zRadius,
      scale: redRig.scaleFactor,
      walkPhase: Math.random() * Math.PI * 2,
      swingTimer: 0,
      swingDuration: 0.24,
      attackCooldown: 0.15,
      hitFlash: 0,
    });

    this.spawnShockwave(zx, zz, 2.0 * redRig.scaleFactor, 0xe61919);
    this.spawnBurst(zx, zy + 1.0 * redRig.scaleFactor, zz, 0xe61919, 18, 4.4);

    // Count conversion cleanly as zombie eliminated for wave & progression integrity
    this.zombiesKilled += 1;
    if (this.mode === 'tutorial') {
      this.tutorialKills += 1;
      this.combo += 1;
      this.comboTimer = 3.2;
      if (this.tutorialStepIndex === 4 && this.tutorialKills >= this.tutorialTargets) {
        this.tutorialCompleteTimer = 0.7;
        this.showBanner('Muito bem!', 'Você concluiu o treino de combate!', 'reward', 1.2);
      }
      this.emitHud();
      return;
    }

    this.waveManager.notifyZombieKilled();
    this.combo += 1;
    this.comboTimer = 3.2;

    const basePts =
      zKind === 'giant_skeleton'
        ? 250
        : zKind === 'enderman'
        ? 150
        : zKind === 'christmas_boss'
        ? 80
        : zKind === 'boss'
        ? 50
        : zKind === 'blaster_zombie'
        ? 42
        : zKind === 'large_zombie'
        ? 40
        : zKind === 'creeper'
        ? 32
        : zKind === 'tnt_blaster'
        ? 30
        : zKind === 'christmas_skeleton'
        ? 22
        : zKind === 'skeleton' || zKind === 'armored'
        ? 20
        : zKind === 'runner'
        ? 10
        : zKind === 'christmas_zombie'
        ? 8
        : 5;
    this.score += basePts;
    if (this.scoreSyncTimer <= 0) {
      this.scoreSyncTimer = 2.0;
    }
    this.saveRecords();

    const xpVal = Math.round(
      (zKind === 'giant_skeleton'
        ? 160
        : zKind === 'enderman'
        ? 120
        : zKind === 'christmas_boss'
        ? 70
        : zKind === 'boss'
        ? 58
        : zKind === 'large_zombie' || zKind === 'blaster_zombie'
        ? 40
        : zKind === 'creeper' || zKind === 'tnt_blaster'
        ? 32
        : 18) * this.rewardMult,
    );
    this.spawnPickup('xp', xpVal, zx, zz);
    this.emitHud();
  }

  public triggerSummon() {
    this.audio.unlock();
    if (this.isMultiplayer || this.mpDowned) {
      if (this.isMultiplayer && !this.mpDowned) {
        this.showBanner('Invocações', 'Disponíveis apenas no modo Solo', 'wave', 1.8);
      }
      return;
    }
    if (
      this.phase !== 'playing' ||
      !this.playerHasSummons ||
      this.pSummonCooldown > 0 ||
      this.allies.length >= this.playerMaxSummons
    ) {
      return;
    }

    const kind: SummonAllyKind =
      this.selectedSummonKind === 'auto'
        ? SUMMON_ROTATION[this.summonRotateIndex++ % SUMMON_ROTATION.length]
        : this.selectedSummonKind;

    const rig = createSteveRig(this.textures);
    rig.setCharacterAppearance(kind);
    const scale = kind === 'large_steve' ? 1.5 : 1.0;

    // Slight forward-arc offset around Commander Steve
    const spread = ((this.allies.length % 5) - 2) * 0.52;
    const spawnAngle = this.pYaw + spread;
    const spawnDist = kind === 'large_steve' ? 2.15 : 1.75;
    let sx = this.px + Math.sin(spawnAngle) * spawnDist;
    let sz = this.pz + Math.cos(spawnAngle) * spawnDist;
    const allyRadius = kind === 'large_steve' ? 0.58 : 0.42;
    this.resolveCircleCollisions(sx, sz, allyRadius, (nx, nz) => {
      sx = nx;
      sz = nz;
    });

    rig.root.position.set(sx, 0, sz);
    rig.root.rotation.y = this.pYaw;

    // Green floating HP bar attached cleanly to rig.root (disposed via rig.dispose())
    const barW = 0.84 * Math.max(0.95, scale * 0.88);
    const bgGeo = new THREE.PlaneGeometry(barW, 0.1);
    const bgMat = new THREE.MeshBasicMaterial({ color: 0x0f1610, side: THREE.DoubleSide });
    const fillGeo = new THREE.PlaneGeometry(barW - 0.04, 0.065);
    fillGeo.translate((barW - 0.04) / 2, 0, 0);
    const fillMat = new THREE.MeshBasicMaterial({ color: 0x5be84d, side: THREE.DoubleSide });
    const hpBarBg = new THREE.Mesh(bgGeo, bgMat);
    hpBarBg.position.y = 2.12 * scale;
    const hpBarFill = new THREE.Mesh(fillGeo, fillMat);
    hpBarFill.position.set(-(barW - 0.04) / 2, 0, 0.005);
    hpBarBg.add(hpBarFill);
    rig.root.add(hpBarBg);

    this.scene.add(rig.root);

    const maxHp =
      kind === 'large_steve'
        ? 340
        : kind === 'steve'
        ? 180
        : kind === 'ninja_steve'
        ? 150
        : 130;
    const damage =
      kind === 'large_steve'
        ? 120
        : kind === 'ninja_steve'
        ? 95
        : kind === 'bow_steve'
        ? 85
        : 65;
    const speed =
      kind === 'ninja_steve'
        ? 6.1
        : kind === 'steve'
        ? 4.9
        : kind === 'bow_steve'
        ? 4.6
        : 4.15;

    this.allies.push({
      id: this.nextAllyId++,
      kind,
      rig,
      hpBarBg,
      hpBarFill,
      x: sx,
      y: 0,
      z: sz,
      vx: 0,
      vy: 0,
      vz: 0,
      yaw: this.pYaw,
      hp: maxHp,
      maxHp,
      speed,
      damage,
      radius: allyRadius,
      scale,
      walkPhase: Math.random() * Math.PI * 2,
      swingTimer: 0,
      swingDuration: 0.24,
      attackCooldown: 0.2,
      hitFlash: 0,
    });

    this.pSummonCooldown = this.pSummonMaxCooldown;
    this.audio.playSummonAlly();
    const burstColor =
      kind === 'ninja_steve'
        ? 0xff584d
        : kind === 'bow_steve'
        ? 0x62e875
        : kind === 'large_steve'
        ? 0xf7c948
        : 0x4ef3ff;
    this.spawnShockwave(sx, sz, 1.9 * scale, burstColor);
    this.spawnBurst(sx, 0.9 * scale, sz, burstColor, 16, 4.2);
    this.emitHud();
  }

  // --- Event Handlers ---

  private handleResize() {
    if (this.disposed) return;
    const w = Math.max(1, this.container.clientWidth);
    const h = Math.max(1, this.container.clientHeight);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
    this.renderer.setPixelRatio(this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2));
  }

  private handleKeyDown(e: KeyboardEvent) {
    const code = e.code;
    if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(code)) {
      e.preventDefault();
    }
    this.audio.unlock();

    if (code === 'Escape' || code === 'KeyP') {
      if (this.phase === 'modes' && code === 'Escape') {
        this.returnToTitle();
      } else if (this.phase === 'playing' || this.phase === 'paused') {
        this.togglePause();
      }
      return;
    }

    if (code === 'KeyV' && this.phase === 'playing') {
      this.cycleCameraMode();
      return;
    }

    if (code === 'KeyM') {
      this.toggleMute();
      return;
    }

    if (code === 'KeyN' && this.phase === 'playing') {
      this.skipWaveCountdown();
      return;
    }

    if (this.phase === 'enchant') {
      if (code === 'Digit1' && this.enchantChoices[0]) this.applyEnchantment(this.enchantChoices[0].id);
      if (code === 'Digit2' && this.enchantChoices[1]) this.applyEnchantment(this.enchantChoices[1].id);
      if (code === 'Digit3' && this.enchantChoices[2]) this.applyEnchantment(this.enchantChoices[2].id);
      return;
    }

    if (this.phase === 'title' && (code === 'Enter' || code === 'Space')) {
      if (!this.isBanned) this.openModeSelect();
      return;
    }

    if ((this.phase === 'gameover' || this.phase === 'victory') && (code === 'Enter' || code === 'KeyR')) {
      if (!this.isBanned && !this.isMultiplayer) this.startMode(this.mode);
      return;
    }

    if (this.phase !== 'playing' || this.mpDowned) return;

    if (code === 'Space') {
      this.triggerJump();
    }
    if (code === 'KeyK' || code === 'ShiftLeft' || code === 'ShiftRight') {
      this.triggerDodge();
    }
    if ((code === 'KeyC' || code === 'KeyR') && !e.repeat) {
      this.toggleSprint();
    }
    if (code === 'KeyJ' || code === 'Enter') {
      this.swingSword();
    }
    if (code === 'KeyF' && this.playerWeaponType === 'blaster') {
      this.triggerBlaster();
    }
    if (code === 'KeyG' && !e.repeat) {
      if (this.playerHasCoreAttack) {
        this.triggerCoreAttack();
      } else if (this.playerHasSummons) {
        this.triggerSummon();
      }
    }
    if (code === 'KeyQ' && !e.repeat) {
      if (this.playerHasSummons) {
        this.cycleSummonKind();
      } else if (this.playerHasTransformAbility) {
        this.toggleOioioiMode();
      } else if (this.activeCharacterId === 'blaster_steve') {
        this.toggleBlasterMode();
      }
    }
    if (code === 'KeyT' && this.playerHasFlight && !e.repeat) {
      this.triggerFlight();
    }

    this.keys.add(code);
  }

  private handleKeyUp(e: KeyboardEvent) {
    this.keys.delete(e.code);
  }

  private handlePointerMove(e: PointerEvent) {
    if (this.isDraggingOrbit) {
      const dx = e.clientX - this.lastDragX;
      this.lastDragX = e.clientX;
      this.camOrbitYaw -= dx * 0.0075;
      return;
    }
    if (this.cameraMode === 'first' && this.phase === 'playing') {
      if (Math.abs(e.movementX) < 120) {
        this.camOrbitYaw -= e.movementX * 0.0045;
      }
    }
  }

  private handlePointerDown(e: PointerEvent) {
    this.audio.unlock();
    if (this.phase !== 'playing') return;

    if (e.button === 2) {
      this.isDraggingOrbit = true;
      this.lastDragX = e.clientX;
      return;
    }

    // Left click on the 3D scene also attacks smoothly with the sword
    if (e.button === 0) {
      this.canvasAttackDown = true;
      this.swingSword();
    }
  }

  private handlePointerUp(e: PointerEvent) {
    if (e.button === 2) {
      this.isDraggingOrbit = false;
    }
    if (e.button === 0) {
      this.canvasAttackDown = false;
    }
  }

  private handleWheel(e: WheelEvent) {
    e.preventDefault();
    if (this.phase !== 'playing') return;
    this.camZoom = THREE.MathUtils.clamp(this.camZoom + e.deltaY * 0.0008, 0.72, 1.38);
  }

  // --- Sword & Bow Combat ---

  private getEffectiveBaseDamage(): number {
    const sharpMult = 1 + this.enchantLevels.sharpness * 0.32;
    const weaponMult = this.playerWeaponType === 'sword' ? this.swordDamageMult : 1.0;
    return Math.round(this.playerBaseDamage * weaponMult * sharpMult);
  }

  private getEffectiveSwordDamage(): number {
    const sharpMult = 1 + this.enchantLevels.sharpness * 0.32;
    if (this.playerWeaponType === 'blaster') {
      return Math.round(this.playerSwordBaseDamage * this.swordDamageMult * sharpMult);
    }
    if (
      this.playerWeaponType === 'bow' ||
      this.playerWeaponType === 'fists' ||
      this.playerWeaponType === 'cannon'
    ) {
      return this.getEffectiveBaseDamage();
    }
    return Math.round(this.playerBaseDamage * this.swordDamageMult * sharpMult);
  }

  private getEffectiveCoreDamage(): number {
    const sharpMult = 1 + this.enchantLevels.sharpness * 0.32;
    return Math.round(this.playerCoreBaseDamage * sharpMult);
  }

  private shootArrow() {
    if (this.pAttackCooldown > 0) return;
    this.pSwingDuration = 0.24 * this.swordCooldownMult;
    this.pSwingTimer = this.pSwingDuration;
    this.pAttackCooldown = 0.36 * this.swordCooldownMult;
    this.audio.playBowShoot();

    let target: ZombieEntity | null = null;
    if (this.cameraMode !== 'first') {
      let nearestDist = 20;
      for (const z of this.zombies) {
        if (z.isDemo) continue;
        const d = Math.hypot(z.x - this.px, z.z - this.pz);
        if (d < nearestDist) {
          nearestDist = d;
          target = z;
        }
      }
      if (target) {
        this.pYaw = Math.atan2(target.x - this.px, target.z - this.pz);
      }
    }

    const isCrit = this.py > 0.16 && this.pvy < 1.8;
    const sharpMult = 1 + this.enchantLevels.sharpness * 0.32;
    const rawDmg = this.playerBaseDamage * sharpMult;
    const dmg = Math.round(isCrit ? rawDmg * 1.5 : rawDmg);
    const hasFire = this.enchantLevels.fire_aspect > 0 || this.hasInnateFire;
    const kbMult = 1 + this.enchantLevels.knockback * 0.4;
    const speed = 25 * (1 + this.enchantLevels.sweeping * 0.16);

    const fx = Math.sin(this.pYaw);
    const fz = Math.cos(this.pYaw);
    const startX = this.px + fx * 0.65 - fz * 0.24;
    const startY = this.py + 1.24 * this.playerScale;
    const startZ = this.pz + fz * 0.65 + fx * 0.24;

    let vy = 0.35;
    if (target) {
      const distXZ = Math.max(0.5, Math.hypot(target.x - startX, target.z - startZ));
      const flightT = distXZ / speed;
      const targetY =
        target.y +
        (target.kind === 'enderman'
          ? 2.1
          : target.kind === 'giant_skeleton'
          ? 2.0
          : target.kind === 'boss' || target.kind === 'christmas_boss'
          ? 1.65
          : target.kind === 'large_zombie'
          ? 1.6
          : target.kind === 'tnt_blaster' || target.kind === 'blaster_zombie'
          ? 1.2
          : target.kind === 'runner'
          ? 0.68
          : 1.05);
      // Slight upward lead to counter arrow gravity
      vy = (targetY - startY + 0.5 * 2.6 * flightT * flightT) / flightT;
      vy = THREE.MathUtils.clamp(vy, -5, 7);
    }

    const group = new THREE.Group();
    const shaft = new THREE.Mesh(this.arrowShaftGeo, this.arrowShaftMat);
    group.add(shaft);
    const tip = new THREE.Mesh(
      this.arrowTipGeo,
      hasFire ? this.arrowFireTipMat : this.arrowTipMat,
    );
    tip.position.z = 0.4;
    group.add(tip);
    const flH = new THREE.Mesh(this.arrowFletchHGeo, this.arrowFeatherMat);
    flH.position.z = -0.32;
    group.add(flH);
    const flV = new THREE.Mesh(this.arrowFletchVGeo, this.arrowFeatherMat);
    flV.position.z = -0.32;
    group.add(flV);

    group.position.set(startX, startY, startZ);
    group.lookAt(startX + fx * speed, startY + vy, startZ + fz * speed);
    this.scene.add(group);

    this.arrows.push({
      group,
      x: startX,
      y: startY,
      z: startZ,
      vx: fx * speed,
      vy,
      vz: fz * speed,
      damage: dmg,
      knockback: (isCrit ? 6.2 : 4.2) * kbMult,
      isCrit,
      hasFire,
      age: 0,
      maxAge: 1.5,
    });

    this.spawnBurst(startX, startY, startZ, hasFire ? 0xff8a30 : 0xf2e4c4, 3, 2.2);
  }

  private updateArrows(dt: number) {
    for (let i = this.arrows.length - 1; i >= 0; i--) {
      const a = this.arrows[i];
      a.age += dt;
      if (!a.isBolt && !a.isCannonShell) {
        a.vy -= 2.6 * dt;
      }
      const prevX = a.x;
      const prevY = a.y;
      const prevZ = a.z;
      a.x += a.vx * dt;
      a.y += a.vy * dt;
      a.z += a.vz * dt;

      a.group.position.set(a.x, a.y, a.z);
      a.group.lookAt(a.x + a.vx, a.y + a.vy, a.z + a.vz);

      if (a.isCannonShell) {
        if (Math.random() < 0.78) {
          this.spawnBurst(a.x, a.y, a.z, Math.random() < 0.5 ? 0xff8b2b : 0x454a52, 1, 1.8);
        }
      } else if (a.isBolt && Math.random() < 0.65) {
        this.spawnBurst(
          a.x,
          a.y,
          a.z,
          a.isOrangeBlast ? (Math.random() < 0.5 ? 0xff8c24 : 0xffdf70) : a.hasFire ? 0xff7b29 : 0x52f4ff,
          1,
          a.isOrangeBlast ? 1.8 : 1.4,
        );
      } else if (a.hasFire && Math.random() < 0.45) {
        this.spawnBurst(a.x, a.y, a.z, 0xff7b29, 1, 1.1);
      }

      let remove = false;
      const segX = a.x - prevX;
      const segY = a.y - prevY;
      const segZ = a.z - prevZ;
      const segLenSqXZ = segX * segX + segZ * segZ;

      // Check zombie hit FIRST using swept 3D segment vs cylinder so steep downward shots never tunnel or miss at ground level
      for (let zi = this.zombies.length - 1; zi >= 0; zi--) {
        const z = this.zombies[zi];
        if (z.isDemo) continue;
        const zTop =
          z.y +
          (z.kind === 'giant_skeleton'
            ? 4.0
            : z.kind === 'enderman'
            ? 3.9
            : z.kind === 'boss' || z.kind === 'christmas_boss'
            ? 3.4
            : z.kind === 'crossover_01_boss'
            ? 3.15
            : z.kind === 'large_zombie'
            ? 3.05
            : z.kind === 'tnt_blaster' || z.kind === 'blaster_zombie'
            ? 2.38
            : z.kind === 'skeleton' || z.kind === 'red_skeleton' || z.kind === 'christmas_skeleton'
            ? 2.2
            : z.kind === 'runner'
            ? 1.55
            : 2.15);
        const yMin = z.y - 0.25;

        let tLo = 0;
        let tHi = 1;
        if (Math.abs(segY) > 1e-5) {
          const tA = (yMin - prevY) / segY;
          const tB = (zTop - prevY) / segY;
          tLo = Math.max(0, Math.min(tA, tB));
          tHi = Math.min(1, Math.max(tA, tB));
        } else if (prevY < yMin || prevY > zTop) {
          continue;
        }
        if (tLo > tHi) continue;

        let tBest = (tLo + tHi) * 0.5;
        if (segLenSqXZ > 1e-6) {
          const tXZ = ((z.x - prevX) * segX + (z.z - prevZ) * segZ) / segLenSqXZ;
          tBest = THREE.MathUtils.clamp(tXZ, tLo, tHi);
        }

        const hitX = prevX + segX * tBest;
        const hitY = prevY + segY * tBest;
        const hitZ = prevZ + segZ * tBest;
        const dx = hitX - z.x;
        const dz = hitZ - z.z;
        const hitR = z.radius + (a.isCannonShell ? 0.68 : a.isBolt ? 0.58 : 0.46);

        if (dx * dx + dz * dz <= hitR * hitR && hitY >= yMin && hitY <= zTop) {
          if (a.isCannonShell) {
            this.detonateTankShell(
              hitX,
              hitY,
              hitZ,
              z,
              a.damage,
              a.knockback,
              a.isCrit,
              a.hasFire,
            );
          } else {
            this.damageZombie(z, a.damage, a.knockback, a.isCrit, a.hasFire);
            const boltColor = a.isOrangeBlast ? 0xff841c : a.hasFire ? 0xff7029 : 0x52f4ff;
            this.spawnBurst(
              hitX,
              hitY,
              hitZ,
              a.isBolt ? boltColor : a.hasFire ? 0xff7029 : 0xfff3c4,
              a.isOrangeBlast ? 12 : a.isBolt ? 9 : 6,
              a.isOrangeBlast ? 4.8 : a.isBolt ? 4.2 : 3.2,
            );
            if (a.isBolt) {
              this.spawnShockwave(z.x, z.z, a.isOrangeBlast ? 1.65 : 1.35, boltColor);
            }
            if (a.isCrit) {
              this.critCounter += 1;
              this.critPopup = { id: this.critCounter, text: `CRÍTICO! ${a.damage}` };
              this.critPopupTimer = 0.72;
              this.screenShake = Math.max(this.screenShake, 0.18);
            } else {
              this.screenShake = Math.max(this.screenShake, a.isOrangeBlast ? 0.14 : a.isBolt ? 0.11 : 0.06);
            }
          }
          remove = true;
          break;
        }
      }

      if (!remove) {
        const outR = this.world.playableRadius + 2;
        if (a.y <= 0.08) {
          if (a.isCannonShell) {
            this.detonateTankShell(a.x, 0.25, a.z, null, a.damage, a.knockback, a.isCrit, a.hasFire);
          }
          remove = true;
        } else if (a.age >= a.maxAge || a.x * a.x + a.z * a.z > outR * outR) {
          remove = true;
        }
      }

      // Check obstacle impact only below obstacle canopy/crate height so elevated shots clear low props
      if (!remove && a.y < 2.25) {
        for (let oi = 0; oi < this.world.obstacles.length; oi++) {
          const o = this.world.obstacles[oi];
          const dx = a.x - o.x;
          const dz = a.z - o.z;
          const minD = o.radius + 0.1;
          if (dx * dx + dz * dz < minD * minD) {
            if (a.isCannonShell) {
              this.detonateTankShell(a.x, a.y, a.z, null, a.damage, a.knockback, a.isCrit, a.hasFire);
            } else {
              this.spawnBurst(
                a.x,
                a.y,
                a.z,
                a.isOrangeBlast ? 0xff841c : a.isBolt ? 0x52f4ff : 0xd4b589,
                5,
                2.8,
              );
            }
            remove = true;
            break;
          }
        }
      }

      if (remove) {
        this.scene.remove(a.group);
        this.arrows.splice(i, 1);
      }
    }
  }

  private getZombieAimY(z: ZombieEntity): number {
    return (
      z.y +
      (z.kind === 'enderman'
        ? 2.1
        : z.kind === 'giant_skeleton'
        ? 2.0
        : z.kind === 'boss' || z.kind === 'christmas_boss'
        ? 1.65
        : z.kind === 'large_zombie'
        ? 1.6
        : z.kind === 'tnt_blaster' || z.kind === 'blaster_zombie'
        ? 1.2
        : z.kind === 'runner'
        ? 0.68
        : 1.05)
    );
  }

  private findBlasterTarget(maxDist = 28): ZombieEntity | null {
    if (this.cameraMode === 'first') {
      const fx = Math.sin(this.pYaw);
      const fz = Math.cos(this.pYaw);
      let best: ZombieEntity | null = null;
      let bestScore = Infinity;
      for (const z of this.zombies) {
        if (z.isDemo) continue;
        const dx = z.x - this.px;
        const dz = z.z - this.pz;
        const d = Math.hypot(dx, dz);
        if (d > maxDist || d < 0.01) continue;
        const dot = (dx * fx + dz * fz) / d;
        if (dot < 0.68) continue;
        const score = d * (1.25 - dot * 0.45);
        if (score < bestScore) {
          bestScore = score;
          best = z;
        }
      }
      return best;
    }

    let target: ZombieEntity | null = null;
    let nearestDist = maxDist;
    for (const z of this.zombies) {
      if (z.isDemo) continue;
      const d = Math.hypot(z.x - this.px, z.z - this.pz);
      if (d < nearestDist) {
        nearestDist = d;
        target = z;
      }
    }
    return target;
  }

  private getTitanBlasterAimAngles(
    target: ZombieEntity | null,
    airborne: boolean,
  ): { rotX: number; rotY: number } {
    if (!target) {
      return {
        rotX: airborne ? -0.74 : -0.96,
        rotY: -0.04,
      };
    }
    const shoulderY = this.py + 1.37 * this.playerScale;
    const targetY = this.getZombieAimY(target);
    const distXZ = Math.max(0.8, Math.hypot(target.x - this.px, target.z - this.pz));
    const pitchDown = Math.atan2(shoulderY - targetY, distXZ);
    const rotX = THREE.MathUtils.clamp(-Math.PI / 2 + pitchDown, -1.48, -0.35);
    const yawInward = Math.atan2(0.57 * this.playerScale, Math.max(1.3, distXZ));
    const rotY = -THREE.MathUtils.clamp(yawInward, 0.04, 0.45);
    return { rotX, rotY };
  }

  private shootBlaster() {
    if (this.playerWeaponType !== 'blaster' || this.pBlasterCooldown > 0) return;
    this.pBlasterDuration = 0.22 * this.swordCooldownMult;
    this.pBlasterTimer = this.pBlasterDuration;
    this.pBlasterCooldown = 0.42 * this.swordCooldownMult;
    this.mpBlasterSeq += 1;
    this.audio.playPlayerBlaster();

    const target = this.findBlasterTarget(28);
    if (target && this.cameraMode !== 'first') {
      this.pYaw = Math.atan2(target.x - this.px, target.z - this.pz);
    }

    const isCrit = this.py > 0.16 && this.pvy < 1.8;
    const sharpMult = 1 + this.enchantLevels.sharpness * 0.32;
    const rawDmg = this.playerBaseDamage * sharpMult;
    const dmg = Math.round(isCrit ? rawDmg * 1.5 : rawDmg);
    const hasFire = this.enchantLevels.fire_aspect > 0 || this.hasInnateFire;
    const kbMult = 1 + this.enchantLevels.knockback * 0.4;
    const speed = 34 * (1 + this.enchantLevels.sweeping * 0.16);

    const fx = Math.sin(this.pYaw);
    const fz = Math.cos(this.pYaw);
    const isUpgradedTitan =
      this.activeCharacterId === 'titan_steve' ||
      this.activeCharacterId === 'upgraded_titan_steve';
    const isFlying = this.playerHasFlight && this.pFlightActiveTimer > 0;

    // Snap rig orientation & left-arm aim onto the target before sampling the 3D muzzle tip
    this.steve.root.position.set(this.px, this.py, this.pz);
    this.steve.root.rotation.y = this.pYaw;
    if (isUpgradedTitan) {
      const aim = this.getTitanBlasterAimAngles(target, isFlying || this.py > 0.35);
      this.steve.leftArmPivot.rotation.x = aim.rotX;
      this.steve.leftArmPivot.rotation.y = aim.rotY;
    } else {
      this.steve.leftArmPivot.rotation.x = -1.52;
      this.steve.leftArmPivot.rotation.y = -0.02;
    }
    const isEndermanCannon = this.playerArmCannonStyle === 'enderman';
    this.steve.root.updateMatrixWorld(true);
    (isEndermanCannon ? this.steve.endermanCannonMuzzle : this.steve.blasterMuzzle).getWorldPosition(
      _vecA,
    );

    const muzzleX = _vecA.x;
    const muzzleY = _vecA.y;
    const muzzleZ = _vecA.z;

    let startX = muzzleX;
    let startY = muzzleY;
    let startZ = muzzleZ;
    if (target) {
      const toTargetDot = (target.x - muzzleX) * fx + (target.z - muzzleZ) * fz;
      if (toTargetDot < 0.45) {
        // Point-blank guard: pull projectile origin back toward the shoulder so close zombies cannot sit behind the barrel tip
        startX = this.px + (fx * 0.1 + fz * 0.54) * this.playerScale;
        startY = this.py + 1.32 * this.playerScale;
        startZ = this.pz + (fz * 0.1 - fx * 0.54) * this.playerScale;
      }
    }

    let vx: number;
    let vy: number;
    let vz: number;
    if (target) {
      const targetY = this.getZombieAimY(target);
      const dx = target.x - startX;
      const dy = targetY - startY;
      const dz = target.z - startZ;
      const len = Math.max(0.001, Math.hypot(dx, dy, dz));
      vx = (dx / len) * speed;
      vy = (dy / len) * speed;
      vz = (dz / len) * speed;
    } else {
      const dirY = isUpgradedTitan ? (isFlying ? -0.45 : -0.26) : 0;
      const len = Math.hypot(fx, dirY, fz);
      vx = (fx / len) * speed;
      vy = (dirY / len) * speed;
      vz = (fz / len) * speed;
    }

    const group = new THREE.Group();
    const outer = new THREE.Mesh(
      isEndermanCannon ? this.cannonBoltGeo : this.blasterBoltGeo,
      isEndermanCannon
        ? this.cannonBoltMat
        : hasFire
        ? this.blasterFireBoltMat
        : this.blasterBoltMat,
    );
    const core = new THREE.Mesh(
      isEndermanCannon ? this.cannonBoltCoreGeo : this.blasterBoltCoreGeo,
      isEndermanCannon ? this.cannonBoltCoreMat : this.blasterCoreMat,
    );
    group.add(outer, core);
    group.position.set(startX, startY, startZ);
    group.lookAt(startX + vx, startY + vy, startZ + vz);
    this.scene.add(group);

    this.arrows.push({
      group,
      x: startX,
      y: startY,
      z: startZ,
      vx,
      vy,
      vz,
      damage: dmg,
      knockback: (isCrit ? 7.2 : 5.2) * kbMult,
      isCrit,
      hasFire,
      isBolt: true,
      isOrangeBlast: isEndermanCannon,
      age: 0,
      maxAge: 1.4,
    });

    this.spawnBurst(
      muzzleX,
      muzzleY,
      muzzleZ,
      isEndermanCannon ? 0xff8c24 : hasFire ? 0xff8a30 : 0x52f4ff,
      isEndermanCannon ? 7 : 5,
      isEndermanCannon ? 3.6 : 3.0,
    );
  }

  private detonateTankShell(
    x: number,
    y: number,
    z: number,
    directTarget: ZombieEntity | null,
    damage: number,
    knockback: number,
    isCrit: boolean,
    hasFire: boolean,
  ) {
    this.audio.playExplosion();
    this.spawnShockwave(x, z, 2.7, 0xff8b2b);
    this.spawnBurst(x, y, z, 0xff7b24, 16, 5.4);
    this.spawnBurst(x, y + 0.15, z, 0xffdf70, 9, 4.2);
    this.spawnBurst(x, y + 0.1, z, 0x2f3338, 8, 3.6);
    this.screenShake = Math.max(this.screenShake, isCrit ? 0.3 : 0.22);

    if (directTarget) {
      this.damageZombie(directTarget, damage, knockback, isCrit, hasFire);
    }

    const splashDmg = Math.max(1, Math.round(damage * 0.45));
    const splashRadius = 2.6;
    for (let zi = this.zombies.length - 1; zi >= 0; zi--) {
      const other = this.zombies[zi];
      if (!other || other === directTarget || other.isDemo) continue;
      const dist = Math.hypot(other.x - x, other.z - z);
      if (dist <= splashRadius + other.radius) {
        const dx = other.x - x;
        const dz = other.z - z;
        const norm = Math.max(0.01, Math.hypot(dx, dz));
        other.vx += (dx / norm) * knockback * 0.42;
        other.vz += (dz / norm) * knockback * 0.42;
        this.damageZombie(other, splashDmg, 0, false, hasFire);
      }
    }

    if (isCrit && directTarget) {
      this.critCounter += 1;
      this.critPopup = { id: this.critCounter, text: `CRÍTICO! ${damage}` };
      this.critPopupTimer = 0.72;
    }
  }

  private shootTankCannon() {
    if (this.pAttackCooldown > 0) return;
    this.pSwingDuration = 0.26;
    this.pSwingTimer = this.pSwingDuration;
    this.pAttackCooldown = 0.62 * this.swordCooldownMult;
    this.audio.playTankCannon();
    this.screenShake = Math.max(this.screenShake, 0.15);

    const target = this.findBlasterTarget(30);
    if (target && this.cameraMode !== 'first') {
      this.pYaw = Math.atan2(target.x - this.px, target.z - this.pz);
    }

    const isCrit = this.py > 0.16 && this.pvy < 1.8;
    const sharpMult = 1 + this.enchantLevels.sharpness * 0.32;
    const rawDmg = this.playerBaseDamage * sharpMult;
    const dmg = Math.round(isCrit ? rawDmg * 1.5 : rawDmg);
    const hasFire = this.enchantLevels.fire_aspect > 0 || this.hasInnateFire;
    const kbMult = 1 + this.enchantLevels.knockback * 0.4;
    const speed = 32 * (1 + this.enchantLevels.sweeping * 0.16);

    const fx = Math.sin(this.pYaw);
    const fz = Math.cos(this.pYaw);

    // Snap tank orientation & resting barrel before reading muzzle world position
    this.steve.root.position.set(this.px, this.py, this.pz);
    this.steve.root.rotation.y = this.pYaw;
    this.steve.tankBarrelGroup.position.z = 0.56;
    this.steve.root.updateMatrixWorld(true);
    this.steve.tankCannonMuzzle.getWorldPosition(_vecA);

    const muzzleX = _vecA.x;
    const muzzleY = _vecA.y;
    const muzzleZ = _vecA.z;

    let startX = muzzleX;
    let startY = muzzleY;
    let startZ = muzzleZ;
    if (target) {
      const toTargetDot = (target.x - muzzleX) * fx + (target.z - muzzleZ) * fz;
      if (toTargetDot < 0.45) {
        startX = this.px + fx * 0.45 * this.playerScale;
        startY = this.py + 1.06 * this.playerScale;
        startZ = this.pz + fz * 0.45 * this.playerScale;
      }
    }

    let vx: number;
    let vy: number;
    let vz: number;
    if (target) {
      const targetY = this.getZombieAimY(target);
      const dx = target.x - startX;
      const dy = targetY - startY;
      const dz = target.z - startZ;
      const len = Math.max(0.001, Math.hypot(dx, dy, dz));
      vx = (dx / len) * speed;
      vy = (dy / len) * speed;
      vz = (dz / len) * speed;
    } else {
      const dirY = -0.02;
      const len = Math.hypot(fx, dirY, fz);
      vx = (fx / len) * speed;
      vy = (dirY / len) * speed;
      vz = (fz / len) * speed;
    }

    const group = new THREE.Group();
    const shellBody = new THREE.Mesh(this.tankShellGeo, this.tankShellMat);
    const shellCore = new THREE.Mesh(this.tankShellCoreGeo, this.tankShellCoreMat);
    group.add(shellBody, shellCore);
    group.position.set(startX, startY, startZ);
    group.lookAt(startX + vx, startY + vy, startZ + vz);
    this.scene.add(group);

    this.arrows.push({
      group,
      x: startX,
      y: startY,
      z: startZ,
      vx,
      vy,
      vz,
      damage: dmg,
      knockback: (isCrit ? 11.2 : 8.4) * kbMult,
      isCrit,
      hasFire,
      isCannonShell: true,
      age: 0,
      maxAge: 1.6,
    });

    this.spawnBurst(muzzleX, muzzleY, muzzleZ, 0xff942e, 10, 4.4);
    this.spawnBurst(muzzleX, muzzleY, muzzleZ, 0x5c626b, 6, 3.2);
  }

  private swingSword() {
    if (this.playerWeaponType === 'bow') {
      this.shootArrow();
      return;
    }
    if (this.playerWeaponType === 'cannon') {
      this.shootTankCannon();
      return;
    }
    if (this.pAttackCooldown > 0) return;
    if (this.playerHasTransformAbility) {
      this.pSwingDuration = 0.28;
      this.pSwingTimer = this.pSwingDuration;
      this.pAttackCooldown = 0.36;

      const isTransform = this.oioioiMode === 'transform';
      if (isTransform) {
        this.audio.playOioioiConvert();
      } else {
        this.audio.playOioioiBurn();
      }

      const reachMult = 1 + this.enchantLevels.sweeping * 0.22;
      const reach = 5.4 * reachMult;

      if (this.cameraMode !== 'first') {
        let nearest: ZombieEntity | null = null;
        let nearestDist = reach + 1.5;
        for (const z of this.zombies) {
          if (z.isDemo) continue;
          const d = Math.hypot(z.x - this.px, z.z - this.pz);
          if (d < nearestDist) {
            nearestDist = d;
            nearest = z;
          }
        }
        if (nearest) {
          this.pYaw = Math.atan2(nearest.x - this.px, nearest.z - this.pz);
        }
      }

      const fx = Math.sin(this.pYaw);
      const fz = Math.cos(this.pYaw);
      const isCrit = this.py > 0.16 && this.pvy < 1.8;
      const sharpMult = 1 + this.enchantLevels.sharpness * 0.32;
      const baseDmg = this.playerBaseDamage * sharpMult;
      const dmg = Math.round(isCrit ? baseDmg * 1.45 : baseDmg);
      const kbMult = 1 + this.enchantLevels.knockback * 0.4;

      let hitAny = false;
      for (let i = this.zombies.length - 1; i >= 0; i--) {
        const z = this.zombies[i];
        if (!z || z.isDemo) continue;
        const dx = z.x - this.px;
        const dz = z.z - this.pz;
        const dist = Math.hypot(dx, dz);
        if (dist > reach + z.radius) continue;
        if (dist > 0.5) {
          const dot = (dx * fx + dz * fz) / dist;
          if (dot < -0.1) continue;
        }
        hitAny = true;
        const isBoss =
          z.kind === 'boss' ||
          z.kind === 'enderman' ||
          z.kind === 'giant_skeleton' ||
          z.kind === 'crossover_01_boss' ||
          z.kind === 'christmas_boss';
        if (isTransform && !this.isMultiplayer) {
          if (!isBoss || z.hp <= Math.round(dmg * 1.25)) {
            this.convertZombieToRedAlly(z);
          } else {
            this.damageZombie(z, Math.round(dmg * 1.25), 5.2 * kbMult, isCrit, false);
            this.spawnBurst(z.x, z.y + 1.2 * z.rig.scaleFactor, z.z, 0xe61919, 10, 3.6);
          }
        } else {
          z.intenseBurn = true;
          this.damageZombie(z, dmg, 5.4 * kbMult, isCrit, true);
          z.burnTimer = Math.max(z.burnTimer, 4.6 + this.enchantLevels.fire_aspect);
          z.burnTick = Math.min(z.burnTick, 0.35);
          this.spawnBurst(z.x, z.y + 1.0 * z.rig.scaleFactor, z.z, 0xff7729, 10, 3.8);
        }
      }

      const waveColor = isTransform ? 0xe61919 : 0xff7729;
      this.steve.slashArc.visible = false;
      this.steve.leftSlashArc.visible = false;
      this.spawnShockwave(this.px + fx * 1.8, this.pz + fz * 1.8, hitAny ? 3.2 : 2.3, waveColor);
      this.spawnBurst(
        this.px + fx * 2.2,
        1.1 * this.playerScale,
        this.pz + fz * 2.2,
        waveColor,
        hitAny ? 16 : 9,
        4.6,
      );
      if (hitAny && isCrit) {
        this.critCounter += 1;
        this.critPopup = {
          id: this.critCounter,
          text: isTransform ? 'CONVERSÃO!' : `QUEIMA CRÍTICA! ${dmg}`,
        };
        this.critPopupTimer = 0.72;
        this.screenShake = Math.max(this.screenShake, 0.24);
      } else if (hitAny) {
        this.screenShake = Math.max(this.screenShake, 0.14);
      }
      return;
    }

    const isFists = this.playerWeaponType === 'fists';
    this.pSwingDuration = isFists ? 0.28 : 0.24 * this.swordCooldownMult;
    this.pSwingTimer = this.pSwingDuration;
    this.pAttackCooldown = isFists ? 0.34 : 0.27 * this.swordCooldownMult;
    this.mpSwingSeq += 1;
    if (isFists) {
      this.audio.playGolemSmash();
    } else {
      this.audio.playSwordSwing();
    }

    const reachMult = 1 + this.enchantLevels.sweeping * 0.22;
    const sizeReachMult = Math.max(1, this.playerScale * 0.82);
    const reach = (isFists ? 3.3 : 3.15) * reachMult * sizeReachMult;

    // Gentle melee aim-assist toward nearest zombie in range when using analog/button controls
    if (this.cameraMode !== 'first') {
      let nearest: ZombieEntity | null = null;
      let nearestDist = reach + 1.15;
      for (const z of this.zombies) {
        if (z.isDemo) continue;
        const d = Math.hypot(z.x - this.px, z.z - this.pz);
        if (d < nearestDist) {
          nearestDist = d;
          nearest = z;
        }
      }
      if (nearest) {
        this.pYaw = Math.atan2(nearest.x - this.px, nearest.z - this.pz);
      }
    }

    // Falling jump = Critical Hit!
    const isCrit = this.py > 0.16 && this.pvy < 1.8;
    const sharpMult = 1 + this.enchantLevels.sharpness * 0.32;
    const swordBase =
      this.playerWeaponType === 'blaster' ? this.playerSwordBaseDamage : this.playerBaseDamage;
    const weaponMult = isFists ? 1.0 : this.swordDamageMult;
    const baseDmg = swordBase * weaponMult * sharpMult;
    const dmg = Math.round(isCrit ? baseDmg * 1.5 : baseDmg);
    const hasFire = this.enchantLevels.fire_aspect > 0 || this.hasInnateFire;
    const kbMult = (1 + this.enchantLevels.knockback * 0.4) * (isFists ? 1.25 : 1.0);
    const minDot = Math.max(-0.45, (isFists ? -0.05 : 0.02) - this.enchantLevels.sweeping * 0.16);

    const fx = Math.sin(this.pYaw);
    const fz = Math.cos(this.pYaw);

    let hitAny = false;
    for (let i = this.zombies.length - 1; i >= 0; i--) {
      const z = this.zombies[i];
      if (!z || z.isDemo) continue;
      const dx = z.x - this.px;
      const dz = z.z - this.pz;
      const dist = Math.hypot(dx, dz);
      if (dist > reach + z.radius) continue;
      if (dist > 0.45) {
        const dot = (dx * fx + dz * fz) / dist;
        if (dot < minDot) continue;
      }
      this.damageZombie(z, dmg, (isCrit ? 9.5 : 6.8) * kbMult, isCrit, hasFire);
      hitAny = true;
    }

    if (hitAny && isCrit) {
      this.critCounter += 1;
      this.critPopup = { id: this.critCounter, text: `CRÍTICO! ${dmg}` };
      this.critPopupTimer = 0.72;
      this.screenShake = Math.max(this.screenShake, isFists ? 0.28 : 0.22);
    } else if (hitAny) {
      this.screenShake = Math.max(this.screenShake, isFists ? 0.16 : 0.1);
    }

    if (isFists) {
      this.steve.slashArc.visible = false;
      this.steve.leftSlashArc.visible = false;
      const burstDist = 1.45 * this.playerScale;
      this.spawnBurst(
        this.px + fx * burstDist,
        0.95 * this.playerScale,
        this.pz + fz * burstDist,
        hasFire ? 0xff7b29 : hitAny ? (isCrit ? 0xffe46b : 0xd5dfe8) : 0xa5b1bd,
        hitAny ? 12 : 6,
        4.2,
      );
      return;
    }

    const slashScale = (isCrit ? 1.14 : 1.0) * reachMult * Math.max(1, this.playerScale * 0.92);
    this.steve.slashArc.visible = true;
    (this.steve.slashArc.material as THREE.MeshBasicMaterial).opacity = isCrit ? 0.94 : 0.74;
    this.steve.slashArc.scale.setScalar(slashScale);

    if (this.playerDualWield) {
      this.steve.leftSlashArc.visible = true;
      (this.steve.leftSlashArc.material as THREE.MeshBasicMaterial).opacity = isCrit ? 0.94 : 0.74;
      this.steve.leftSlashArc.scale.setScalar(slashScale);
    } else {
      this.steve.leftSlashArc.visible = false;
    }
  }

  // --- Spawning & Drops ---

  private spawnZombie(
    ticket: SpawnTicket,
    customPos?: { x: number; z: number },
    isSummoned = false,
  ) {
    const { kind, speedMultiplier, hpMultiplier, damageMultiplier } = ticket;
    let zx: number;
    let zz: number;
    if (customPos) {
      zx = customPos.x;
      zz = customPos.z;
    } else {
      const angle = Math.random() * Math.PI * 2;
      const radius = this.world.playableRadius - 0.3;
      zx = Math.cos(angle) * radius;
      zz = Math.sin(angle) * radius;
    }

    const rig = createZombieRig(kind, this.textures);
    rig.root.position.set(zx, 0, zz);
    this.scene.add(rig.root);

    // Zombie HP, speed & damage stats
    const baseHp =
      kind === 'crossover_01_boss'
        ? 2000
        : kind === 'giant_skeleton'
        ? 1100
        : kind === 'enderman'
        ? 950
        : kind === 'christmas_boss'
        ? 580
        : kind === 'boss'
        ? 500
        : kind === 'large_zombie'
        ? 340
        : kind === 'blaster_zombie'
        ? 240
        : kind === 'tnt_blaster'
        ? 175
        : kind === 'creeper'
        ? 165
        : kind === 'armored'
        ? 120
        : kind === 'christmas_zombie'
        ? 110
        : kind === 'christmas_skeleton'
        ? 90
        : kind === 'skeleton'
        ? 85
        : kind === 'runner' || kind === 'red_zombie'
        ? 75
        : kind === 'red_skeleton'
        ? 65
        : 100;
    const baseSpeed =
      kind === 'runner'
        ? 4.35
        : kind === 'creeper'
        ? 3.25
        : kind === 'enderman'
        ? 3.15
        : kind === 'christmas_zombie'
        ? 3.0
        : kind === 'red_zombie'
        ? 2.9
        : kind === 'christmas_skeleton'
        ? 2.7
        : kind === 'skeleton'
        ? 2.65
        : kind === 'red_skeleton'
        ? 2.55
        : kind === 'giant_skeleton'
        ? 2.5
        : kind === 'blaster_zombie'
        ? 2.45
        : kind === 'large_zombie'
        ? 2.42
        : kind === 'crossover_01_boss' || kind === 'armored'
        ? 2.35
        : kind === 'christmas_boss'
        ? 2.2
        : kind === 'tnt_blaster' || kind === 'boss'
        ? 2.15
        : 2.95;
    const baseDamage =
      kind === 'crossover_01_boss'
        ? 100
        : kind === 'giant_skeleton'
        ? 70
        : kind === 'creeper'
        ? 68
        : kind === 'enderman'
        ? 65
        : kind === 'christmas_boss'
        ? 58
        : kind === 'boss'
        ? 55
        : kind === 'large_zombie'
        ? 50
        : kind === 'blaster_zombie'
        ? 44
        : kind === 'armored'
        ? 40
        : kind === 'tnt_blaster'
        ? 38
        : kind === 'runner'
        ? 25
        : kind === 'christmas_skeleton'
        ? 24
        : kind === 'christmas_zombie' || kind === 'skeleton'
        ? 22
        : kind === 'red_skeleton'
        ? 20
        : kind === 'red_zombie'
        ? 18
        : 20;
    const colliderRadius =
      kind === 'giant_skeleton'
        ? 1.02
        : kind === 'crossover_01_boss'
        ? 0.92
        : kind === 'boss' || kind === 'christmas_boss'
        ? 0.92
        : kind === 'enderman'
        ? 0.78
        : kind === 'large_zombie'
        ? 0.72
        : kind === 'blaster_zombie'
        ? 0.56
        : kind === 'tnt_blaster'
        ? 0.54
        : kind === 'creeper'
        ? 0.46
        : kind === 'skeleton' || kind === 'red_skeleton' || kind === 'christmas_skeleton'
        ? 0.42
        : kind === 'runner'
        ? 0.38
        : 0.48;

    const maxHp = Math.round(baseHp * hpMultiplier);
    const speed = baseSpeed * speedMultiplier;
    const damage = Math.max(1, Math.round(baseDamage * damageMultiplier));

    this.zombies.push({
      id: this.nextZombieId++,
      kind,
      rig,
      x: zx,
      y: 0,
      z: zz,
      vx: 0,
      vz: 0,
      vy: 0,
      yaw: Math.atan2(this.px - zx, this.pz - zz),
      hp: maxHp,
      maxHp,
      speed,
      speedMultiplier,
      damage,
      radius: colliderRadius,
      attackCooldown: 0.4,
      hitFlash: 0,
      burnTimer: 0,
      burnTick: 0,
      walkPhase: Math.random() * Math.PI * 2,
      slamCooldown:
        kind === 'crossover_01_boss'
          ? 5.5
          : kind === 'large_zombie'
          ? 3.5 + Math.random() * 0.9
          : 4.5,
      summonCooldown: kind === 'crossover_01_boss' ? 4.0 : undefined,
      teleportCooldown: 3.4,
      rangedCooldown:
        kind === 'giant_skeleton'
          ? 1.35
          : kind === 'skeleton' || kind === 'red_skeleton' || kind === 'christmas_skeleton'
          ? 1.1 + Math.random() * 0.7
          : kind === 'blaster_zombie'
          ? 1.4 + Math.random() * 0.7
          : kind === 'tnt_blaster'
          ? 1.7 + Math.random() * 0.9
          : 99,
      groanTimer: 2 + Math.random() * 5,
      creeperFuseTimer: 0,
      creeperFusing: false,
      isSummoned,
    });

    const burstColor =
      kind === 'crossover_01_boss'
        ? 0xe61919
        : kind === 'red_zombie' || kind === 'red_skeleton'
        ? 0xff2b2b
        : kind === 'giant_skeleton'
        ? 0xff4033
        : kind === 'enderman'
        ? 0xc84dff
        : kind === 'christmas_boss'
        ? 0xff3b2f
        : kind === 'boss'
        ? 0x6f32a8
        : kind === 'large_zombie'
        ? 0xff8826
        : kind === 'blaster_zombie'
        ? 0x3ef2ff
        : kind === 'creeper'
        ? 0x5ce848
        : kind === 'tnt_blaster'
        ? 0xff5a1f
        : kind === 'skeleton' || kind === 'christmas_skeleton'
        ? 0xdcdcdc
        : kind === 'christmas_zombie'
        ? 0x2fb35a
        : 0x5c8541;
    const burstCount =
      kind === 'crossover_01_boss'
        ? 30
        : kind === 'giant_skeleton'
        ? 30
        : kind === 'enderman'
        ? 26
        : kind === 'christmas_boss'
        ? 24
        : kind === 'boss'
        ? 20
        : kind === 'large_zombie'
        ? 16
        : kind === 'tnt_blaster' || kind === 'blaster_zombie'
        ? 14
        : kind === 'creeper' || kind === 'red_zombie' || kind === 'red_skeleton'
        ? 12
        : kind === 'skeleton' || kind === 'christmas_skeleton'
        ? 10
        : 8;
    this.spawnBurst(zx, 0.3, zz, burstColor, burstCount, 3.4);

    if (kind === 'crossover_01_boss') {
      this.audio.playOioioiChant(true);
      this.spawnShockwave(zx, zz, 5.0, 0xe61919);
      this.showBanner(
        'Oioioi!',
        '2.000 HP · 100 dano · Invoca zumbis e esqueletos vermelhos',
        'boss',
        3.6,
      );
    } else if (kind === 'giant_skeleton') {
      this.audio.playZombieGroan(true);
      this.showBanner(
        'Esqueleto Gigante!',
        `Onda Final ${ticket.wave} · Chefão Esqueleto Gigante · Vel. ${speedMultiplier.toFixed(2).replace('.', ',')}×`,
        'boss',
        3.4,
      );
    } else if (kind === 'enderman') {
      this.audio.playEndermanRoar();
      this.showBanner(
        'Enderman!',
        `${this.mode === 'hard' ? `Onda ${ticket.wave}` : `Onda Final ${ticket.wave}`} · Chefão Enderman · Vel. ${speedMultiplier.toFixed(2).replace('.', ',')}×`,
        'boss',
        3.2,
      );
    } else if (kind === 'christmas_boss') {
      this.audio.playZombieGroan(true);
      this.showBanner(
        'Zumbi Gigante Natalino!',
        `Onda Final ${ticket.wave} · Vel. ${speedMultiplier.toFixed(2).replace('.', ',')}×`,
        'boss',
        3.0,
      );
    } else if (kind === 'boss') {
      this.audio.playZombieGroan(true);
      this.showBanner(
        'Zumbi Gigante!',
        `Onda ${ticket.wave} · Vel. ${speedMultiplier.toFixed(2).replace('.', ',')}×`,
        'boss',
        2.8,
      );
    }
  }

  private spawnPickup(kind: PickupKind, value: number, x: number, z: number) {
    const mesh = new THREE.Mesh(
      kind === 'xp' ? this.xpGeo : this.heartGeo,
      kind === 'xp' ? this.xpMat : this.heartMat,
    );
    const ang = Math.random() * Math.PI * 2;
    const spd = 1.5 + Math.random() * 1.7;
    mesh.position.set(x, 0.55, z);
    this.scene.add(mesh);

    this.pickups.push({
      kind,
      value,
      mesh,
      x,
      y: 0.55,
      z,
      vx: Math.cos(ang) * spd,
      vy: 3.9 + Math.random() * 1.5,
      vz: Math.sin(ang) * spd,
      age: 0,
      maxAge: 26,
    });
  }

  private damageZombie(
    z: ZombieEntity,
    amount: number,
    knockback: number,
    isCrit: boolean,
    ignite: boolean,
  ) {
    if (this.isMultiplayer) {
      if (this.mpDowned) return;
      const distToZ = Math.hypot(z.x - this.px, z.z - this.pz);
      const hitKind: MpHitKind =
        this.pCoreActiveTimer > 0
          ? 'core'
          : this.pBlasterLaserTimer > 0
          ? 'laser'
          : distToZ > 9
          ? 'ranged'
          : 'melee';
      this.mpCallbacks?.onSendHit({
        zombieId: z.id,
        damage: Math.max(1, Math.round(amount)),
        knockback,
        isCrit,
        ignite,
        hitKind,
      });
      z.hitFlash = 0.14;
      this.audio.playHit(isCrit);
      this.spawnBurst(
        z.x,
        z.y + 1.0 * z.rig.scaleFactor,
        z.z,
        isCrit ? 0xffe45e : ignite ? 0xff7729 : 0x62a844,
        isCrit ? 10 : 5,
        isCrit ? 4.2 : 2.6,
      );
      return;
    }

    z.hp -= amount;
    z.hitFlash = 0.15;
    if (ignite) {
      z.burnTimer = Math.max(z.burnTimer, 2 + this.enchantLevels.fire_aspect);
      z.burnTick = 0.55;
    }

    const dx = z.x - this.px;
    const dz = z.z - this.pz;
    const dist = Math.max(0.01, Math.hypot(dx, dz));
    const kbResist =
      z.kind === 'giant_skeleton'
        ? 0.16
        : z.kind === 'enderman'
        ? 0.2
        : z.kind === 'crossover_01_boss'
        ? 0.18
        : z.kind === 'boss' || z.kind === 'christmas_boss'
        ? 0.22
        : z.kind === 'large_zombie'
        ? 0.32
        : z.kind === 'blaster_zombie'
        ? 0.48
        : z.kind === 'tnt_blaster'
        ? 0.52
        : z.kind === 'armored'
        ? 0.58
        : z.kind === 'creeper'
        ? 0.78
        : z.kind === 'skeleton' || z.kind === 'red_skeleton' || z.kind === 'christmas_skeleton'
        ? 0.95
        : 1.0;
    z.vx += (dx / dist) * knockback * kbResist;
    z.vz += (dz / dist) * knockback * kbResist;
    if (z.y <= 0.02 && knockback > 3) {
      z.vy = 2.6 * kbResist;
    }

    if (z.kind === 'enderman' && z.hp > 0 && Math.random() < 0.25) {
      z.teleportCooldown = Math.min(z.teleportCooldown, 0.85);
    }

    this.audio.playHit(isCrit);
    this.spawnBurst(
      z.x,
      z.y + 1.0 * z.rig.scaleFactor,
      z.z,
      isCrit
        ? 0xffe45e
        : ignite
        ? 0xff7729
        : z.kind === 'enderman'
        ? 0xc84dff
        : z.kind === 'giant_skeleton'
        ? 0xe6dfd3
        : z.kind === 'blaster_zombie'
        ? 0x3ef2ff
        : z.kind === 'large_zombie'
        ? 0xff8826
        : z.kind === 'creeper'
        ? 0x5ce848
        : 0x62a844,
      isCrit ? 12 : 6,
      isCrit ? 4.4 : 2.8,
    );

    if (z.hp <= 0) {
      this.killZombie(z);
    }
  }

  private detonateCreeper(z: ZombieEntity) {
    const idx = this.zombies.indexOf(z);
    if (idx === -1) return;
    this.zombies.splice(idx, 1);
    this.scene.remove(z.rig.root);
    z.rig.dispose();

    this.audio.playExplosion();
    this.screenShake = Math.max(this.screenShake, 0.56);
    this.spawnShockwave(z.x, z.z, 4.3, 0x7bff4d);
    this.spawnBurst(z.x, z.y + 0.95, z.z, 0x7bff4d, 22, 6.2);
    this.spawnBurst(z.x, z.y + 0.85, z.z, 0xffffff, 14, 5.4);
    this.spawnBurst(z.x, z.y + 0.65, z.z, 0x262924, 14, 4.6);

    const dPlayer = Math.hypot(this.px - z.x, this.pz - z.z);
    if (dPlayer < 4.1 && this.py < 2.2) {
      const falloff =
        dPlayer <= 1.7 ? 1.0 : Math.max(0.55, 1.0 - ((dPlayer - 1.7) / 2.4) * 0.45);
      this.damagePlayer(Math.max(1, Math.round(z.damage * falloff)), z.x, z.z);
    }

    // Blast also damages and knocks back nearby zombies in classic Creeper fashion
    const splashDmg = Math.max(10, Math.round(z.damage * 0.55));
    for (let j = this.zombies.length - 1; j >= 0; j--) {
      const other = this.zombies[j];
      if (!other || other.isDemo) continue;
      const dOther = Math.hypot(other.x - z.x, other.z - z.z);
      if (dOther < 3.7) {
        const dx = other.x - z.x;
        const dz = other.z - z.z;
        const n = Math.max(0.01, Math.hypot(dx, dz));
        other.vx += (dx / n) * 6.5;
        other.vz += (dz / n) * 6.5;
        this.damageZombie(other, splashDmg, 0, false, false);
      }
    }

    for (let ai = this.allies.length - 1; ai >= 0; ai--) {
      const ally = this.allies[ai];
      const dAlly = Math.hypot(ally.x - z.x, ally.z - z.z);
      if (dAlly < 4.1) {
        const falloff =
          dAlly <= 1.7 ? 1.0 : Math.max(0.55, 1.0 - ((dAlly - 1.7) / 2.4) * 0.45);
        this.damageAlly(ally, Math.max(1, Math.round(z.damage * falloff)), z.x, z.z);
      }
    }

    this.zombiesKilled += 1;
    if (this.mode !== 'tutorial') {
      this.waveManager.notifyZombieKilled();
      this.score += 12;
      if (this.scoreSyncTimer <= 0) {
        this.scoreSyncTimer = 2.0;
      }
      this.saveRecords();
    }
  }

  private killZombie(z: ZombieEntity) {
    const idx = this.zombies.indexOf(z);
    if (idx === -1) return;
    this.zombies.splice(idx, 1);
    this.scene.remove(z.rig.root);
    z.rig.dispose();

    const isBoss =
      z.kind === 'boss' ||
      z.kind === 'enderman' ||
      z.kind === 'giant_skeleton' ||
      z.kind === 'crossover_01_boss' ||
      z.kind === 'christmas_boss';
    if (z.kind === 'crossover_01_boss') {
      this.audio.playOioioiChant(false);
      this.spawnBurst(z.x, z.y + 1.2 * z.rig.scaleFactor, z.z, 0xe61919, 40, 6.2);
      this.spawnBurst(z.x, z.y + 0.9 * z.rig.scaleFactor, z.z, 0x260808, 24, 4.6);
      // Disperse remaining summoned red minions so boss defeat immediately wins Crossover 01
      for (let mi = this.zombies.length - 1; mi >= 0; mi--) {
        const m = this.zombies[mi];
        if (m.isSummoned) {
          this.zombies.splice(mi, 1);
          this.scene.remove(m.rig.root);
          m.rig.dispose();
          this.spawnBurst(m.x, m.y + 0.9, m.z, 0xff2b2b, 12, 3.6);
        }
      }
    } else if (z.kind === 'enderman') {
      this.audio.playEndermanRoar();
      this.spawnBurst(z.x, z.y + 1.2 * z.rig.scaleFactor, z.z, 0xc84dff, 34, 5.6);
      this.spawnBurst(z.x, z.y + 0.9 * z.rig.scaleFactor, z.z, 0x261233, 20, 4.2);
    } else {
      this.audio.playZombieDefeat();
      this.spawnBurst(z.x, z.y + 0.9 * z.rig.scaleFactor, z.z, 0xd8dfd5, isBoss ? 28 : 12, 4.2);
      this.spawnBurst(
        z.x,
        z.y + 0.9 * z.rig.scaleFactor,
        z.z,
        z.kind === 'skeleton' || z.kind === 'christmas_skeleton' || z.kind === 'giant_skeleton'
          ? 0xdcdcdc
          : z.kind === 'red_zombie' || z.kind === 'red_skeleton'
          ? 0xff2b2b
          : z.kind === 'tnt_blaster'
          ? 0xff5a1f
          : z.kind === 'blaster_zombie'
          ? 0x3ef2ff
          : z.kind === 'large_zombie'
          ? 0xff8826
          : z.kind === 'creeper'
          ? 0x5ce848
          : z.kind === 'christmas_boss'
          ? 0xff3b2f
          : z.kind === 'christmas_zombie'
          ? 0x2fb35a
          : 0x4d8237,
        isBoss ? 18 : 8,
        3.4,
      );
    }

    this.zombiesKilled += 1;
    if (this.mode === 'tutorial') {
      this.tutorialKills += 1;
      this.combo += 1;
      this.comboTimer = 3.2;
      if (this.tutorialStepIndex === 4 && this.tutorialKills >= this.tutorialTargets) {
        this.tutorialCompleteTimer = 0.7;
        this.showBanner('Muito bem!', 'Você concluiu o treino de combate!', 'reward', 1.2);
      }
      this.emitHud();
      return;
    }

    if (!z.isSummoned) {
      this.waveManager.notifyZombieKilled();
    }
    this.combo += 1;
    this.comboTimer = 3.2;

    const basePts =
      z.kind === 'crossover_01_boss'
        ? 300
        : z.kind === 'giant_skeleton'
        ? 250
        : z.kind === 'enderman'
        ? 150
        : z.kind === 'christmas_boss'
        ? 80
        : z.kind === 'boss'
        ? 50
        : z.kind === 'blaster_zombie'
        ? 42
        : z.kind === 'large_zombie'
        ? 40
        : z.kind === 'creeper'
        ? 32
        : z.kind === 'tnt_blaster'
        ? 30
        : z.kind === 'christmas_skeleton'
        ? 22
        : z.kind === 'skeleton' || z.kind === 'armored'
        ? 20
        : z.kind === 'red_skeleton'
        ? 12
        : z.kind === 'runner'
        ? 10
        : z.kind === 'christmas_zombie' || z.kind === 'red_zombie'
        ? 8
        : 5;
    this.score += basePts;
    if (this.scoreSyncTimer <= 0) {
      this.scoreSyncTimer = 2.0;
    }
    this.saveRecords();

    // Drops: only XP orbs and occasional healing hearts
    const baseXp =
      z.kind === 'crossover_01_boss'
        ? 200
        : z.kind === 'giant_skeleton'
        ? 160
        : z.kind === 'enderman'
        ? 120
        : z.kind === 'christmas_boss'
        ? 70
        : z.kind === 'boss'
        ? 58
        : z.kind === 'large_zombie'
        ? 42
        : z.kind === 'blaster_zombie'
        ? 40
        : z.kind === 'creeper'
        ? 34
        : z.kind === 'tnt_blaster'
        ? 32
        : z.kind === 'skeleton' || z.kind === 'armored' || z.kind === 'christmas_skeleton'
        ? 24
        : z.kind === 'red_skeleton'
        ? 22
        : z.kind === 'red_zombie'
        ? 18
        : z.kind === 'runner'
        ? 17
        : z.kind === 'christmas_zombie'
        ? 15
        : 13;
    const xpVal = Math.round(baseXp * this.rewardMult);
    const orbCount =
      z.kind === 'crossover_01_boss' || z.kind === 'giant_skeleton'
        ? 8
        : z.kind === 'enderman'
        ? 7
        : z.kind === 'boss' || z.kind === 'christmas_boss'
        ? 5
        : z.kind === 'tnt_blaster' || z.kind === 'large_zombie' || z.kind === 'blaster_zombie'
        ? 3
        : z.kind === 'armored' || z.kind === 'skeleton' || z.kind === 'red_skeleton' || z.kind === 'christmas_skeleton' || z.kind === 'creeper'
        ? 2
        : 1;
    for (let i = 0; i < orbCount; i++) {
      this.spawnPickup('xp', Math.ceil(xpVal / orbCount), z.x, z.z);
    }

    if (isBoss) {
      this.spawnPickup('heart', Math.max(40, Math.round(this.maxHp * 0.35)), z.x, z.z);
      this.spawnPickup('heart', Math.max(25, Math.round(this.maxHp * 0.25)), z.x, z.z);
    } else if (Math.random() < (this.hp < this.maxHp * 0.55 ? 0.34 : 0.16)) {
      this.spawnPickup('heart', Math.max(22, Math.round(this.maxHp * 0.22)), z.x, z.z);
    }
  }

  private spawnShockwave(x: number, z: number, maxScale: number, color: number) {
    const geo = new THREE.RingGeometry(0.65, 1.0, 26);
    geo.rotateX(-Math.PI / 2);
    const mat = new THREE.MeshBasicMaterial({
      color,
      transparent: true,
      opacity: 0.82,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.set(x, 0.08, z);
    mesh.scale.setScalar(0.2);
    this.scene.add(mesh);
    this.shockwaves.push({ mesh, age: 0, maxAge: 0.42, maxScale });
  }

  private damagePlayer(rawAmount: number, srcX: number, srcZ: number) {
    if (this.isMultiplayer) return;
    if (this.pHurtInvuln > 0 || this.phase !== 'playing') return;
    const applied =
      this.damageReduction > 0
        ? Math.max(Math.min(5, rawAmount), rawAmount - this.damageReduction)
        : Math.max(1, rawAmount);
    if (this.mode === 'tutorial') {
      // Jogador não morre durante o tutorial
      const minTutHp = Math.max(20, Math.round(this.maxHp * 0.25));
      this.hp = Math.max(minTutHp, this.hp - applied);
    } else {
      this.hp = Math.max(0, this.hp - applied);
    }
    this.pHurtInvuln = 0.68;
    this.pHurtFlash = 0.25;
    this.damageFlash = 0.85;
    this.screenShake = Math.max(this.screenShake, 0.35);
    this.combo = 0;

    const dx = this.px - srcX;
    const dz = this.pz - srcZ;
    const d = Math.max(0.01, Math.hypot(dx, dz));
    this.pvx += (dx / d) * 6.5;
    this.pvz += (dz / d) * 6.5;
    this.audio.playPlayerHurt();

    if (this.hp <= 0) {
      this.phase = 'gameover';
      this.canvasAttackDown = false;
      this.analogState = { moveX: 0, moveZ: 0, attacking: false, blasting: false };
      this.keys.clear();
      this.saveRecords();
      this.emitHud();
      this.flushScoreSync(true);
    }
  }

  private addXp(amount: number) {
    this.xp += amount;
    if (this.xp >= this.xpToNext) {
      this.xp -= this.xpToNext;
      this.level += 1;
      this.xpToNext = Math.round(this.xpToNext * 1.38 + 20);
      this.audio.playLevelUp();

      const available = (Object.keys(ENCHANT_CATALOG) as EnchantmentId[]).filter(
        (id) => this.enchantLevels[id] < ENCHANT_CATALOG[id].max,
      );
      if (available.length > 0) {
        for (let i = available.length - 1; i > 0; i--) {
          const j = Math.floor(Math.random() * (i + 1));
          const tmp = available[i];
          available[i] = available[j];
          available[j] = tmp;
        }
        this.enchantChoices = available.slice(0, 3).map((id) => {
          const nextLvl = this.enchantLevels[id] + 1;
          return {
            id,
            name: ENCHANT_CATALOG[id].name,
            description: ENCHANT_CATALOG[id].desc(nextLvl),
            tierLabel: `Nível ${toRoman(nextLvl)}`,
          };
        });
        this.phase = 'enchant';
        this.canvasAttackDown = false;
        this.analogState = { moveX: 0, moveZ: 0, attacking: false, blasting: false };
        this.keys.clear();
        this.emitHud();
      } else {
        this.hp = this.maxHp;
        this.healFlash = 0.65;
        this.showBanner(`Nível ${this.level}!`, 'Vida totalmente restaurada!', 'level', 2.4);
      }
    }
  }

  private spawnBurst(x: number, y: number, z: number, hexColor: number, count: number, speed: number) {
    let spawned = 0;
    for (let i = 0; i < this.maxParticles && spawned < count; i++) {
      const p = this.particles[i];
      if (p.active) continue;
      p.active = true;
      p.x = x + (Math.random() - 0.5) * 0.35;
      p.y = y + (Math.random() - 0.5) * 0.25;
      p.z = z + (Math.random() - 0.5) * 0.35;
      const a = Math.random() * Math.PI * 2;
      const spd = (0.35 + Math.random() * 0.65) * speed;
      p.vx = Math.cos(a) * spd;
      p.vy = 1.6 + Math.random() * speed * 0.85;
      p.vz = Math.sin(a) * spd;
      p.size = 0.08 + Math.random() * 0.14;
      p.age = 0;
      p.maxAge = 0.3 + Math.random() * 0.36;
      p.gravity = 13.5;
      p.rot = Math.random() * Math.PI;
      p.vrot = (Math.random() - 0.5) * 10;
      p.color.setHex(hexColor);
      this.particleMesh.setColorAt(i, p.color);
      spawned += 1;
    }
    if (spawned > 0 && this.particleMesh.instanceColor) {
      this.particleMesh.instanceColor.needsUpdate = true;
    }
  }

  private showBanner(title: string, subtitle: string, tone: FloatingBanner['tone'], duration: number) {
    this.banner = { title, subtitle, tone };
    this.bannerTimer = duration;
    this.emitHud();
  }

  private saveRecords() {
    if (this.mode === 'tutorial') return;
    const w = this.getActiveWaveNumber();
    if (this.score > this.bestScore) {
      this.bestScore = this.score;
      try {
        localStorage.setItem(STORAGE_BEST_SCORE, String(this.bestScore));
      } catch {}
    }
    if (w > this.bestWave) {
      this.bestWave = w;
      try {
        localStorage.setItem(STORAGE_BEST_WAVE, String(this.bestWave));
      } catch {}
    }
  }

  // --- Atmosphere ---

  private applyAtmosphere(cycle: number) {
    const winter =
      this.mode === 'christmas' && this.phase !== 'title' && this.phase !== 'modes';
    const skyDay = winter ? _skyWinterDay : _skyDay;
    const skySunset = winter ? _skyWinterSunset : _skySunset;
    const skyNight = winter ? _skyWinterNight : _skyNight;
    const fogDay = winter ? _fogWinterDay : _fogDay;
    const fogSunset = winter ? _fogWinterSunset : _fogSunset;
    const fogNight = winter ? _fogWinterNight : _fogNight;

    let nightFactor = 0;
    if (cycle < 0.5) {
      const t = cycle / 0.5;
      _skyCurrent.lerpColors(skyDay, skySunset, t);
      _fogCurrent.lerpColors(fogDay, fogSunset, t);
      this.keyLight.color.lerpColors(_sunDay, _sunSunset, t);
      this.keyLight.intensity = THREE.MathUtils.lerp(winter ? 1.8 : 1.95, 1.5, t);
      this.hemiLight.intensity = THREE.MathUtils.lerp(winter ? 0.96 : 0.88, 0.65, t);
      nightFactor = t * 0.35;
      this.dayPhaseLabel = t < 0.45 ? 'Dia' : 'Entardecer';
    } else {
      const t = (cycle - 0.5) / 0.5;
      _skyCurrent.lerpColors(skySunset, skyNight, t);
      _fogCurrent.lerpColors(fogSunset, fogNight, t);
      this.keyLight.color.lerpColors(_sunSunset, _sunNight, t);
      this.keyLight.intensity = THREE.MathUtils.lerp(1.5, 0.72, t);
      this.hemiLight.intensity = THREE.MathUtils.lerp(0.65, winter ? 0.56 : 0.46, t);
      nightFactor = 0.35 + t * 0.65;
      this.dayPhaseLabel = t < 0.4 ? 'Entardecer' : 'Noite';
    }

    this.hemiLight.color.lerpColors(_hemiSkyDay, _hemiSkyNight, nightFactor);
    this.hemiLight.groundColor.lerpColors(
      winter ? _hemiGroundWinterDay : _hemiGroundDay,
      _hemiGroundNight,
      nightFactor,
    );

    (this.scene.background as THREE.Color).copy(_skyCurrent);
    if (this.scene.fog instanceof THREE.Fog) {
      this.scene.fog.color.copy(_fogCurrent);
    }

    const sunElev = THREE.MathUtils.lerp(1.12, -0.35, cycle);
    const sunR = 62;
    this.world.sunMesh.position.set(
      Math.cos(sunElev) * 28,
      Math.sin(sunElev) * sunR + 6,
      -42,
    );
    this.world.sunMesh.lookAt(0, 0, 0);
    this.world.sunMesh.visible = this.world.sunMesh.position.y > -2;

    const moonElev = sunElev + Math.PI * 0.68;
    this.world.moonMesh.position.set(
      -Math.cos(sunElev) * 26,
      Math.max(-10, Math.sin(moonElev) * 48 - 2),
      -42,
    );
    this.world.moonMesh.lookAt(0, 0, 0);
    this.world.moonMesh.visible = cycle > 0.42;

    if (cycle < 0.72) {
      this.keyLight.position.set(
        Math.max(6, Math.cos(sunElev) * 24),
        Math.max(11, Math.sin(sunElev) * 32),
        15,
      );
    } else {
      this.keyLight.position.set(-14, 22, -16);
    }
  }

  // --- Main Simulation ---

  private updateSimulation(dt: number) {
    this.elapsed += dt;

    let targetCycle = 0.14;
    if (this.timePreset === 'day') targetCycle = 0.08;
    else if (this.timePreset === 'sunset') targetCycle = 0.48;
    else if (this.timePreset === 'night') targetCycle = 0.94;
    else if (this.phase === 'title' || this.phase === 'modes') {
      targetCycle = 0.16;
    } else if (this.mode === 'tutorial') {
      targetCycle = 0.08;
    } else if (this.mode === 'hard') {
      const w = this.getActiveWaveNumber();
      if (w <= 5) targetCycle = 0.14;
      else if (w <= 9) targetCycle = 0.52;
      else if (w <= 19) targetCycle = 0.88;
      else if (w <= 29) targetCycle = 0.94;
      else targetCycle = 0.98; // Onda 30: Esqueleto Gigante na noite profunda
    } else if (this.mode === 'normal') {
      const w = this.getActiveWaveNumber();
      if (w <= 5) targetCycle = 0.1;
      else if (w <= 9) targetCycle = 0.48;
      else if (w === 10) targetCycle = 0.88;
      else if (w <= 17) targetCycle = 0.9;
      else targetCycle = 0.96; // Ondas finais com Enderman na escuridão
    } else if (this.mode === 'christmas') {
      const w = this.getActiveWaveNumber();
      if (w <= 4) targetCycle = 0.18;
      else if (w <= 7) targetCycle = 0.56;
      else if (w <= 9) targetCycle = 0.88;
      else targetCycle = 0.96; // Onda 10: Noite natalina com Zumbi Gigante Natalino
    } else {
      const w = this.getActiveWaveNumber();
      if (w <= 4) targetCycle = 0.1;
      else if (w <= 7) targetCycle = 0.48;
      else if (w <= 9) targetCycle = 0.86;
      else targetCycle = 0.95; // Onda 10: Chefão Final à noite
    }
    this.dayCycleValue = THREE.MathUtils.damp(this.dayCycleValue, targetCycle, 1.4, dt);
    this.applyAtmosphere(this.dayCycleValue);

    const nightFactor = THREE.MathUtils.clamp((this.dayCycleValue - 0.15) / 0.8, 0, 1);
    this.world.updateAtmosphere(this.elapsed, dt, nightFactor);

    this.damageFlash = Math.max(0, this.damageFlash - dt * 2.4);
    this.healFlash = Math.max(0, this.healFlash - dt * 2.1);
    this.screenShake = Math.max(0, this.screenShake - dt * 2.2);
    if (this.bannerTimer > 0) {
      this.bannerTimer -= dt;
      if (this.bannerTimer <= 0) this.banner = null;
    }
    if (this.critPopupTimer > 0) {
      this.critPopupTimer -= dt;
      if (this.critPopupTimer <= 0) this.critPopup = null;
    }

    // --- Title & Mode Select Screen Orbit ---
    if (this.phase === 'title' || this.phase === 'modes') {
      this.titleOrbitAngle += dt * 0.18;
      if (this.steve.blasterGroup.visible || this.steve.endermanCannonGroup.visible) {
        this.steve.leftArmPivot.rotation.x = -0.34 + Math.sin(this.elapsed * 2.1) * 0.05;
        this.steve.rightArmPivot.rotation.x = -0.38 + Math.cos(this.elapsed * 2.1) * 0.06;
        this.steve.leftArmPivot.rotation.y = -0.06;
        this.steve.rightArmPivot.rotation.y = 0.06;
      } else if (this.steve.bowGroup.visible) {
        this.steve.rightArmPivot.rotation.x = -1.25 + Math.cos(this.elapsed * 2.1) * 0.04;
        this.steve.leftArmPivot.rotation.x = -0.95 + Math.sin(this.elapsed * 2.1) * 0.04;
        this.steve.rightArmPivot.rotation.y = 0;
        this.steve.leftArmPivot.rotation.y = 0;
      } else if (this.steve.leftSwordGroup.visible) {
        this.steve.leftArmPivot.rotation.x = -0.52 + Math.sin(this.elapsed * 2.1) * 0.06;
        this.steve.rightArmPivot.rotation.x = -0.38 + Math.cos(this.elapsed * 2.1) * 0.06;
        this.steve.leftArmPivot.rotation.y = -0.18;
        this.steve.rightArmPivot.rotation.y = 0.18;
      } else if (this.steve.golemChestGroup.visible) {
        this.steve.leftArmPivot.rotation.x = -0.18 + Math.sin(this.elapsed * 1.9) * 0.05;
        this.steve.rightArmPivot.rotation.x = -0.18 + Math.cos(this.elapsed * 1.9) * 0.05;
        this.steve.leftArmPivot.rotation.y = -0.05;
        this.steve.rightArmPivot.rotation.y = 0.05;
      } else if (this.steve.tankGroup.visible) {
        this.steve.tankGroup.position.y = Math.sin(this.elapsed * 2.2) * 0.012;
        this.steve.tankGroup.rotation.x = 0;
        this.steve.tankBarrelGroup.position.z = 0.56;
        this.steve.tankTurretGroup.rotation.y = Math.sin(this.elapsed * 0.9) * 0.14;
      } else {
        this.steve.leftArmPivot.rotation.x = Math.sin(this.elapsed * 2.1) * 0.08;
        this.steve.rightArmPivot.rotation.x = -0.35 + Math.cos(this.elapsed * 2.1) * 0.06;
        this.steve.rightArmPivot.rotation.y = 0;
        this.steve.leftArmPivot.rotation.y = 0;
      }
      this.steve.head.rotation.y = Math.sin(this.elapsed * 0.9) * 0.25;
      this.steve.leftLegPivot.rotation.x = 0;
      this.steve.rightLegPivot.rotation.x = 0;

      for (const z of this.zombies) {
        if (!z.isDemo || z.demoAngle === undefined || z.demoRadius === undefined) continue;
        z.demoAngle += dt * (z.kind === 'runner' ? 0.14 : 0.08);
        z.x = Math.cos(z.demoAngle) * z.demoRadius;
        z.z = Math.sin(z.demoAngle) * z.demoRadius;
        z.walkPhase += dt * (z.kind === 'runner' ? 7 : 4.2);
        z.rig.root.position.set(z.x, 0, z.z);
        z.rig.root.rotation.y = Math.atan2(this.px - z.x, this.pz - z.z);
        z.rig.leftLegPivot.rotation.x = Math.sin(z.walkPhase) * 0.55;
        z.rig.rightLegPivot.rotation.x = -Math.sin(z.walkPhase) * 0.55;
        z.rig.leftArmPivot.rotation.x = -Math.PI * 0.45 + Math.sin(z.walkPhase) * 0.08;
        z.rig.rightArmPivot.rotation.x = -Math.PI * 0.45 - Math.sin(z.walkPhase) * 0.08;
      }

      this.steve.setCoreAttackVisual(false, this.elapsed, false);
      this.steve.setBlasterLaserVisual(false, this.elapsed, false);
      const camScale = Math.max(1, 1 + (this.playerScale - 1) * 0.25);
      const orbitR = 9.2 * camScale;
      _camGoal.set(
        Math.sin(this.titleOrbitAngle) * orbitR,
        4.6 * camScale,
        Math.cos(this.titleOrbitAngle) * orbitR + 0.8,
      );
      this.camera.position.lerp(_camGoal, 1 - Math.exp(-3 * dt));
      this.camera.lookAt(0, 1.35 * Math.max(1, this.playerScale * 0.72), 0.4);
      this.updateParticles(dt);
      return;
    }

    if (
      this.phase === 'paused' ||
      this.phase === 'enchant' ||
      this.phase === 'gameover' ||
      this.phase === 'victory'
    ) {
      this.updateParticles(dt);
      return;
    }

    // --- Active Gameplay ---
    if (this.keys.has('KeyQ') && !this.playerHasSummons && !this.playerHasTransformAbility) {
      this.camOrbitYaw += dt * 1.9;
    }
    if (this.keys.has('KeyE')) this.camOrbitYaw -= dt * 1.9;

    this.pAttackCooldown = Math.max(0, this.pAttackCooldown - dt);
    this.pBlasterCooldown = Math.max(0, this.pBlasterCooldown - dt);
    this.pHurtInvuln = Math.max(0, this.pHurtInvuln - dt);
    this.pHurtFlash = Math.max(0, this.pHurtFlash - dt);

    if (this.comboTimer > 0) {
      this.comboTimer -= dt;
      if (this.comboTimer <= 0) this.combo = 0;
    }

    if (this.mode !== 'tutorial' && this.scoreSyncTimer > 0) {
      this.scoreSyncTimer -= dt;
      if (this.scoreSyncTimer <= 0) {
        this.scoreSyncTimer = 0;
        if (Math.floor(this.score) > this.syncedScoreInMatch) {
          this.flushScoreSync(false);
        }
      }
    }

    // Hold-to-attack (sword) and hold-to-blast (Blaster Steve dedicated button)
    if (!this.mpDowned && (this.analogState.attacking || this.canvasAttackDown)) {
      this.swingSword();
    }
    if (
      !this.mpDowned &&
      (this.analogState.blasting || this.keys.has('KeyF')) &&
      this.playerWeaponType === 'blaster'
    ) {
      if (this.activeCharacterId === 'blaster_steve' && this.blasterMode === 'laser') {
        this.triggerBlasterLaser();
      } else if (this.analogState.blasting) {
        this.shootBlaster();
      }
    }

    // Combined Analog Joystick + WASD/Arrow movement
    let inX = this.mpDowned ? 0 : this.analogState.moveX;
    let inZ = this.mpDowned ? 0 : this.analogState.moveZ;
    if (!this.mpDowned) {
      if (this.keys.has('KeyA') || this.keys.has('ArrowLeft')) inX -= 1;
      if (this.keys.has('KeyD') || this.keys.has('ArrowRight')) inX += 1;
      if (this.keys.has('KeyW') || this.keys.has('ArrowUp')) inZ -= 1;
      if (this.keys.has('KeyS') || this.keys.has('ArrowDown')) inZ += 1;
    }

    const inLen = Math.hypot(inX, inZ);
    if (inLen > 1) {
      inX /= inLen;
      inZ /= inLen;
    }
    const isMoving = inLen > 0.08;

    // Sprint (Correr) via toggle button, C/R toggle, or holding Ctrl
    const wantsSprint =
      this.sprintToggled || this.keys.has('ControlLeft') || this.keys.has('ControlRight');
    const isActuallySprinting = wantsSprint && isMoving && this.stamina > 0.5 && this.pDodgeTimer <= 0;

    if (isActuallySprinting) {
      const drain = 17 / (1 + this.enchantLevels.swiftness * 0.14);
      this.stamina = Math.max(0, this.stamina - drain * dt);
      if (this.stamina <= 0.1) {
        this.sprintToggled = false;
      }
      // Subtle sprint dust kicks under Steve's boots
      this.sprintDustTimer -= dt;
      if (this.sprintDustTimer <= 0 && this.py <= 0.05) {
        this.sprintDustTimer = 0.12;
        this.spawnBurst(this.px, 0.08, this.pz, 0xd8d0b8, 2, 1.4);
      }
    } else if (this.pDodgeTimer <= 0) {
      const regen = 24 * (1 + this.enchantLevels.swiftness * 0.22);
      this.stamina = Math.min(100, this.stamina + regen * dt);
    }

    if (this.playerHasFlight) {
      if (this.pFlightActiveTimer > 0) {
        this.pFlightActiveTimer = Math.max(0, this.pFlightActiveTimer - dt);
        if (this.pFlightActiveTimer <= 0) {
          this.pHurtInvuln = Math.max(this.pHurtInvuln, 0.55);
        }
      } else if (this.pFlightCooldown > 0) {
        this.pFlightCooldown = Math.max(0, this.pFlightCooldown - dt);
      }
    }
    const isFlying = this.playerHasFlight && this.pFlightActiveTimer > 0;

    // Rotate analog/key direction relative to camera orbit yaw
    const cosY = Math.cos(this.camOrbitYaw);
    const sinY = Math.sin(this.camOrbitYaw);
    const wishX = inX * cosY + inZ * sinY;
    const wishZ = -inX * sinY + inZ * cosY;

    const speedBoost =
      (1 + this.enchantLevels.swiftness * 0.14) *
      this.itemSpeedMult *
      this.characterSpeedMult *
      (isFlying ? 1.38 : 1.0) *
      (isActuallySprinting ? 1.65 : 1.0);
    const moveSpeed = 6.2 * speedBoost;

    if (this.pDodgeTimer > 0) {
      this.pDodgeTimer -= dt;
      this.pvx = this.pDodgeDirX * 17.5;
      this.pvz = this.pDodgeDirZ * 17.5;
    } else {
      const accel = 1 - Math.exp(-15 * dt);
      this.pvx = THREE.MathUtils.lerp(this.pvx, wishX * moveSpeed, accel);
      this.pvz = THREE.MathUtils.lerp(this.pvz, wishZ * moveSpeed, accel);
    }

    const inPond = Math.pow((this.px - 11.2) / 3.1, 2) + Math.pow((this.pz - 5.2) / 2.5, 2) < 1.0;
    const terrainMult = inPond && !isFlying ? 0.72 : 1.0;
    this.px += this.pvx * terrainMult * dt;
    this.pz += this.pvz * terrainMult * dt;

    if (isFlying) {
      const liftBoost = this.keys.has('Space') ? 0.95 : 0;
      const hoverY = 2.25 + liftBoost + Math.sin(this.elapsed * 3.4) * 0.14;
      this.py = THREE.MathUtils.damp(this.py, hoverY, 7.5, dt);
      this.pvy = 0;
      this.pFlightTrailTimer -= dt;
      if (this.pFlightTrailTimer <= 0) {
        this.pFlightTrailTimer = 0.065;
        const bx = this.px - Math.sin(this.pYaw) * 0.25;
        const bz = this.pz - Math.cos(this.pYaw) * 0.25;
        this.spawnBurst(bx, this.py + 0.55, bz, 0x4ef3ff, 2, 1.9);
      }
    } else {
      // Gravity / Jump
      this.pvy -= 22 * dt;
      this.py += this.pvy * dt;
      const floorY = inPond ? -0.18 : 0;
      if (this.py <= floorY) {
        this.py = floorY;
        this.pvy = 0;
      }
    }

    this.resolveCircleCollisions(this.px, this.pz, 0.42, (nx, nz) => {
      this.px = nx;
      this.pz = nz;
    });

    // Facing follows analog joystick / movement direction naturally
    if (this.cameraMode === 'first') {
      this.pYaw = this.camOrbitYaw + Math.PI;
    } else if (isMoving && this.pSwingTimer <= 0.05 && this.pBlasterTimer <= 0.05) {
      const targetYaw = Math.atan2(wishX, wishZ);
      let diff = targetYaw - this.pYaw;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      this.pYaw += diff * (1 - Math.exp(-16 * dt));
    }

    // Animate Steve
    this.steve.root.position.set(this.px, this.mpDowned ? this.py + 0.35 : this.py, this.pz);
    this.steve.root.rotation.y = this.pYaw;
    this.steve.root.rotation.z = THREE.MathUtils.damp(
      this.steve.root.rotation.z,
      this.mpDowned ? Math.PI * 0.46 : 0,
      10,
      dt,
    );

    // Dynamic forward lean while sprinting, dodging, or jetpack flying
    const targetLean =
      this.pDodgeTimer > 0 ? 0.28 : isFlying ? (isMoving ? 0.32 : 0.08) : isActuallySprinting ? 0.14 : 0;
    this.steve.bodyGroup.rotation.x = THREE.MathUtils.damp(
      this.steve.bodyGroup.rotation.x,
      targetLean,
      14,
      dt,
    );

    const horizSpeed = Math.hypot(this.pvx, this.pvz);
    if (isFlying) {
      const tuck = isMoving ? 0.36 : 0.18;
      this.steve.leftLegPivot.rotation.x = THREE.MathUtils.damp(
        this.steve.leftLegPivot.rotation.x,
        tuck + Math.sin(this.elapsed * 5.2) * 0.08,
        10,
        dt,
      );
      this.steve.rightLegPivot.rotation.x = THREE.MathUtils.damp(
        this.steve.rightLegPivot.rotation.x,
        tuck + 0.1 + Math.cos(this.elapsed * 5.2) * 0.08,
        10,
        dt,
      );
    } else if (horizSpeed > 0.35 && this.py <= 0.05) {
      const strideRate = this.characterSpeedMult < 0.85 ? 1.65 : 2.15;
      this.pWalkPhase += dt * horizSpeed * strideRate;
      const amp = isActuallySprinting ? 0.92 : 0.7;
      const swing = Math.sin(this.pWalkPhase) * amp;
      this.steve.leftLegPivot.rotation.x = swing;
      this.steve.rightLegPivot.rotation.x = -swing;
      if (this.playerWeaponType !== 'blaster') {
        this.steve.leftArmPivot.rotation.x = -swing * 0.8;
      }
    } else {
      this.steve.leftLegPivot.rotation.x = THREE.MathUtils.damp(this.steve.leftLegPivot.rotation.x, 0, 12, dt);
      this.steve.rightLegPivot.rotation.x = THREE.MathUtils.damp(this.steve.rightLegPivot.rotation.x, 0, 12, dt);
      if (this.playerWeaponType !== 'blaster') {
        this.steve.leftArmPivot.rotation.x = THREE.MathUtils.damp(this.steve.leftArmPivot.rotation.x, 0, 10, dt);
      }
    }

    if (this.playerWeaponType === 'blaster') {
      const isUpgradedTitan =
        this.activeCharacterId === 'titan_steve' ||
        this.activeCharacterId === 'upgraded_titan_steve';
      const titanAimTarget = isUpgradedTitan ? this.findBlasterTarget(28) : null;
      const titanAim = isUpgradedTitan
        ? this.getTitanBlasterAimAngles(titanAimTarget, isFlying || this.py > 0.35)
        : { rotX: -1.52, rotY: -0.02 };
      // Left arm independently aims & recoils the left-arm Blaster (or holds steady while firing laser)
      if (
        this.activeCharacterId === 'blaster_steve' &&
        this.blasterMode === 'laser' &&
        this.pBlasterLaserTimer > 0
      ) {
        const laserJitter = Math.sin(this.elapsed * 38) * 0.018;
        this.steve.leftArmPivot.rotation.x = THREE.MathUtils.damp(
          this.steve.leftArmPivot.rotation.x,
          -Math.PI / 2 + laserJitter,
          20,
          dt,
        );
        this.steve.leftArmPivot.rotation.y = THREE.MathUtils.damp(
          this.steve.leftArmPivot.rotation.y,
          -0.02,
          20,
          dt,
        );
      } else if (this.pBlasterTimer > 0) {
        this.pBlasterTimer -= dt;
        const p = 1 - Math.max(0, this.pBlasterTimer / this.pBlasterDuration);
        const kick = Math.sin(p * Math.PI) * (isUpgradedTitan ? 0.16 : 0.34);
        this.steve.leftArmPivot.rotation.x = titanAim.rotX - kick;
        this.steve.leftArmPivot.rotation.y = titanAim.rotY;
      } else {
        const aimIdleX = isUpgradedTitan
          ? titanAimTarget
            ? titanAim.rotX
            : isActuallySprinting && !isFlying
            ? -0.82 + Math.sin(this.pWalkPhase) * 0.1
            : titanAim.rotX + Math.sin(this.elapsed * 2.4) * 0.03
          : isActuallySprinting
          ? -1.12 + Math.sin(this.pWalkPhase) * 0.12
          : -1.42 + Math.sin(this.elapsed * 2.4) * 0.03;
        const aimIdleY = isUpgradedTitan ? titanAim.rotY : -0.02;
        this.steve.leftArmPivot.rotation.x = THREE.MathUtils.damp(
          this.steve.leftArmPivot.rotation.x,
          aimIdleX,
          14,
          dt,
        );
        this.steve.leftArmPivot.rotation.y = THREE.MathUtils.damp(
          this.steve.leftArmPivot.rotation.y,
          aimIdleY,
          14,
          dt,
        );
      }

      // Right arm independently swings or holds the sword
      this.steve.leftSlashArc.visible = false;
      if (this.pSwingTimer > 0) {
        this.pSwingTimer -= dt;
        const p = 1 - Math.max(0, this.pSwingTimer / this.pSwingDuration);
        this.steve.rightArmPivot.rotation.x = -1.7 + Math.sin(p * Math.PI) * 1.5;
        this.steve.rightArmPivot.rotation.y = (0.5 - p) * 1.35;
        if (this.steve.slashArc.visible) {
          const arcMat = this.steve.slashArc.material as THREE.MeshBasicMaterial;
          arcMat.opacity = Math.max(0, (1 - p) * 0.85);
          this.steve.slashArc.rotation.y = (p - 0.5) * 0.95;
          if (this.pSwingTimer <= 0) this.steve.slashArc.visible = false;
        }
      } else {
        const swordIdleX =
          horizSpeed > 0.35 && this.py <= 0.05
            ? -0.25 + Math.sin(this.pWalkPhase) * (isActuallySprinting ? 0.55 : 0.38)
            : -0.35 + Math.sin(this.elapsed * 2.5) * 0.05;
        this.steve.rightArmPivot.rotation.x = THREE.MathUtils.damp(
          this.steve.rightArmPivot.rotation.x,
          swordIdleX,
          14,
          dt,
        );
        this.steve.rightArmPivot.rotation.y = THREE.MathUtils.damp(
          this.steve.rightArmPivot.rotation.y,
          0.04,
          14,
          dt,
        );
        this.steve.slashArc.visible = false;
      }
    } else if (this.playerWeaponType === 'bow') {
      this.steve.slashArc.visible = false;
      this.steve.leftSlashArc.visible = false;
      if (this.pSwingTimer > 0) {
        this.pSwingTimer -= dt;
        const p = 1 - Math.max(0, this.pSwingTimer / this.pSwingDuration);
        const recoil = Math.sin(p * Math.PI) * 0.26;
        this.steve.rightArmPivot.rotation.x = -1.52 - recoil;
        this.steve.rightArmPivot.rotation.y = 0.08;
        this.steve.leftArmPivot.rotation.x = -1.35 + p * 0.45;
      } else {
        const aimIdleX = isActuallySprinting
          ? -0.95 + Math.sin(this.pWalkPhase) * 0.16
          : -1.25 + Math.sin(this.elapsed * 2.4) * 0.04;
        this.steve.rightArmPivot.rotation.x = THREE.MathUtils.damp(
          this.steve.rightArmPivot.rotation.x,
          aimIdleX,
          14,
          dt,
        );
        this.steve.rightArmPivot.rotation.y = THREE.MathUtils.damp(
          this.steve.rightArmPivot.rotation.y,
          0.06,
          14,
          dt,
        );
      }
    } else if (this.playerWeaponType === 'fists') {
      this.steve.slashArc.visible = false;
      this.steve.leftSlashArc.visible = false;
      if (this.playerHasTransformAbility) {
        if (this.pSwingTimer > 0) {
          this.pSwingTimer -= dt;
          const p = 1 - Math.max(0, this.pSwingTimer / this.pSwingDuration);
          const lunge = Math.sin(p * Math.PI);
          this.steve.rightArmPivot.rotation.x = -0.15 - lunge * 1.38;
          this.steve.leftArmPivot.rotation.x = -0.15 - lunge * 1.38;
          this.steve.rightArmPivot.rotation.y = 0.26 * lunge;
          this.steve.leftArmPivot.rotation.y = -0.26 * lunge;
        } else {
          const hangIdleR =
            horizSpeed > 0.35 && this.py <= 0.05
              ? Math.sin(this.pWalkPhase) * (isActuallySprinting ? 0.56 : 0.42)
              : -0.06 + Math.sin(this.elapsed * 2.1) * 0.05;
          const hangIdleL =
            horizSpeed > 0.35 && this.py <= 0.05
              ? -Math.sin(this.pWalkPhase) * (isActuallySprinting ? 0.56 : 0.42)
              : -0.06 + Math.cos(this.elapsed * 2.1) * 0.05;
          this.steve.rightArmPivot.rotation.x = THREE.MathUtils.damp(
            this.steve.rightArmPivot.rotation.x,
            hangIdleR,
            10,
            dt,
          );
          this.steve.leftArmPivot.rotation.x = THREE.MathUtils.damp(
            this.steve.leftArmPivot.rotation.x,
            hangIdleL,
            10,
            dt,
          );
          this.steve.rightArmPivot.rotation.y = THREE.MathUtils.damp(this.steve.rightArmPivot.rotation.y, 0.05, 10, dt);
          this.steve.leftArmPivot.rotation.y = THREE.MathUtils.damp(this.steve.leftArmPivot.rotation.y, -0.05, 10, dt);
        }
      } else if (this.pSwingTimer > 0) {
        this.pSwingTimer -= dt;
        const p = 1 - Math.max(0, this.pSwingTimer / this.pSwingDuration);
        // Heavy double-arm Iron Golem overhead-to-forward smash
        const slamX = -2.35 + Math.pow(p, 0.72) * 2.1;
        const arc = Math.sin(p * Math.PI);
        this.steve.rightArmPivot.rotation.x = slamX;
        this.steve.leftArmPivot.rotation.x = slamX;
        this.steve.rightArmPivot.rotation.y = 0.14 * (1 - arc);
        this.steve.leftArmPivot.rotation.y = -0.14 * (1 - arc);
      } else {
        const golemRightIdleX =
          horizSpeed > 0.35 && this.py <= 0.05
            ? Math.sin(this.pWalkPhase) * (isActuallySprinting ? 0.72 : 0.56)
            : -0.16 + Math.sin(this.elapsed * 2.2) * 0.04;
        this.steve.rightArmPivot.rotation.x = THREE.MathUtils.damp(
          this.steve.rightArmPivot.rotation.x,
          golemRightIdleX,
          12,
          dt,
        );
        this.steve.rightArmPivot.rotation.y = THREE.MathUtils.damp(this.steve.rightArmPivot.rotation.y, 0.04, 12, dt);
        if (horizSpeed <= 0.35) {
          this.steve.leftArmPivot.rotation.x = THREE.MathUtils.damp(
            this.steve.leftArmPivot.rotation.x,
            -0.16 + Math.cos(this.elapsed * 2.2) * 0.04,
            12,
            dt,
          );
        }
        this.steve.leftArmPivot.rotation.y = THREE.MathUtils.damp(this.steve.leftArmPivot.rotation.y, -0.04, 12, dt);
      }
    } else if (this.playerWeaponType === 'cannon') {
      this.steve.slashArc.visible = false;
      this.steve.leftSlashArc.visible = false;
      this.steve.tankTurretGroup.rotation.y = THREE.MathUtils.damp(
        this.steve.tankTurretGroup.rotation.y,
        0,
        12,
        dt,
      );
      let recoilKick = 0;
      if (this.pSwingTimer > 0) {
        this.pSwingTimer -= dt;
        const p = 1 - Math.max(0, this.pSwingTimer / this.pSwingDuration);
        recoilKick = Math.sin(p * Math.PI);
        this.steve.tankBarrelGroup.position.z = 0.56 - recoilKick * 0.34;
        this.steve.tankGroup.rotation.x = -recoilKick * 0.08;
      } else {
        this.steve.tankBarrelGroup.position.z = THREE.MathUtils.damp(
          this.steve.tankBarrelGroup.position.z,
          0.56,
          16,
          dt,
        );
        const drivePitch =
          horizSpeed > 0.35 && this.py <= 0.05 ? Math.sin(this.pWalkPhase * 2) * 0.025 : 0;
        this.steve.tankGroup.rotation.x = THREE.MathUtils.damp(
          this.steve.tankGroup.rotation.x,
          drivePitch,
          12,
          dt,
        );
      }
      const treadBob =
        horizSpeed > 0.35 && this.py <= 0.05
          ? Math.abs(Math.sin(this.pWalkPhase * 2)) * 0.028
          : Math.sin(this.elapsed * 3.2) * 0.008;
      this.steve.tankGroup.position.y = treadBob;
    } else if (this.pSwingTimer > 0) {
      this.pSwingTimer -= dt;
      const p = 1 - Math.max(0, this.pSwingTimer / this.pSwingDuration);
      this.steve.rightArmPivot.rotation.x = -1.7 + Math.sin(p * Math.PI) * 1.5;
      this.steve.rightArmPivot.rotation.y = (0.5 - p) * 1.35;
      if (this.playerDualWield) {
        this.steve.leftArmPivot.rotation.x = -1.7 + Math.sin(p * Math.PI) * 1.5;
        this.steve.leftArmPivot.rotation.y = (p - 0.5) * 1.35;
      }
      if (this.steve.slashArc.visible) {
        const arcMat = this.steve.slashArc.material as THREE.MeshBasicMaterial;
        arcMat.opacity = Math.max(0, (1 - p) * 0.85);
        this.steve.slashArc.rotation.y = (p - 0.5) * 0.95;
        if (this.pSwingTimer <= 0) this.steve.slashArc.visible = false;
      }
      if (this.steve.leftSlashArc.visible) {
        const leftArcMat = this.steve.leftSlashArc.material as THREE.MeshBasicMaterial;
        leftArcMat.opacity = Math.max(0, (1 - p) * 0.85);
        this.steve.leftSlashArc.rotation.y = (0.5 - p) * 0.95;
        if (this.pSwingTimer <= 0) this.steve.leftSlashArc.visible = false;
      }
    } else {
      const idleArmX = isActuallySprinting
        ? -0.58 + Math.sin(this.pWalkPhase) * 0.22
        : -0.35 + Math.sin(this.elapsed * 2.5) * 0.05;
      this.steve.rightArmPivot.rotation.x = THREE.MathUtils.damp(this.steve.rightArmPivot.rotation.x, idleArmX, 14, dt);
      this.steve.rightArmPivot.rotation.y = THREE.MathUtils.damp(this.steve.rightArmPivot.rotation.y, 0, 14, dt);
      if (this.playerDualWield && horizSpeed <= 0.35) {
        this.steve.leftArmPivot.rotation.x = THREE.MathUtils.damp(this.steve.leftArmPivot.rotation.x, idleArmX - 0.14, 14, dt);
      }
      this.steve.leftArmPivot.rotation.y = THREE.MathUtils.damp(this.steve.leftArmPivot.rotation.y, 0, 14, dt);
      this.steve.slashArc.visible = false;
      this.steve.leftSlashArc.visible = false;
    }

    // Hurt / Dodge tint feedback
    for (const m of this.steve.hitMaterials) {
      if (this.pHurtFlash > 0) {
        m.emissive.setHex(0xff2820);
        m.emissiveIntensity = 0.65;
      } else if (this.pDodgeTimer > 0) {
        m.emissive.setHex(0x3adcf0);
        m.emissiveIntensity = 0.32;
      } else {
        m.emissive.setHex(this.steve.baseEmissiveHex);
        m.emissiveIntensity = this.steve.baseEmissiveIntensity;
      }
    }

    this.steve.dodgeRing.visible = this.pDodgeTimer > 0;
    if (this.pDodgeTimer > 0) {
      this.steve.dodgeRing.position.y = Math.max(0.05, 0.06 - this.py);
      this.steve.dodgeRing.scale.setScalar(1.0 + (0.21 - this.pDodgeTimer) * 2.1);
    }

    this.steve.shadow.position.y = Math.max(0.03, 0.03 - this.py);
    const shScale = Math.max(0.55, 1 - Math.max(0, this.py) * 0.16);
    this.steve.shadow.scale.setScalar(shScale);

    // --- Tutorial Progression vs Wave Manager Tick ---
    if (this.mode === 'tutorial') {
      if (this.tutorialCompleteTimer > 0) {
        this.tutorialCompleteTimer -= dt;
        if (this.tutorialCompleteTimer <= 0) {
          this.completeCurrentTutorialStep();
          return;
        }
      } else if (this.tutorialStepIndex === 0 && horizSpeed > 0.6) {
        this.tutorialMoveDist += horizSpeed * dt;
        if (this.tutorialMoveDist >= 3.0) {
          this.completeCurrentTutorialStep();
        }
      } else if (this.tutorialStepIndex === 1 && isActuallySprinting) {
        this.tutorialSprintTime += dt;
        if (this.tutorialSprintTime >= 0.55) {
          this.completeCurrentTutorialStep();
        }
      }
    } else if (this.isMultiplayer) {
      // Server manages waves, spawns, damage, and win/lose conditions in co-op
      this.mpStateSendTimer -= dt;
      if (this.mpStateSendTimer <= 0 && !this.mpDowned) {
        this.mpStateSendTimer = 0.05;
        this.mpCallbacks?.onSendState({
          x: this.px,
          y: this.py,
          z: this.pz,
          yaw: this.pYaw,
          sprinting: isActuallySprinting,
          flying: isFlying,
          coreActive: this.pCoreActiveTimer > 0,
          swingSeq: this.mpSwingSeq,
          blasterSeq: this.mpBlasterSeq,
        });
      }
    } else {
      const maxW = getMaxWavesForMode(this.mode) ?? EASY_MAX_WAVES;
      const waveTick = this.waveManager.update(dt, this.zombies.length);
      if (waveTick.waveStarted) {
        const d = waveTick.waveStarted;
        this.audio.playWaveStart(d.isBossWave);
        const speedTxt = `${d.speedMultiplier.toFixed(2).replace('.', ',')}×`;
        const isFinalWave = d.wave === maxW;
        const bossTitle = d.bossName || 'Zumbi Gigante';
        this.showBanner(
          d.isBossWave
            ? isFinalWave
              ? `Onda Final ${d.wave}/${maxW} — ${bossTitle}!`
              : `Onda ${d.wave}/${maxW} — Chefão!`
            : `Onda ${d.wave}/${maxW}`,
          d.isBossWave
            ? d.totalZombies <= 1
              ? `1 ${bossTitle} · Vel. ${speedTxt}`
              : `1 ${bossTitle} + ${d.totalZombies - 1} zumbis · Vel. ${speedTxt}`
            : `${d.totalZombies} zumbis · Vel. ${speedTxt} · ${d.difficultyLabel}`,
          d.isBossWave ? 'boss' : 'wave',
          2.8,
        );
        this.saveRecords();
      }
      for (const ticket of waveTick.spawns) {
        this.spawnZombie(ticket);
      }
      if (waveTick.waveCleared) {
        const { wave, reward } = waveTick.waveCleared;
        this.score += reward.scoreBonus;
        const prevHp = this.hp;
        this.hp = Math.min(this.maxHp, this.hp + reward.healAmount);
        if (this.hp > prevHp) this.healFlash = 0.55;
        this.saveRecords();

        if (waveTick.allWavesCleared) {
          this.audio.playLevelUp();
          this.spawnBurst(this.px, this.py + 1.4, this.pz, 0xffe066, 28, 5.4);
          this.spawnBurst(this.px, this.py + 1.1, this.pz, 0x7eff4d, 20, 4.4);
          this.phase = 'victory';
          this.canvasAttackDown = false;
          this.analogState = { moveX: 0, moveZ: 0, attacking: false, blasting: false };
          this.keys.clear();
          this.emitHud();
          this.flushScoreSync(true);
          return;
        }

        // Automatically sync earned points at the end of every wave!
        this.flushScoreSync(false);

        this.showBanner(
          `Onda ${wave}/${maxW} Concluída!`,
          reward.scoreBonus > 0
            ? `+${reward.scoreBonus} pts · +${reward.healAmount} HP`
            : `+${reward.healAmount} HP recuperados`,
          'reward',
          2.8,
        );
      }
    }

    this.updateCoreBeam(dt);
    this.updateBlasterLaser(dt);
    this.steve.coreBeamGroup.rotation.x = isFlying ? 0.22 : 0;
    this.steve.setCoreAttackVisual(this.pCoreActiveTimer > 0, this.elapsed, this.py > 0.12 || isFlying);
    this.steve.setBlasterLaserVisual(
      this.activeCharacterId === 'blaster_steve' &&
        this.blasterMode === 'laser' &&
        this.pBlasterLaserTimer > 0,
      this.elapsed,
      this.enchantLevels.fire_aspect > 0 || this.hasInnateFire,
    );
    if (this.pSummonCooldown > 0) {
      this.pSummonCooldown = Math.max(0, this.pSummonCooldown - dt);
    }
    this.updateAllies(dt);
    this.updateArrows(dt);
    this.updateEnemyArrows(dt);
    this.updateEnemyBlasterBolts(dt);
    this.updateTntBlasts(dt);
    if (this.isMultiplayer) {
      this.updateMultiplayerZombies(dt);
      this.updateRemotePlayers(dt);
    } else {
      this.updateZombies(dt);
    }
    this.updatePickups(dt);
    this.updateShockwaves(dt);
    this.updateParticles(dt);
    this.updateCamera(dt, isActuallySprinting || this.pDodgeTimer > 0 || isFlying);
  }

  private damageAlly(ally: AllyEntity, amount: number, srcX: number, srcZ: number) {
    ally.hp -= Math.max(1, Math.round(amount));
    ally.hitFlash = 0.15;
    const dx = ally.x - srcX;
    const dz = ally.z - srcZ;
    const dist = Math.max(0.01, Math.hypot(dx, dz));
    const resist = ally.kind === 'large_steve' ? 0.45 : 0.85;
    ally.vx += (dx / dist) * 5.2 * resist;
    ally.vz += (dz / dist) * 5.2 * resist;

    if (ally.hp <= 0) {
      const idx = this.allies.indexOf(ally);
      if (idx !== -1) {
        this.allies.splice(idx, 1);
      }
      this.scene.remove(ally.rig.root);
      ally.rig.dispose();
      this.spawnBurst(
        ally.x,
        ally.y + 0.9 * ally.scale,
        ally.z,
        ally.isConvertedRed ? 0xe61919 : 0xd8dfd5,
        14,
        3.8,
      );
      this.emitHud();
    }
  }

  private shootAllyArrow(ally: AllyEntity, target: ZombieEntity) {
    const startX = ally.x + Math.sin(ally.yaw) * 0.65 - Math.cos(ally.yaw) * 0.22;
    const startY = ally.y + 1.24 * ally.scale;
    const startZ = ally.z + Math.cos(ally.yaw) * 0.65 + Math.sin(ally.yaw) * 0.22;
    const dx = target.x - startX;
    const dz = target.z - startZ;
    const distXZ = Math.max(0.5, Math.hypot(dx, dz));
    const speed = 24;
    const flightT = distXZ / speed;
    const targetY =
      target.y +
      (target.kind === 'enderman'
        ? 2.1
        : target.kind === 'giant_skeleton'
        ? 2.0
        : target.kind === 'boss' || target.kind === 'christmas_boss'
        ? 1.65
        : target.kind === 'large_zombie'
        ? 1.6
        : 1.05);
    const vy = THREE.MathUtils.clamp((targetY - startY + 0.5 * 2.6 * flightT * flightT) / flightT, -5, 7);
    const dirX = dx / distXZ;
    const dirZ = dz / distXZ;

    const group = new THREE.Group();
    const shaft = new THREE.Mesh(this.arrowShaftGeo, this.arrowShaftMat);
    const tip = new THREE.Mesh(this.arrowTipGeo, this.arrowTipMat);
    tip.position.z = 0.4;
    const flH = new THREE.Mesh(this.arrowFletchHGeo, this.arrowFeatherMat);
    flH.position.z = -0.32;
    const flV = new THREE.Mesh(this.arrowFletchVGeo, this.arrowFeatherMat);
    flV.position.z = -0.32;
    group.add(shaft, tip, flH, flV);
    group.position.set(startX, startY, startZ);
    group.lookAt(startX + dirX * speed, startY + vy, startZ + dirZ * speed);
    this.scene.add(group);

    this.arrows.push({
      group,
      x: startX,
      y: startY,
      z: startZ,
      vx: dirX * speed,
      vy,
      vz: dirZ * speed,
      damage: ally.damage,
      knockback: 3.6,
      isCrit: false,
      hasFire: false,
      age: 0,
      maxAge: 1.5,
    });
    this.audio.playBowShoot();
    this.spawnBurst(startX, startY, startZ, 0xf2e4c4, 3, 2.0);
  }

  private updateAllies(dt: number) {
    for (let i = 0; i < this.allies.length; i++) {
      const a = this.allies[i];
      a.attackCooldown = Math.max(0, a.attackCooldown - dt);

      let nearest: ZombieEntity | null = null;
      let nearestDist = Infinity;
      for (let zi = 0; zi < this.zombies.length; zi++) {
        const z = this.zombies[zi];
        if (z.isDemo) continue;
        const d = Math.hypot(z.x - a.x, z.z - a.z);
        if (d < nearestDist) {
          nearestDist = d;
          nearest = z;
        }
      }

      let wishVx = 0;
      let wishVz = 0;
      let desiredYaw = a.yaw;

      if (a.isConvertedRed) {
        const stopDist = (a.scale > 1.2 ? 1.85 : 1.38) + (nearest ? nearest.radius * 0.8 : 0);
        if (nearest && Math.hypot(nearest.x - a.x, nearest.z - a.z) > stopDist) {
          const ndx = nearest.x - a.x;
          const ndz = nearest.z - a.z;
          const nd = Math.max(0.001, Math.hypot(ndx, ndz));
          wishVx = (ndx / nd) * a.speed;
          wishVz = (ndz / nd) * a.speed;
          desiredYaw = Math.atan2(ndx / nd, ndz / nd);
        }
        if (nearest) {
          const reach = 2.25 * Math.max(1, a.scale * 0.82) + nearest.radius;
          const ndx = nearest.x - a.x;
          const ndz = nearest.z - a.z;
          const nDist = Math.hypot(ndx, ndz);
          if (a.attackCooldown <= 0 && nDist <= reach) {
            a.swingDuration = 0.24;
            a.swingTimer = 0.24;
            a.attackCooldown = 0.56;
            this.audio.playHit(false);
            this.spawnBurst(nearest.x, nearest.y + 1.0 * nearest.rig.scaleFactor, nearest.z, 0xe61919, 8, 3.2);
            this.damageZombie(nearest, a.damage, 4.6, false, false);
          }
        }
      } else if (nearest) {
        const dx = nearest.x - a.x;
        const dz = nearest.z - a.z;
        const dist = Math.max(0.001, Math.hypot(dx, dz));
        const dirX = dx / dist;
        const dirZ = dz / dist;
        desiredYaw = Math.atan2(dirX, dirZ);

        if (a.kind === 'bow_steve') {
          const strafeSign = a.id % 2 === 0 ? 1 : -1;
          if (dist < 4.6) {
            wishVx = -dirX * a.speed * 0.72;
            wishVz = -dirZ * a.speed * 0.72;
          } else if (dist <= 12.2) {
            wishVx = -dirZ * strafeSign * a.speed * 0.52;
            wishVz = dirX * strafeSign * a.speed * 0.52;
          } else {
            wishVx = dirX * a.speed;
            wishVz = dirZ * a.speed;
          }
          if (a.attackCooldown <= 0 && dist < 18.0) {
            a.swingDuration = 0.24;
            a.swingTimer = 0.24;
            a.attackCooldown = 0.62;
            this.shootAllyArrow(a, nearest);
          }
        } else {
          const stopDist = (a.scale > 1.2 ? 1.8 : 1.35) + nearest.radius * 0.8;
          if (dist > stopDist) {
            wishVx = dirX * a.speed;
            wishVz = dirZ * a.speed;
          }
          const reach = (a.kind === 'large_steve' ? 2.65 : 2.15) + nearest.radius;
          if (a.attackCooldown <= 0 && dist <= reach) {
            a.swingDuration = a.kind === 'ninja_steve' ? 0.18 : 0.24;
            a.swingTimer = a.swingDuration;
            a.attackCooldown =
              a.kind === 'ninja_steve' ? 0.36 : a.kind === 'large_steve' ? 0.72 : 0.54;
            this.audio.playSwordSwing();
            if (this.isSteveAllyRig(a.rig)) {
              a.rig.slashArc.visible = true;
              (a.rig.slashArc.material as THREE.MeshBasicMaterial).opacity = 0.78;
              a.rig.slashArc.scale.setScalar(a.scale > 1.2 ? 1.28 : 0.92);
              if (a.kind === 'ninja_steve') {
                a.rig.leftSlashArc.visible = true;
                (a.rig.leftSlashArc.material as THREE.MeshBasicMaterial).opacity = 0.78;
                a.rig.leftSlashArc.scale.setScalar(0.92);
              }
            }

            const kb = a.kind === 'large_steve' ? 6.2 : 4.0;
            for (let zi = this.zombies.length - 1; zi >= 0; zi--) {
              const z = this.zombies[zi];
              if (!z || z.isDemo) continue;
              const zdx = z.x - a.x;
              const zdz = z.z - a.z;
              const zDist = Math.hypot(zdx, zdz);
              if (zDist <= reach + 0.35) {
                if (zDist <= 0.45 || (zdx * dirX + zdz * dirZ) / zDist >= -0.05) {
                  this.damageZombie(z, a.damage, kb, false, false);
                }
              }
            }
          }
        }
      } else {
        // Escort player in a tidy formation when between waves
        const guardAngle = (a.id * 1.15) + this.elapsed * 0.25;
        const guardR = 2.6 + (a.id % 3) * 0.75;
        const gx = this.px + Math.cos(guardAngle) * guardR;
        const gz = this.pz + Math.sin(guardAngle) * guardR;
        const dx = gx - a.x;
        const dz = gz - a.z;
        const dist = Math.hypot(dx, dz);
        if (dist > 0.6) {
          const dirX = dx / dist;
          const dirZ = dz / dist;
          const moveSpd = Math.min(a.speed, dist * 2.4);
          wishVx = dirX * moveSpd;
          wishVz = dirZ * moveSpd;
          desiredYaw = Math.atan2(dirX, dirZ);
        } else {
          desiredYaw = this.pYaw;
        }
      }

      const damp = 1 - Math.exp(-10 * dt);
      a.vx = THREE.MathUtils.lerp(a.vx, wishVx, damp);
      a.vz = THREE.MathUtils.lerp(a.vz, wishVz, damp);

      // Separate gently from other allies and player
      for (let j = i - 1; j >= 0; j--) {
        const o = this.allies[j];
        const sx = a.x - o.x;
        const sz = a.z - o.z;
        const minSep = a.radius + o.radius + 0.18;
        const dSq = sx * sx + sz * sz;
        if (dSq < minSep * minSep && dSq > 0.0001) {
          const d = Math.sqrt(dSq);
          const push = (minSep - d) * 0.45;
          a.x += (sx / d) * push;
          a.z += (sz / d) * push;
          o.x -= (sx / d) * push;
          o.z -= (sz / d) * push;
        }
      }
      const pdx = a.x - this.px;
      const pdz = a.z - this.pz;
      const pMin = a.radius + 0.55;
      const pSq = pdx * pdx + pdz * pdz;
      if (pSq < pMin * pMin && pSq > 0.0001) {
        const d = Math.sqrt(pSq);
        const push = (pMin - d) * 0.6;
        a.x += (pdx / d) * push;
        a.z += (pdz / d) * push;
      }

      a.x += a.vx * dt;
      a.z += a.vz * dt;
      a.vy -= 20 * dt;
      a.y += a.vy * dt;
      if (a.y <= 0) {
        a.y = 0;
        a.vy = 0;
      }

      this.resolveCircleCollisions(a.x, a.z, a.radius, (nx, nz) => {
        a.x = nx;
        a.z = nz;
      });

      let yDiff = desiredYaw - a.yaw;
      while (yDiff > Math.PI) yDiff -= Math.PI * 2;
      while (yDiff < -Math.PI) yDiff += Math.PI * 2;
      a.yaw += yDiff * (1 - Math.exp(-12 * dt));

      a.rig.root.position.set(a.x, a.y, a.z);
      a.rig.root.rotation.y = a.yaw;

      const hSpd = Math.hypot(a.vx, a.vz);
      if (hSpd > 0.3) {
        a.walkPhase += dt * Math.max(3.2, hSpd * 2.3);
        const legSwing = Math.sin(a.walkPhase) * 0.72;
        a.rig.leftLegPivot.rotation.x = legSwing;
        a.rig.rightLegPivot.rotation.x = -legSwing;
        if (!a.isConvertedRed && a.kind !== 'bow_steve' && a.swingTimer <= 0) {
          a.rig.leftArmPivot.rotation.x = -legSwing * 0.65;
        }
      } else {
        a.rig.leftLegPivot.rotation.x = THREE.MathUtils.damp(a.rig.leftLegPivot.rotation.x, 0, 12, dt);
        a.rig.rightLegPivot.rotation.x = THREE.MathUtils.damp(a.rig.rightLegPivot.rotation.x, 0, 12, dt);
      }

      if (a.isConvertedRed) {
        if (a.swingTimer > 0) {
          a.swingTimer -= dt;
          const p = 1 - Math.max(0, a.swingTimer / a.swingDuration);
          const slam = -1.32 - Math.sin(p * Math.PI) * 0.65;
          a.rig.leftArmPivot.rotation.x = slam;
          a.rig.rightArmPivot.rotation.x = slam;
        } else {
          const sway = Math.sin(this.elapsed * 3.2 + a.id) * 0.08;
          a.rig.leftArmPivot.rotation.x = -1.22 + sway;
          a.rig.rightArmPivot.rotation.x = -1.22 - sway;
        }
      } else if (this.isSteveAllyRig(a.rig)) {
        if (a.kind === 'bow_steve') {
          a.rig.slashArc.visible = false;
          a.rig.leftSlashArc.visible = false;
          if (a.swingTimer > 0) {
            a.swingTimer -= dt;
            const p = 1 - Math.max(0, a.swingTimer / a.swingDuration);
            a.rig.rightArmPivot.rotation.x = -1.52 - Math.sin(p * Math.PI) * 0.25;
            a.rig.leftArmPivot.rotation.x = -1.3 + p * 0.4;
          } else {
            a.rig.rightArmPivot.rotation.x = THREE.MathUtils.damp(a.rig.rightArmPivot.rotation.x, -1.2, 12, dt);
            a.rig.leftArmPivot.rotation.x = THREE.MathUtils.damp(a.rig.leftArmPivot.rotation.x, -0.95, 12, dt);
          }
        } else if (a.swingTimer > 0) {
          a.swingTimer -= dt;
          const p = 1 - Math.max(0, a.swingTimer / a.swingDuration);
          a.rig.rightArmPivot.rotation.x = -1.7 + Math.sin(p * Math.PI) * 1.5;
          a.rig.rightArmPivot.rotation.y = (0.5 - p) * 1.3;
          if (a.kind === 'ninja_steve') {
            a.rig.leftArmPivot.rotation.x = -1.7 + Math.sin(p * Math.PI) * 1.5;
            a.rig.leftArmPivot.rotation.y = (p - 0.5) * 1.3;
          }
          if (a.rig.slashArc.visible) {
            (a.rig.slashArc.material as THREE.MeshBasicMaterial).opacity = Math.max(0, (1 - p) * 0.8);
            a.rig.slashArc.rotation.y = (p - 0.5) * 0.95;
            if (a.swingTimer <= 0) a.rig.slashArc.visible = false;
          }
          if (a.rig.leftSlashArc.visible) {
            (a.rig.leftSlashArc.material as THREE.MeshBasicMaterial).opacity = Math.max(0, (1 - p) * 0.8);
            a.rig.leftSlashArc.rotation.y = (0.5 - p) * 0.95;
            if (a.swingTimer <= 0) a.rig.leftSlashArc.visible = false;
          }
        } else {
          a.rig.rightArmPivot.rotation.x = THREE.MathUtils.damp(a.rig.rightArmPivot.rotation.x, -0.35, 12, dt);
          a.rig.rightArmPivot.rotation.y = THREE.MathUtils.damp(a.rig.rightArmPivot.rotation.y, 0, 12, dt);
          a.rig.leftArmPivot.rotation.y = THREE.MathUtils.damp(a.rig.leftArmPivot.rotation.y, 0, 12, dt);
          a.rig.slashArc.visible = false;
          a.rig.leftSlashArc.visible = false;
        }
      }

      if (a.hitFlash > 0) {
        a.hitFlash -= dt;
        if (this.isSteveAllyRig(a.rig)) {
          for (const m of a.rig.hitMaterials) {
            m.emissive.setHex(0xff2820);
            m.emissiveIntensity = 0.6;
          }
        } else {
          for (const m of a.rig.flashMaterials) {
            m.color.copy(_creeperFlashTint);
          }
        }
      } else if (this.isSteveAllyRig(a.rig)) {
        for (const m of a.rig.hitMaterials) {
          m.emissive.setHex(0x000000);
          m.emissiveIntensity = 0;
        }
      } else {
        for (let mi = 0; mi < a.rig.flashMaterials.length; mi++) {
          a.rig.flashMaterials[mi].color.copy(a.rig.baseColors[mi]);
        }
      }

      a.hpBarBg.lookAt(this.camera.position);
      a.hpBarFill.scale.x = Math.max(0.01, a.hp / a.maxHp);
    }
  }

  private updateBlasterLaser(dt: number) {
    if (this.activeCharacterId !== 'blaster_steve' || this.blasterMode !== 'laser') {
      this.pBlasterLaserTimer = 0;
      this.pBlasterLaserTickTimer = 0;
      return;
    }
    if (this.pBlasterLaserTimer <= 0) return;
    this.pBlasterLaserTimer = Math.max(0, this.pBlasterLaserTimer - dt);
    this.pBlasterLaserTickTimer -= dt;
    if (this.pBlasterLaserTickTimer > 0) return;
    this.pBlasterLaserTickTimer = 0.24 * this.swordCooldownMult;
    this.audio.playCoreBeamTick();

    const s = Math.max(1, this.playerScale);
    const fx = Math.sin(this.pYaw);
    const fz = Math.cos(this.pYaw);
    const beamStartX = this.px + (fx * 0.65 + fz * 0.56) * s;
    const beamStartZ = this.pz + (fz * 0.65 - fx * 0.56) * s;
    const maxAlong = 15.0 * s;
    const beamHalfWidth = 0.92;
    const sharpMult = 1 + this.enchantLevels.sharpness * 0.32;
    const dmg = Math.max(1, Math.round(this.playerBaseDamage * 0.72 * sharpMult));
    const hasFire = this.enchantLevels.fire_aspect > 0 || this.hasInnateFire;
    const kbMult = 1 + this.enchantLevels.knockback * 0.4;
    let hitAny = false;

    for (let i = this.zombies.length - 1; i >= 0; i--) {
      const z = this.zombies[i];
      if (!z || z.isDemo) continue;
      const dx = z.x - beamStartX;
      const dz = z.z - beamStartZ;
      const along = dx * fx + dz * fz;
      if (along < -0.5 * s || along > maxAlong) continue;
      const perp = Math.abs(dx * fz - dz * fx);
      if (perp <= beamHalfWidth + z.radius) {
        this.damageZombie(z, dmg, 2.8 * kbMult, false, hasFire);
        this.spawnBurst(
          z.x,
          z.y + 1.12 * z.rig.scaleFactor,
          z.z,
          hasFire ? 0xff8a30 : 0x4ef3ff,
          4,
          3.4,
        );
        hitAny = true;
      }
    }

    const sampleDist = 2.5 + Math.random() * 11.0;
    this.spawnBurst(
      beamStartX + fx * sampleDist,
      this.py + 1.28 * this.playerScale,
      beamStartZ + fz * sampleDist,
      hasFire ? 0xffb366 : 0x8efaff,
      2,
      2.1,
    );
    if (hitAny) {
      this.screenShake = Math.max(this.screenShake, 0.06);
    }
  }

  private updateCoreBeam(dt: number) {
    if (!this.playerHasCoreAttack) {
      this.pCoreActiveTimer = 0;
      this.pCoreCooldown = 0;
      return;
    }
    if (this.pCoreActiveTimer > 0) {
      this.pCoreActiveTimer = Math.max(0, this.pCoreActiveTimer - dt);
      this.pCoreTickTimer -= dt;
      if (this.pCoreTickTimer <= 0) {
        this.pCoreTickTimer = 0.4;
        this.audio.playCoreBeamTick();

        const s = Math.max(1, this.playerScale);
        const fx = Math.sin(this.pYaw);
        const fz = Math.cos(this.pYaw);
        const beamStartX = this.px + fx * 0.25 * s;
        const beamStartZ = this.pz + fz * 0.25 * s;
        const maxAlong = Math.min(32, 14.0 * s);
        const beamHalfWidth = 1.25 * Math.min(1.6, s);
        const dmg = this.getEffectiveCoreDamage();
        const hasFire = this.enchantLevels.fire_aspect > 0 || this.hasInnateFire;
        const kbMult = 1 + this.enchantLevels.knockback * 0.4;
        let hitAny = false;

        for (let i = this.zombies.length - 1; i >= 0; i--) {
          const z = this.zombies[i];
          if (!z || z.isDemo) continue;
          const dx = z.x - beamStartX;
          const dz = z.z - beamStartZ;
          const along = dx * fx + dz * fz;
          if (along < -0.6 * s || along > maxAlong) continue;
          const perp = Math.abs(dx * fz - dz * fx);
          if (perp <= beamHalfWidth + z.radius) {
            this.damageZombie(z, dmg, 3.6 * kbMult, false, hasFire);
            this.spawnBurst(z.x, z.y + 1.15 * z.rig.scaleFactor, z.z, 0x4ef3ff, 4, 3.6);
            hitAny = true;
          }
        }

        const sampleDist = (2.5 + Math.random() * 9.5) * s;
        this.spawnBurst(
          beamStartX + fx * sampleDist,
          this.py + 1.14 * this.playerScale,
          beamStartZ + fz * sampleDist,
          0x8efaff,
          2,
          2.2,
        );

        if (hitAny) {
          this.screenShake = Math.max(this.screenShake, 0.08);
        }
      }
    } else if (this.pCoreCooldown > 0) {
      this.pCoreCooldown = Math.max(0, this.pCoreCooldown - dt);
    }
  }

  private resolveCircleCollisions(
    x: number,
    z: number,
    radius: number,
    apply: (nx: number, nz: number) => void,
  ) {
    let rx = x;
    let rz = z;

    for (let i = 0; i < this.world.obstacles.length; i++) {
      const o = this.world.obstacles[i];
      const dx = rx - o.x;
      const dz = rz - o.z;
      const minD = radius + o.radius;
      const distSq = dx * dx + dz * dz;
      if (distSq < minD * minD && distSq > 0.00001) {
        const d = Math.sqrt(distSq);
        rx = o.x + (dx / d) * minD;
        rz = o.z + (dz / d) * minD;
      }
    }

    const maxR = this.world.playableRadius - radius;
    const pDist = Math.hypot(rx, rz);
    if (pDist > maxR && pDist > 0.001) {
      rx = (rx / pDist) * maxR;
      rz = (rz / pDist) * maxR;
    }

    apply(rx, rz);
  }

  private updateZombies(dt: number) {
    for (let i = this.zombies.length - 1; i >= 0; i--) {
      const z = this.zombies[i];
      if (!z || z.isDemo) continue;

      z.attackCooldown = Math.max(0, z.attackCooldown - dt);
      z.rangedCooldown = Math.max(0, z.rangedCooldown - dt);
      z.groanTimer -= dt;
      if (z.groanTimer <= 0) {
        z.groanTimer = 6 + Math.random() * 9;
        if (z.kind === 'enderman') {
          if (Math.random() < 0.45) this.audio.playEndermanRoar();
        } else if (Math.random() < 0.35) {
          this.audio.playZombieGroan(
            z.kind === 'boss' ||
              z.kind === 'tnt_blaster' ||
              z.kind === 'blaster_zombie' ||
              z.kind === 'large_zombie' ||
              z.kind === 'christmas_boss' ||
              z.kind === 'crossover_01_boss' ||
              z.kind === 'giant_skeleton',
          );
        }
      }

      if (z.burnTimer > 0) {
        z.burnTimer -= dt;
        z.burnTick -= dt;
        z.rig.fireMesh.visible = true;
        z.rig.fireMesh.rotation.y += dt * 7;
        if (z.burnTick <= 0) {
          z.burnTick = z.intenseBurn ? 0.42 : 0.65;
          const burnDmg = z.intenseBurn
            ? Math.max(120, Math.round(this.getEffectiveBaseDamage() * 0.48)) +
              this.enchantLevels.fire_aspect * 12
            : Math.max(8, Math.round(this.playerBaseDamage * 0.35)) +
              this.enchantLevels.fire_aspect * 5;
          if (z.intenseBurn) {
            this.spawnBurst(z.x, z.y + 1.0 * z.rig.scaleFactor, z.z, 0xff7b24, 5, 2.8);
          }
          this.damageZombie(z, burnDmg, 0, false, false);
          if (z.hp <= 0) continue;
        }
      } else {
        z.rig.fireMesh.visible = false;
        z.intenseBurn = false;
      }

      // Enderman teleportation around Steve
      if (z.kind === 'enderman') {
        if (Math.random() < 0.25) {
          this.spawnBurst(z.x, z.y + 1.5, z.z, 0xc84dff, 1, 0.9);
        }
        z.teleportCooldown -= dt;
        if (z.teleportCooldown <= 0) {
          z.teleportCooldown = z.hp < z.maxHp * 0.5 ? 3.2 : 4.4;
          const oldX = z.x;
          const oldZ = z.z;
          const baseAng = Math.atan2(oldZ - this.pz, oldX - this.px) + Math.PI + (Math.random() - 0.5) * 1.9;
          const tpDist = 4.6 + Math.random() * 2.5;
          const rawX = this.px + Math.cos(baseAng) * tpDist;
          const rawZ = this.pz + Math.sin(baseAng) * tpDist;
          this.resolveCircleCollisions(rawX, rawZ, z.radius, (nx, nz) => {
            z.x = nx;
            z.z = nz;
          });
          z.vx = 0;
          z.vz = 0;
          z.attackCooldown = Math.max(z.attackCooldown, 0.52);
          this.audio.playEndermanTeleport();
          this.spawnBurst(oldX, 1.3, oldZ, 0xc84dff, 16, 4.2);
          this.spawnBurst(z.x, 1.3, z.z, 0xc84dff, 16, 4.2);
        }
      }

      const dxP = this.px - z.x;
      const dzP = this.pz - z.z;
      const distToSteve = Math.max(0.001, Math.hypot(dxP, dzP));
      let targetX = this.px;
      let targetZ = this.pz;
      let targetAlly: AllyEntity | null = null;
      let distToTarget = distToSteve;
      for (let ai = 0; ai < this.allies.length; ai++) {
        const ally = this.allies[ai];
        const ad = Math.hypot(ally.x - z.x, ally.z - z.z);
        if (ad < distToTarget && ad < 6.5) {
          distToTarget = ad;
          targetX = ally.x;
          targetZ = ally.z;
          targetAlly = ally;
        }
      }
      const dx = targetX - z.x;
      const dz = targetZ - z.z;
      const dirX = dx / Math.max(0.001, distToTarget);
      const dirZ = dz / Math.max(0.001, distToTarget);
      const strafeDir = z.id % 2 === 0 ? 1 : -1;

      let targetVx = dirX * z.speed;
      let targetVz = dirZ * z.speed;

      // Creeper proximity fuse countdown
      const creeperFuseDuration = this.waveManager.getCurrentWaveNumber() >= 20 ? 0.95 : 1.15;
      if (z.kind === 'creeper') {
        const commitThreshold = creeperFuseDuration * 0.72;
        if (distToTarget < 2.95 || z.creeperFuseTimer >= commitThreshold) {
          if (!z.creeperFusing) {
            z.creeperFusing = true;
            this.audio.playTntFuse();
          }
          z.creeperFuseTimer += dt;
          targetVx *= 0.28;
          targetVz *= 0.28;
          if (z.creeperFuseTimer >= creeperFuseDuration) {
            this.detonateCreeper(z);
            continue;
          }
        } else {
          z.creeperFusing = false;
          z.creeperFuseTimer = Math.max(0, z.creeperFuseTimer - dt * 1.8);
        }
      } else if (z.kind === 'giant_skeleton') {
        if (distToSteve < 3.8) {
          targetVx = -dirX * z.speed * 0.4;
          targetVz = -dirZ * z.speed * 0.4;
        } else if (distToSteve <= 11.0) {
          targetVx = (-dirZ * strafeDir * 0.48 + dirX * 0.45) * z.speed;
          targetVz = (dirX * strafeDir * 0.48 + dirZ * 0.45) * z.speed;
        }
        if (z.rangedCooldown <= 0 && distToSteve < 20.0) {
          z.rangedCooldown = Math.max(1.75, 2.55 / Math.sqrt(Math.max(1, z.speedMultiplier)));
          this.spawnEnemyArrow(z, -0.15);
          this.spawnEnemyArrow(z, 0);
          this.spawnEnemyArrow(z, 0.15);
        }
      } else if (z.kind === 'skeleton' || z.kind === 'red_skeleton' || z.kind === 'christmas_skeleton') {
        if (distToSteve < 4.5) {
          targetVx = -dirX * z.speed * 0.6;
          targetVz = -dirZ * z.speed * 0.6;
        } else if (distToSteve <= 10.5) {
          targetVx = -dirZ * strafeDir * z.speed * 0.58;
          targetVz = dirX * strafeDir * z.speed * 0.58;
        }
        if (z.rangedCooldown <= 0 && distToSteve < 16.5) {
          z.rangedCooldown = Math.max(1.35, 2.2 / Math.sqrt(Math.max(1, z.speedMultiplier)));
          this.spawnEnemyArrow(z);
        }
      } else if (z.kind === 'blaster_zombie') {
        if (distToSteve < 5.2) {
          targetVx = -dirX * z.speed * 0.5;
          targetVz = -dirZ * z.speed * 0.5;
        } else if (distToSteve <= 12.6) {
          targetVx = (-dirZ * strafeDir * 0.5 + dirX * 0.16) * z.speed;
          targetVz = (dirX * strafeDir * 0.5 + dirZ * 0.16) * z.speed;
        }
        if (z.rangedCooldown <= 0 && distToSteve < 18.5) {
          z.rangedCooldown = Math.max(1.35, 2.25 / Math.sqrt(Math.max(1, z.speedMultiplier)));
          if (this.waveManager.getCurrentWaveNumber() >= 18) {
            this.spawnEnemyBlasterBolt(z, -0.075);
            this.spawnEnemyBlasterBolt(z, 0.075);
          } else {
            this.spawnEnemyBlasterBolt(z, 0);
          }
        }
      } else if (z.kind === 'tnt_blaster') {
        if (distToSteve < 5.0) {
          targetVx = -dirX * z.speed * 0.45;
          targetVz = -dirZ * z.speed * 0.45;
        } else if (distToSteve <= 11.2) {
          targetVx = -dirZ * strafeDir * z.speed * 0.42;
          targetVz = dirX * strafeDir * z.speed * 0.42;
        }
        if (z.rangedCooldown <= 0 && distToSteve < 17.5) {
          z.rangedCooldown = Math.max(2.1, 3.25 / Math.sqrt(Math.max(1, z.speedMultiplier)));
          this.spawnTntBlast(z);
        }
      }

      const damp = 1 - Math.exp(-8 * dt);
      z.vx = THREE.MathUtils.lerp(z.vx, targetVx, damp);
      z.vz = THREE.MathUtils.lerp(z.vz, targetVz, damp);

      // Crowd separation
      for (let j = i - 1; j >= 0; j--) {
        const o = this.zombies[j];
        if (o.isDemo) continue;
        const sx = z.x - o.x;
        const sz = z.z - o.z;
        const minSep = z.radius + o.radius + 0.14;
        const dSq = sx * sx + sz * sz;
        if (dSq < minSep * minSep && dSq > 0.0001) {
          const d = Math.sqrt(dSq);
          const push = (minSep - d) * 0.45;
          const nx = sx / d;
          const nz = sz / d;
          z.x += nx * push;
          z.z += nz * push;
          o.x -= nx * push;
          o.z -= nz * push;
        }
      }

      z.x += z.vx * dt;
      z.z += z.vz * dt;

      z.vy -= 20 * dt;
      z.y += z.vy * dt;
      if (z.y <= 0) {
        z.y = 0;
        z.vy = 0;
      }

      this.resolveCircleCollisions(z.x, z.z, z.radius, (nx, nz) => {
        z.x = nx;
        z.z = nz;
      });

      // Boss ground slam / Large Zombie heavy smash / Enderman void shockwave / Oioioi 3 summoning
      if (z.kind === 'crossover_01_boss') {
        z.slamCooldown -= dt;
        if (z.slamCooldown <= 0 && distToTarget < 4.5) {
          z.slamCooldown = 5.5;
          z.vy = 4.6;
          this.audio.playExplosion();
          this.screenShake = Math.max(this.screenShake, 0.5);
          this.spawnShockwave(z.x, z.z, 4.4, 0xe61919);
          this.spawnBurst(z.x, 0.35, z.z, 0xe61919, 20, 5.4);
          if (distToSteve < 4.0 && this.py < 0.9) {
            this.damagePlayer(z.damage, z.x, z.z);
          }
          for (let ai = this.allies.length - 1; ai >= 0; ai--) {
            const ally = this.allies[ai];
            if (Math.hypot(ally.x - z.x, ally.z - z.z) < 4.0) {
              this.damageAlly(ally, z.damage, z.x, z.z);
            }
          }
        }
        z.summonCooldown = (z.summonCooldown ?? 4.0) - dt;
        if (z.summonCooldown <= 0) {
          z.summonCooldown = 6.5;
          const activeMinions = this.zombies.filter((m) => m.isSummoned).length;
          const slots = Math.max(0, 6 - activeMinions);
          if (slots > 0) {
            const summonKinds: ZombieKind[] = ['red_zombie', 'red_skeleton'];
            const count = Math.min(2, slots);
            this.audio.playOioioiChant(false);
            for (let si = 0; si < count; si++) {
              const ang = Math.random() * Math.PI * 2;
              const rawX = z.x + Math.cos(ang) * 2.6;
              const rawZ = z.z + Math.sin(ang) * 2.6;
              let sx = rawX;
              let sz = rawZ;
              this.resolveCircleCollisions(rawX, rawZ, 0.48, (nx, nz) => {
                sx = nx;
                sz = nz;
              });
              this.spawnZombie(
                {
                  kind: summonKinds[si % summonKinds.length],
                  speedMultiplier: 1,
                  hpMultiplier: 1,
                  damageMultiplier: 1,
                  wave: 1,
                },
                { x: sx, z: sz },
                true,
              );
            }
          }
        }
      } else if (z.kind === 'boss' || z.kind === 'christmas_boss') {
        z.slamCooldown -= dt;
        if (z.slamCooldown <= 0 && distToTarget < 4.4) {
          z.slamCooldown = 5.2;
          z.vy = 4.6;
          this.audio.playExplosion();
          this.screenShake = Math.max(this.screenShake, 0.45);
          this.spawnShockwave(z.x, z.z, 4.2, z.kind === 'christmas_boss' ? 0xff3b2f : 0xff5138);
          this.spawnBurst(
            z.x,
            0.3,
            z.z,
            z.kind === 'christmas_boss' ? 0xf2f6fa : 0x7a6a58,
            16,
            5.2,
          );
          if (distToSteve < 3.9 && this.py < 0.85) {
            this.damagePlayer(z.damage, z.x, z.z);
          }
          for (let ai = this.allies.length - 1; ai >= 0; ai--) {
            const ally = this.allies[ai];
            if (Math.hypot(ally.x - z.x, ally.z - z.z) < 3.9) {
              this.damageAlly(ally, z.damage, z.x, z.z);
            }
          }
        }
      } else if (z.kind === 'large_zombie') {
        z.slamCooldown -= dt;
        if (z.slamCooldown <= 0 && distToTarget < 3.1) {
          z.slamCooldown = 4.2;
          z.vy = 3.6;
          this.audio.playGolemSmash();
          this.screenShake = Math.max(this.screenShake, 0.3);
          this.spawnShockwave(z.x, z.z, 2.9, 0xff8826);
          this.spawnBurst(z.x, 0.3, z.z, 0x7a6a58, 12, 4.2);
          if (distToSteve < 2.85 && this.py < 0.8) {
            this.damagePlayer(Math.round(z.damage * 1.15), z.x, z.z);
          }
          for (let ai = this.allies.length - 1; ai >= 0; ai--) {
            const ally = this.allies[ai];
            if (Math.hypot(ally.x - z.x, ally.z - z.z) < 2.85) {
              this.damageAlly(ally, Math.round(z.damage * 1.15), z.x, z.z);
            }
          }
        }
      } else if (z.kind === 'giant_skeleton') {
        z.slamCooldown -= dt;
        if (z.slamCooldown <= 0 && distToTarget < 4.8) {
          z.slamCooldown = 5.0;
          z.vy = 4.8;
          this.audio.playExplosion();
          this.screenShake = Math.max(this.screenShake, 0.48);
          this.spawnShockwave(z.x, z.z, 4.9, 0xff4033);
          this.spawnBurst(z.x, 0.4, z.z, 0xe6dfd3, 22, 5.4);
          if (distToSteve < 4.3 && this.py < 0.95) {
            this.damagePlayer(z.damage, z.x, z.z);
          }
          for (let ai = this.allies.length - 1; ai >= 0; ai--) {
            const ally = this.allies[ai];
            if (Math.hypot(ally.x - z.x, ally.z - z.z) < 4.3) {
              this.damageAlly(ally, z.damage, z.x, z.z);
            }
          }
        }
      } else if (z.kind === 'enderman') {
        z.slamCooldown -= dt;
        if (z.slamCooldown <= 0 && distToTarget < 4.7) {
          z.slamCooldown = 4.6;
          z.vy = 4.9;
          this.audio.playEndermanRoar();
          this.screenShake = Math.max(this.screenShake, 0.48);
          this.spawnShockwave(z.x, z.z, 4.8, 0xc84dff);
          this.spawnBurst(z.x, 0.5, z.z, 0xc84dff, 20, 5.4);
          if (distToSteve < 4.2 && this.py < 0.95) {
            this.damagePlayer(z.damage, z.x, z.z);
          }
          for (let ai = this.allies.length - 1; ai >= 0; ai--) {
            const ally = this.allies[ai];
            if (Math.hypot(ally.x - z.x, ally.z - z.z) < 4.2) {
              this.damageAlly(ally, z.damage, z.x, z.z);
            }
          }
        }
      }

      // Melee hit Steve or closest blocking ally (Creepers detonate instead of meleeing)
      if (z.kind !== 'creeper' && z.attackCooldown <= 0) {
        const cd =
          z.kind === 'runner'
            ? 0.72
            : z.kind === 'large_zombie'
            ? 1.25
            : z.kind === 'tnt_blaster' || z.kind === 'blaster_zombie'
            ? 1.2
            : 1.05;
        if (distToSteve < z.radius + 0.62 && Math.abs(this.py - z.y) < 1.35) {
          z.attackCooldown = cd;
          this.damagePlayer(z.damage, z.x, z.z);
        } else if (
          targetAlly &&
          distToTarget < z.radius + targetAlly.radius + 0.35 &&
          Math.abs(targetAlly.y - z.y) < 1.35
        ) {
          z.attackCooldown = cd;
          this.damageAlly(targetAlly, z.damage, z.x, z.z);
        }
      }

      const desiredYaw = Math.atan2(dirX, dirZ);
      let yDiff = desiredYaw - z.yaw;
      while (yDiff > Math.PI) yDiff -= Math.PI * 2;
      while (yDiff < -Math.PI) yDiff += Math.PI * 2;
      z.yaw += yDiff * (1 - Math.exp(-10 * dt));

      z.rig.root.position.set(z.x, z.y, z.z);
      z.rig.root.rotation.y = z.yaw;

      const horizSpeed = Math.hypot(z.vx, z.vz);
      const strideRate = Math.max(2.6, horizSpeed * 2.45);
      z.walkPhase += dt * strideRate;
      const moveWeight = THREE.MathUtils.clamp(horizSpeed / Math.max(0.5, z.speed), 0.15, 1.0);
      const swing = Math.sin(z.walkPhase) * 0.68 * moveWeight;
      z.rig.leftLegPivot.rotation.x = swing;
      z.rig.rightLegPivot.rotation.x = -swing;

      if (z.kind === 'creeper') {
        const fuseRatio = THREE.MathUtils.clamp(z.creeperFuseTimer / creeperFuseDuration, 0, 1);
        const swell = 1 + fuseRatio * 0.28;
        z.rig.bodyGroup.scale.set(
          z.rig.scaleFactor * (1 + fuseRatio * 0.3),
          z.rig.scaleFactor * (1 + fuseRatio * 0.18),
          z.rig.scaleFactor * swell,
        );
      } else if (z.kind === 'skeleton' || z.kind === 'red_skeleton' || z.kind === 'christmas_skeleton' || z.kind === 'giant_skeleton') {
        z.rig.leftArmPivot.rotation.x = -Math.PI * 0.44 + Math.sin(z.walkPhase * 0.5) * 0.08;
        z.rig.rightArmPivot.rotation.x = -Math.PI * 0.5 + Math.cos(z.walkPhase * 0.5) * 0.06;
      } else if (z.kind === 'tnt_blaster' || z.kind === 'blaster_zombie') {
        z.rig.leftArmPivot.rotation.x = -0.22 + swing * 0.35;
        z.rig.rightArmPivot.rotation.x = -Math.PI * 0.48 + Math.sin(this.elapsed * 3 + z.id) * 0.05;
      } else if (z.kind === 'crossover_01_boss') {
        // Creepy elongated hanging arms swaying slowly as Oioioi 3 stalks Steve
        z.rig.leftArmPivot.rotation.x = -0.14 + Math.sin(z.walkPhase * 0.65) * 0.22;
        z.rig.rightArmPivot.rotation.x = -0.14 - Math.sin(z.walkPhase * 0.65) * 0.22;
      } else {
        const baseArmX = z.kind === 'enderman' ? -Math.PI * 0.24 : -Math.PI * 0.45;
        z.rig.leftArmPivot.rotation.x = baseArmX + Math.sin(z.walkPhase * 0.7) * 0.14;
        z.rig.rightArmPivot.rotation.x = baseArmX - Math.sin(z.walkPhase * 0.7) * 0.14;
      }
      z.rig.headPivot.rotation.z = Math.sin(z.walkPhase * 0.5) * 0.08;

      if (z.hitFlash > 0) {
        z.hitFlash -= dt;
        for (let m = 0; m < z.rig.flashMaterials.length; m++) {
          z.rig.flashMaterials[m].color.copy(_hitTint);
        }
      } else if (z.kind === 'creeper' && z.creeperFusing) {
        const flashPulse = Math.sin(this.elapsed * (16 + z.creeperFuseTimer * 24)) > 0 ? 0.82 : 0.15;
        for (let m = 0; m < z.rig.flashMaterials.length; m++) {
          z.rig.flashMaterials[m].color.lerpColors(z.rig.baseColors[m], _creeperFlashTint, flashPulse);
        }
      } else {
        for (let m = 0; m < z.rig.flashMaterials.length; m++) {
          z.rig.flashMaterials[m].color.copy(z.rig.baseColors[m]);
        }
      }

      if (
        z.kind !== 'boss' &&
        z.kind !== 'enderman' &&
        z.kind !== 'giant_skeleton' &&
        z.kind !== 'crossover_01_boss' &&
        z.kind !== 'christmas_boss' &&
        z.hp < z.maxHp
      ) {
        z.rig.hpBarBg.visible = true;
        z.rig.hpBarBg.lookAt(this.camera.position);
        z.rig.hpBarFill.scale.x = Math.max(0.01, z.hp / z.maxHp);
      } else {
        z.rig.hpBarBg.visible = false;
      }
    }
  }

  private spawnEnemyArrow(z: ZombieEntity, angleOffset = 0) {
    const scale = z.rig.scaleFactor;
    const startX = z.x + Math.sin(z.yaw) * 0.55 * scale;
    const startY = z.y + 1.38 * scale;
    const startZ = z.z + Math.cos(z.yaw) * 0.55 * scale;
    const dx = this.px - startX;
    const dz = this.pz - startZ;
    const distXZ = Math.max(0.5, Math.hypot(dx, dz));
    const speed = z.kind === 'giant_skeleton' ? 17.5 : 15.5;
    const flightT = distXZ / speed;
    const targetY = this.py + 1.1 * this.playerScale;
    const vy = THREE.MathUtils.clamp(
      (targetY - startY + 0.5 * 3.0 * flightT * flightT) / flightT,
      -4,
      6.5,
    );
    const baseAngle = Math.atan2(dx, dz) + angleOffset;
    const vx = Math.sin(baseAngle) * speed;
    const vz = Math.cos(baseAngle) * speed;

    const group = new THREE.Group();
    const shaft = new THREE.Mesh(this.arrowShaftGeo, this.arrowShaftMat);
    group.add(shaft);
    const tip = new THREE.Mesh(this.arrowTipGeo, this.enemyArrowTipMat);
    tip.position.z = 0.4;
    group.add(tip);
    const flH = new THREE.Mesh(this.arrowFletchHGeo, this.arrowFeatherMat);
    flH.position.z = -0.32;
    group.add(flH);
    const flV = new THREE.Mesh(this.arrowFletchVGeo, this.arrowFeatherMat);
    flV.position.z = -0.32;
    group.add(flV);

    group.position.set(startX, startY, startZ);
    group.lookAt(startX + vx, startY + vy, startZ + vz);
    this.scene.add(group);

    this.enemyArrows.push({
      group,
      x: startX,
      y: startY,
      z: startZ,
      vx,
      vy,
      vz,
      damage: z.damage,
      age: 0,
      maxAge: 2.0,
    });

    this.audio.playBowShoot();
    this.spawnBurst(startX, startY, startZ, 0xe8e8e8, 3, 1.8);
  }

  private updateEnemyArrows(dt: number) {
    for (let i = this.enemyArrows.length - 1; i >= 0; i--) {
      const a = this.enemyArrows[i];
      a.age += dt;
      a.vy -= 3.0 * dt;
      a.x += a.vx * dt;
      a.y += a.vy * dt;
      a.z += a.vz * dt;

      a.group.position.set(a.x, a.y, a.z);
      a.group.lookAt(a.x + a.vx, a.y + a.vy, a.z + a.vz);

      let remove = a.age >= a.maxAge || a.y <= 0.08;
      if (!remove) {
        const outR = this.world.playableRadius + 2;
        if (a.x * a.x + a.z * a.z > outR * outR) {
          remove = true;
        }
      }

      if (!remove) {
        for (let oi = 0; oi < this.world.obstacles.length; oi++) {
          const o = this.world.obstacles[oi];
          const dx = a.x - o.x;
          const dz = a.z - o.z;
          const minD = o.radius + 0.1;
          if (dx * dx + dz * dz < minD * minD) {
            this.spawnBurst(a.x, a.y, a.z, 0xd4b589, 4, 2.2);
            remove = true;
            break;
          }
        }
      }

      if (!remove) {
        const pdx = a.x - this.px;
        const pdz = a.z - this.pz;
        const hitR = 0.46 * this.playerScale + 0.18;
        if (
          pdx * pdx + pdz * pdz <= hitR * hitR &&
          a.y >= this.py - 0.1 &&
          a.y <= this.py + 1.95 * this.playerScale
        ) {
          this.damagePlayer(a.damage, a.x - a.vx * 0.1, a.z - a.vz * 0.1);
          this.spawnBurst(a.x, a.y, a.z, 0xff4e4e, 6, 2.8);
          remove = true;
        }
      }

      if (remove) {
        this.scene.remove(a.group);
        this.enemyArrows.splice(i, 1);
      }
    }
  }

  private spawnEnemyBlasterBolt(z: ZombieEntity, angleOffset = 0) {
    const scale = z.rig.scaleFactor;
    const fx = Math.sin(z.yaw);
    const fz = Math.cos(z.yaw);
    const startX = z.x + (fx * 0.72 - fz * 0.42) * scale;
    const startY = z.y + 1.32 * scale;
    const startZ = z.z + (fz * 0.72 + fx * 0.42) * scale;
    const dx = this.px - startX;
    const dz = this.pz - startZ;
    const distXZ = Math.max(0.5, Math.hypot(dx, dz));
    const speed = 20.5;
    const flightT = distXZ / speed;
    const targetY = this.py + 1.08 * this.playerScale;
    const vy = THREE.MathUtils.clamp((targetY - startY) / flightT, -5.5, 6.5);
    const baseAngle = Math.atan2(dx, dz) + angleOffset;
    const vx = Math.sin(baseAngle) * speed;
    const vz = Math.cos(baseAngle) * speed;

    const group = new THREE.Group();
    const outer = new THREE.Mesh(this.blasterBoltGeo, this.enemyBlasterBoltMat);
    const core = new THREE.Mesh(this.blasterBoltCoreGeo, this.enemyBlasterCoreMat);
    group.add(outer, core);
    group.position.set(startX, startY, startZ);
    group.lookAt(startX + vx, startY + vy, startZ + vz);
    this.scene.add(group);

    this.enemyBlasterBolts.push({
      group,
      x: startX,
      y: startY,
      z: startZ,
      vx,
      vy,
      vz,
      damage: z.damage,
      age: 0,
      maxAge: 1.85,
    });

    this.audio.playPlayerBlaster();
    this.spawnBurst(startX, startY, startZ, 0x3ef2ff, 4, 2.4);
  }

  private updateEnemyBlasterBolts(dt: number) {
    for (let i = this.enemyBlasterBolts.length - 1; i >= 0; i--) {
      const b = this.enemyBlasterBolts[i];
      b.age += dt;
      b.x += b.vx * dt;
      b.y += b.vy * dt;
      b.z += b.vz * dt;

      b.group.position.set(b.x, b.y, b.z);
      b.group.lookAt(b.x + b.vx, b.y + b.vy, b.z + b.vz);

      let remove = b.age >= b.maxAge || b.y <= 0.08;
      if (!remove) {
        const outR = this.world.playableRadius + 2;
        if (b.x * b.x + b.z * b.z > outR * outR) {
          remove = true;
        }
      }

      if (!remove) {
        for (let oi = 0; oi < this.world.obstacles.length; oi++) {
          const o = this.world.obstacles[oi];
          const dx = b.x - o.x;
          const dz = b.z - o.z;
          const minD = o.radius + 0.14;
          if (dx * dx + dz * dz < minD * minD) {
            this.spawnBurst(b.x, b.y, b.z, 0x3ef2ff, 5, 2.5);
            remove = true;
            break;
          }
        }
      }

      if (!remove) {
        const pdx = b.x - this.px;
        const pdz = b.z - this.pz;
        const hitR = 0.48 * this.playerScale + 0.2;
        if (
          pdx * pdx + pdz * pdz <= hitR * hitR &&
          b.y >= this.py - 0.1 &&
          b.y <= this.py + 1.95 * this.playerScale
        ) {
          this.damagePlayer(b.damage, b.x - b.vx * 0.1, b.z - b.vz * 0.1);
          this.spawnBurst(b.x, b.y, b.z, 0x3ef2ff, 8, 3.2);
          remove = true;
        }
      }

      if (remove) {
        this.scene.remove(b.group);
        this.enemyBlasterBolts.splice(i, 1);
      }
    }
  }

  private spawnTntBlast(z: ZombieEntity) {
    const startX = z.x + Math.sin(z.yaw) * 0.7;
    const startY = z.y + 1.55;
    const startZ = z.z + Math.cos(z.yaw) * 0.7;

    // Slight lead toward Steve's movement, clamped to arena
    let targetX = this.px + this.pvx * 0.35;
    let targetZ = this.pz + this.pvz * 0.35;
    const tDist = Math.hypot(targetX, targetZ);
    const maxR = this.world.playableRadius - 1.0;
    if (tDist > maxR && tDist > 0.001) {
      targetX = (targetX / tDist) * maxR;
      targetZ = (targetZ / tDist) * maxR;
    }

    const dx = targetX - startX;
    const dz = targetZ - startZ;
    const distXZ = Math.max(1.2, Math.hypot(dx, dz));
    const flightTime = THREE.MathUtils.clamp(0.65 + distXZ * 0.055, 0.72, 1.35);
    const gravity = 15.0;
    const vx = dx / flightTime;
    const vz = dz / flightTime;
    const vy = (0.28 - startY + 0.5 * gravity * flightTime * flightTime) / flightTime;

    const mesh = new THREE.Mesh(this.tntProjGeo, [
      this.tntProjSideMat,
      this.tntProjSideMat,
      this.tntProjTopMat,
      this.tntProjTopMat,
      this.tntProjSideMat,
      this.tntProjSideMat,
    ]);
    mesh.position.set(startX, startY, startZ);
    this.scene.add(mesh);

    const markerMat = new THREE.MeshBasicMaterial({
      color: 0xff3b24,
      transparent: true,
      opacity: 0.45,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const marker = new THREE.Mesh(this.tntMarkerGeo, markerMat);
    marker.position.set(targetX, 0.06, targetZ);
    marker.scale.setScalar(0.5);
    this.scene.add(marker);

    this.tntBlasts.push({
      mesh,
      marker,
      x: startX,
      y: startY,
      z: startZ,
      vx,
      vy,
      vz,
      targetX,
      targetZ,
      damage: z.damage,
      age: 0,
      flightTime,
    });

    this.audio.playBlasterFire();
    this.audio.playTntFuse();
    this.spawnBurst(startX, startY, startZ, 0xff8a30, 8, 3.2);
  }

  private explodeTntBlast(b: TntBlastEntity) {
    this.audio.playExplosion();
    this.screenShake = Math.max(this.screenShake, 0.36);
    this.spawnShockwave(b.x, b.z, 2.85, 0xff5a1f);
    this.spawnBurst(b.x, Math.max(0.35, b.y), b.z, 0xff5a1f, 18, 5.2);
    this.spawnBurst(b.x, Math.max(0.35, b.y), b.z, 0xffe066, 10, 4.2);
    this.spawnBurst(b.x, Math.max(0.35, b.y), b.z, 0x4b4b4b, 8, 3.6);

    const distToPlayer = Math.hypot(this.px - b.x, this.pz - b.z);
    if (distToPlayer < 2.75 && this.py < 1.35) {
      this.damagePlayer(b.damage, b.x, b.z);
    }
    for (let ai = this.allies.length - 1; ai >= 0; ai--) {
      const ally = this.allies[ai];
      if (Math.hypot(ally.x - b.x, ally.z - b.z) < 2.75) {
        this.damageAlly(ally, b.damage, b.x, b.z);
      }
    }
  }

  private updateTntBlasts(dt: number) {
    const gravity = 15.0;
    for (let i = this.tntBlasts.length - 1; i >= 0; i--) {
      const b = this.tntBlasts[i];
      b.age += dt;
      b.vy -= gravity * dt;
      b.x += b.vx * dt;
      b.y += b.vy * dt;
      b.z += b.vz * dt;

      b.mesh.position.set(b.x, b.y, b.z);
      b.mesh.rotation.x += dt * 7.5;
      b.mesh.rotation.z += dt * 5.2;

      const t = Math.min(1, b.age / b.flightTime);
      b.marker.scale.setScalar(0.55 + t * 0.55);
      (b.marker.material as THREE.MeshBasicMaterial).opacity =
        0.35 + 0.45 * (0.5 + 0.5 * Math.sin(this.elapsed * 20));

      if (Math.random() < 0.55) {
        this.spawnBurst(b.x, b.y + 0.15, b.z, 0xff9238, 1, 1.2);
      }

      let explode = b.y <= 0.24 || b.age >= b.flightTime + 0.08;

      if (!explode) {
        for (let oi = 0; oi < this.world.obstacles.length; oi++) {
          const o = this.world.obstacles[oi];
          const dx = b.x - o.x;
          const dz = b.z - o.z;
          const minD = o.radius + 0.25;
          if (dx * dx + dz * dz < minD * minD && b.y < 1.9) {
            explode = true;
            break;
          }
        }
      }

      if (!explode) {
        const pdx = b.x - this.px;
        const pdz = b.z - this.pz;
        const hitR = 0.55 * this.playerScale;
        if (pdx * pdx + pdz * pdz < hitR * hitR && b.y <= this.py + 1.8 * this.playerScale) {
          explode = true;
        }
      }

      if (explode) {
        this.explodeTntBlast(b);
        this.scene.remove(b.mesh);
        this.scene.remove(b.marker);
        (b.marker.material as THREE.Material).dispose();
        this.tntBlasts.splice(i, 1);
      }
    }
  }

  private updatePickups(dt: number) {
    for (let i = this.pickups.length - 1; i >= 0; i--) {
      const p = this.pickups[i];
      p.age += dt;
      if (p.age >= p.maxAge) {
        this.scene.remove(p.mesh);
        this.pickups.splice(i, 1);
        continue;
      }

      if (p.y > 0.3 || p.vy > 0) {
        p.vy -= 14 * dt;
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.z += p.vz * dt;
        if (p.y <= 0.3) {
          p.y = 0.3;
          p.vy = 0;
          p.vx *= 0.2;
          p.vz *= 0.2;
        }
      }

      const dx = this.px - p.x;
      const dz = this.pz - p.z;
      const dist = Math.hypot(dx, dz);
      const magnetRange = p.kind === 'xp' ? 5.2 : 3.2;
      if (dist < magnetRange && dist > 0.01) {
        const pull = (1 - dist / magnetRange) * 14 + 3.2;
        p.x += (dx / dist) * pull * dt;
        p.z += (dz / dist) * pull * dt;
      }

      p.mesh.position.set(p.x, p.y + Math.sin(this.elapsed * 4.5 + i) * 0.1, p.z);
      p.mesh.rotation.y += dt * 2.8;

      if (dist < 0.85) {
        this.scene.remove(p.mesh);
        this.pickups.splice(i, 1);
        this.audio.playXpPickup();
        if (p.kind === 'xp') {
          this.addXp(p.value);
        } else {
          this.hp = Math.min(this.maxHp, this.hp + p.value);
          this.healFlash = 0.48;
        }
      }
    }
  }

  private updateShockwaves(dt: number) {
    for (let i = this.shockwaves.length - 1; i >= 0; i--) {
      const sw = this.shockwaves[i];
      sw.age += dt;
      const t = Math.min(1, sw.age / sw.maxAge);
      sw.mesh.scale.setScalar(0.3 + sw.maxScale * (1 - Math.pow(1 - t, 3)));
      (sw.mesh.material as THREE.MeshBasicMaterial).opacity = (1 - t) * 0.78;
      if (sw.age >= sw.maxAge) {
        this.scene.remove(sw.mesh);
        sw.mesh.geometry.dispose();
        (sw.mesh.material as THREE.Material).dispose();
        this.shockwaves.splice(i, 1);
      }
    }
  }

  private updateParticles(dt: number) {
    let anyChanged = false;
    for (let i = 0; i < this.maxParticles; i++) {
      const p = this.particles[i];
      if (!p.active) continue;
      anyChanged = true;
      p.age += dt;
      if (p.age >= p.maxAge) {
        p.active = false;
        _dummy.position.set(0, -50, 0);
        _dummy.scale.setScalar(0.001);
        _dummy.updateMatrix();
        this.particleMesh.setMatrixAt(i, _dummy.matrix);
        continue;
      }
      p.vy -= p.gravity * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.z += p.vz * dt;
      if (p.y < 0.05) {
        p.y = 0.05;
        p.vy *= -0.3;
        p.vx *= 0.65;
        p.vz *= 0.65;
      }
      p.rot += p.vrot * dt;
      const s = p.size * (1 - p.age / p.maxAge);
      _dummy.position.set(p.x, p.y, p.z);
      _dummy.rotation.set(p.rot, p.rot * 0.7, 0);
      _dummy.scale.setScalar(Math.max(0.01, s));
      _dummy.updateMatrix();
      this.particleMesh.setMatrixAt(i, _dummy.matrix);
    }
    if (anyChanged) {
      this.particleMesh.instanceMatrix.needsUpdate = true;
    }
  }

  private updateCamera(dt: number, fastMotion: boolean) {
    // Subtle FOV widen during Correr / Esquivar for kinetic speed feel
    const targetFov = fastMotion ? 53 : 48;
    if (Math.abs(this.camera.fov - targetFov) > 0.05) {
      this.camera.fov = THREE.MathUtils.damp(this.camera.fov, targetFov, 7, dt);
      this.camera.updateProjectionMatrix();
    }

    const shakeX = (Math.random() - 0.5) * this.screenShake * 0.65;
    const shakeY = (Math.random() - 0.5) * this.screenShake * 0.45;

    if (this.cameraMode === 'first') {
      _camGoal.set(this.px, this.py + 1.68 * this.playerScale, this.pz);
      this.camera.position.lerp(_camGoal, 1 - Math.exp(-22 * dt));
      _camTarget.set(
        this.px + Math.sin(this.pYaw) * 8,
        this.py + 1.45 * this.playerScale,
        this.pz + Math.cos(this.pYaw) * 8,
      );
      this.camera.lookAt(_camTarget.x + shakeX, _camTarget.y + shakeY, _camTarget.z);
      return;
    }

    const sinY = Math.sin(this.camOrbitYaw);
    const cosY = Math.cos(this.camOrbitYaw);

    const camScale = Math.max(1, 1 + (this.playerScale - 1) * 0.24);
    if (this.cameraMode === 'chase') {
      const dist = 7.4 * this.camZoom * camScale;
      const height = 4.6 * this.camZoom * camScale;
      _camGoal.set(this.px + sinY * dist, this.py + height, this.pz + cosY * dist);
      _camTarget.set(this.px, this.py + 1.35 * this.playerScale, this.pz);
    } else {
      const dist = 11.4 * this.camZoom * camScale;
      const height = 10.6 * this.camZoom * camScale;
      _camGoal.set(this.px + sinY * dist, this.py + height, this.pz + cosY * dist);
      _camTarget.set(this.px, this.py + 0.85 * this.playerScale, this.pz);
    }

    const smooth = 1 - Math.exp(-8.5 * dt);
    this.camera.position.lerp(_camGoal, smooth);
    _vecA.set(_camTarget.x + shakeX, _camTarget.y + shakeY, _camTarget.z);
    this.camera.lookAt(_vecA);
  }

  private emitHud() {
    const mpWave = this.isMultiplayer && this.mpSnapshot ? this.mpSnapshot.wave : null;
    const waveInfo = mpWave
      ? {
          wave: mpWave.wave,
          maxWaves: mpWave.maxWaves,
          state: mpWave.state,
          totalZombies: mpWave.totalZombies,
          spawned: mpWave.killedInWave + this.zombies.length,
          killedInWave: mpWave.killedInWave,
          remaining: mpWave.remaining,
          speedMultiplier: mpWave.speedMultiplier,
          hpMultiplier: mpWave.hpMultiplier,
          difficultyLabel: mpWave.difficultyLabel,
          isBossWave: mpWave.isBossWave,
          bossName: mpWave.bossName,
          countdown: mpWave.countdown,
          composition: this.waveManager.getHudInfo(0).composition,
          nextPreview: null,
        }
      : this.waveManager.getHudInfo(this.zombies.filter((z) => !z.isDemo).length);
    const activeBoss =
      this.isMultiplayer && this.mpSnapshot
        ? null
        : this.zombies.find(
            (z) =>
              (z.kind === 'boss' ||
                z.kind === 'enderman' ||
                z.kind === 'giant_skeleton' ||
                z.kind === 'crossover_01_boss' ||
                z.kind === 'christmas_boss') &&
              !z.isDemo,
          ) || null;
    const mpBoss = this.isMultiplayer && this.mpSnapshot ? this.mpSnapshot.boss : null;
    const isCtrlSprint = this.keys.has('ControlLeft') || this.keys.has('ControlRight');

    this.onHudUpdate({
      phase: this.phase,
      mode: this.mode,
      tutorialInfo: this.buildTutorialHudInfo(),
      hp: this.hp,
      maxHp: this.maxHp,
      stamina: this.stamina,
      sprinting: this.sprintToggled || isCtrlSprint,
      isDodging: this.pDodgeTimer > 0,
      isAirborne: this.py > 0.08,
      score: this.score,
      unsyncedScore:
        this.mode !== 'tutorial' ? Math.max(0, Math.floor(this.score) - this.syncedScoreInMatch) : 0,
      bestScore: this.bestScore,
      bestWave: this.bestWave,
      wave: waveInfo.wave,
      waveInfo,
      zombiesRemaining: waveInfo.remaining,
      zombiesKilled: this.zombiesKilled,
      xp: this.xp,
      xpToNext: this.xpToNext,
      level: this.level,
      enchantLevels: { ...this.enchantLevels },
      enchantChoices: this.enchantChoices,
      boss: mpBoss
        ? mpBoss
        : activeBoss
        ? {
            name:
              activeBoss.kind === 'crossover_01_boss'
                ? 'Oioioi (Crossover 01)'
                : activeBoss.kind === 'giant_skeleton'
                ? 'Esqueleto Gigante (Chefão Final)'
                : activeBoss.kind === 'enderman'
                ? this.mode === 'hard'
                  ? 'Enderman (Chefão)'
                  : 'Enderman (Chefão Final)'
                : activeBoss.kind === 'christmas_boss'
                ? 'Zumbi Gigante Natalino (Chefão)'
                : 'Zumbi Gigante',
            hp: Math.max(0, activeBoss.hp),
            maxHp: activeBoss.maxHp,
          }
        : null,
      banner: this.banner,
      damageFlash: this.damageFlash,
      healFlash: this.healFlash,
      combo: this.combo,
      cameraMode: this.cameraMode,
      timePreset: this.timePreset,
      dayPhaseLabel: this.dayPhaseLabel,
      activeSwordId: this.activeSwordId,
      activeSwordLabel: this.activeSwordLabel,
      weaponType: this.playerWeaponType,
      armCannonStyle: this.playerArmCannonStyle,
      canToggleBlasterMode: this.activeCharacterId === 'blaster_steve',
      blasterMode: this.blasterMode,
      dualWield: this.playerDualWield,
      hasCoreAttack: this.playerHasCoreAttack,
      coreAttackActiveTimer: this.pCoreActiveTimer,
      coreAttackCooldown: this.pCoreCooldown,
      coreAttackMaxCooldown: this.pCoreMaxCooldown,
      playerDamage: this.getEffectiveBaseDamage(),
      swordDamage: this.getEffectiveSwordDamage(),
      coreDamage: this.getEffectiveCoreDamage(),
      hasFlight: this.playerHasFlight,
      isFlying: this.playerHasFlight && this.pFlightActiveTimer > 0,
      flightActiveTimer: this.pFlightActiveTimer,
      flightCooldown: this.pFlightCooldown,
      flightMaxCooldown: this.pFlightMaxCooldown,
      hasSummons: this.playerHasSummons,
      summonCount: this.allies.length,
      maxSummons: this.playerMaxSummons,
      summonCooldown: this.pSummonCooldown,
      summonMaxCooldown: this.pSummonMaxCooldown,
      selectedSummonKind: this.selectedSummonKind,
      hasTransformAbility: this.playerHasTransformAbility,
      oioioiMode: this.oioioiMode,
      convertedAllyCount: this.allies.filter((a) => a.isConvertedRed).length,
      maxConvertedAllies: this.playerMaxConvertedAllies,
      hasInnateFire: this.hasInnateFire,
      muted: this.audio.isMuted(),
      webglLost: this.webglLost,
      critPopup: this.critPopup,
      isMultiplayer: this.isMultiplayer,
      isDowned: this.mpDowned,
      reviveProgress: this.mpReviveProgress,
    });
  }

  private afterDraw(cb: () => void) {
    if (this.disposed) return;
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
    const now = performance.now();
    const rawDt = (now - this.lastFrameMs) / 1000;
    this.lastFrameMs = now;
    const dt = Math.min(0.05, Math.max(0.001, rawDt));

    if (!this.webglLost) {
      this.updateSimulation(dt);
      this.renderer.render(this.scene, this.camera);
    }

    this.hudEmitAccum += dt;
    if (this.hudEmitAccum >= 0.08) {
      this.hudEmitAccum = 0;
      this.emitHud();
    }

    if (this.isSoftwareGl) {
      this.afterDraw(this.tick);
    } else {
      this.frameId = requestAnimationFrame(this.tick);
    }
  };

  public dispose() {
    this.disposed = true;
    cancelAnimationFrame(this.frameId);
    clearTimeout(this.frameId);

    window.removeEventListener('resize', this.onResizeBound);
    window.removeEventListener('keydown', this.onKeyDownBound);
    window.removeEventListener('keyup', this.onKeyUpBound);
    const dom = this.renderer.domElement;
    dom.removeEventListener('pointermove', this.onPointerMoveBound);
    dom.removeEventListener('pointerdown', this.onPointerDownBound);
    window.removeEventListener('pointerup', this.onPointerUpBound);
    dom.removeEventListener('wheel', this.onWheelBound);
    dom.removeEventListener('contextmenu', this.onContextMenuBound);
    dom.removeEventListener('webglcontextlost', this.onContextLostBound);
    dom.removeEventListener('webglcontextrestored', this.onContextRestoredBound);

    this.clearDynamicEntities();
    this.steve.dispose();
    this.xpGeo.dispose();
    this.heartGeo.dispose();
    this.xpMat.dispose();
    this.heartMat.dispose();
    this.arrowShaftGeo.dispose();
    this.arrowTipGeo.dispose();
    this.arrowFletchHGeo.dispose();
    this.arrowFletchVGeo.dispose();
    this.arrowShaftMat.dispose();
    this.arrowTipMat.dispose();
    this.arrowFireTipMat.dispose();
    this.arrowFeatherMat.dispose();
    this.blasterBoltGeo.dispose();
    this.blasterBoltCoreGeo.dispose();
    this.blasterBoltMat.dispose();
    this.blasterFireBoltMat.dispose();
    this.blasterCoreMat.dispose();
    this.enemyBlasterBoltMat.dispose();
    this.enemyBlasterCoreMat.dispose();
    this.cannonBoltGeo.dispose();
    this.cannonBoltCoreGeo.dispose();
    this.cannonBoltMat.dispose();
    this.cannonBoltCoreMat.dispose();
    this.tankShellGeo.dispose();
    this.tankShellCoreGeo.dispose();
    this.tankShellMat.dispose();
    this.tankShellCoreMat.dispose();
    this.enemyArrowTipMat.dispose();
    this.tntProjGeo.dispose();
    this.tntMarkerGeo.dispose();
    this.tntProjSideMat.dispose();
    this.tntProjTopMat.dispose();
    this.particleMesh.geometry.dispose();
    (this.particleMesh.material as THREE.Material).dispose();
    this.world.dispose();
    this.textures.dispose();
    this.audio.dispose();

    if (this.scene.environment) {
      this.scene.environment.dispose();
    }
    this.renderer.dispose();
    if (dom.parentNode === this.container) {
      this.container.removeChild(dom);
    }
  }
}
