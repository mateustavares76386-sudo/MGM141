import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  getRedirectResult,
  onAuthStateChanged,
  signInWithPopup,
  signInWithRedirect,
  signOut,
  User,
} from 'firebase/auth';
import { CreditsModal } from './components/CreditsModal';
import { DeveloperConsole } from './components/DeveloperConsole';
import { ErrorBoundary } from './components/ErrorBoundary';
import { GameHud } from './components/GameHud';
import { GameOverlays } from './components/GameOverlays';
import { MultiplayerModal } from './components/MultiplayerModal';
import { ShopModal } from './components/ShopModal';
import { mpClient, type MpConnectionStatus } from './multiplayer/mpClient';
import type {
  MpMode,
  MpPlayerSnapshot,
  MpRoomState,
  MpRoomSummary,
  MpScoreboardEntry,
} from './multiplayer/protocol';
import { CharacterId, FIELD_LIMITS, getCharacterMeta } from './firebase/catalog';
import { auth, googleProvider } from './firebase/config';
import {
  checkIsDeveloper,
  purchasePlayerCharacter,
  selectPlayerCharacter,
  subscribeAndEnsureUserProfile,
  syncMatchResult,
  updatePlayerPresence,
  UserAccount,
} from './firebase/userService';
import { SteveVsZombiesEngine } from './game/engine';
import {
  AnalogInputState,
  CameraMode,
  EnchantmentId,
  GameMode,
  HudSnapshot,
  TimePreset,
} from './game/types';
import { buildWaveDefinition, EASY_MAX_WAVES } from './game/waveManager';

const STORAGE_PENDING_SYNC = 'bloco_vivo_pending_points_v1';

interface PendingPointsBuffer {
  deltaPoints: number;
  bestScore: number;
  bestWave: number;
  wonNormalMode: boolean;
  wonHardMode: boolean;
  wonChristmasMode: boolean;
  wonCrossover01Mode: boolean;
}

export type PointsSyncState = 'idle' | 'saving' | 'saved' | 'error';

function formatSyncError(err: unknown): string {
  const raw = err instanceof Error ? err.message : String(err);
  let inner = raw;
  try {
    const parsed = JSON.parse(raw) as { error?: string };
    if (parsed && typeof parsed.error === 'string') {
      inner = parsed.error;
    }
  } catch {
    // Plain error string
  }
  const opIdx = inner.lastIndexOf('[op=');
  const rawTag =
    opIdx >= 0 && inner.endsWith(']')
      ? inner.slice(opIdx + 1, -1).replace(/,?unlocked=\[[^\]]*\]/g, '').trim()
      : '';
  const shortTag = rawTag ? ` (${rawTag.slice(0, 340)})` : '';
  const low = inner.toLowerCase();
  if (low.includes('quota exceeded') || low.includes('resource-exhausted')) {
    return 'Cota diária do Firestore atingida.';
  }
  if (low.includes('permission-denied') || low.includes('missing or insufficient permissions')) {
    return `Permissão negada ao atualizar pontos${shortTag}.`;
  }
  if (low.includes('offline') || low.includes('network') || low.includes('unavailable')) {
    return 'Sem conexão no momento. Os pontos ficam salvos para reenviar.';
  }
  if (low.includes('invalid-argument')) {
    return `Campo inválido ao salvar no banco de dados${shortTag}.`;
  }
  return `Falha ao salvar pontos no banco de dados${shortTag}.`;
}

function readPendingBuffer(): PendingPointsBuffer {
  try {
    const raw = localStorage.getItem(STORAGE_PENDING_SYNC);
    if (!raw) {
      return {
        deltaPoints: 0,
        bestScore: 0,
        bestWave: 1,
        wonNormalMode: false,
        wonHardMode: false,
        wonChristmasMode: false,
        wonCrossover01Mode: false,
      };
    }
    const parsed = JSON.parse(raw) as Partial<PendingPointsBuffer>;
    return {
      deltaPoints: Math.max(0, Math.floor(Number(parsed.deltaPoints) || 0)),
      bestScore: Math.max(0, Math.floor(Number(parsed.bestScore) || 0)),
      bestWave: Math.max(1, Math.floor(Number(parsed.bestWave) || 1)),
      wonNormalMode: Boolean(parsed.wonNormalMode),
      wonHardMode: Boolean(parsed.wonHardMode),
      wonChristmasMode: Boolean(parsed.wonChristmasMode),
      wonCrossover01Mode: Boolean(parsed.wonCrossover01Mode),
    };
  } catch {
    return {
      deltaPoints: 0,
      bestScore: 0,
      bestWave: 1,
      wonNormalMode: false,
      wonHardMode: false,
      wonChristmasMode: false,
      wonCrossover01Mode: false,
    };
  }
}

function writePendingBuffer(buf: PendingPointsBuffer) {
  try {
    if (
      buf.deltaPoints <= 0 &&
      buf.bestScore <= 0 &&
      buf.bestWave <= 1 &&
      !buf.wonNormalMode &&
      !buf.wonHardMode &&
      !buf.wonChristmasMode &&
      !buf.wonCrossover01Mode
    ) {
      localStorage.removeItem(STORAGE_PENDING_SYNC);
    } else {
      localStorage.setItem(STORAGE_PENDING_SYNC, JSON.stringify(buf));
    }
  } catch {
    // Ignore storage errors in restricted contexts
  }
}

const INITIAL_DEF = buildWaveDefinition(1, 'easy');

