import {
  GameMode,
  WaveComposition,
  WaveHudInfo,
  WavePreview,
  WaveState,
  ZombieKind,
} from './types';

export const EASY_MAX_WAVES = 10;
export const NORMAL_MAX_WAVES = 20;
export const HARD_MAX_WAVES = 30;
export const CROSSOVER_01_MAX_WAVES = 1;
export const CHRISTMAS_MAX_WAVES = 10;

export function getMaxWavesForMode(mode: GameMode): number | null {
  if (mode === 'easy') return EASY_MAX_WAVES;
  if (mode === 'normal') return NORMAL_MAX_WAVES;
  if (mode === 'hard') return HARD_MAX_WAVES;
  if (mode === 'crossover_01') return CROSSOVER_01_MAX_WAVES;
  if (mode === 'christmas') return CHRISTMAS_MAX_WAVES;
  return null;
}

export interface WaveReward {
  scoreBonus: number;
  healAmount: number;
}

export interface WaveDefinition {
  wave: number;
  totalZombies: number;
  speedMultiplier: number;
  hpMultiplier: number;
  damageMultiplier: number;
  spawnInterval: number; // seconds between spawns
  maxConcurrent: number;
  isBossWave: boolean;
  bossName: string | null;
  difficultyLabel: string;
  composition: WaveComposition;
  reward: WaveReward;
}

export interface SpawnTicket {
  kind: ZombieKind;
  speedMultiplier: number;
  hpMultiplier: number;
  damageMultiplier: number;
  wave: number;
}

export interface WaveTickResult {
  waveStarted: WaveDefinition | null;
  waveCleared: { wave: number; reward: WaveReward } | null;
  allWavesCleared: boolean;
  spawns: SpawnTicket[];
}

export function getDifficultyLabel(wave: number, mode: GameMode = 'easy'): string {
  if (mode === 'tutorial') return 'Tutorial';
  if (mode === 'crossover_01') return 'Crossover 01';
  if (mode === 'christmas') {
    if (wave <= 3) return 'Natalino';
    if (wave <= 6) return 'Nevasca';
    if (wave <= 9) return 'Véspera';
    return 'Chefão Natalino';
  }
  if (mode === 'hard') {
    if (wave <= 5) return 'Difícil';
    if (wave <= 9) return 'Agressiva';
    if (wave === 10) return 'Chefão 1';
    if (wave <= 15) return 'Muito Difícil';
    if (wave <= 19) return 'Caótica';
    if (wave === 20) return 'Chefão 2';
    if (wave <= 25) return 'Pesadelo';
    if (wave <= 29) return 'Implacável';
    return 'Chefão Esqueleto Gigante';
  }
  if (mode === 'normal') {
    if (wave <= 4) return 'Normal';
    if (wave <= 9) return 'Intensa';
    if (wave === 10) return 'Chefão 1';
    if (wave <= 15) return 'Difícil';
    if (wave <= 19) return 'Explosiva';
    return 'Chefão Enderman';
  }
  if (wave <= 2) return 'Fácil';
  if (wave <= 5) return 'Leve';
  if (wave <= 8) return 'Moderada';
  if (wave === 9) return 'Reta Final';
  return 'Chefão Final';
}

