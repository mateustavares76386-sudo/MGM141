export type MpMode = 'easy' | 'normal' | 'hard' | 'christmas' | 'crossover_01';

export type MpRoomStatus = 'lobby' | 'playing' | 'gameover' | 'victory';

export type MpWavePhase = 'idle' | 'countdown' | 'spawning' | 'clearing';

export type MpHitKind = 'melee' | 'ranged' | 'core' | 'laser';

export type MpZombieKind =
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

export interface MpPlayerSummary {
  id: string;
  name: string;
  characterId: string;
  maxHp: number;
  isHost: boolean;
}

export interface MpRoomSummary {
  code: string;
  name: string;
  mode: MpMode;
  status: MpRoomStatus;
  isPublic: boolean;
  playerCount: number;
  maxPlayers: number;
  hostName: string;
  wave: number;
  maxWaves: number | null;
}

export interface MpRoomState {
  code: string;
  name: string;
  mode: MpMode;
  status: MpRoomStatus;
  isPublic: boolean;
  hostId: string;
  maxPlayers: number;
  players: MpPlayerSummary[];
  wave: number;
  maxWaves: number | null;
}

export interface MpPlayerSnapshot {
  id: string;
  name: string;
  characterId: string;
  x: number;
  y: number;
  z: number;
  yaw: number;
  hp: number;
  maxHp: number;
  downed: boolean;
  reviveProgress: number;
  score: number;
  kills: number;
  sprinting: boolean;
  flying: boolean;
  swingSeq: number;
  blasterSeq: number;
  coreActive: boolean;
  isHost: boolean;
}

export interface MpZombieSnapshot {
  id: number;
  kind: MpZombieKind;
  x: number;
  y: number;
  z: number;
  yaw: number;
  hp: number;
  maxHp: number;
  hitFlash: number;
  burning: boolean;
  radius: number;
}

export interface MpWaveSnapshot {
  wave: number;
  maxWaves: number | null;
  state: MpWavePhase;
  totalZombies: number;
  killedInWave: number;
  remaining: number;
  speedMultiplier: number;
  hpMultiplier: number;
  difficultyLabel: string;
  isBossWave: boolean;
  bossName: string | null;
  countdown: number;
}

export interface MpBossSnapshot {
  name: string;
  hp: number;
  maxHp: number;
}

export interface MpScoreboardEntry {
  id: string;
  name: string;
  characterId: string;
  score: number;
  kills: number;
  downed: boolean;
  isHost: boolean;
}

export interface MpGameSnapshot {
  tick: number;
  mode: MpMode;
  status: MpRoomStatus;
  wave: MpWaveSnapshot;
  boss: MpBossSnapshot | null;
  players: MpPlayerSnapshot[];
  zombies: MpZombieSnapshot[];
  scoreboard: MpScoreboardEntry[];
}

export interface MpBannerEvent {
  title: string;
  subtitle: string;
  kind: 'wave' | 'boss' | 'reward';
  duration: number;
}

export type MpClientMessage =
  | { type: 'room:list' }
  | {
      type: 'room:create';
      name: string;
      mode: MpMode;
      isPublic: boolean;
      playerName: string;
      characterId: string;
      maxHp: number;
      hasNormalChampion: boolean;
    }
  | {
      type: 'room:join';
      code: string;
      playerName: string;
      characterId: string;
      maxHp: number;
    }
  | {
      type: 'room:quick_join';
      playerName: string;
      characterId: string;
      maxHp: number;
    }
  | { type: 'room:leave' }
  | {
      type: 'room:update_profile';
      playerName: string;
      characterId: string;
      maxHp: number;
    }
  | { type: 'room:start' }
  | { type: 'room:restart' }
  | { type: 'room:return_lobby' }
  | { type: 'room:skip_countdown' }
  | {
      type: 'player:state';
      x: number;
      y: number;
      z: number;
      yaw: number;
      sprinting: boolean;
      flying: boolean;
      coreActive: boolean;
      swingSeq: number;
      blasterSeq: number;
    }
  | {
      type: 'player:hit';
      zombieId: number;
      damage: number;
      knockback: number;
      isCrit: boolean;
      ignite: boolean;
      hitKind?: MpHitKind;
    }
  | { type: 'player:ping'; t: number };

export type MpServerMessage =
  | { type: 'welcome'; playerId: string }
  | { type: 'rooms'; rooms: MpRoomSummary[] }
  | { type: 'room:state'; room: MpRoomState }
  | { type: 'room:left' }
  | { type: 'game:start'; snapshot: MpGameSnapshot }
  | { type: 'game:snapshot'; snapshot: MpGameSnapshot }
  | { type: 'game:banner'; banner: MpBannerEvent }
  | {
      type: 'game:hit_fx';
      zombieId: number;
      x: number;
      y: number;
      z: number;
      isCrit: boolean;
      ignite: boolean;
      killed: boolean;
      attackerId: string;
    }
  | {
      type: 'game:player_hurt';
      playerId: string;
      amount: number;
      srcX: number;
      srcZ: number;
      hp: number;
      downed: boolean;
    }
  | {
      type: 'game:player_revived';
      playerId: string;
      reviverId: string;
      hp: number;
    }
  | {
      type: 'game:end';
      status: 'gameover' | 'victory';
      scoreboard: MpScoreboardEntry[];
      wave: number;
      maxWaves: number | null;
      mode: MpMode;
    }
  | { type: 'error'; message: string }
  | { type: 'pong'; t: number };

export const MP_MODE_LABELS: Record<MpMode, string> = {
  easy: 'Fácil',
  normal: 'Normal',
  hard: 'Difícil',
  christmas: 'Natal',
  crossover_01: 'Crossover 01',
};

export const MP_MAX_PLAYERS = 4;