const INITIAL_HUD: HudSnapshot = {
  phase: 'title',
  mode: 'easy',
  tutorialInfo: null,
  hp: 100,
  maxHp: 100,
  stamina: 100,
  sprinting: false,
  isDodging: false,
  isAirborne: false,
  score: 0,
  unsyncedScore: 0,
  bestScore: 0,
  bestWave: 1,
  wave: 1,
  waveInfo: {
    wave: 1,
    maxWaves: EASY_MAX_WAVES,
    state: 'idle',
    totalZombies: INITIAL_DEF.totalZombies,
    spawned: 0,
    killedInWave: 0,
    remaining: INITIAL_DEF.totalZombies,
    speedMultiplier: INITIAL_DEF.speedMultiplier,
    hpMultiplier: INITIAL_DEF.hpMultiplier,
    difficultyLabel: INITIAL_DEF.difficultyLabel,
    isBossWave: false,
    bossName: null,
    countdown: 0,
    composition: { ...INITIAL_DEF.composition },
    nextPreview: null,
  },
  zombiesRemaining: INITIAL_DEF.totalZombies,
  zombiesKilled: 0,
  xp: 0,
  xpToNext: 45,
  level: 1,
  enchantLevels: {
    sharpness: 0,
    fire_aspect: 0,
    sweeping: 0,
    knockback: 0,
    swiftness: 0,
    vitality: 0,
  },
  enchantChoices: [],
  boss: null,
  banner: null,
  damageFlash: 0,
  healFlash: 0,
  combo: 0,
  cameraMode: 'action',
  timePreset: 'auto',
  dayPhaseLabel: 'Dia',
  activeSwordId: 'diamond_sword',
  activeSwordLabel: 'Espada de Diamante',
  weaponType: 'sword',
  armCannonStyle: 'blaster',
  canToggleBlasterMode: false,
  blasterMode: 'shot',
  dualWield: false,
  hasCoreAttack: false,
  coreAttackActiveTimer: 0,
  coreAttackCooldown: 0,
  coreAttackMaxCooldown: 30,
  playerDamage: 20,
  swordDamage: 20,
  coreDamage: 600,
  hasFlight: false,
  isFlying: false,
  flightActiveTimer: 0,
  flightCooldown: 0,
  flightMaxCooldown: 15,
  hasSummons: false,
  summonCount: 0,
  maxSummons: 10,
  summonCooldown: 0,
  summonMaxCooldown: 1.6,
  selectedSummonKind: 'auto',
  hasTransformAbility: false,
  oioioiMode: 'burn',
  convertedAllyCount: 0,
  maxConvertedAllies: 14,
  hasInnateFire: false,
  muted: false,
  webglLost: false,
  critPopup: null,
};

function checkIsDevRoute(): boolean {
  if (typeof window === 'undefined') return false;
  const hash = window.location.hash.toLowerCase();
  if (hash === '#dev' || hash.startsWith('#dev/')) return true;
  const params = new URLSearchParams(window.location.search);
  return params.get('dev') === '1';
}