function buildNormalWaveDefinition(wave: number): WaveDefinition {
  const safeWave = Math.max(1, Math.min(NORMAL_MAX_WAVES, Math.floor(wave)));

  const hasGiantBoss = safeWave === 10;
  const hasEndermanBoss = safeWave === 20;
  const boss = hasGiantBoss ? 1 : 0;
  const enderman = hasEndermanBoss ? 1 : 0;
  const isBossWave = hasGiantBoss || hasEndermanBoss;
  const bossName = hasEndermanBoss ? 'Enderman' : hasGiantBoss ? 'Zumbi Gigante' : null;

  // 20 ondas progressivamente mais intensas que o Modo Fácil
  const normalCounts = [
    7, 9, 11, 13, 15,
    17, 19, 21, 23, 17,
    22, 24, 25, 27, 28,
    29, 30, 32, 34, 17,
  ];
  const totalTarget = normalCounts[safeWave - 1] ?? 24;
  const bossSlots = boss + enderman;
  const remainingSlots = Math.max(1, totalTarget - bossSlots);

  // Multiplicadores mais altos para tornar o Modo Normal realmente desafiador
  const speedMultiplier = Math.round((1.0 + (safeWave - 1) * 0.03) * 100) / 100;
  const hpMultiplier = Math.round((1.15 + (safeWave - 1) * 0.028) * 100) / 100;
  const damageMultiplier = Math.round((1.15 + (safeWave - 1) * 0.022) * 100) / 100;

  const spawnInterval = Math.max(0.46, 1.32 - (safeWave - 1) * 0.045);
  const maxConcurrent = Math.min(24, 6 + Math.ceil(safeWave * 1.15));

  let runner = 0;
  let armored = 0;
  let skeleton = 0;
  let tnt_blaster = 0;

  if (safeWave >= 2) {
    runner = Math.max(1, Math.round(remainingSlots * Math.min(0.24, 0.14 + (safeWave - 2) * 0.01)));
  }
  if (safeWave >= 4) {
    armored = Math.max(1, Math.round(remainingSlots * Math.min(0.2, 0.12 + (safeWave - 4) * 0.01)));
  }
  if (safeWave >= 5) {
    skeleton = Math.max(1, Math.round(remainingSlots * Math.min(0.24, 0.13 + (safeWave - 5) * 0.01)));
  }
  if (safeWave >= 7) {
    tnt_blaster = Math.max(1, Math.round(remainingSlots * Math.min(0.18, 0.1 + (safeWave - 7) * 0.009)));
  }

  // Keep at least a couple of normal zombies early on, or balance specials within remainingSlots
  const reserveNormal = safeWave <= 12 ? 2 : 1;
  const maxSpecials = Math.max(0, remainingSlots - reserveNormal);
  let totalSpecials = runner + armored + skeleton + tnt_blaster;
  while (totalSpecials > maxSpecials) {
    if (runner >= armored && runner >= skeleton && runner >= tnt_blaster && runner > 0) runner -= 1;
    else if (armored >= skeleton && armored >= tnt_blaster && armored > 0) armored -= 1;
    else if (skeleton >= tnt_blaster && skeleton > 0) skeleton -= 1;
    else if (tnt_blaster > 0) tnt_blaster -= 1;
    else break;
    totalSpecials -= 1;
  }

  const normal = Math.max(0, remainingSlots - runner - armored - skeleton - tnt_blaster);

  const reward: WaveReward = {
    scoreBonus: isBossWave ? (hasEndermanBoss ? 200 : 100) : 0,
    healAmount: isBossWave ? 70 : 30,
  };

  return {
    wave: safeWave,
    totalZombies: normal + runner + armored + skeleton + tnt_blaster + boss + enderman,
    speedMultiplier,
    hpMultiplier,
    damageMultiplier,
    spawnInterval,
    maxConcurrent,
    isBossWave,
    bossName,
    difficultyLabel: getDifficultyLabel(safeWave, 'normal'),
    composition: {
      normal,
      runner,
      armored,
      skeleton,
      tnt_blaster,
      blaster_zombie: 0,
      large_zombie: 0,
      creeper: 0,
      boss,
      enderman,
      giant_skeleton: 0,
      crossover_01_boss: 0,
      red_zombie: 0,
      red_skeleton: 0,
      christmas_zombie: 0,
      christmas_skeleton: 0,
      christmas_boss: 0,
    },
    reward,
  };
}

