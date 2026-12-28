import crypto from 'node:crypto';
import type http from 'node:http';
import { WebSocketServer, WebSocket } from 'ws';
import type {
  MpBannerEvent,
  MpClientMessage,
  MpGameSnapshot,
  MpMode,
  MpRoomState,
  MpRoomStatus,
  MpRoomSummary,
  MpScoreboardEntry,
  MpServerMessage,
  MpWavePhase,
  MpZombieKind,
} from '../src/multiplayer/protocol.ts';

const MAX_PLAYERS = 4;
const TICK_HZ = 20;
const TICK_MS = 1000 / TICK_HZ;
const TICK_DT = 1 / TICK_HZ;
const PLAYABLE_RADIUS = 23.0;
const REVIVE_RADIUS = 3.0;
const REVIVE_DURATION = 2.2;
const INITIAL_COUNTDOWN = 2.0;
const INTERMISSION_DURATION = 4.5;
const HEARTBEAT_MS = 25000;
const MAX_MESSAGE_BYTES = 8192;

const VALID_MODES = new Set<MpMode>(['easy', 'normal', 'hard']);

const ROOM_CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

interface WaveDef {
  wave: number;
  totalZombies: number;
  speedMultiplier: number;
  hpMultiplier: number;
  damageMultiplier: number;
  spawnInterval: number;
  maxConcurrent: number;
  isBossWave: boolean;
  bossName: string | null;
  difficultyLabel: string;
  queue: MpZombieKind[];
  scoreBonus: number;
  healAmount: number;
}

interface ServerPlayer {
  id: string;
  ws: WebSocket;
  roomCode: string | null;
  name: string;
  characterId: string;
  x: number;
  y: number;
  z: number;
  yaw: number;
  hp: number;
  maxHp: number;
  baseMaxHp: number;
  downed: boolean;
  reviveProgress: number;
  hurtInvuln: number;
  score: number;
  kills: number;
  sprinting: boolean;
  flying: boolean;
  coreActive: boolean;
  swingSeq: number;
  blasterSeq: number;
  lastHitWindowStart: number;
  hitsInWindow: number;
  alive: boolean;
}

interface ServerZombie {
  id: number;
  kind: MpZombieKind;
  x: number;
  y: number;
  z: number;
  vx: number;
  vz: number;
  yaw: number;
  hp: number;
  maxHp: number;
  speed: number;
  damage: number;
  radius: number;
  attackCooldown: number;
  hitFlash: number;
  burnTimer: number;
  burnTick: number;
  lastAttackerId: string | null;
  teleportCooldown: number;
}

interface ServerRoom {
  code: string;
  name: string;
  mode: MpMode;
  status: MpRoomStatus;
  isPublic: boolean;
  hostId: string;
  players: Map<string, ServerPlayer>;
  zombies: ServerZombie[];
  nextZombieId: number;
  tick: number;
  waveState: MpWavePhase;
  currentWave: WaveDef;
  pendingWave: number;
  spawnQueue: MpZombieKind[];
  killedInWave: number;
  spawnTimer: number;
  countdownTimer: number;
  createdAt: number;
}

function round2(n: number): number {
  return Math.round(n * 100) / 100;
}

function clamp(n: number, min: number, max: number): number {
  if (!Number.isFinite(n)) return min;
  return Math.max(min, Math.min(max, n));
}

function sanitizeText(value: unknown, fallback: string, maxLen: number): string {
  if (typeof value !== 'string') return fallback;
  const cleaned = value.replace(/[\r\n\t<>]/g, ' ').replace(/\s+/g, ' ').trim();
  if (!cleaned) return fallback;
  return cleaned.slice(0, maxLen);
}

function sanitizeCharacterId(value: unknown): string {
  if (typeof value !== 'string') return 'steve';
  const cleaned = value.trim().toLowerCase();
  if (!/^[a-z0-9_]{2,32}$/.test(cleaned)) return 'steve';
  return cleaned;
}

function sanitizeMaxHp(value: unknown): number {
  const n = Number(value);
  if (!Number.isFinite(n)) return 100;
  return Math.round(clamp(n, 60, 2000));
}

function getMaxWaves(mode: MpMode): number | null {
  if (mode === 'easy') return 10;
  if (mode === 'normal') return 20;
  if (mode === 'hard') return 30;
  if (mode === 'christmas') return 10;
  if (mode === 'crossover_01') return 1;
  return 10;
}