function AppContent() {
  const [isDevRoute, setIsDevRoute] = useState<boolean>(checkIsDevRoute);

  // Firebase Auth & Account state
  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [authLoading, setAuthLoading] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);
  const [account, setAccount] = useState<UserAccount | null>(null);
  const [isDeveloper, setIsDeveloper] = useState(false);
  const [devCheckLoading, setDevCheckLoading] = useState(false);

  // Automatic point synchronization state
  const pendingBufferRef = useRef<PendingPointsBuffer>(readPendingBuffer());
  const drainingRef = useRef(false);
  const drainPromiseRef = useRef<Promise<void> | null>(null);
  const [pendingPoints, setPendingPoints] = useState<number>(
    () => pendingBufferRef.current.deltaPoints,
  );
  const [inFlightPoints, setInFlightPoints] = useState<number>(0);
  const [pointsSyncState, setPointsSyncState] = useState<PointsSyncState>('idle');
  const [pointsSyncError, setPointsSyncError] = useState<string | null>(null);

  // Character shop & credits modal state
  const [shopOpen, setShopOpen] = useState(false);
  const [creditsOpen, setCreditsOpen] = useState(false);
  const [buyingCharacterId, setBuyingCharacterId] = useState<CharacterId | null>(null);
  const [shopFeedback, setShopFeedback] = useState<{ tone: 'ok' | 'err'; text: string } | null>(
    null,
  );

  // Co-op multiplayer state
  const [mpOpen, setMpOpen] = useState(false);
  const [mpStatus, setMpStatus] = useState<MpConnectionStatus>('disconnected');
  const [mpPlayerId, setMpPlayerId] = useState<string | null>(null);
  const [mpRooms, setMpRooms] = useState<MpRoomSummary[]>([]);
  const [mpRoom, setMpRoom] = useState<MpRoomState | null>(null);
  const [mpTeammates, setMpTeammates] = useState<MpPlayerSnapshot[]>([]);
  const [mpScoreboard, setMpScoreboard] = useState<MpScoreboardEntry[]>([]);
  const [mpError, setMpError] = useState<string | null>(null);
  const mpPlayerIdRef = useRef<string | null>(null);
  const mpRoomRef = useRef<MpRoomState | null>(null);
  mpPlayerIdRef.current = mpPlayerId;
  mpRoomRef.current = mpRoom;

  // Refs for callbacks (avoid re-mounting Three.js engine)
  const userRef = useRef<User | null>(null);
  const accountRef = useRef<UserAccount | null>(null);
  const flushPresenceRef = useRef<(() => Promise<void>) | null>(null);
  userRef.current = user;
  accountRef.current = account;

  // Game canvas refs
  const mountRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<SteveVsZombiesEngine | null>(null);
  const [hud, setHud] = useState<HudSnapshot>(INITIAL_HUD);

  const drainPendingPoints = useCallback(async () => {
    if (drainingRef.current && drainPromiseRef.current) {
      await drainPromiseRef.current;
    }
    const curUser = userRef.current;
    const curAccount = accountRef.current;
    if (!curUser || !curAccount || curAccount.banned) return;

    const currentBuf = pendingBufferRef.current;
    const needsBadgeWork =
      (currentBuf.wonNormalMode && !curAccount.badges.includes('normal_champion')) ||
      (currentBuf.wonHardMode && !curAccount.badges.includes('hard_champion')) ||
      (currentBuf.wonChristmasMode && !curAccount.badges.includes('christmas_champion')) ||
      (currentBuf.wonCrossover01Mode && !curAccount.badges.includes('crossover_01_champion'));
    const hasWork =
      currentBuf.deltaPoints > 0 ||
      currentBuf.bestScore > curAccount.bestScore ||
      currentBuf.bestWave > curAccount.bestWave ||
      needsBadgeWork;
    if (!hasWork) return;

    drainingRef.current = true;
    setPointsSyncState('saving');
    setPointsSyncError(null);

    const run = (async () => {
      try {
      while (true) {
        const activeUser = userRef.current;
        const activeAccount = accountRef.current;
        if (!activeUser || !activeAccount || activeAccount.banned) break;

        const buf = pendingBufferRef.current;
        const chunkDelta = Math.min(FIELD_LIMITS.maxPlayerMatchPointsDelta, buf.deltaPoints);
        const targetScore = buf.bestScore;
        const targetWave = buf.bestWave;
        const targetWonNormal =
          buf.wonNormalMode && !activeAccount.badges.includes('normal_champion');
        const targetWonHard =
          buf.wonHardMode && !activeAccount.badges.includes('hard_champion');
        const targetWonChristmas =
          buf.wonChristmasMode && !activeAccount.badges.includes('christmas_champion');
        const targetWonCrossover01 =
          buf.wonCrossover01Mode && !activeAccount.badges.includes('crossover_01_champion');

        const needsUpdate =
          chunkDelta > 0 ||
          targetScore > activeAccount.bestScore ||
          targetWave > activeAccount.bestWave ||
          targetWonNormal ||
          targetWonHard ||
          targetWonChristmas ||
          targetWonCrossover01;
        if (!needsUpdate) {
          pendingBufferRef.current = {
            deltaPoints: 0,
            bestScore: 0,
            bestWave: 1,
            wonNormalMode: false,
            wonHardMode: false,
            wonChristmasMode: false,
            wonCrossover01Mode: false,
          };
          writePendingBuffer(pendingBufferRef.current);
          setPendingPoints(0);
          break;
        }

        // Keep localStorage intact until Firestore confirms the write so mid-flight reloads never lose badges or points
        setInFlightPoints(chunkDelta);

        try {
          const outcome = await syncMatchResult(
            activeUser.uid,
            chunkDelta,
            targetScore,
            targetWave,
            activeUser.displayName,
            targetWonNormal,
            targetWonHard,
            targetWonChristmas,
            activeAccount,
            targetWonCrossover01,
          );
          setInFlightPoints(0);
          const missingNormal =
            targetWonNormal && !outcome.badges.includes('normal_champion');
          const missingHard =
            targetWonHard && !outcome.badges.includes('hard_champion');
          const missingChristmas =
            targetWonChristmas && !outcome.badges.includes('christmas_champion');
          const missingCrossover01 =
            targetWonCrossover01 && !outcome.badges.includes('crossover_01_champion');

          const latestBuf = pendingBufferRef.current;
          const remainingDelta = Math.max(0, latestBuf.deltaPoints - chunkDelta);
          pendingBufferRef.current = {
            deltaPoints: remainingDelta,
            bestScore: remainingDelta > 0 ? latestBuf.bestScore : 0,
            bestWave: remainingDelta > 0 ? latestBuf.bestWave : 1,
            wonNormalMode: missingNormal || (latestBuf.wonNormalMode && !outcome.badges.includes('normal_champion')),
            wonHardMode: missingHard || (latestBuf.wonHardMode && !outcome.badges.includes('hard_champion')),
            wonChristmasMode:
              missingChristmas ||
              (latestBuf.wonChristmasMode && !outcome.badges.includes('christmas_champion')),
            wonCrossover01Mode:
              missingCrossover01 ||
              (latestBuf.wonCrossover01Mode && !outcome.badges.includes('crossover_01_champion')),
          };
          writePendingBuffer(pendingBufferRef.current);
          setPendingPoints(pendingBufferRef.current.deltaPoints);

          if (!outcome.skipped || outcome.badges.length > 0 || outcome.items.length > 0) {
            const updated: UserAccount | null =
              accountRef.current && accountRef.current.uid === activeUser.uid
                ? {
                    ...accountRef.current,
                    points: outcome.skipped ? accountRef.current.points : outcome.newTotalPoints,
                    bestScore: outcome.skipped ? accountRef.current.bestScore : outcome.bestScore,
                    bestWave: outcome.skipped ? accountRef.current.bestWave : outcome.bestWave,
                    badges: outcome.badges,
                    items: outcome.items,
                  }
                : accountRef.current;
            accountRef.current = updated;
            setAccount((prev) =>
              prev && prev.uid === activeUser.uid
                ? {
                    ...prev,
                    points: outcome.skipped ? prev.points : outcome.newTotalPoints,
                    bestScore: outcome.skipped ? prev.bestScore : outcome.bestScore,
                    bestWave: outcome.skipped ? prev.bestWave : outcome.bestWave,
                    badges: outcome.badges,
                    items: outcome.items,
                  }
                : prev,
            );
          }

          if (missingNormal || missingHard || missingChristmas || missingCrossover01) {
            setPointsSyncState('error');
            setPointsSyncError(
              outcome.badgeSyncError
                ? 'Pontos salvos, mas não foi possível confirmar a conquista da badge (permissão do banco de dados).'
                : 'Não foi possível confirmar a conquista da badge. Tente sincronizar novamente.',
            );
            break;
          }

          setPointsSyncState('saved');
          setPointsSyncError(null);
        } catch (err) {
          setInFlightPoints(0);
          setPointsSyncState('error');
          setPointsSyncError(formatSyncError(err));
          break;
        }
      }
    } finally {
      setInFlightPoints(0);
      drainingRef.current = false;
      drainPromiseRef.current = null;
    }
    })();

    drainPromiseRef.current = run;
    await run;
  }, []);

  const enqueueScoreSync = useCallback(
    (payload: {
      deltaPoints: number;
      matchScore: number;
      reachedWave: number;
      isFinal: boolean;
      wonNormalMode: boolean;
      wonHardMode: boolean;
      wonChristmasMode: boolean;
      wonCrossover01Mode: boolean;
    }) => {
      const add = Math.max(0, Math.floor(payload.deltaPoints));
      const score = Math.max(0, Math.floor(payload.matchScore));
      const wave = Math.max(1, Math.floor(payload.reachedWave));
      const wonNormal = Boolean(payload.wonNormalMode);
      const wonHard = Boolean(payload.wonHardMode);
      const wonChristmas = Boolean(payload.wonChristmasMode);
      const wonCrossover01 = Boolean(payload.wonCrossover01Mode);
      if (add <= 0 && score <= 0 && wave <= 1 && !wonNormal && !wonHard && !wonChristmas && !wonCrossover01) return;

      pendingBufferRef.current = {
        deltaPoints: pendingBufferRef.current.deltaPoints + add,
        bestScore: Math.max(pendingBufferRef.current.bestScore, score),
        bestWave: Math.max(pendingBufferRef.current.bestWave, wave),
        wonNormalMode: pendingBufferRef.current.wonNormalMode || wonNormal,
        wonHardMode: pendingBufferRef.current.wonHardMode || wonHard,
        wonChristmasMode: pendingBufferRef.current.wonChristmasMode || wonChristmas,
        wonCrossover01Mode: pendingBufferRef.current.wonCrossover01Mode || wonCrossover01,
      };
      writePendingBuffer(pendingBufferRef.current);
      setPendingPoints(pendingBufferRef.current.deltaPoints);

      void drainPendingPoints();
    },
    [drainPendingPoints],
  );

  // Listen for hash/history route changes (#dev or ?dev=1)
  useEffect(() => {
    const syncRoute = () => setIsDevRoute(checkIsDevRoute());
    window.addEventListener('hashchange', syncRoute);
    window.addEventListener('popstate', syncRoute);
    return () => {
      window.removeEventListener('hashchange', syncRoute);
      window.removeEventListener('popstate', syncRoute);
    };
  }, []);

  // Auth listener (gated cleanly before any Firestore call)
  useEffect(() => {
    void getRedirectResult(auth).catch((err) => {
      const code = (err as { code?: string })?.code || '';
      if (code && code !== 'auth/popup-closed-by-user' && code !== 'auth/cancelled-popup-request') {
        setAuthError('Não foi possível concluir o login com o Google.');
      }
    });
    const unsub = onAuthStateChanged(auth, (nextUser) => {
      setUser(nextUser);
      setAuthReady(true);
      setAuthError(null);
      if (!nextUser) {
        setAccount(null);
        setIsDeveloper(false);
        setDevCheckLoading(false);
        setPointsSyncState('idle');
        setPointsSyncError(null);
      }
    });
    return () => unsub();
  }, []);

  // Check developer role only when inside the isolated /#dev console
  useEffect(() => {
    if (!authReady || !user || !isDevRoute) {
      if (!user) setIsDeveloper(false);
      return;
    }
    let cancelled = false;
    setDevCheckLoading(true);
    void checkIsDeveloper(user).then((ok) => {
      if (!cancelled) {
        setIsDeveloper(ok);
        setDevCheckLoading(false);
      }
    });
    return () => {
      cancelled = true;
    };
  }, [authReady, user, isDevRoute]);

  // Subscribe & bootstrap signed-in player's single profile doc while on game route
  useEffect(() => {
    if (!authReady || !user || isDevRoute) return;
    let active = true;
    let unsubProfile: (() => void) | null = null;
    let retryTimer: number | null = null;
    let attempt = 0;
    let syncedPendingOnLoad = false;

    const startProfileSync = () => {
      if (!active) return;
      if (unsubProfile) unsubProfile();
      unsubProfile = subscribeAndEnsureUserProfile(
        user,
        (snapAccount) => {
          if (!active) return;
          attempt = 0;
          setAuthError(null);
          accountRef.current = snapAccount;
          setAccount(snapAccount);
          if (!syncedPendingOnLoad) {
            syncedPendingOnLoad = true;
            void drainPendingPoints();
          }
        },
        (err) => {
          if (!active) return;
          const msg = (err instanceof Error ? err.message : String(err)).toLowerCase();
          const transientOffline =
            msg.includes('offline') ||
            msg.includes('unavailable') ||
            msg.includes('network') ||
            msg.includes('failed to get document');
          if (transientOffline && attempt < 5) {
            attempt += 1;
            setAuthError('Reconectando ao servidor para carregar seu perfil...');
            const delayMs = Math.min(10000, 2000 * attempt);
            if (unsubProfile) {
              unsubProfile();
              unsubProfile = null;
            }
            retryTimer = window.setTimeout(startProfileSync, delayMs);
          } else {
            setAuthError(
              transientOffline
                ? 'Sem conexão com o servidor. Verifique sua internet e tente novamente.'
                : 'Erro ao carregar perfil no banco de dados.',
            );
          }
        },
      );
    };

    const handleOnlineReconnect = () => {
      if (!active || accountRef.current?.uid === user.uid) return;
      if (retryTimer !== null) {
        window.clearTimeout(retryTimer);
        retryTimer = null;
      }
      attempt = 0;
      startProfileSync();
    };

    window.addEventListener('online', handleOnlineReconnect);
    startProfileSync();

    return () => {
      active = false;
      window.removeEventListener('online', handleOnlineReconnect);
      if (retryTimer !== null) window.clearTimeout(retryTimer);
      if (unsubProfile) unsubProfile();
    };
  }, [authReady, user, isDevRoute, drainPendingPoints]);

  // Flush unsynced match points when player switches tabs, closes page, or returns online
  useEffect(() => {
    if (isDevRoute) return;
    const onVisibility = () => {
      if (document.visibilityState === 'hidden') {
        engineRef.current?.flushScoreSync(false);
      } else if (document.visibilityState === 'visible') {
        void drainPendingPoints();
      }
    };
    const onPageHide = () => {
      engineRef.current?.flushScoreSync(false);
    };
    const onOnline = () => {
      void drainPendingPoints();
    };
    document.addEventListener('visibilitychange', onVisibility);
    window.addEventListener('pagehide', onPageHide);
    window.addEventListener('online', onOnline);
    return () => {
      document.removeEventListener('visibilitychange', onVisibility);
      window.removeEventListener('pagehide', onPageHide);
      window.removeEventListener('online', onOnline);
    };
  }, [isDevRoute, drainPendingPoints]);

  // Report online presence, last seen timestamp, and accumulated play time (zero extra writes)
  useEffect(() => {
    const uid = user?.uid ?? null;
    const isEligible =
      !isDevRoute &&
      authReady &&
      Boolean(uid) &&
      Boolean(user?.emailVerified) &&
      Boolean(account && account.uid === uid && !account.banned);
    if (!isEligible || !uid) return;

    const HEARTBEAT_MS = 180_000;
    const MIN_ONLINE_PING_MS = 30_000;
    const MAX_FLUSH_SECONDS = 300;
    let lastOnlinePingAt = 0;
    let markedOnline = false;
    let visibleSinceMs: number | null =
      document.visibilityState === 'visible' ? Date.now() : null;

    const consumeElapsedSeconds = (keepTimerRunning: boolean): number => {
      if (visibleSinceMs === null) return 0;
      const now = Date.now();
      const rawSec = Math.floor(Math.max(0, now - visibleSinceMs) / 1000);
      if (keepTimerRunning) {
        visibleSinceMs = now;
      } else {
        visibleSinceMs = null;
      }
      return Math.min(MAX_FLUSH_SECONDS, rawSec);
    };

    const sendOnline = (force = false) => {
      if (document.visibilityState !== 'visible') return;
      if (auth.currentUser?.uid !== uid) return;
      if (visibleSinceMs === null) {
        visibleSinceMs = Date.now();
      }
      const now = Date.now();
      if (!force && markedOnline && now - lastOnlinePingAt < MIN_ONLINE_PING_MS) return;
      const elapsedSec = consumeElapsedSeconds(true);
      lastOnlinePingAt = now;
      markedOnline = true;
      void updatePlayerPresence(uid, true, elapsedSec);
    };

    const sendOffline = (): Promise<void> => {
      const elapsedSec = consumeElapsedSeconds(false);
      if (!markedOnline && elapsedSec <= 0) return Promise.resolve();
      if (auth.currentUser?.uid !== uid) return Promise.resolve();
      markedOnline = false;
      return updatePlayerPresence(uid, false, elapsedSec);
    };

    flushPresenceRef.current = sendOffline;

    if (document.visibilityState === 'visible') {
      sendOnline(true);
    }

    const heartbeatTimer = window.setInterval(() => {
      sendOnline(true);
    }, HEARTBEAT_MS);

    const onVisibility = () => {
      if (document.visibilityState === 'visible') {
        if (visibleSinceMs === null) visibleSinceMs = Date.now();
        sendOnline(false);
      } else if (document.visibilityState === 'hidden') {
        void sendOffline();
      }
    };
    const onPageHide = () => {
      void sendOffline();
    };
    const onOnline = () => {
      sendOnline(false);
    };

    document.addEventListener('visibilitychange', onVisibility);
    window.addEventListener('pagehide', onPageHide);
    window.addEventListener('online', onOnline);

    return () => {
      flushPresenceRef.current = null;
      window.clearInterval(heartbeatTimer);
      document.removeEventListener('visibilitychange', onVisibility);
      window.removeEventListener('pagehide', onPageHide);
      window.removeEventListener('online', onOnline);
      void sendOffline();
    };
  }, [isDevRoute, authReady, user?.uid, user?.emailVerified, account?.uid, account?.banned]);

  // Mount Three.js engine ONLY when on the normal game route (never inside /#dev)
  useEffect(() => {
    if (isDevRoute) return;
    const el = mountRef.current;
    if (!el) return;

    const engine = new SteveVsZombiesEngine(el, (snapshot) => {
      setHud(snapshot);
    });
    engine.setOnScoreSync(enqueueScoreSync);
    engine.setMultiplayerCallbacks({
      onSendState: (state) => {
        mpClient.sendPlayerState(state);
      },
      onSendHit: (hit) => {
        mpClient.sendHit(hit);
      },
      onSkipCountdown: () => {
        mpClient.skipCountdown();
      },
    });
    engineRef.current = engine;

    // Immediately sync any already-loaded account loadout
    const existing = accountRef.current;
    if (existing) {
      engine.applyAccountLoadout(existing.activeCharacter, existing.items);
      engine.setBanned(existing.banned);
    }

    return () => {
      engine.stopMultiplayerMatch();
      engine.setMultiplayerCallbacks(null);
      engine.flushScoreSync(false);
      engine.setOnScoreSync(null);
      engine.dispose();
      engineRef.current = null;
    };
  }, [isDevRoute, enqueueScoreSync]);

  // Subscribe to WebSocket multiplayer events
  useEffect(() => {
    if (isDevRoute) return;
    let wasConnected = false;
    const unsubStatus = mpClient.onStatus((status) => {
      setMpStatus(status);
      if (status === 'connected') {
        wasConnected = true;
      } else if (status === 'disconnected' && wasConnected && mpRoomRef.current) {
        wasConnected = false;
        const hadActiveMatch = mpRoomRef.current.status === 'playing';
        setMpRoom(null);
        setMpTeammates([]);
        setMpScoreboard([]);
        setMpError('Conexão perdida com o servidor multiplayer. Tente entrar novamente.');
        if (hadActiveMatch) {
          engineRef.current?.stopMultiplayerMatch();
          engineRef.current?.forceReturnToTitle();
        }
        setMpOpen(true);
      }
    });
    const unsubMsg = mpClient.onMessage((msg) => {
      switch (msg.type) {
        case 'welcome':
          setMpPlayerId(msg.playerId);
          mpPlayerIdRef.current = msg.playerId;
          break;
        case 'rooms':
          setMpRooms(msg.rooms);
          break;
        case 'room:state': {
          const prevStatus = mpRoomRef.current?.status;
          const wasInMatch =
            prevStatus === 'playing' || prevStatus === 'gameover' || prevStatus === 'victory';
          setMpRoom(msg.room);
          mpRoomRef.current = msg.room;
          setMpError(null);
          if (msg.room.status === 'lobby' && wasInMatch) {
            setMpTeammates([]);
            setMpScoreboard([]);
            engineRef.current?.stopMultiplayerMatch();
            engineRef.current?.forceReturnToTitle();
            setMpOpen(true);
          }
          break;
        }
        case 'room:left':
          setMpRoom(null);
          mpRoomRef.current = null;
          setMpTeammates([]);
          setMpScoreboard([]);
          engineRef.current?.stopMultiplayerMatch();
          engineRef.current?.forceReturnToTitle();
          break;
        case 'game:start': {
          const myId = mpPlayerIdRef.current || mpClient.getPlayerId() || '';
          setMpOpen(false);
          setMpScoreboard(msg.snapshot.scoreboard);
          setMpTeammates(msg.snapshot.players.filter((p) => p.id !== myId));
          engineRef.current?.startMultiplayerMatch(msg.snapshot.mode, myId, msg.snapshot);
          break;
        }
        case 'game:snapshot': {
          const myId = mpPlayerIdRef.current || mpClient.getPlayerId() || '';
          setMpTeammates(msg.snapshot.players.filter((p) => p.id !== myId));
          setMpScoreboard(msg.snapshot.scoreboard);
          engineRef.current?.applyMultiplayerSnapshot(msg.snapshot);
          break;
        }
        case 'game:banner':
          engineRef.current?.applyMultiplayerBanner(msg.banner);
          break;
        case 'game:hit_fx':
          engineRef.current?.applyMultiplayerHitFx(msg);
          break;
        case 'game:player_hurt':
          engineRef.current?.applyMultiplayerPlayerHurt(msg);
          break;
        case 'game:player_revived':
          engineRef.current?.applyMultiplayerPlayerRevived(msg);
          break;
        case 'game:end':
          setMpScoreboard(msg.scoreboard);
          engineRef.current?.applyMultiplayerEnd(msg.status, msg.scoreboard, msg.wave, msg.maxWaves);
          break;
        case 'error':
          setMpError(msg.message);
          break;
      }
    });
    return () => {
      unsubStatus();
      unsubMsg();
    };
  }, [isDevRoute]);

  // Disconnect multiplayer cleanly when entering #dev or unmounting
  useEffect(() => {
    if (isDevRoute) {
      mpClient.disconnect();
      setMpOpen(false);
      setMpRoom(null);
      mpRoomRef.current = null;
      setMpTeammates([]);
      setMpScoreboard([]);
    }
  }, [isDevRoute]);

  // Apply live Firestore changes (ban, character skin, granted items) to engine
  useEffect(() => {
    const engine = engineRef.current;
    if (!engine) return;
    if (!account) {
      engine.setBanned(false);
      engine.applyAccountLoadout('steve', ['diamond_sword']);
      return;
    }
    engine.applyAccountLoadout(account.activeCharacter, account.items);
    engine.setBanned(account.banned);
  }, [account]);

  // Sync updated skin/name to lobby teammates automatically
  useEffect(() => {
    if (!mpRoom || mpRoom.status !== 'lobby' || mpStatus !== 'connected') return;
    const meta = engineRef.current?.getMultiplayerLoadoutMeta();
    const rawName = account?.displayName || user?.displayName || 'Steve';
    const playerName = rawName.trim().slice(0, 20) || 'Steve';
    mpClient.updateProfile({
      playerName,
      characterId: meta?.characterId ?? account?.activeCharacter ?? 'steve',
      maxHp: meta?.maxHp ?? 100,
    });
  }, [mpRoom?.code, mpRoom?.status, mpStatus, account?.activeCharacter, account?.displayName, user?.displayName]);

  const handleSignIn = useCallback(async () => {
    setAuthLoading(true);
    setAuthError(null);
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (err) {
      const code = (err as { code?: string })?.code || '';
      if (code === 'auth/popup-closed-by-user' || code === 'auth/cancelled-popup-request') {
        setAuthError(null);
      } else if (code === 'auth/operation-not-supported-in-this-environment') {
        try {
          await signInWithRedirect(auth, googleProvider);
          return;
        } catch {
          setAuthError('Navegador não suportou a janela de login. Tente abrir em outra aba.');
        }
      } else if (code === 'auth/popup-blocked') {
        setAuthError('Permita pop-ups no navegador para entrar com o Google.');
      } else if (code === 'auth/unauthorized-domain') {
        setAuthError('Este domínio não está autorizado no Firebase Authentication.');
      } else if (code === 'auth/network-request-failed') {
        setAuthError('Sem conexão ao conectar com o Google. Tente novamente.');
      } else if (code === 'auth/user-disabled') {
        setAuthError('Esta conta Google foi desativada no sistema.');
      } else {
        setAuthError('Falha ao entrar com o Google. Tente novamente.');
      }
    } finally {
      setAuthLoading(false);
    }
  }, []);

  const handleSignOut = useCallback(async () => {
    setAuthError(null);
    try {
      engineRef.current?.flushScoreSync(false);
      await drainPendingPoints();
      if (flushPresenceRef.current) {
        await flushPresenceRef.current();
      } else if (
        userRef.current &&
        userRef.current.emailVerified &&
        accountRef.current &&
        !accountRef.current.banned
      ) {
        await updatePlayerPresence(userRef.current.uid, false);
      }
      await signOut(auth);
      setAccount(null);
      setIsDeveloper(false);
    } catch {
      setAuthError('Não foi possível encerrar a sessão.');
    }
  }, [drainPendingPoints]);

  const handleSelectCharacter = useCallback(
    (characterId: CharacterId) => {
      if (!user || !account || account.banned) return;
      if (!account.unlockedCharacters.includes(characterId)) return;
      if (account.activeCharacter === characterId) return;
      const prevChar = account.activeCharacter;
      setAccount((prev) => (prev ? { ...prev, activeCharacter: characterId } : prev));
      setShopFeedback({
        tone: 'ok',
        text: `${getCharacterMeta(characterId).name} equipado!`,
      });
      void selectPlayerCharacter(user.uid, characterId).catch(() => {
        setAccount((prev) => (prev ? { ...prev, activeCharacter: prevChar } : prev));
        setAuthError('Erro ao trocar personagem.');
        setShopFeedback({ tone: 'err', text: 'Não foi possível equipar o personagem.' });
      });
    },
    [user, account],
  );

  const handleOpenShop = useCallback(() => {
    setCreditsOpen(false);
    setShopFeedback(null);
    setShopOpen(true);
    void drainPendingPoints();
  }, [drainPendingPoints]);

  const handleCloseShop = useCallback(() => {
    setShopOpen(false);
    setShopFeedback(null);
    const activeChar = accountRef.current?.activeCharacter ?? 'steve';
    engineRef.current?.previewCharacterAppearance(activeChar);
  }, []);

  const handleOpenCredits = useCallback(() => {
    setShopOpen(false);
    setCreditsOpen(true);
  }, []);

  const handleCloseCredits = useCallback(() => {
    setCreditsOpen(false);
  }, []);

  const handlePreviewCharacter = useCallback((characterId: CharacterId | null) => {
    const target = characterId ?? accountRef.current?.activeCharacter ?? 'steve';
    engineRef.current?.previewCharacterAppearance(target);
  }, []);

  const handleBuyCharacter = useCallback(
    async (characterId: CharacterId) => {
      const curUser = userRef.current;
      const curAccount = accountRef.current;
      if (!curUser || !curAccount || curAccount.banned) return;
      if (buyingCharacterId) return;

      setBuyingCharacterId(characterId);
      setShopFeedback(null);
      try {
        // Flush any unsaved points first so player can spend fresh earnings immediately
        await drainPendingPoints();
        const result = await purchasePlayerCharacter(curUser.uid, characterId);
        const updated: UserAccount | null =
          accountRef.current && accountRef.current.uid === curUser.uid
            ? {
                ...accountRef.current,
                points: result.points,
                unlockedCharacters: result.unlockedCharacters,
                activeCharacter: result.activeCharacter,
              }
            : accountRef.current;
        accountRef.current = updated;
        setAccount((prev) =>
          prev && prev.uid === curUser.uid
            ? {
                ...prev,
                points: result.points,
                unlockedCharacters: result.unlockedCharacters,
                activeCharacter: result.activeCharacter,
              }
            : prev,
        );
        const meta = getCharacterMeta(characterId);
        setShopFeedback({
          tone: 'ok',
          text: result.alreadyOwned
            ? `${meta.name} já era seu e foi equipado!`
            : `${meta.name} comprado por ${meta.price.toLocaleString('pt-BR')} pts e equipado!`,
        });
      } catch (err) {
        const raw = err instanceof Error ? err.message : String(err);
        let msg = raw;
        try {
          const parsed = JSON.parse(raw) as { error?: string };
          if (parsed?.error) msg = parsed.error;
        } catch {
          // Plain Portuguese error message
        }
        if (msg.toLowerCase().includes('permission-denied') || msg.includes('insufficient permissions')) {
          msg = 'Permissão negada ao finalizar compra. Tente novamente.';
        }
        setShopFeedback({ tone: 'err', text: msg || 'Não foi possível concluir a compra.' });
      } finally {
        setBuyingCharacterId(null);
      }
    },
    [buyingCharacterId, drainPendingPoints],
  );

  const handleExitDevConsole = useCallback(() => {
    const url = new URL(window.location.href);
    url.searchParams.delete('dev');
    url.hash = '';
    window.history.pushState({}, '', url.pathname + url.search);
    setIsDevRoute(false);
  }, []);

  const handleOpenModes = useCallback(() => engineRef.current?.openModeSelect(), []);
  const handleReturnToTitle = useCallback(() => engineRef.current?.returnToTitle(), []);
  const getMpProfile = useCallback(() => {
    const meta = engineRef.current?.getMultiplayerLoadoutMeta();
    const curAccount = accountRef.current;
    const rawName = curAccount?.displayName || userRef.current?.displayName || 'Steve';
    const playerName = rawName.trim().slice(0, 20) || 'Steve';
    return {
      playerName,
      characterId: meta?.characterId ?? curAccount?.activeCharacter ?? 'steve',
      maxHp: meta?.maxHp ?? 100,
    };
  }, []);
  const handleOpenMultiplayer = useCallback(() => {
    setShopOpen(false);
    setCreditsOpen(false);
    setMpError(null);
    setMpOpen(true);
    mpClient.connect();
    mpClient.listRooms();
  }, []);
  const handleCloseMultiplayer = useCallback(() => {
    setMpOpen(false);
  }, []);
  const handleMpCreateRoom = useCallback(
    (params: { name: string; mode: MpMode; isPublic: boolean }) => {
      const profile = getMpProfile();
      const hasNormalChampion =
        Boolean(accountRef.current?.badges.includes('normal_champion')) ||
        pendingBufferRef.current.wonNormalMode;
      mpClient.createRoom({
        ...params,
        ...profile,
        hasNormalChampion,
      });
    },
    [getMpProfile],
  );
  const handleMpJoinRoom = useCallback(
    (code: string) => {
      mpClient.joinRoom({ code, ...getMpProfile() });
    },
    [getMpProfile],
  );
  const handleMpQuickJoin = useCallback(() => {
    mpClient.quickJoin(getMpProfile());
  }, [getMpProfile]);
  const handleMpLeaveRoom = useCallback(() => {
    engineRef.current?.stopMultiplayerMatch();
    mpClient.leaveRoom();
    setMpRoom(null);
    setMpTeammates([]);
    setMpScoreboard([]);
    setMpOpen(false);
    engineRef.current?.forceReturnToTitle();
  }, []);
  const handleMpStartMatch = useCallback(() => {
    mpClient.startMatch();
  }, []);
  const handleMpRestartMatch = useCallback(() => {
    mpClient.restartMatch();
  }, []);
  const handleMpReturnLobby = useCallback(() => {
    mpClient.returnToLobby();
  }, []);
  const handleStartMode = useCallback(
    (m: GameMode) => {
      if (
        m === 'hard' &&
        !accountRef.current?.badges.includes('normal_champion') &&
        !pendingBufferRef.current.wonNormalMode
      ) {
        return;
      }
      const buf = pendingBufferRef.current;
      if (buf.deltaPoints === 0 && !buf.wonNormalMode && !buf.wonHardMode && !buf.wonChristmasMode && !buf.wonCrossover01Mode) {
        setPointsSyncState('idle');
        setPointsSyncError(null);
      } else {
        void drainPendingPoints();
      }
      engineRef.current?.startMode(m);
    },
    [drainPendingPoints],
  );
  const handleRestart = useCallback(() => {
    const buf = pendingBufferRef.current;
    if (buf.deltaPoints === 0 && !buf.wonNormalMode && !buf.wonHardMode && !buf.wonChristmasMode && !buf.wonCrossover01Mode) {
      setPointsSyncState('idle');
      setPointsSyncError(null);
    } else {
      void drainPendingPoints();
    }
    engineRef.current?.startGame();
  }, [drainPendingPoints]);
  const handleAdvanceTutorial = useCallback(() => engineRef.current?.advanceTutorialStep(), []);
  const handleStartEasyFromTutorial = useCallback(() => {
    const buf = pendingBufferRef.current;
    if (buf.deltaPoints === 0 && !buf.wonNormalMode && !buf.wonHardMode && !buf.wonChristmasMode && !buf.wonCrossover01Mode) {
      setPointsSyncState('idle');
      setPointsSyncError(null);
    } else {
      void drainPendingPoints();
    }
    engineRef.current?.startMode('easy');
  }, [drainPendingPoints]);
  const handleRetrySync = useCallback(() => {
    void drainPendingPoints();
  }, [drainPendingPoints]);
  const handleTogglePause = useCallback(() => engineRef.current?.togglePause(), []);
  const handleToggleMute = useCallback(() => engineRef.current?.toggleMute(), []);
  const handleCycleCamera = useCallback(() => engineRef.current?.cycleCameraMode(), []);
  const handleSetCameraMode = useCallback((m: CameraMode) => engineRef.current?.setCameraMode(m), []);
  const handleSetTimePreset = useCallback((p: TimePreset) => engineRef.current?.setTimePreset(p), []);
  const handleSkipCountdown = useCallback(() => engineRef.current?.skipWaveCountdown(), []);
  const handleSelectEnchant = useCallback((id: EnchantmentId) => engineRef.current?.applyEnchantment(id), []);
  const handleAnalogInput = useCallback((partial: Partial<AnalogInputState>) => engineRef.current?.setAnalogInput(partial), []);
  const handleToggleSprint = useCallback(() => engineRef.current?.toggleSprint(), []);
  const handleSetSprint = useCallback((active: boolean) => engineRef.current?.setSprint(active), []);
  const handleDodge = useCallback(() => engineRef.current?.triggerDodge(), []);
  const handleJump = useCallback(() => engineRef.current?.triggerJump(), []);
  const handleAttack = useCallback(() => engineRef.current?.triggerAttack(), []);
  const handleBlaster = useCallback(() => engineRef.current?.triggerBlaster(), []);
  const handleCoreAttack = useCallback(() => engineRef.current?.triggerCoreAttack(), []);
  const handleFlight = useCallback(() => engineRef.current?.triggerFlight(), []);
  const handleSummonAlly = useCallback(() => engineRef.current?.triggerSummon(), []);
  const handleCycleSummonKind = useCallback(() => engineRef.current?.cycleSummonKind(), []);
  const handleToggleOioioiMode = useCallback(() => engineRef.current?.toggleOioioiMode(), []);
  const handleToggleBlasterMode = useCallback(() => engineRef.current?.toggleBlasterMode(), []);

  if (isDevRoute) {
    return (
      <DeveloperConsole
        user={user}
        authReady={authReady}
        authLoading={authLoading}
        authError={authError}
        isDeveloper={isDeveloper}
        devCheckLoading={devCheckLoading}
        onSignIn={() => void handleSignIn()}
        onSignOut={() => void handleSignOut()}
        onExitToGame={handleExitDevConsole}
      />
    );
  }

  return (
    <main className="relative w-screen h-screen overflow-hidden bg-[#182018]">
      {/* Dedicated isolated container for the Three.js WebGL canvas */}
      <div
        ref={mountRef}
        className="w-full h-full"
        aria-label="Cena 3D do jogo THE ZOMBIE"
      />

      {/* Sibling semantic DOM HUD & Overlays (zero dev/admin UI inside the game) */}
      <GameHud
        hud={hud}
        accountPoints={account ? account.points : null}
        pendingSyncPoints={Math.max(pendingPoints, inFlightPoints)}
        pointsSyncError={pointsSyncError}
        onRetrySync={handleRetrySync}
        onTogglePause={handleTogglePause}
        onToggleMute={handleToggleMute}
        onCycleCamera={handleCycleCamera}
        onSetCameraMode={handleSetCameraMode}
        onSetTimePreset={handleSetTimePreset}
        onSkipCountdown={handleSkipCountdown}
        onAdvanceTutorial={handleAdvanceTutorial}
        onStartEasyFromTutorial={handleStartEasyFromTutorial}
        onAnalogInput={handleAnalogInput}
        onToggleSprint={handleToggleSprint}
        onSetSprint={handleSetSprint}
        onDodge={handleDodge}
        onJump={handleJump}
        onAttack={handleAttack}
        onBlaster={handleBlaster}
        onCoreAttack={handleCoreAttack}
        onFlight={handleFlight}
        onSummonAlly={handleSummonAlly}
        onCycleSummonKind={handleCycleSummonKind}
        onToggleOioioiMode={handleToggleOioioiMode}
        onToggleBlasterMode={handleToggleBlasterMode}
        mpTeammates={mpTeammates}
        mpRoomCode={mpRoom?.code ?? null}
        onLeaveMultiplayer={handleMpLeaveRoom}
      />

      <GameOverlays
        hud={hud}
        user={user}
        account={account}
        authLoading={authLoading}
        authError={authError}
        pendingPoints={Math.max(pendingPoints, inFlightPoints)}
        pointsSyncState={pointsSyncState}
        pointsSyncError={pointsSyncError}
        onRetrySync={handleRetrySync}
        onOpenModes={handleOpenModes}
        onOpenShop={handleOpenShop}
        onOpenCredits={handleOpenCredits}
        onOpenMultiplayer={handleOpenMultiplayer}
        onReturnToTitle={handleReturnToTitle}
        onStartMode={handleStartMode}
        onRestart={handleRestart}
        onResume={handleTogglePause}
        onSelectEnchant={handleSelectEnchant}
        onToggleMute={handleToggleMute}
        onSignIn={() => void handleSignIn()}
        onSignOut={() => void handleSignOut()}
        onSelectCharacter={handleSelectCharacter}
        mpScoreboard={mpScoreboard}
        mpIsHost={Boolean(mpRoom && mpPlayerId && mpRoom.hostId === mpPlayerId)}
        onMpRestart={handleMpRestartMatch}
        onMpReturnLobby={handleMpReturnLobby}
        onMpLeave={handleMpLeaveRoom}
      />

      <MultiplayerModal
        open={mpOpen && hud.phase === 'title' && !account?.banned}
        connectionStatus={mpStatus}
        myPlayerId={mpPlayerId}
        playerName={(account?.displayName || user?.displayName || 'Steve').trim().slice(0, 20) || 'Steve'}
        activeCharacterId={account?.activeCharacter ?? 'steve'}
        hasNormalChampion={
          Boolean(account?.badges.includes('normal_champion')) ||
          pendingBufferRef.current.wonNormalMode
        }
        rooms={mpRooms}
        currentRoom={mpRoom}
        error={mpError}
        onClose={handleCloseMultiplayer}
        onRefreshRooms={() => mpClient.listRooms()}
        onCreateRoom={handleMpCreateRoom}
        onJoinRoom={handleMpJoinRoom}
        onQuickJoin={handleMpQuickJoin}
        onLeaveRoom={handleMpLeaveRoom}
        onStartMatch={handleMpStartMatch}
        onClearError={() => setMpError(null)}
      />

      <ShopModal
        open={shopOpen && hud.phase === 'title' && !account?.banned}
        user={user}
        account={account}
        authLoading={authLoading}
        buyingId={buyingCharacterId}
        feedback={shopFeedback}
        pendingPoints={Math.max(pendingPoints, inFlightPoints)}
        pointsSyncState={pointsSyncState}
        pointsSyncError={pointsSyncError}
        onRetrySync={handleRetrySync}
        onClose={handleCloseShop}
        onBuy={(cid) => void handleBuyCharacter(cid)}
        onEquip={handleSelectCharacter}
        onPreview={handlePreviewCharacter}
        onSignIn={() => void handleSignIn()}
      />

      <CreditsModal
        open={creditsOpen && hud.phase === 'title' && !account?.banned}
        onClose={handleCloseCredits}
      />
    </main>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <AppContent />
    </ErrorBoundary>
  );
}