function buildHardWaveDefinition(wave: number): WaveDefinition {
  const safeWave = Math.max(1, Math.min(HARD_MAX_WAVES, Math.floor(wave)));

  const hasGiantBoss = safeWave === 10;
  const hasEndermanBoss = safeWave === 20;
  const hasGiantSkeletonBoss = safeWave === 30;
  const boss = hasGiantBoss ? 1 : 0;
  const enderman = hasEndermanBoss ? 1 : 0;
  const giant_skeleton = hasGiantSkeletonBoss ? 1 : 0;
  const isBossWave = hasGiantBoss || hasEndermanBoss || hasGiantSkeletonBoss;
  const bossName = hasGiantSkeletonBoss
    ? 'Esqueleto Gigante'
    : hasEndermanBoss
    ? 'Enderman'
    : hasGiantBoss
    ? 'Zumbi Gigante'
    : null;

  // 30 ondas de alta intensidade, com 3 chefões (10: Zumbi Gigante, 20: Enderman, 30: Esqueleto Gigante)
  const hardCounts = [
    10, 12, 14, 16, 18,
    20, 22, 24, 26, 20,
    24, 26, 28, 30, 32,
    33, 35, 36, 38, 22,
    34, 36, 38, 40, 42,
    44, 46, 48, 50, 24,
  ];
  const totalTarget = hardCounts[safeWave - 1] ?? 32;
  const bossSlots = boss + enderman + giant_skeleton;
  const remainingSlots = Math.max(1, totalTarget - bossSlots);

  const speedMultiplier = Math.round((1.08 + (safeWave - 1) * 0.025) * 100) / 100;
  const hpMultiplier = Math.round((1.3 + (safeWave - 1) * 0.032) * 100) / 100;
  const damageMultiplier = Math.round((1.25 + (safeWave - 1) * 0.025) * 100) / 100;

  const spawnInterval = Math.max(0.38, 1.18 - (safeWave - 1) * 0.03);
  const maxConcurrent = Math.min(28, 8 + Math.ceil(safeWave * 0.9));

  let runner = Math.max(1, Math.round(remainingSlots * Math.min(0.2, 0.12 + (safeWave - 1) * 0.004)));
  let armored = 0;
  let skeleton = 0;
  let large_zombie = 0;
  let creeper = 0;
  let tnt_blaster = 0;
  let blaster_zombie = 0;

  if (safeWave >= 2) {
    armored = Math.max(1, Math.round(remainingSlots * Math.min(0.16, 0.1 + (safeWave - 2) * 0.003)));
  }
  if (safeWave >= 3) {
    skeleton = Math.max(1, Math.round(remainingSlots * Math.min(0.18, 0.11 + (safeWave - 3) * 0.004)));
  }
  if (safeWave >= 4) {
    large_zombie = Math.max(1, Math.round(remainingSlots * Math.min(0.16, 0.09 + (safeWave - 4) * 0.0035)));
  }
  if (safeWave >= 5) {
    creeper = Math.max(1, Math.round(remainingSlots * Math.min(0.16, 0.09 + (safeWave - 5) * 0.0035)));
    tnt_blaster = Math.max(1, Math.round(remainingSlots * Math.min(0.14, 0.08 + (safeWave - 5) * 0.003)));
  }
  if (safeWave >= 6) {
    blaster_zombie = Math.max(1, Math.round(remainingSlots * Math.min(0.17, 0.09 + (safeWave - 6) * 0.004)));
  }

  const reserveNormal = safeWave <= 12 ? 2 : 1;
  const maxSpecials = Math.max(0, remainingSlots - reserveNormal);
  let totalSpecials =
    runner + armored + skeleton + large_zombie + creeper + tnt_blaster + blaster_zombie;
  while (totalSpecials > maxSpecials) {
    if (
      runner >= armored &&
      runner >= skeleton &&
      runner >= large_zombie &&
      runner >= creeper &&
      runner >= tnt_blaster &&
      runner >= blaster_zombie &&
      runner > 0
    ) {
      runner -= 1;
    } else if (
      armored >= skeleton &&
      armored >= large_zombie &&
      armored >= creeper &&
      armored >= tnt_blaster &&
      armored >= blaster_zombie &&
      armored > 0
    ) {
      armored -= 1;
    } else if (
      skeleton >= large_zombie &&
      skeleton >= creeper &&
      skeleton >= tnt_blaster &&
      skeleton >= blaster_zombie &&
      skeleton > 0
    ) {
      skeleton -= 1;
    } else if (
      tnt_blaster >= large_zombie &&
      tnt_blaster >= creeper &&
      tnt_blaster >= blaster_zombie &&
      tnt_blaster > 0
    ) {
      tnt_blaster -= 1;
    } else if (large_zombie >= creeper && large_zombie >= blaster_zombie && large_zombie > 0) {
      large_zombie -= 1;
    } else if (creeper >= blaster_zombie && creeper > 0) {
      creeper -= 1;
    } else if (blaster_zombie > 0) {
      blaster_zombie -= 1;
    } else {
      break;
    }
    totalSpecials -= 1;
  }

  const normal = Math.max(
    0,
    remainingSlots - runner - armored - skeleton - large_zombie - creeper - tnt_blaster - blaster_zombie,
  );

  const reward: WaveReward = {
    scoreBonus: hasGiantSkeletonBoss ? 350 : hasEndermanBoss ? 220 : hasGiantBoss ? 120 : 0,
    healAmount: isBossWave ? 80 : 35,
  };

  return {
    wave: safeWave,
    totalZombies:
      normal +
      runner +
      armored +
      skeleton +
      large_zombie +
      creeper +
      tnt_blaster +
      blaster_zombie +
      boss +
      enderman +
      giant_skeleton,
    speedMultiplier,
    hpMultiplier,
    damageMultiplier,
    spawnInterval,
    maxConcurrent,
    isBossWave,
    bossName,
    difficultyLabel: getDifficultyLabel(safeWave, 'hard'),
    composition: {
      normal,
      runner,
      armored,
      skeleton,
      tnt_blaster,
      blaster_zombie,
      large_zombie,
      creeper,
      boss,
      enderman,
      giant_skeleton,
      crossover_01_boss: 0,
      red_zombie: 0,
      red_skeleton: 0,
      christmas_zombie: 0,
      christmas_skeleton: 0,
      christmas_boss: 0,
    },
    reward,
  };
}