function getDifficultyLabel(wave: number, mode: MpMode): string {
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

function shuffle<T>(list: T[]): T[] {
  for (let i = list.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    const tmp = list[i];
    list[i] = list[j];
    list[j] = tmp;
  }
  return list;
}

function buildWaveDef(wave: number, mode: MpMode, playerCount: number): WaveDef {
  const extraPlayers = Math.max(0, playerCount - 1);
  const coopHpScale = 1 + extraPlayers * 0.25;
  const coopCountScale = 1 + extraPlayers * 0.2;

  if (mode === 'crossover_01') {
    return {
      wave: 1,
      totalZombies: 1,
      speedMultiplier: 1,
      hpMultiplier: round2(coopHpScale),
      damageMultiplier: 1,
      spawnInterval: 1.0,
      maxConcurrent: 10,
      isBossWave: true,
      bossName: 'Oioioi',
      difficultyLabel: 'Crossover 01',
      queue: ['crossover_01_boss'],
      scoreBonus: 200,
      healAmount: 50,
    };
  }

  if (mode === 'christmas') {
    const safeWave = Math.max(1, Math.min(10, Math.floor(wave)));
    const isBoss = safeWave === 10;
    const baseCounts = [6, 8, 10, 12, 14, 16, 18, 20, 22, 16];
    const totalTarget = Math.round((baseCounts[safeWave - 1] ?? 16) * coopCountScale);
    const rem = Math.max(1, totalTarget - (isBoss ? 1 : 0));
    const skel = Math.min(Math.max(1, Math.round(rem * Math.min(0.36, 0.16 + (safeWave - 1) * 0.022))), Math.max(1, rem - 1));
    const zomb = Math.max(1, rem - skel);
    const pool: MpZombieKind[] = [];
    for (let i = 0; i < zomb; i++) pool.push('christmas_zombie');
    for (let i = 0; i < skel; i++) pool.push('christmas_skeleton');
    shuffle(pool);
    if (isBoss) pool.splice(Math.min(pool.length, Math.max(2, Math.floor(pool.length * 0.25))), 0, 'christmas_boss');
    return {
      wave: safeWave,
      totalZombies: pool.length,
      speedMultiplier: round2(0.95 + (safeWave - 1) * 0.04),
      hpMultiplier: round2((1.05 + (safeWave - 1) * 0.03) * coopHpScale),
      damageMultiplier: round2(1.05 + (safeWave - 1) * 0.02),
      spawnInterval: Math.max(0.5, 1.45 - (safeWave - 1) * 0.095),
      maxConcurrent: Math.min(24, 6 + Math.ceil(safeWave * 1.4)),
      isBossWave: isBoss,
      bossName: isBoss ? 'Zumbi Gigante Natalino' : null,
      difficultyLabel: getDifficultyLabel(safeWave, 'christmas'),
      queue: pool,
      scoreBonus: isBoss ? 150 : 0,
      healAmount: isBoss ? 65 : 35,
    };
  }

  if (mode === 'hard') {
    const safeWave = Math.max(1, Math.min(30, Math.floor(wave)));
    const hasGiant = safeWave === 10;
    const hasEnderman = safeWave === 20;
    const hasGiantSkel = safeWave === 30;
    const isBoss = hasGiant || hasEnderman || hasGiantSkel;
    const baseCounts = [
      10, 12, 14, 16, 18, 20, 22, 24, 26, 20,
      24, 26, 28, 30, 32, 33, 35, 36, 38, 22,
      34, 36, 38, 40, 42, 44, 46, 48, 50, 24,
    ];
    const totalTarget = Math.round((baseCounts[safeWave - 1] ?? 32) * coopCountScale);
    const rem = Math.max(1, totalTarget - (isBoss ? 1 : 0));
    const pool: MpZombieKind[] = [];
    const runner = Math.max(1, Math.round(rem * 0.16));
    const armored = safeWave >= 2 ? Math.max(1, Math.round(rem * 0.12)) : 0;
    const skel = safeWave >= 3 ? Math.max(1, Math.round(rem * 0.14)) : 0;
    const large = safeWave >= 4 ? Math.max(1, Math.round(rem * 0.1)) : 0;
    const creeper = safeWave >= 5 ? Math.max(1, Math.round(rem * 0.1)) : 0;
    const tnt = safeWave >= 5 ? Math.max(1, Math.round(rem * 0.08)) : 0;
    const blaster = safeWave >= 6 ? Math.max(1, Math.round(rem * 0.1)) : 0;
    let specials = runner + armored + skel + large + creeper + tnt + blaster;
    const pushCount = (k: MpZombieKind, c: number) => {
      for (let i = 0; i < c; i++) pool.push(k);
    };
    pushCount('runner', runner);
    pushCount('armored', armored);
    pushCount('skeleton', skel);
    pushCount('large_zombie', large);
    pushCount('creeper', creeper);
    pushCount('tnt_blaster', tnt);
    pushCount('blaster_zombie', blaster);
    while (pool.length > Math.max(0, rem - 1)) {
      pool.pop();
      specials -= 1;
    }
    while (pool.length < rem) {
      pool.push('normal');
    }
    shuffle(pool);
    const idx = Math.min(pool.length, Math.max(2, Math.floor(pool.length * 0.25)));
    if (hasGiant) pool.splice(idx, 0, 'boss');
    if (hasEnderman) pool.splice(idx, 0, 'enderman');
    if (hasGiantSkel) pool.splice(idx, 0, 'giant_skeleton');
    return {
      wave: safeWave,
      totalZombies: pool.length,
      speedMultiplier: round2(1.08 + (safeWave - 1) * 0.025),
      hpMultiplier: round2((1.3 + (safeWave - 1) * 0.032) * coopHpScale),
      damageMultiplier: round2(1.25 + (safeWave - 1) * 0.025),
      spawnInterval: Math.max(0.36, 1.15 - (safeWave - 1) * 0.03),
      maxConcurrent: Math.min(28, 8 + Math.ceil(safeWave * 0.9)),
      isBossWave: isBoss,
      bossName: hasGiantSkel ? 'Esqueleto Gigante' : hasEnderman ? 'Enderman' : hasGiant ? 'Zumbi Gigante' : null,
      difficultyLabel: getDifficultyLabel(safeWave, 'hard'),
      queue: pool,
      scoreBonus: hasGiantSkel ? 350 : hasEnderman ? 220 : hasGiant ? 120 : 0,
      healAmount: isBoss ? 80 : 35,
    };
  }

  if (mode === 'normal') {
    const safeWave = Math.max(1, Math.min(20, Math.floor(wave)));
    const hasGiant = safeWave === 10;
    const hasEnderman = safeWave === 20;
    const isBoss = hasGiant || hasEnderman;
    const baseCounts = [
      7, 9, 11, 13, 15, 17, 19, 21, 23, 17,
      22, 24, 25, 27, 28, 29, 30, 32, 34, 17,
    ];
    const totalTarget = Math.round((baseCounts[safeWave - 1] ?? 24) * coopCountScale);
    const rem = Math.max(1, totalTarget - (isBoss ? 1 : 0));
    const pool: MpZombieKind[] = [];
    const runner = safeWave >= 2 ? Math.max(1, Math.round(rem * 0.18)) : 0;
    const armored = safeWave >= 4 ? Math.max(1, Math.round(rem * 0.14)) : 0;
    const skel = safeWave >= 5 ? Math.max(1, Math.round(rem * 0.18)) : 0;
    const tnt = safeWave >= 7 ? Math.max(1, Math.round(rem * 0.12)) : 0;
    for (let i = 0; i < runner; i++) pool.push('runner');
    for (let i = 0; i < armored; i++) pool.push('armored');
    for (let i = 0; i < skel; i++) pool.push('skeleton');
    for (let i = 0; i < tnt; i++) pool.push('tnt_blaster');
    while (pool.length > Math.max(0, rem - 2)) pool.pop();
    while (pool.length < rem) pool.push('normal');
    shuffle(pool);
    const idx = Math.min(pool.length, Math.max(2, Math.floor(pool.length * 0.25)));
    if (hasGiant) pool.splice(idx, 0, 'boss');
    if (hasEnderman) pool.splice(idx, 0, 'enderman');
    return {
      wave: safeWave,
      totalZombies: pool.length,
      speedMultiplier: round2(1.0 + (safeWave - 1) * 0.03),
      hpMultiplier: round2((1.15 + (safeWave - 1) * 0.028) * coopHpScale),
      damageMultiplier: round2(1.15 + (safeWave - 1) * 0.022),
      spawnInterval: Math.max(0.44, 1.3 - (safeWave - 1) * 0.045),
      maxConcurrent: Math.min(24, 6 + Math.ceil(safeWave * 1.1)),
      isBossWave: isBoss,
      bossName: hasEnderman ? 'Enderman' : hasGiant ? 'Zumbi Gigante' : null,
      difficultyLabel: getDifficultyLabel(safeWave, 'normal'),
      queue: pool,
      scoreBonus: isBoss ? (hasEnderman ? 200 : 100) : 0,
      healAmount: isBoss ? 70 : 30,
    };
  }

  // Easy mode
  const safeWave = Math.max(1, Math.min(10, Math.floor(wave)));
  const isBoss = safeWave === 10;
  const baseCounts = [4, 6, 8, 10, 12, 14, 16, 18, 20, 14];
  const totalTarget = Math.round((baseCounts[safeWave - 1] ?? 14) * coopCountScale);
  const rem = Math.max(1, totalTarget - (isBoss ? 1 : 0));
  const pool: MpZombieKind[] = [];
  const runner = safeWave >= 3 ? Math.max(1, Math.round(rem * Math.min(0.32, 0.18 + (safeWave - 3) * 0.025))) : 0;
  const armored = safeWave >= 5 ? Math.max(1, Math.round(rem * Math.min(0.26, 0.14 + (safeWave - 5) * 0.024))) : 0;
  for (let i = 0; i < runner; i++) pool.push('runner');
  for (let i = 0; i < armored; i++) pool.push('armored');
  while (pool.length > Math.max(0, rem - 1)) pool.pop();
  while (pool.length < rem) pool.push('normal');
  shuffle(pool);
  if (isBoss) pool.splice(Math.min(pool.length, Math.max(2, Math.floor(pool.length * 0.25))), 0, 'boss');
  return {
    wave: safeWave,
    totalZombies: pool.length,
    speedMultiplier: round2(0.85 + (safeWave - 1) * 0.05),
    hpMultiplier: round2(coopHpScale),
    damageMultiplier: 1,
    spawnInterval: Math.max(0.58, 1.6 - (safeWave - 1) * 0.1),
    maxConcurrent: Math.min(22, 5 + Math.ceil(safeWave * 1.4)),
    isBossWave: isBoss,
    bossName: isBoss ? 'Zumbi Gigante' : null,
    difficultyLabel: getDifficultyLabel(safeWave, 'easy'),
    queue: pool,
    scoreBonus: 0,
    healAmount: isBoss ? 60 : 35,
  };
}

function getZombieStats(kind: MpZombieKind): { baseHp: number; baseSpeed: number; baseDamage: number; radius: number; points: number; isBoss: boolean } {
  switch (kind) {
    case 'crossover_01_boss':
      return { baseHp: 2000, baseSpeed: 2.35, baseDamage: 100, radius: 0.92, points: 260, isBoss: true };
    case 'giant_skeleton':
      return { baseHp: 1100, baseSpeed: 2.5, baseDamage: 70, radius: 1.02, points: 220, isBoss: true };
    case 'enderman':
      return { baseHp: 950, baseSpeed: 3.15, baseDamage: 65, radius: 0.78, points: 200, isBoss: true };
    case 'christmas_boss':
      return { baseHp: 580, baseSpeed: 2.2, baseDamage: 58, radius: 0.92, points: 160, isBoss: true };
    case 'boss':
      return { baseHp: 500, baseSpeed: 2.15, baseDamage: 55, radius: 0.92, points: 140, isBoss: true };
    case 'large_zombie':
      return { baseHp: 340, baseSpeed: 2.42, baseDamage: 50, radius: 0.72, points: 40, isBoss: false };
    case 'blaster_zombie':
      return { baseHp: 240, baseSpeed: 2.45, baseDamage: 44, radius: 0.56, points: 35, isBoss: false };
    case 'tnt_blaster':
      return { baseHp: 175, baseSpeed: 2.15, baseDamage: 38, radius: 0.54, points: 30, isBoss: false };
    case 'creeper':
      return { baseHp: 165, baseSpeed: 3.25, baseDamage: 68, radius: 0.46, points: 25, isBoss: false };
    case 'armored':
      return { baseHp: 120, baseSpeed: 2.35, baseDamage: 40, radius: 0.48, points: 22, isBoss: false };
    case 'christmas_zombie':
      return { baseHp: 110, baseSpeed: 3.0, baseDamage: 22, radius: 0.48, points: 18, isBoss: false };
    case 'christmas_skeleton':
      return { baseHp: 90, baseSpeed: 2.7, baseDamage: 24, radius: 0.42, points: 18, isBoss: false };
    case 'skeleton':
      return { baseHp: 85, baseSpeed: 2.65, baseDamage: 22, radius: 0.42, points: 18, isBoss: false };
    case 'runner':
      return { baseHp: 75, baseSpeed: 4.35, baseDamage: 25, radius: 0.38, points: 16, isBoss: false };
    case 'red_zombie':
      return { baseHp: 75, baseSpeed: 2.9, baseDamage: 18, radius: 0.48, points: 14, isBoss: false };
    case 'red_skeleton':
      return { baseHp: 65, baseSpeed: 2.55, baseDamage: 20, radius: 0.42, points: 14, isBoss: false };
    default:
      return { baseHp: 100, baseSpeed: 2.95, baseDamage: 20, radius: 0.48, points: 14, isBoss: false };
  }
}

function getBossDisplayName(kind: MpZombieKind, mode: MpMode): string {
  if (kind === 'crossover_01_boss') return 'Oioioi (Crossover 01)';
  if (kind === 'giant_skeleton') return 'Esqueleto Gigante (Chefão Final)';
  if (kind === 'enderman') return mode === 'hard' ? 'Enderman (Chefão)' : 'Enderman (Chefão Final)';
  if (kind === 'christmas_boss') return 'Zumbi Gigante Natalino (Chefão)';
  return 'Zumbi Gigante';
}

export function attachMultiplayerServer(server: http.Server): WebSocketServer {
  const wss = new WebSocketServer({ server, path: '/ws/multiplayer' });
  const rooms = new Map<string, ServerRoom>();
  const players = new Map<string, ServerPlayer>();

  function send(ws: WebSocket, msg: MpServerMessage) {
    if (ws.readyState === WebSocket.OPEN) {
      ws.send(JSON.stringify(msg));
    }
  }

  function broadcast(room: ServerRoom, msg: MpServerMessage) {
    const raw = JSON.stringify(msg);
    for (const p of room.players.values()) {
      if (p.ws.readyState === WebSocket.OPEN) {
        p.ws.send(raw);
      }
    }
  }

  function generateCode(): string {
    for (let attempt = 0; attempt < 50; attempt++) {
      let code = '';
      for (let i = 0; i < 5; i++) {
        code += ROOM_CODE_ALPHABET[Math.floor(Math.random() * ROOM_CODE_ALPHABET.length)];
      }
      if (!rooms.has(code)) return code;
    }
    return crypto.randomBytes(3).toString('hex').slice(0, 5).toUpperCase();
  }

  function toRoomState(room: ServerRoom): MpRoomState {
    return {
      code: room.code,
      name: room.name,
      mode: room.mode,
      status: room.status,
      isPublic: room.isPublic,
      hostId: room.hostId,
      maxPlayers: MAX_PLAYERS,
      wave: room.currentWave.wave,
      maxWaves: getMaxWaves(room.mode),
      players: Array.from(room.players.values()).map((p) => ({
        id: p.id,
        name: p.name,
        characterId: p.characterId,
        maxHp: p.maxHp,
        isHost: p.id === room.hostId,
      })),
    };
  }

  function toRoomSummaries(): MpRoomSummary[] {
    const list: MpRoomSummary[] = [];
    for (const room of rooms.values()) {
      if (!room.isPublic) continue;
      if (room.players.size === 0) continue;
      if (room.status === 'gameover' || room.status === 'victory') continue;
      const host = room.players.get(room.hostId);
      list.push({
        code: room.code,
        name: room.name,
        mode: room.mode,
        status: room.status,
        isPublic: room.isPublic,
        playerCount: room.players.size,
        maxPlayers: MAX_PLAYERS,
        hostName: host?.name ?? 'Anfitrião',
        wave: room.currentWave.wave,
        maxWaves: getMaxWaves(room.mode),
      });
    }
    return list.sort((a, b) => b.playerCount - a.playerCount);
  }

  function buildScoreboard(room: ServerRoom): MpScoreboardEntry[] {
    return Array.from(room.players.values())
      .map((p) => ({
        id: p.id,
        name: p.name,
        characterId: p.characterId,
        score: Math.floor(p.score),
        kills: p.kills,
        downed: p.downed,
        isHost: p.id === room.hostId,
      }))
      .sort((a, b) => b.score - a.score || b.kills - a.kills);
  }

  function buildSnapshot(room: ServerRoom): MpGameSnapshot {
    const isCountdown = room.waveState === 'countdown';
    const maxWaves = getMaxWaves(room.mode);
    const activeBoss = room.zombies.find((z) => getZombieStats(z.kind).isBoss) ?? null;

    return {
      tick: room.tick,
      mode: room.mode,
      status: room.status,
      wave: {
        wave: isCountdown ? room.pendingWave : room.currentWave.wave,
        maxWaves,
        state: room.waveState,
        totalZombies: room.currentWave.totalZombies,
        killedInWave: isCountdown ? 0 : room.killedInWave,
        remaining: isCountdown ? 0 : room.spawnQueue.length + room.zombies.length,
        speedMultiplier: room.currentWave.speedMultiplier,
        hpMultiplier: room.currentWave.hpMultiplier,
        difficultyLabel: room.currentWave.difficultyLabel,
        isBossWave: room.currentWave.isBossWave,
        bossName: room.currentWave.bossName,
        countdown: isCountdown ? round2(Math.max(0, room.countdownTimer)) : 0,
      },
      boss: activeBoss
        ? {
            name: getBossDisplayName(activeBoss.kind, room.mode),
            hp: Math.max(0, Math.round(activeBoss.hp)),
            maxHp: Math.round(activeBoss.maxHp),
          }
        : null,
      players: Array.from(room.players.values()).map((p) => ({
        id: p.id,
        name: p.name,
        characterId: p.characterId,
        x: round2(p.x),
        y: round2(p.y),
        z: round2(p.z),
        yaw: round2(p.yaw),
        hp: Math.max(0, Math.round(p.hp)),
        maxHp: Math.round(p.maxHp),
        downed: p.downed,
        reviveProgress: round2(p.reviveProgress),
        score: Math.floor(p.score),
        kills: p.kills,
        sprinting: p.sprinting,
        flying: p.flying,
        swingSeq: p.swingSeq,
        blasterSeq: p.blasterSeq,
        coreActive: p.coreActive,
        isHost: p.id === room.hostId,
      })),
      zombies: room.zombies.map((z) => ({
        id: z.id,
        kind: z.kind,
        x: round2(z.x),
        y: round2(z.y),
        z: round2(z.z),
        yaw: round2(z.yaw),
        hp: Math.max(0, Math.round(z.hp)),
        maxHp: Math.round(z.maxHp),
        hitFlash: round2(Math.max(0, z.hitFlash)),
        burning: z.burnTimer > 0,
        radius: z.radius,
      })),
      scoreboard: buildScoreboard(room),
    };
  }

  function broadcastRoomsList() {
    const roomsList = toRoomSummaries();
    const raw = JSON.stringify({ type: 'rooms', rooms: roomsList } satisfies MpServerMessage);
    for (const p of players.values()) {
      if (!p.roomCode && p.ws.readyState === WebSocket.OPEN) {
        p.ws.send(raw);
      }
    }
  }

  function resetPlayersForMatch(room: ServerRoom) {
    let idx = 0;
    const count = Math.max(1, room.players.size);
    for (const p of room.players.values()) {
      const angle = (idx / count) * Math.PI * 2;
      const spread = count > 1 ? 2.2 : 0;
      p.x = round2(Math.cos(angle) * spread);
      p.y = 0;
      p.z = round2(1.4 + Math.sin(angle) * spread);
      p.yaw = 0;
      p.maxHp = room.mode === 'crossover_01' ? 100 : p.baseMaxHp;
      p.hp = p.maxHp;
      p.downed = false;
      p.reviveProgress = 0;
      p.hurtInvuln = 1.2;
      p.score = 0;
      p.kills = 0;
      p.sprinting = false;
      p.flying = false;
      p.coreActive = false;
      p.swingSeq = 0;
      p.blasterSeq = 0;
      p.lastHitWindowStart = 0;
      p.hitsInWindow = 0;
      idx += 1;
    }
  }

  function startRoomMatch(room: ServerRoom) {
    room.status = 'playing';
    room.zombies = [];
    room.tick = 0;
    room.pendingWave = 1;
    room.currentWave = buildWaveDef(1, room.mode, room.players.size);
    room.spawnQueue = [];
    room.killedInWave = 0;
    room.spawnTimer = 0;
    room.waveState = 'countdown';
    room.countdownTimer = INITIAL_COUNTDOWN;
    resetPlayersForMatch(room);
    broadcast(room, { type: 'room:state', room: toRoomState(room) });
    broadcast(room, { type: 'game:start', snapshot: buildSnapshot(room) });
    broadcastRoomsList();
  }

  function spawnZombie(room: ServerRoom, kind: MpZombieKind) {
    const stats = getZombieStats(kind);
    const angle = Math.random() * Math.PI * 2;
    const radius = PLAYABLE_RADIUS - 0.8;
    const x = Math.cos(angle) * radius;
    const z = Math.sin(angle) * radius;
    const maxHp = Math.max(10, Math.round(stats.baseHp * room.currentWave.hpMultiplier));
    const speed = stats.baseSpeed * room.currentWave.speedMultiplier;
    const damage = Math.max(4, Math.round(stats.baseDamage * room.currentWave.damageMultiplier));

    room.zombies.push({
      id: room.nextZombieId++,
      kind,
      x,
      y: 0,
      z,
      vx: 0,
      vz: 0,
      yaw: Math.atan2(-x, -z),
      hp: maxHp,
      maxHp,
      speed,
      damage,
      radius: stats.radius,
      attackCooldown: 0.6,
      hitFlash: 0,
      burnTimer: 0,
      burnTick: 0,
      lastAttackerId: null,
      teleportCooldown: 3.8,
    });
  }

  function checkAllDowned(room: ServerRoom): boolean {
    if (room.players.size === 0) return false;
    for (const p of room.players.values()) {
      if (!p.downed) return false;
    }
    return true;
  }

  function finishRoomMatch(room: ServerRoom, status: 'gameover' | 'victory') {
    room.status = status;
    room.waveState = 'idle';
    const scoreboard = buildScoreboard(room);
    broadcast(room, {
      type: 'game:end',
      status,
      scoreboard,
      wave: room.currentWave.wave,
      maxWaves: getMaxWaves(room.mode),
      mode: room.mode,
    });
    broadcast(room, { type: 'room:state', room: toRoomState(room) });
    broadcastRoomsList();
  }

  function awardZombieKill(room: ServerRoom, z: ServerZombie, attackerId: string | null) {
    const idx = room.zombies.indexOf(z);
    if (idx !== -1) {
      room.zombies.splice(idx, 1);
    }
    const stats = getZombieStats(z.kind);
    room.killedInWave = Math.min(room.currentWave.totalZombies, room.killedInWave + 1);

    const killer = attackerId ? room.players.get(attackerId) : undefined;
    if (killer) {
      killer.kills += 1;
      killer.score += stats.points;
    }
    // Small team assist points for other alive teammates
    for (const p of room.players.values()) {
      if (p.id !== attackerId && !p.downed) {
        p.score += Math.max(2, Math.round(stats.points * 0.25));
      }
    }
  }

  function damagePlayerInRoom(room: ServerRoom, target: ServerPlayer, amount: number, srcX: number, srcZ: number) {
    if (target.downed || target.hurtInvuln > 0) return;
    target.hp = Math.max(0, target.hp - amount);
    target.hurtInvuln = 0.72;
    if (target.hp <= 0) {
      target.downed = true;
      target.reviveProgress = 0;
    }
    broadcast(room, {
      type: 'game:player_hurt',
      playerId: target.id,
      amount: Math.round(amount),
      srcX: round2(srcX),
      srcZ: round2(srcZ),
      hp: Math.round(target.hp),
      downed: target.downed,
    });
    if (target.downed && checkAllDowned(room)) {
      finishRoomMatch(room, 'gameover');
    }
  }

  function leaveCurrentRoom(player: ServerPlayer) {
    if (!player.roomCode) return;
    const room = rooms.get(player.roomCode);
    player.roomCode = null;
    if (!room) return;

    room.players.delete(player.id);
    if (room.players.size === 0) {
      rooms.delete(room.code);
      broadcastRoomsList();
      return;
    }

    if (room.hostId === player.id) {
      const nextHost = room.players.values().next().value as ServerPlayer | undefined;
      if (nextHost) {
        room.hostId = nextHost.id;
      }
    }

    if (room.status === 'playing' && checkAllDowned(room)) {
      finishRoomMatch(room, 'gameover');
    } else {
      broadcast(room, { type: 'room:state', room: toRoomState(room) });
      broadcastRoomsList();
    }
  }

  // Main 20 Hz simulation loop across active rooms
  const tickTimer = setInterval(() => {
    for (const room of rooms.values()) {
      if (room.status !== 'playing') continue;
      room.tick += 1;

      const maxWaves = getMaxWaves(room.mode);

      // Update players invuln & revive proximity
      for (const p of room.players.values()) {
        if (p.hurtInvuln > 0) p.hurtInvuln = Math.max(0, p.hurtInvuln - TICK_DT);
        if (p.downed) {
          let hasReviver: ServerPlayer | null = null;
          for (const ally of room.players.values()) {
            if (ally.id === p.id || ally.downed) continue;
            const d = Math.hypot(ally.x - p.x, ally.z - p.z);
            if (d <= REVIVE_RADIUS) {
              hasReviver = ally;
              break;
            }
          }
          if (hasReviver) {
            p.reviveProgress = Math.min(1, p.reviveProgress + TICK_DT / REVIVE_DURATION);
            if (p.reviveProgress >= 1) {
              p.downed = false;
              p.reviveProgress = 0;
              p.hp = Math.max(40, Math.round(p.maxHp * 0.55));
              p.hurtInvuln = 2.0;
              broadcast(room, {
                type: 'game:player_revived',
                playerId: p.id,
                reviverId: hasReviver.id,
                hp: p.hp,
              });
              broadcast(room, {
                type: 'game:banner',
                banner: {
                  title: `${p.name} revivido!`,
                  subtitle: `Por ${hasReviver.name}`,
                  kind: 'reward',
                  duration: 2.2,
                },
              });
            }
          } else {
            p.reviveProgress = Math.max(0, p.reviveProgress - TICK_DT * 0.35);
          }
        }
      }

      // Wave progression
      if (room.waveState === 'countdown') {
        room.countdownTimer -= TICK_DT;
        if (room.countdownTimer <= 0) {
          const def = buildWaveDef(room.pendingWave, room.mode, room.players.size);
          room.currentWave = def;
          room.spawnQueue = [...def.queue];
          room.killedInWave = 0;
          room.spawnTimer = 0.25;
          room.waveState = 'spawning';

          const speedTxt = `${def.speedMultiplier.toFixed(2).replace('.', ',')}×`;
          const waveLabel = maxWaves ? `${def.wave}/${maxWaves}` : `${def.wave}`;
          const banner: MpBannerEvent = {
            title: def.isBossWave
              ? def.wave === maxWaves
                ? `Onda Final ${waveLabel} — ${def.bossName || 'Chefão'}!`
                : `Onda ${waveLabel} — Chefão!`
              : `Onda ${waveLabel}`,
            subtitle: `${def.totalZombies} zumbis · Vel. ${speedTxt} · ${def.difficultyLabel}`,
            kind: def.isBossWave ? 'boss' : 'wave',
            duration: 2.6,
          };
          broadcast(room, { type: 'game:banner', banner });

          const burst = Math.min(room.spawnQueue.length, Math.max(2, room.players.size + 1));
          for (let i = 0; i < burst; i++) {
            const k = room.spawnQueue.shift();
            if (k) spawnZombie(room, k);
          }
          room.spawnTimer = def.spawnInterval;
        }
      } else if (room.waveState === 'spawning') {
        room.spawnTimer -= TICK_DT;
        while (
          room.spawnQueue.length > 0 &&
          room.spawnTimer <= 0 &&
          room.zombies.length < room.currentWave.maxConcurrent
        ) {
          const k = room.spawnQueue.shift();
          if (k) spawnZombie(room, k);
          room.spawnTimer += room.currentWave.spawnInterval * (0.85 + Math.random() * 0.3);
        }
        if (room.spawnQueue.length === 0) {
          room.waveState = 'clearing';
        }
      } else if (room.waveState === 'clearing') {
        if (room.zombies.length === 0) {
          const clearedWave = room.currentWave.wave;
          const clearedBonus = room.currentWave.scoreBonus;
          const clearedHeal = room.currentWave.healAmount;
          for (const p of room.players.values()) {
            p.score += clearedBonus;
            if (!p.downed) {
              p.hp = Math.min(p.maxHp, p.hp + clearedHeal);
            } else {
              // Revive downed teammates at wave clear
              p.downed = false;
              p.reviveProgress = 0;
              p.hp = Math.max(40, Math.round(p.maxHp * 0.5));
            }
          }
          if (maxWaves !== null && clearedWave >= maxWaves) {
            finishRoomMatch(room, 'victory');
            continue;
          }
          room.pendingWave = clearedWave + 1;
          room.currentWave = buildWaveDef(room.pendingWave, room.mode, room.players.size);
          room.waveState = 'countdown';
          room.countdownTimer = INTERMISSION_DURATION;
          broadcast(room, {
            type: 'game:banner',
            banner: {
              title: `Onda ${clearedWave}${maxWaves ? `/${maxWaves}` : ''} Concluída!`,
              subtitle:
                clearedBonus > 0
                  ? `+${clearedBonus} pts · Equipe curada · Próxima em ${Math.ceil(INTERMISSION_DURATION)}s`
                  : `Equipe curada · Próxima onda em ${Math.ceil(INTERMISSION_DURATION)}s`,
              kind: 'reward',
              duration: 2.4,
            },
          });
        }
      }

      // Update zombies (chase nearest alive player)
      const alivePlayers = Array.from(room.players.values()).filter((p) => !p.downed);
      for (let i = room.zombies.length - 1; i >= 0; i--) {
        const z = room.zombies[i];
        z.attackCooldown = Math.max(0, z.attackCooldown - TICK_DT);
        z.hitFlash = Math.max(0, z.hitFlash - TICK_DT);

        if (z.burnTimer > 0) {
          z.burnTimer -= TICK_DT;
          z.burnTick -= TICK_DT;
          if (z.burnTick <= 0) {
            z.burnTick = 0.65;
            z.hp -= 12;
            z.hitFlash = 0.12;
            if (z.hp <= 0) {
              const bx = z.x;
              const by = z.y;
              const bz = z.z;
              const zid = z.id;
              const killerId = z.lastAttackerId ?? '';
              awardZombieKill(room, z, z.lastAttackerId);
              broadcast(room, {
                type: 'game:hit_fx',
                zombieId: zid,
                x: round2(bx),
                y: round2(by),
                z: round2(bz),
                isCrit: false,
                ignite: true,
                killed: true,
                attackerId: killerId,
              });
              continue;
            }
          }
        }

        if (alivePlayers.length === 0) continue;

        let target = alivePlayers[0];
        let bestDist = Math.hypot(target.x - z.x, target.z - z.z);
        for (let pi = 1; pi < alivePlayers.length; pi++) {
          const cand = alivePlayers[pi];
          const d = Math.hypot(cand.x - z.x, cand.z - z.z);
          if (d < bestDist) {
            bestDist = d;
            target = cand;
          }
        }

        const dx = target.x - z.x;
        const dz = target.z - z.z;
        const dist = Math.max(0.01, Math.hypot(dx, dz));
        const nx = dx / dist;
        const nz = dz / dist;
        z.yaw = Math.atan2(nx, nz);

        // Enderman occasional teleport
        if (z.kind === 'enderman') {
          z.teleportCooldown -= TICK_DT;
          if (z.teleportCooldown <= 0) {
            z.teleportCooldown = z.hp < z.maxHp * 0.5 ? 3.5 : 4.8;
            const ang = Math.atan2(z.z - target.z, z.x - target.x) + Math.PI + (Math.random() - 0.5) * 1.8;
            const tpR = 4.6 + Math.random() * 2.2;
            const rx = target.x + Math.cos(ang) * tpR;
            const rz = target.z + Math.sin(ang) * tpR;
            const rd = Math.hypot(rx, rz);
            const maxR = PLAYABLE_RADIUS - 1.2;
            z.x = rd > maxR ? (rx / rd) * maxR : rx;
            z.z = rd > maxR ? (rz / rd) * maxR : rz;
          }
        }

        // Move toward target if outside attack reach
        const stopDist = z.radius + 0.72;
        if (dist > stopDist) {
          z.x += (nx * z.speed + z.vx) * TICK_DT;
          z.z += (nz * z.speed + z.vz) * TICK_DT;
        } else {
          z.x += z.vx * TICK_DT;
          z.z += z.vz * TICK_DT;
        }
        z.vx *= Math.exp(-9 * TICK_DT);
        z.vz *= Math.exp(-9 * TICK_DT);

        // Soft separation from nearby zombies
        for (let j = i - 1; j >= 0; j--) {
          const other = room.zombies[j];
          const sx = z.x - other.x;
          const sz = z.z - other.z;
          const sd = Math.hypot(sx, sz);
          const minSep = z.radius + other.radius + 0.08;
          if (sd > 0.001 && sd < minSep) {
            const push = (minSep - sd) * 0.35;
            const px = (sx / sd) * push;
            const pz = (sz / sd) * push;
            z.x += px;
            z.z += pz;
            other.x -= px;
            other.z -= pz;
          }
        }

        // Keep inside arena
        const rLen = Math.hypot(z.x, z.z);
        const maxArena = PLAYABLE_RADIUS - z.radius;
        if (rLen > maxArena) {
          z.x = (z.x / rLen) * maxArena;
          z.z = (z.z / rLen) * maxArena;
        }

        // Attack check
        const attackRange =
          z.kind === 'skeleton' ||
          z.kind === 'red_skeleton' ||
          z.kind === 'christmas_skeleton' ||
          z.kind === 'blaster_zombie' ||
          z.kind === 'tnt_blaster'
            ? 9.5
            : z.radius + 1.05;
        if (dist <= attackRange && z.attackCooldown <= 0 && target.y < 2.2) {
          if (z.kind === 'creeper' && dist <= z.radius + 1.2) {
            const cx = z.x;
            const cy = z.y;
            const cz = z.z;
            const cid = z.id;
            const dmg = z.damage;
            awardZombieKill(room, z, null);
            broadcast(room, {
              type: 'game:hit_fx',
              zombieId: cid,
              x: round2(cx),
              y: round2(cy),
              z: round2(cz),
              isCrit: true,
              ignite: false,
              killed: true,
              attackerId: 'creeper',
            });
            for (const p of room.players.values()) {
              if (room.status !== 'playing') break;
              if (!p.downed && Math.hypot(p.x - cx, p.z - cz) < 4.0) {
                damagePlayerInRoom(room, p, dmg, cx, cz);
              }
            }
            if (room.status !== 'playing') break;
            continue;
          }
          const isRanged = attackRange > 4.0;
          z.attackCooldown = isRanged ? 2.15 : 1.05;
          const dealt = isRanged ? Math.round(z.damage * 0.72) : z.damage;
          damagePlayerInRoom(room, target, dealt, z.x, z.z);
          if (room.status !== 'playing') break;
        }
      }

      if (room.status === 'playing') {
        broadcast(room, { type: 'game:snapshot', snapshot: buildSnapshot(room) });
      }
    }
  }, TICK_MS);

  const heartbeat = setInterval(() => {
    for (const p of players.values()) {
      if (!p.alive) {
        p.ws.terminate();
        continue;
      }
      p.alive = false;
      if (p.ws.readyState === WebSocket.OPEN) {
        p.ws.ping();
      }
    }
  }, HEARTBEAT_MS);

  wss.on('close', () => {
    clearInterval(tickTimer);
    clearInterval(heartbeat);
  });

  wss.on('connection', (ws) => {
    const playerId = crypto.randomBytes(6).toString('hex');
    const player: ServerPlayer = {
      id: playerId,
      ws,
      roomCode: null,
      name: 'Steve',
      characterId: 'steve',
      x: 0,
      y: 0,
      z: 1.6,
      yaw: 0,
      hp: 100,
      maxHp: 100,
      baseMaxHp: 100,
      downed: false,
      reviveProgress: 0,
      hurtInvuln: 0,
      score: 0,
      kills: 0,
      sprinting: false,
      flying: false,
      coreActive: false,
      swingSeq: 0,
      blasterSeq: 0,
      lastHitWindowStart: 0,
      hitsInWindow: 0,
      alive: true,
    };
    players.set(playerId, player);

    send(ws, { type: 'welcome', playerId });
    send(ws, { type: 'rooms', rooms: toRoomSummaries() });

    ws.on('pong', () => {
      player.alive = true;
    });

    ws.on('message', (data) => {
      player.alive = true;
      const raw = typeof data === 'string' ? data : data.toString('utf8');
      if (raw.length > MAX_MESSAGE_BYTES) return;
      let msg: MpClientMessage;
      try {
        msg = JSON.parse(raw) as MpClientMessage;
      } catch {
        return;
      }
      if (!msg || typeof msg.type !== 'string') return;

      switch (msg.type) {
        case 'player:ping': {
          send(ws, { type: 'pong', t: Number(msg.t) || 0 });
          break;
        }
        case 'room:list': {
          send(ws, { type: 'rooms', rooms: toRoomSummaries() });
          break;
        }
        case 'room:create': {
          leaveCurrentRoom(player);
          if (!VALID_MODES.has(msg.mode)) {
            send(ws, { type: 'error', message: 'Este modo não está disponível no multiplayer.' });
            return;
          }
          const mode: MpMode = msg.mode;
          if (mode === 'hard' && !msg.hasNormalChampion) {
            send(ws, { type: 'error', message: 'Vença o Modo Normal para criar salas no Difícil.' });
            return;
          }
          player.name = sanitizeText(msg.playerName, 'Steve', 20);
          player.characterId = sanitizeCharacterId(msg.characterId);
          player.baseMaxHp = sanitizeMaxHp(msg.maxHp);
          player.maxHp = mode === 'crossover_01' ? 100 : player.baseMaxHp;
          player.hp = player.maxHp;

          const code = generateCode();
          const room: ServerRoom = {
            code,
            name: sanitizeText(msg.name, `Sala de ${player.name}`, 28),
            mode,
            status: 'lobby',
            isPublic: Boolean(msg.isPublic),
            hostId: player.id,
            players: new Map([[player.id, player]]),
            zombies: [],
            nextZombieId: 1,
            tick: 0,
            waveState: 'idle',
            currentWave: buildWaveDef(1, mode, 1),
            pendingWave: 1,
            spawnQueue: [],
            killedInWave: 0,
            spawnTimer: 0,
            countdownTimer: 0,
            createdAt: Date.now(),
          };
          rooms.set(code, room);
          player.roomCode = code;
          send(ws, { type: 'room:state', room: toRoomState(room) });
          broadcastRoomsList();
          break;
        }
        case 'room:join': {
          const code = sanitizeText(msg.code, '', 8).toUpperCase();
          const room = rooms.get(code);
          if (!room) {
            send(ws, { type: 'error', message: 'Sala não encontrada. Confira o código.' });
            return;
          }
          if (room.players.size >= MAX_PLAYERS) {
            send(ws, { type: 'error', message: 'Esta sala já está cheia (4/4).' });
            return;
          }
          if (room.status === 'gameover' || room.status === 'victory') {
            send(ws, { type: 'error', message: 'Esta partida já terminou.' });
            return;
          }
          leaveCurrentRoom(player);
          player.name = sanitizeText(msg.playerName, 'Steve', 20);
          player.characterId = sanitizeCharacterId(msg.characterId);
          player.baseMaxHp = sanitizeMaxHp(msg.maxHp);
          player.maxHp = room.mode === 'crossover_01' ? 100 : player.baseMaxHp;
          player.hp = player.maxHp;
          player.downed = false;
          player.reviveProgress = 0;
          player.score = 0;
          player.kills = 0;
          player.swingSeq = 0;
          player.blasterSeq = 0;
          player.lastHitWindowStart = 0;
          player.hitsInWindow = 0;
          player.x = (Math.random() - 0.5) * 3;
          player.y = 0;
          player.z = 1.6 + (Math.random() - 0.5) * 2;
          room.players.set(player.id, player);
          player.roomCode = room.code;
          broadcast(room, { type: 'room:state', room: toRoomState(room) });
          if (room.status === 'playing') {
            send(ws, { type: 'game:start', snapshot: buildSnapshot(room) });
          }
          broadcastRoomsList();
          break;
        }
        case 'room:quick_join': {
          const candidate = Array.from(rooms.values()).find(
            (r) => r.isPublic && r.players.size < MAX_PLAYERS && (r.status === 'lobby' || r.status === 'playing'),
          );
          if (!candidate) {
            send(ws, { type: 'error', message: 'Nenhuma sala pública disponível agora. Crie uma!' });
            return;
          }
          leaveCurrentRoom(player);
          player.name = sanitizeText(msg.playerName, 'Steve', 20);
          player.characterId = sanitizeCharacterId(msg.characterId);
          player.baseMaxHp = sanitizeMaxHp(msg.maxHp);
          player.maxHp = candidate.mode === 'crossover_01' ? 100 : player.baseMaxHp;
          player.hp = player.maxHp;
          player.downed = false;
          player.reviveProgress = 0;
          player.score = 0;
          player.kills = 0;
          player.swingSeq = 0;
          player.blasterSeq = 0;
          player.lastHitWindowStart = 0;
          player.hitsInWindow = 0;
          player.x = (Math.random() - 0.5) * 3;
          player.y = 0;
          player.z = 1.6 + (Math.random() - 0.5) * 2;
          candidate.players.set(player.id, player);
          player.roomCode = candidate.code;
          broadcast(candidate, { type: 'room:state', room: toRoomState(candidate) });
          if (candidate.status === 'playing') {
            send(ws, { type: 'game:start', snapshot: buildSnapshot(candidate) });
          }
          broadcastRoomsList();
          break;
        }
        case 'room:leave': {
          leaveCurrentRoom(player);
          send(ws, { type: 'room:left' });
          send(ws, { type: 'rooms', rooms: toRoomSummaries() });
          break;
        }
        case 'room:update_profile': {
          player.name = sanitizeText(msg.playerName, player.name, 20);
          player.characterId = sanitizeCharacterId(msg.characterId);
          player.baseMaxHp = sanitizeMaxHp(msg.maxHp);
          if (player.roomCode) {
            const room = rooms.get(player.roomCode);
            if (room && room.status === 'lobby') {
              player.maxHp = room.mode === 'crossover_01' ? 100 : player.baseMaxHp;
              player.hp = player.maxHp;
              broadcast(room, { type: 'room:state', room: toRoomState(room) });
            }
          }
          break;
        }
        case 'room:start': {
          if (!player.roomCode) return;
          const room = rooms.get(player.roomCode);
          if (!room || room.hostId !== player.id || room.status === 'playing') return;
          startRoomMatch(room);
          break;
        }
        case 'room:restart': {
          if (!player.roomCode) return;
          const room = rooms.get(player.roomCode);
          if (!room || room.hostId !== player.id) return;
          startRoomMatch(room);
          break;
        }
        case 'room:return_lobby': {
          if (!player.roomCode) return;
          const room = rooms.get(player.roomCode);
          if (!room || room.hostId !== player.id) return;
          room.status = 'lobby';
          room.waveState = 'idle';
          room.zombies = [];
          room.spawnQueue = [];
          broadcast(room, { type: 'room:state', room: toRoomState(room) });
          broadcastRoomsList();
          break;
        }
        case 'room:skip_countdown': {
          if (!player.roomCode) return;
          const room = rooms.get(player.roomCode);
          if (!room || room.status !== 'playing') return;
          if (room.waveState === 'countdown') {
            room.countdownTimer = 0;
          }
          break;
        }
        case 'player:state': {
          if (!player.roomCode || player.downed) return;
          const room = rooms.get(player.roomCode);
          if (!room || room.status !== 'playing') return;
          const x = clamp(Number(msg.x), -PLAYABLE_RADIUS, PLAYABLE_RADIUS);
          const z = clamp(Number(msg.z), -PLAYABLE_RADIUS, PLAYABLE_RADIUS);
          const rLen = Math.hypot(x, z);
          if (rLen > PLAYABLE_RADIUS) {
            player.x = (x / rLen) * PLAYABLE_RADIUS;
            player.z = (z / rLen) * PLAYABLE_RADIUS;
          } else {
            player.x = x;
            player.z = z;
          }
          player.y = clamp(Number(msg.y), -0.5, 6.0);
          player.yaw = Number.isFinite(msg.yaw) ? Number(msg.yaw) : player.yaw;
          player.sprinting = Boolean(msg.sprinting);
          player.flying = Boolean(msg.flying);
          player.coreActive = Boolean(msg.coreActive);
          player.swingSeq = Math.max(player.swingSeq, Math.floor(Number(msg.swingSeq) || 0));
          player.blasterSeq = Math.max(player.blasterSeq, Math.floor(Number(msg.blasterSeq) || 0));
          break;
        }
        case 'player:hit': {
          if (!player.roomCode || player.downed) return;
          const room = rooms.get(player.roomCode);
          if (!room || room.status !== 'playing') return;
          const now = Date.now();
          if (now - player.lastHitWindowStart > 1000) {
            player.lastHitWindowStart = now;
            player.hitsInWindow = 0;
          }
          player.hitsInWindow += 1;
          if (player.hitsInWindow > 40) return;

          const zombieId = Math.floor(Number(msg.zombieId) || 0);
          const z = room.zombies.find((cand) => cand.id === zombieId);
          if (!z) return;

          const dist = Math.hypot(z.x - player.x, z.z - player.z);
          const maxRange = msg.hitKind === 'melee' ? 14 : 46;
          if (dist > maxRange) return;

          const maxDmg = msg.hitKind === 'core' ? 2600 : 1800;
          const damage = clamp(Number(msg.damage), 1, maxDmg);
          const knockback = clamp(Number(msg.knockback), 0, 14);
          z.hp -= damage;
          z.hitFlash = 0.16;
          z.lastAttackerId = player.id;
          if (msg.ignite) {
            z.burnTimer = Math.max(z.burnTimer, 3.0);
            if (z.burnTick <= 0) z.burnTick = 0.55;
          }
          const dx = z.x - player.x;
          const dz = z.z - player.z;
          const d = Math.max(0.01, Math.hypot(dx, dz));
          const kbResist = getZombieStats(z.kind).isBoss ? 0.2 : z.kind === 'large_zombie' ? 0.35 : 0.9;
          z.vx += (dx / d) * knockback * kbResist;
          z.vz += (dz / d) * knockback * kbResist;

          const fxX = z.x;
          const fxY = z.y;
          const fxZ = z.z;
          let killed = false;
          if (z.hp <= 0) {
            killed = true;
            awardZombieKill(room, z, player.id);
          }

          broadcast(room, {
            type: 'game:hit_fx',
            zombieId,
            x: round2(fxX),
            y: round2(fxY),
            z: round2(fxZ),
            isCrit: Boolean(msg.isCrit),
            ignite: Boolean(msg.ignite),
            killed,
            attackerId: player.id,
          });
          break;
        }
      }
    });

    ws.on('close', () => {
      leaveCurrentRoom(player);
      players.delete(playerId);
    });

    ws.on('error', () => {
      leaveCurrentRoom(player);
      players.delete(playerId);
    });
  });

  return wss;
}
