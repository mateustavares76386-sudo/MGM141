import { SummonSelection } from '../firebase/catalog';

export type GamePhase =
  | 'title'
  | 'modes'
  | 'playing'
  | 'paused'
  | 'enchant'
  | 'gameover'
  | 'victory';

export type GameMode = 'tutorial' | 'easy' | 'normal' | 'hard' | 'crossover_01' | 'christmas';

export interface TutorialStepInfo {
  step: number; // 1-based
  totalSteps: number;
  actionKey: 'move' | 'sprint' | 'jump' | 'dodge' | 'attack';
  title: string;
  instruction: string;
  progressText?: string;
}

export type CameraMode = 'action' | 'chase' | 'first';

export type TimePreset = 'auto' | 'day' | 'sunset' | 'night';

export type ZombieKind =
  | 'normal'
  | 'runner'
  | 'armored'
  | 'skeleton'
  | 'tnt_blaster'
  | 'blaster_zombie'
  | 'large_zombie'
  | 'creeper'
  | 'boss'
  | 'enderman'
  | 'giant_skeleton'
  | 'crossover_01_boss'
  | 'red_zombie'
  | 'red_skeleton'
  | 'christmas_zombie'
  | 'christmas_skeleton'
  | 'christmas_boss';

export type WaveState = 'idle' | 'countdown' | 'spawning' | 'clearing';

export interface WaveComposition {
  normal: number;
  runner: number;
  armored: number;
  skeleton: number;
  tnt_blaster: number;
  blaster_zombie: number;
  large_zombie: number;
  creeper: number;
  boss: number;
  enderman: number;
  giant_skeleton: number;
  crossover_01_boss: number;
  red_zombie: number;
  red_skeleton: number;
  christmas_zombie: number;
  christmas_skeleton: number;
  christmas_boss: number;
}

export interface WavePreview {
  wave: number;
  totalZombies: number;
  speedMultiplier: number;
  hpMultiplier: number;
  difficultyLabel: string;
  isBossWave: boolean;
  bossName: string | null;
  composition: WaveComposition;
}

export interface WaveHudInfo {
  wave: number;
  maxWaves: number | null;
  state: WaveState;
  totalZombies: number;
  spawned: number;
  killedInWave: number;
  remaining: number;
  speedMultiplier: number;
  hpMultiplier: number;
  difficultyLabel: string;
  isBossWave: boolean;
  bossName: string | null;
  countdown: number; // seconds remaining before wave starts
  composition: WaveComposition;
  nextPreview: WavePreview | null;
}

export type EnchantmentId =
  | 'sharpness'
  | 'fire_aspect'
  | 'sweeping'
  | 'knockback'
  | 'swiftness'
  | 'vitality';

export interface EnchantmentOption {
  id: EnchantmentId;
  name: string;
  description: string;
  tierLabel: string;
}

export interface BossHudState {
  name: string;
  hp: number;
  maxHp: number;
}

export interface FloatingBanner {
  title: string;
  subtitle?: string;
  tone: 'wave' | 'boss' | 'reward' | 'level';
}

export interface HudSnapshot {
  phase: GamePhase;
  mode: GameMode;
  tutorialInfo: TutorialStepInfo | null;
  hp: number;
  maxHp: number;
  stamina: number; // 0..100 used for Correr & Esquivar
  sprinting: boolean;
  isDodging: boolean;
  isAirborne: boolean;
  score: number;
  unsyncedScore: number;
  bestScore: number;
  bestWave: number;
  wave: number;
  waveInfo: WaveHudInfo;
  zombiesRemaining: number;
  zombiesKilled: number;
  xp: number;
  xpToNext: number;
  level: number;
  enchantLevels: Record<EnchantmentId, number>;
  enchantChoices: EnchantmentOption[];
  boss: BossHudState | null;
  banner: FloatingBanner | null;
  damageFlash: number; // 0..1
  healFlash: number; // 0..1
  combo: number;
  cameraMode: CameraMode;
  timePreset: TimePreset;
  dayPhaseLabel: string;
  activeSwordId: string;
  activeSwordLabel: string;
  weaponType: 'sword' | 'bow' | 'blaster' | 'fists' | 'cannon';
  armCannonStyle: 'blaster' | 'enderman';
  canToggleBlasterMode: boolean;
  blasterMode: 'shot' | 'laser';
  dualWield: boolean;
  hasCoreAttack: boolean;
  coreAttackActiveTimer: number;
  coreAttackCooldown: number;
  coreAttackMaxCooldown: number;
  coreDamage: number;
  hasFlight: boolean;
  isFlying: boolean;
  flightActiveTimer: number;
  flightCooldown: number;
  flightMaxCooldown: number;
  hasSummons: boolean;
  summonCount: number;
  maxSummons: number;
  summonCooldown: number;
  summonMaxCooldown: number;
  selectedSummonKind: SummonSelection;
  hasTransformAbility: boolean;
  oioioiMode: 'burn' | 'transform';
  convertedAllyCount: number;
  maxConvertedAllies: number;
  playerDamage: number;
  swordDamage: number;
  hasInnateFire: boolean;
  muted: boolean;
  webglLost: boolean;
  critPopup: { id: number; text: string } | null;
  isMultiplayer?: boolean;
  isDowned?: boolean;
  reviveProgress?: number;
}

export interface AnalogInputState {
  moveX: number; // -1..1
  moveZ: number; // -1..1
  attacking: boolean;
  blasting?: boolean;
}