function buildChristmasWaveDefinition(wave: number): WaveDefinition {
  const safeWave = Math.max(1, Math.min(CHRISTMAS_MAX_WAVES, Math.floor(wave)));

  const isBossWave = safeWave === CHRISTMAS_MAX_WAVES;
  const christmas_boss = isBossWave ? 1 : 0;

  const christmasCounts = [6, 8, 10, 12, 14, 16, 18, 20, 22, 16];
  const totalTarget = christmasCounts[safeWave - 1] ?? 16;
  const remainingSlots = Math.max(1, totalTarget - christmas_boss);

  const speedMultiplier = Math.round((0.95 + (safeWave - 1) * 0.04) * 100) / 100;
  const hpMultiplier = Math.round((1.05 + (safeWave - 1) * 0.03) * 100) / 100;
  const damageMultiplier = Math.round((1.05 + (safeWave - 1) * 0.02) * 100) / 100;

  const spawnInterval = Math.max(0.54, 1.48 - (safeWave - 1) * 0.095);
  const maxConcurrent = Math.min(20, 5 + Math.ceil(safeWave * 1.4));

  const skeletonRatio = Math.min(0.36, 0.16 + (safeWave - 1) * 0.022);
  const christmas_skeleton = Math.min(
    Math.max(1, Math.round(remainingSlots * skeletonRatio)),
    Math.max(1, remainingSlots - 1),
  );
  const christmas_zombie = Math.max(1, remainingSlots - christmas_skeleton);

  const reward: WaveReward = {
    scoreBonus: isBossWave ? 150 : 0,
    healAmount: isBossWave ? 65 : 35,
  };

  return {
    wave: safeWave,
    totalZombies: christmas_zombie + christmas_skeleton + christmas_boss,
    speedMultiplier,
    hpMultiplier,
    damageMultiplier,
    spawnInterval,
    maxConcurrent,
    isBossWave,
    bossName: isBossWave ? 'Zumbi Gigante Natalino' : null,
    difficultyLabel: getDifficultyLabel(safeWave, 'christmas'),
    composition: {
      normal: 0,
      runner: 0,
      armored: 0,
      skeleton: 0,
      tnt_blaster: 0,
      blaster_zombie: 0,
      large_zombie: 0,
      creeper: 0,
      boss: 0,
      enderman: 0,
      giant_skeleton: 0,
      crossover_01_boss: 0,
      red_zombie: 0,
      red_skeleton: 0,
      christmas_zombie,
      christmas_skeleton,
      christmas_boss,
    },
    reward,
  };
}

function buildCrossover01WaveDefinition(): WaveDefinition {
  return {
    wave: 1,
    totalZombies: 1,
    speedMultiplier: 1,
    hpMultiplier: 1,
    damageMultiplier: 1,
    spawnInterval: 1.0,
    maxConcurrent: 10,
    isBossWave: true,
    bossName: 'Oioioi',
    difficultyLabel: 'Crossover 01',
    composition: {
      normal: 0,
      runner: 0,
      armored: 0,
      skeleton: 0,
      tnt_blaster: 0,
      blaster_zombie: 0,
      large_zombie: 0,
      creeper: 0,
      boss: 0,
      enderman: 0,
      giant_skeleton: 0,
      crossover_01_boss: 1,
      red_zombie: 0,
      red_skeleton: 0,
      christmas_zombie: 0,
      christmas_skeleton: 0,
      christmas_boss: 0,
    },
    reward: {
      scoreBonus: 200,
      healAmount: 50,
    },
  };
}

export function buildWaveDefinition(wave: number, mode: GameMode = 'easy'): WaveDefinition {
  if (mode === 'normal') {
    return buildNormalWaveDefinition(wave);
  }
  if (mode === 'hard') {
    return buildHardWaveDefinition(wave);
  }
  if (mode === 'crossover_01') {
    return buildCrossover01WaveDefinition();
  }
  if (mode === 'christmas') {
    return buildChristmasWaveDefinition(wave);
  }

  const safeWave = Math.max(1, Math.min(EASY_MAX_WAVES, Math.floor(wave)));

  // Modo Fácil: 10 ondas progressivas, com exatamente 1 chefão na onda 10
  const isBossWave = safeWave === EASY_MAX_WAVES;
  const boss = isBossWave ? 1 : 0;

  // Quantidade progressiva de zumbis (onda 1: 4 -> onda 9: 20; onda 10: 14 com 1 Zumbi Gigante)
  const easyCounts = [4, 6, 8, 10, 12, 14, 16, 18, 20, 14];
  const totalTarget = easyCounts[safeWave - 1] ?? 14;
  const remainingSlots = Math.max(1, totalTarget - boss);

  // Velocidade aumenta suavemente a cada rodada (0.85x na onda 1 até 1.30x na onda 10)
  const speedMultiplier = Math.round((0.85 + (safeWave - 1) * 0.05) * 100) / 100;

  // HP e dano exatos conforme balanceamento dos zumbis (dificuldade escala por quantidade e velocidade)
  const hpMultiplier = 1;
  const damageMultiplier = 1;

  // Ritmo de aparição confortável que acelera aos poucos
  const spawnInterval = Math.max(0.62, 1.65 - (safeWave - 1) * 0.1);
  const maxConcurrent = Math.min(18, 4 + Math.ceil(safeWave * 1.4));

  let runner = 0;
  let armored = 0;

  if (safeWave >= 3) {
    const runnerRatio = Math.min(0.32, 0.18 + (safeWave - 3) * 0.025);
    runner = Math.max(1, Math.round(remainingSlots * runnerRatio));
  }
  if (safeWave >= 5) {
    const armoredRatio = Math.min(0.26, 0.14 + (safeWave - 5) * 0.024);
    armored = Math.max(1, Math.round(remainingSlots * armoredRatio));
  }
  if (runner + armored > remainingSlots - 1 && remainingSlots > 2) {
    const excess = runner + armored - (remainingSlots - 1);
    const trimRunner = Math.min(runner, Math.ceil(excess / 2));
    runner -= trimRunner;
    armored = Math.max(0, armored - (excess - trimRunner));
  }
  const normal = Math.max(0, remainingSlots - runner - armored);

  const reward: WaveReward = {
    scoreBonus: 0,
    healAmount: isBossWave ? 60 : 35,
  };

  return {
    wave: safeWave,
    totalZombies: normal + runner + armored + boss,
    speedMultiplier,
    hpMultiplier,
    damageMultiplier,
    spawnInterval,
    maxConcurrent,
    isBossWave,
    bossName: isBossWave ? 'Zumbi Gigante' : null,
    difficultyLabel: getDifficultyLabel(safeWave, mode),
    composition: {
      normal,
      runner,
      armored,
      skeleton: 0,
      tnt_blaster: 0,
      blaster_zombie: 0,
      large_zombie: 0,
      creeper: 0,
      boss,
      enderman: 0,
      giant_skeleton: 0,
      crossover_01_boss: 0,
      red_zombie: 0,
      red_skeleton: 0,
      christmas_zombie: 0,
      christmas_skeleton: 0,
      christmas_boss: 0,
    },
    reward,
  };
}

function createSpawnQueue(def: WaveDefinition): ZombieKind[] {
  const pool: ZombieKind[] = [];
  for (let i = 0; i < def.composition.normal; i++) pool.push('normal');
  for (let i = 0; i < def.composition.runner; i++) pool.push('runner');
  for (let i = 0; i < def.composition.armored; i++) pool.push('armored');
  for (let i = 0; i < def.composition.skeleton; i++) pool.push('skeleton');
  for (let i = 0; i < def.composition.tnt_blaster; i++) pool.push('tnt_blaster');
  for (let i = 0; i < def.composition.blaster_zombie; i++) pool.push('blaster_zombie');
  for (let i = 0; i < def.composition.large_zombie; i++) pool.push('large_zombie');
  for (let i = 0; i < def.composition.creeper; i++) pool.push('creeper');
  for (let i = 0; i < def.composition.christmas_zombie; i++) pool.push('christmas_zombie');
  for (let i = 0; i < def.composition.christmas_skeleton; i++) pool.push('christmas_skeleton');

  // Fisher-Yates shuffle for organic mixing
  for (let i = pool.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    const tmp = pool[i];
    pool[i] = pool[j];
    pool[j] = tmp;
  }

  // Insert boss after a few guards arrive
  if (def.composition.boss > 0) {
    const insertIdx = Math.min(pool.length, Math.max(2, Math.floor(pool.length * 0.25)));
    pool.splice(insertIdx, 0, 'boss');
  }
  if (def.composition.enderman > 0) {
    const insertIdx = Math.min(pool.length, Math.max(2, Math.floor(pool.length * 0.25)));
    pool.splice(insertIdx, 0, 'enderman');
  }
  if (def.composition.giant_skeleton > 0) {
    const insertIdx = Math.min(pool.length, Math.max(2, Math.floor(pool.length * 0.25)));
    pool.splice(insertIdx, 0, 'giant_skeleton');
  }
  if (def.composition.christmas_boss > 0) {
    const insertIdx = Math.min(pool.length, Math.max(2, Math.floor(pool.length * 0.25)));
    pool.splice(insertIdx, 0, 'christmas_boss');
  }
  if (def.composition.crossover_01_boss > 0) {
    pool.unshift('crossover_01_boss');
  }

  return pool;
}

export function toWavePreview(def: WaveDefinition): WavePreview {
  return {
    wave: def.wave,
    totalZombies: def.totalZombies,
    speedMultiplier: def.speedMultiplier,
    hpMultiplier: def.hpMultiplier,
    difficultyLabel: def.difficultyLabel,
    isBossWave: def.isBossWave,
    bossName: def.bossName,
    composition: { ...def.composition },
  };
}

export class WaveManager {
  private mode: GameMode = 'easy';
  private maxWaves: number | null = EASY_MAX_WAVES;
  private state: WaveState = 'idle';
  private currentDef: WaveDefinition = buildWaveDefinition(1, 'easy');
  private pendingWave = 1;
  private queue: ZombieKind[] = [];
  private spawned = 0;
  private killedInWave = 0;
  private spawnTimer = 0;
  private countdownTimer = 0;
  private readonly intermissionDuration = 4.5;
  private readonly initialDelay = 1.6;

  reset(mode: GameMode = 'easy') {
    this.mode = mode;
    this.maxWaves = getMaxWavesForMode(mode);
    this.state = 'idle';
    this.pendingWave = 1;
    this.currentDef = buildWaveDefinition(1, mode);
    this.queue = [];
    this.spawned = 0;
    this.killedInWave = 0;
    this.spawnTimer = 0;
    this.countdownTimer = 0;
  }

  startGame(mode: GameMode = 'easy') {
    this.reset(mode);
    if (mode === 'tutorial') {
      // Tutorial manages its own training zombies directly
      return;
    }
    this.pendingWave = 1;
    this.currentDef = buildWaveDefinition(1, mode);
    this.state = 'countdown';
    this.countdownTimer = this.initialDelay;
  }

  skipCountdown(): boolean {
    if (this.state !== 'countdown') return false;
    this.countdownTimer = 0;
    return true;
  }

  notifyZombieKilled() {
    if (this.state === 'spawning' || this.state === 'clearing') {
      this.killedInWave = Math.min(this.currentDef.totalZombies, this.killedInWave + 1);
    }
  }

  getCurrentDefinition(): WaveDefinition {
    return this.currentDef;
  }

  getCurrentWaveNumber(): number {
    return this.currentDef.wave;
  }

  getMaxWaves(): number | null {
    return this.maxWaves;
  }

  update(dt: number, activeZombiesCount: number): WaveTickResult {
    const result: WaveTickResult = {
      waveStarted: null,
      waveCleared: null,
      allWavesCleared: false,
      spawns: [],
    };

    if (this.state === 'idle') {
      return result;
    }

    if (this.state === 'countdown') {
      this.countdownTimer -= dt;
      if (this.countdownTimer <= 0) {
        const def = buildWaveDefinition(this.pendingWave, this.mode);
        this.currentDef = def;
        this.queue = createSpawnQueue(def);
        this.spawned = 0;
        this.killedInWave = 0;
        this.spawnTimer = 0.15;
        this.state = 'spawning';
        result.waveStarted = def;

        const burstCount = Math.min(
          this.queue.length,
          this.mode === 'crossover_01'
            ? 1
            : this.mode === 'hard'
            ? Math.min(5, 2 + Math.ceil(def.wave / 6))
            : this.mode === 'normal'
            ? Math.min(4, 2 + Math.ceil(def.wave / 5))
            : Math.min(3, 1 + Math.ceil(def.wave / 3)),
        );
        for (let i = 0; i < burstCount; i++) {
          const kind = this.queue.shift()!;
          this.spawned += 1;
          result.spawns.push({
            kind,
            speedMultiplier: def.speedMultiplier,
            hpMultiplier: def.hpMultiplier,
            damageMultiplier: def.damageMultiplier,
            wave: def.wave,
          });
        }
        this.spawnTimer = def.spawnInterval;
      }
      return result;
    }

    if (this.state === 'spawning') {
      this.spawnTimer -= dt;
      while (
        this.queue.length > 0 &&
        this.spawnTimer <= 0 &&
        activeZombiesCount + result.spawns.length < this.currentDef.maxConcurrent
      ) {
        const kind = this.queue.shift()!;
        this.spawned += 1;
        result.spawns.push({
          kind,
          speedMultiplier: this.currentDef.speedMultiplier,
          hpMultiplier: this.currentDef.hpMultiplier,
          damageMultiplier: this.currentDef.damageMultiplier,
          wave: this.currentDef.wave,
        });
        const jitter = 0.84 + Math.random() * 0.32;
        this.spawnTimer += this.currentDef.spawnInterval * jitter;
      }

      if (this.queue.length === 0) {
        this.state = 'clearing';
      }
      return result;
    }

    if (this.state === 'clearing') {
      if (activeZombiesCount <= 0) {
        const clearedWave = this.currentDef.wave;
        const reward = { ...this.currentDef.reward };
        this.killedInWave = this.currentDef.totalZombies;
        result.waveCleared = { wave: clearedWave, reward };

        if (this.maxWaves !== null && clearedWave >= this.maxWaves) {
          this.state = 'idle';
          result.allWavesCleared = true;
        } else {
          this.pendingWave = clearedWave + 1;
          this.state = 'countdown';
          this.countdownTimer = this.intermissionDuration;
        }
      }
    }

    return result;
  }

  getHudInfo(activeZombiesCount: number): WaveHudInfo {
    const def = this.currentDef;
    const isCountdown = this.state === 'countdown';
    const nextDef = isCountdown ? buildWaveDefinition(this.pendingWave, this.mode) : null;
    const remaining = isCountdown ? 0 : this.queue.length + activeZombiesCount;

    return {
      wave: isCountdown ? this.pendingWave : def.wave,
      maxWaves: this.maxWaves,
      state: this.state,
      totalZombies: isCountdown && nextDef ? nextDef.totalZombies : def.totalZombies,
      spawned: isCountdown ? 0 : this.spawned,
      killedInWave: isCountdown ? 0 : this.killedInWave,
      remaining,
      speedMultiplier: isCountdown && nextDef ? nextDef.speedMultiplier : def.speedMultiplier,
      hpMultiplier: isCountdown && nextDef ? nextDef.hpMultiplier : def.hpMultiplier,
      difficultyLabel: isCountdown && nextDef ? nextDef.difficultyLabel : def.difficultyLabel,
      isBossWave: isCountdown && nextDef ? nextDef.isBossWave : def.isBossWave,
      bossName: isCountdown && nextDef ? nextDef.bossName : def.bossName,
      countdown: isCountdown ? Math.max(0, this.countdownTimer) : 0,
      composition: isCountdown && nextDef ? { ...nextDef.composition } : { ...def.composition },
      nextPreview: nextDef ? toWavePreview(nextDef) : null,
    };
  }
}
