import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  ArrowUp,
  Camera,
  ChevronDown,
  ChevronUp,
  FastForward,
  Footprints,
  LogOut,
  Pause,
  Volume2,
  VolumeX,
  Wind,
} from 'lucide-react';
import { AnalogInputState, CameraMode, HudSnapshot, TimePreset } from '../game/types';
import type { MpPlayerSnapshot } from '../multiplayer/protocol';
import { AnalogJoystick } from './AnalogJoystick';
import {
  VoxelBlasterIcon,
  VoxelBowIcon,
  VoxelCoreIcon,
  VoxelDualSwordIcon,
  VoxelEndermanCannonIcon,
  VoxelFistIcon,
  VoxelJetpackIcon,
  VoxelOioioiIcon,
  VoxelSummonIcon,
  VoxelSwordIcon,
  VoxelTankCannonIcon,
} from './VoxelIcons';

interface GameHudProps {
  hud: HudSnapshot;
  accountPoints: number | null;
  pendingSyncPoints: number;
  pointsSyncError: string | null;
  onRetrySync: () => void;
  onTogglePause: () => void;
  onToggleMute: () => void;
  onCycleCamera: () => void;
  onSetCameraMode: (mode: CameraMode) => void;
  onSetTimePreset: (preset: TimePreset) => void;
  onSkipCountdown: () => void;
  onAdvanceTutorial: () => void;
  onStartEasyFromTutorial: () => void;
  onAnalogInput: (partial: Partial<AnalogInputState>) => void;
  onToggleSprint: () => void;
  onSetSprint: (active: boolean) => void;
  onDodge: () => void;
  onJump: () => void;
  onAttack: () => void;
  onBlaster: () => void;
  onCoreAttack: () => void;
  onFlight: () => void;
  onSummonAlly: () => void;
  onCycleSummonKind: () => void;
  onToggleOioioiMode: () => void;
  onToggleBlasterMode: () => void;
  mpTeammates?: MpPlayerSnapshot[];
  mpRoomCode?: string | null;
  onLeaveMultiplayer?: () => void;
}

const CAMERA_LABELS: Record<CameraMode, string> = {
  action: '3ª Pessoa',
  chase: 'Perto',
  first: '1ª Pessoa',
};

const TIME_LABELS: Record<TimePreset, string> = {
  auto: 'Auto',
  day: 'Dia',
  sunset: 'Entardecer',
  night: 'Noite',
};

function formatSpeed(mult: number): string {
  return `${mult.toFixed(2).replace('.', ',')}×`;
}

export function GameHud({
  hud,
  accountPoints,
  pendingSyncPoints,
  pointsSyncError,
  onRetrySync,
  onTogglePause,
  onToggleMute,
  onCycleCamera,
  onSetCameraMode,
  onSetTimePreset,
  onSkipCountdown,
  onAdvanceTutorial,
  onStartEasyFromTutorial,
  onAnalogInput,
  onToggleSprint,
  onSetSprint,
  onDodge,
  onJump,
  onAttack,
  onBlaster,
  onCoreAttack,
  onFlight,
  onSummonAlly,
  onCycleSummonKind,
  onToggleOioioiMode,
  onToggleBlasterMode,
  mpTeammates = [],
  mpRoomCode = null,
  onLeaveMultiplayer,
}: GameHudProps) {
  const [dockExpanded, setDockExpanded] = useState(false);
  const sprintPressRef = useRef<{
    pointerId: number;
    startedAt: number;
    turnedOnByPress: boolean;
  } | null>(null);

  useEffect(() => {
    if (hud.phase !== 'playing') {
      sprintPressRef.current = null;
    }
    const onKey = (e: KeyboardEvent) => {
      if (e.code === 'KeyH' && hud.phase === 'playing') {
        setDockExpanded((prev) => !prev);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [hud.phase]);

  const handleStickChange = useCallback(
    (x: number, z: number) => {
      onAnalogInput({ moveX: x, moveZ: z });
    },
    [onAnalogInput],
  );

  if (hud.phase !== 'playing') return null;

  const hpCurrent = Math.max(0, Math.ceil(hud.hp));
  const hpMax = Math.max(1, Math.round(hud.maxHp));
  const hpPct = Math.min(100, Math.max(0, (hud.hp / hpMax) * 100));
  const hpLow = hpPct <= 25;
  const hpMid = hpPct > 25 && hpPct <= 55;
  const hpFill = hpLow ? '#ff2c24' : hpMid ? '#e88c24' : '#df342a';
  const hpHighlight = hpLow ? '#ff8a84' : hpMid ? '#ffc56e' : '#ff7a70';
  const isBow = hud.weaponType === 'bow';
  const isBlaster = hud.weaponType === 'blaster';
  const isEndermanCannon = isBlaster && hud.armCannonStyle === 'enderman';
  const isFists = hud.weaponType === 'fists';
  const isCannon = hud.weaponType === 'cannon';
  const hasTransform = hud.hasTransformAbility;
  const isTransformMode = hud.oioioiMode === 'transform';
  const hasCore = hud.hasCoreAttack;
  const coreActive = hud.coreAttackActiveTimer > 0;
  const coreOnCooldown = !coreActive && hud.coreAttackCooldown > 0;
  const coreReady = hasCore && !coreActive && !coreOnCooldown;
  const coreProgressPct = coreActive
    ? Math.min(100, Math.max(0, (hud.coreAttackActiveTimer / 5) * 100))
    : coreOnCooldown
    ? Math.min(
        100,
        Math.max(0, (hud.coreAttackCooldown / Math.max(1, hud.coreAttackMaxCooldown)) * 100),
      )
    : 100;
  const hasFlight = hud.hasFlight;
  const flightActive = hud.flightActiveTimer > 0;
  const flightOnCooldown = !flightActive && hud.flightCooldown > 0;
  const flightReady = hasFlight && !flightActive && !flightOnCooldown;
  const flightProgressPct = flightActive
    ? Math.min(100, Math.max(0, (hud.flightActiveTimer / 10) * 100))
    : flightOnCooldown
    ? Math.min(
        100,
        Math.max(0, (hud.flightCooldown / Math.max(1, hud.flightMaxCooldown)) * 100),
      )
    : 100;
  const hasSummons = hud.hasSummons;
  const summonAtCap = hud.summonCount >= hud.maxSummons;
  const summonOnCooldown = hud.summonCooldown > 0;
  const summonReady = hasSummons && !summonAtCap && !summonOnCooldown;
  const summonProgressPct = summonOnCooldown
    ? Math.min(
        100,
        Math.max(
          0,
          (1 - hud.summonCooldown / Math.max(0.1, hud.summonMaxCooldown)) * 100,
        ),
      )
    : 100;
  const summonChoiceLabels: Record<HudSnapshot['selectedSummonKind'], string> = {
    auto: 'Rotação',
    steve: 'Steve',
    large_steve: 'Large',
    ninja_steve: 'Ninja',
    bow_steve: 'Bow',
  };
  const xpPct = Math.min(100, Math.max(0, (hud.xp / Math.max(1, hud.xpToNext)) * 100));
  const waveInfo = hud.waveInfo;
  const waveProgressPct =
    waveInfo.state === 'countdown'
      ? 0
      : Math.min(100, Math.round((waveInfo.killedInWave / Math.max(1, waveInfo.totalZombies)) * 100));

  const hasSwordEnchant =
    hud.enchantLevels.sharpness > 0 ||
    hud.enchantLevels.sweeping > 0 ||
    hud.enchantLevels.knockback > 0;
  const hasFire = hud.enchantLevels.fire_aspect > 0 || hud.hasInnateFire;
  const canDodge = hud.stamina >= 32;
  const isTutorial = hud.mode === 'tutorial' && hud.tutorialInfo !== null;
  const tut = hud.tutorialInfo;
  const tutAction = isTutorial ? tut?.actionKey : null;
  const waveSuffix = waveInfo.maxWaves ? `/${waveInfo.maxWaves}` : '';
  const unsyncedTotal =
    hud.mode !== 'tutorial' ? Math.max(0, hud.unsyncedScore + pendingSyncPoints) : 0;

  return (
    <div className="pointer-events-none fixed inset-0 z-10 flex flex-col justify-between p-4 sm:p-6">
      {/* Subtle hit / heal screen vignette */}
      {hud.damageFlash > 0.02 && (
        <div
          className="fixed inset-0 pointer-events-none"
          style={{
            opacity: hud.damageFlash * 0.55,
            background:
              'radial-gradient(circle at center, transparent 48%, rgba(210, 28, 22, 0.85) 100%)',
          }}
        />
      )}
      {hud.healFlash > 0.02 && (
        <div
          className="fixed inset-0 pointer-events-none"
          style={{
            opacity: hud.healFlash * 0.4,
            background:
              'radial-gradient(circle at center, transparent 52%, rgba(92, 214, 110, 0.65) 100%)',
          }}
        />
      )}

      {/* First-person crisp crosshair */}
      {hud.cameraMode === 'first' && (
        <div className="fixed inset-0 flex items-center justify-center pointer-events-none">
          <div className="relative w-5 h-5">
            <div className="absolute left-1/2 top-0 -translate-x-1/2 w-[2px] h-5 bg-white/90" />
            <div className="absolute top-1/2 left-0 -translate-y-1/2 h-[2px] w-5 bg-white/90" />
          </div>
        </div>
      )}

      {/* Crit floating indicator */}
      {hud.critPopup && (
        <div
          key={hud.critPopup.id}
          className="fixed left-1/2 top-[34%] -translate-x-1/2 font-display text-lg sm:text-xl text-[#ffe45e] text-voxel-shadow pointer-events-none tracking-wide"
        >
          {hud.critPopup.text}
        </div>
      )}

      {/* TOP BAR: Mode / Wave metadata left + single-line utility buttons right */}
      <div className="flex items-start justify-between gap-4">
        {isTutorial && tut ? (
          <div className="min-w-0 max-w-[66vw]">
            <div className="flex flex-wrap items-baseline gap-x-2.5 gap-y-0.5 text-white text-voxel-shadow-sm">
              <span className="font-display text-lg sm:text-xl tracking-tight text-white">
                Tutorial
              </span>
              <span className="text-white/55 text-xs" aria-hidden="true">·</span>
              <span className="text-xs sm:text-sm font-semibold text-[#ffe082] tabular-nums">
                Etapa {tut.step}/{tut.totalSteps}
              </span>
            </div>
            <div className="mt-1.5 w-44 sm:w-56">
              <div className="h-2 bg-[#111512]/85 border border-[#0b0d0b] overflow-hidden">
                <div
                  className="h-full bg-[#62b346] transition-[width] duration-200"
                  style={{ width: `${(tut.step / tut.totalSteps) * 100}%` }}
                />
              </div>
              <div className="mt-1 text-xs text-white/85 text-voxel-shadow-sm">
                Treino livre · sem dano fatal
              </div>
            </div>
          </div>
        ) : (
          <div className="min-w-0 max-w-[66vw]">
            <div className="flex flex-wrap items-baseline gap-x-2.5 gap-y-0.5 text-white text-voxel-shadow-sm">
              <span className="font-display text-lg sm:text-xl tracking-tight text-white tabular-nums">
                Onda {waveInfo.wave}
                {waveSuffix}
              </span>
              <span className="text-white/55 text-xs" aria-hidden="true">·</span>
              <span className="text-xs sm:text-sm font-semibold text-[#ffe082] tabular-nums">
                Vel. {formatSpeed(waveInfo.speedMultiplier)}
              </span>
              <span className="text-white/55 text-xs" aria-hidden="true">·</span>
              <span
                className={`text-xs sm:text-sm font-medium ${
                  waveInfo.isBossWave ? 'text-[#ff9c92]' : 'text-white/90'
                }`}
              >
                {waveInfo.difficultyLabel}
              </span>
            </div>

            <div className="mt-1.5 w-48 sm:w-64">
              <div className="h-2 bg-[#111512]/85 border border-[#0b0d0b] overflow-hidden">
                <div
                  className="h-full transition-[width] duration-150"
                  style={{
                    width: `${waveInfo.state === 'countdown' ? 100 : Math.max(0, 100 - waveProgressPct)}%`,
                    backgroundColor: waveInfo.isBossWave
                      ? '#e04f3e'
                      : waveInfo.state === 'countdown'
                      ? '#62b346'
                      : '#59a63c',
                  }}
                />
              </div>
              <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-white/90 text-voxel-shadow-sm tabular-nums">
                <span>
                  {waveInfo.state === 'countdown'
                    ? `Próxima em ${Math.ceil(waveInfo.countdown)}s`
                    : waveInfo.remaining > waveInfo.totalZombies
                    ? `${waveInfo.remaining} inimigos`
                    : `${waveInfo.remaining}/${waveInfo.totalZombies} zumbis`}
                </span>
                <span className="text-white/45" aria-hidden="true">·</span>
                <span>{hud.score.toLocaleString('pt-BR')} pts</span>
                {accountPoints !== null && (
                  <>
                    <span className="text-white/45" aria-hidden="true">·</span>
                    <span className="text-[#b8ff9c]">
                      Conta {accountPoints.toLocaleString('pt-BR')}
                      {unsyncedTotal > 0 && (
                        <span className="text-[#ffe082]">
                          {' '}
                          (+{unsyncedTotal.toLocaleString('pt-BR')})
                        </span>
                      )}
                    </span>
                    {pointsSyncError && (
                      <span className="inline-flex flex-wrap items-center gap-1.5">
                        <button
                          type="button"
                          onPointerDown={(e) => e.stopPropagation()}
                          onClick={onRetrySync}
                          title={pointsSyncError}
                          className="pointer-events-auto text-[#ffb4ab] underline underline-offset-2 hover:text-white cursor-pointer"
                        >
                          Erro ao salvar · Reenviar
                        </button>
                        <span className="text-[11px] text-[#ffb4ab]/90 max-w-[260px] truncate">
                          ({pointsSyncError})
                        </span>
                      </span>
                    )}
                  </>
                )}
                {hud.combo >= 3 && (
                  <>
                    <span className="text-white/45" aria-hidden="true">·</span>
                    <span className="text-[#ffe082] font-semibold">Combo {hud.combo}×</span>
                  </>
                )}
              </div>
            </div>
          </div>
        )}

        <div className="pointer-events-auto flex items-center gap-2 shrink-0">
          <button
            type="button"
            onPointerDown={(e) => e.stopPropagation()}
            onClick={onCycleCamera}
            className="voxel-btn-stone flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-white whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-white"
            title="Trocar câmera (V)"
          >
            <Camera className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">{CAMERA_LABELS[hud.cameraMode]}</span>
          </button>
          <button
            type="button"
            onPointerDown={(e) => e.stopPropagation()}
            onClick={onToggleMute}
            className="voxel-btn-stone p-2 text-white whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-white"
            aria-label={hud.muted ? 'Ativar som' : 'Silenciar som'}
            title="Som (M)"
          >
            {hud.muted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
          </button>
          {hud.isMultiplayer && onLeaveMultiplayer ? (
            <button
              type="button"
              onPointerDown={(e) => e.stopPropagation()}
              onClick={onLeaveMultiplayer}
              className="voxel-btn-stone flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-[#ffd2ce] whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-white"
              title="Sair da partida multiplayer"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Sair</span>
            </button>
          ) : (
            <button
              type="button"
              onPointerDown={(e) => e.stopPropagation()}
              onClick={onTogglePause}
              className="voxel-btn-stone flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-white whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-white"
              title="Pausar (P ou Esc)"
            >
              <Pause className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Pausar</span>
            </button>
          )}
        </div>
      </div>

      {/* Compact Co-op Teammate Status Chips (right side below utility bar) */}
      {hud.isMultiplayer && (mpTeammates.length > 0 || mpRoomCode) && (
        <div className="fixed right-4 sm:right-6 top-16 sm:top-20 flex flex-col items-end gap-1.5 pointer-events-none max-w-[200px]">
          {mpRoomCode && (
            <div className="px-2 py-0.5 bg-black/55 border border-white/20 text-[10px] tracking-widest text-[#ffe082]">
              SALA {mpRoomCode}
            </div>
          )}
          {mpTeammates.map((ally) => {
            const pct = Math.max(0, Math.min(100, (ally.hp / Math.max(1, ally.maxHp)) * 100));
            return (
              <div
                key={ally.id}
                className={`w-40 px-2.5 py-1.5 border ${
                  ally.downed
                    ? 'bg-[#4d1414]/85 border-[#ff7a70]/75'
                    : 'bg-black/60 border-white/20'
                }`}
              >
                <div className="flex items-center justify-between gap-1.5 text-[11px] leading-tight">
                  <span className="text-white font-medium truncate">{ally.name}</span>
                  <span className={ally.downed ? 'text-[#ffd0cc] text-[10px]' : 'text-white/75 text-[10px] tabular-nums'}>
                    {ally.downed ? 'CAÍDO' : `${Math.round(ally.hp)}`}
                  </span>
                </div>
                <div className="mt-1 h-1.5 bg-black/75 overflow-hidden">
                  <div
                    className="h-full transition-all duration-150"
                    style={{
                      width: ally.downed ? `${Math.max(5, Math.round(ally.reviveProgress * 100))}%` : `${pct}%`,
                      backgroundColor: ally.downed
                        ? '#ffe066'
                        : pct > 50
                        ? '#5fe35c'
                        : pct > 25
                        ? '#f5a623'
                        : '#ff4038',
                    }}
                  />
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Local Downed Overlay Banner */}
      {hud.isMultiplayer && hud.isDowned && (
        <div className="fixed left-1/2 bottom-28 -translate-x-1/2 pointer-events-none z-20">
          <div className="bg-[#4d1414]/90 border-2 border-[#ff7a70] px-5 py-2.5 text-center">
            <div className="font-display text-sm text-[#ffd2ce]">VOCÊ CAIU!</div>
            <div className="text-[11px] text-white/85 mt-0.5">
              Peça para um aliado ficar perto de você para reviver
            </div>
            <div className="mt-1.5 h-2 w-48 mx-auto bg-black/75 overflow-hidden">
              <div
                className="h-full bg-[#ffe066] transition-all duration-100"
                style={{ width: `${Math.round((hud.reviveProgress ?? 0) * 100)}%` }}
              />
            </div>
          </div>
        </div>
      )}

      {/* TOP-CENTER: Tutorial Objective Card, Boss Bar, Intermission Preview, or Wave Banner */}
      <div className="fixed left-1/2 top-20 sm:top-5 -translate-x-1/2 flex flex-col items-center gap-2 pointer-events-none max-w-[92vw]">
        {isTutorial && tut && (
          <div
            onPointerDown={(e) => e.stopPropagation()}
            className="voxel-panel pointer-events-auto px-4 py-3 w-[min(92vw,440px)] text-center sm:text-left"
          >
            <div className="flex items-center justify-between gap-2 text-[11px] text-[#ffe082] font-medium tabular-nums">
              <span>
                Passo {tut.step} de {tut.totalSteps}
              </span>
              {tut.progressText && (
                <span className="text-[#9dff5c] font-semibold">{tut.progressText}</span>
              )}
            </div>
            <div className="font-display text-sm sm:text-base text-white mt-0.5">
              {tut.title}
            </div>
            <p className="text-xs text-white/85 mt-1 leading-relaxed">{tut.instruction}</p>
            <div className="mt-2.5 flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={onStartEasyFromTutorial}
                className="px-2.5 py-1 text-[11px] font-medium text-white/75 hover:text-white cursor-pointer whitespace-nowrap"
              >
                Ir ao Modo Fácil
              </button>
              <button
                type="button"
                onClick={onAdvanceTutorial}
                className="voxel-btn-stone px-3 py-1 text-[11px] font-semibold text-white cursor-pointer whitespace-nowrap"
              >
                {tut.step === tut.totalSteps ? 'Concluir' : 'Pular etapa'}
              </button>
            </div>
          </div>
        )}

        {hud.boss && (
          <div className="w-72 sm:w-96 flex flex-col items-center">
            <div
              className={`font-display text-xs sm:text-sm text-voxel-shadow-sm tracking-wide mb-1 tabular-nums ${
                hud.boss.name.includes('Enderman')
                  ? 'text-[#efb8ff]'
                  : hud.boss.name.includes('Esqueleto Gigante')
                  ? 'text-[#ffe6e2]'
                  : 'text-[#ffd2c8]'
              }`}
            >
              {hud.boss.name} · {Math.ceil(hud.boss.hp)}/{hud.boss.maxHp}
            </div>
            <div className="w-full h-3 bg-[#160b1a]/95 border-2 border-[#0c0707]">
              <div
                className={`h-full transition-[width] duration-100 ${
                  hud.boss.name.includes('Enderman')
                    ? 'bg-[#b83dff]'
                    : hud.boss.name.includes('Esqueleto Gigante')
                    ? 'bg-[#e6483e]'
                    : 'bg-[#d9362b]'
                }`}
                style={{ width: `${(hud.boss.hp / Math.max(1, hud.boss.maxHp)) * 100}%` }}
              />
            </div>
          </div>
        )}

        {!isTutorial && waveInfo.state === 'countdown' && waveInfo.nextPreview && (
          <div
            onPointerDown={(e) => e.stopPropagation()}
            className="voxel-panel pointer-events-auto px-4 py-2.5 flex flex-col sm:flex-row items-center gap-2.5 sm:gap-4 text-center sm:text-left"
          >
            <div>
              <div
                className={`font-display text-sm sm:text-base tabular-nums ${
                  waveInfo.nextPreview.isBossWave ? 'text-[#ff9c92]' : 'text-[#b8ff9c]'
                }`}
              >
                {waveInfo.nextPreview.isBossWave
                  ? `${
                      waveInfo.nextPreview.wave === waveInfo.maxWaves ? 'Onda Final' : 'Onda'
                    } ${waveInfo.nextPreview.wave}${waveSuffix} (${
                      waveInfo.nextPreview.bossName || 'Chefão'
                    }) em ${Math.ceil(waveInfo.countdown)}s`
                  : `Onda ${waveInfo.nextPreview.wave}${waveSuffix} em ${Math.ceil(waveInfo.countdown)}s`}
              </div>
              <div className="text-xs text-white/80 tabular-nums mt-0.5">
                {waveInfo.nextPreview.isBossWave
                  ? waveInfo.nextPreview.totalZombies > 1
                    ? `1 ${waveInfo.nextPreview.bossName || 'Chefão'} + ${
                        waveInfo.nextPreview.totalZombies - 1
                      } zumbis`
                    : `1 ${waveInfo.nextPreview.bossName || 'Chefão'}`
                  : `${waveInfo.nextPreview.totalZombies} zumbis`}{' '}
                · Vel. {formatSpeed(waveInfo.nextPreview.speedMultiplier)} · Vida{' '}
                {formatSpeed(waveInfo.nextPreview.hpMultiplier)}
                {waveInfo.nextPreview.composition.runner > 0 &&
                  ` · ${waveInfo.nextPreview.composition.runner} veloz`}
                {waveInfo.nextPreview.composition.armored > 0 &&
                  ` · ${waveInfo.nextPreview.composition.armored} ferro`}
                {waveInfo.nextPreview.composition.skeleton > 0 &&
                  ` · ${waveInfo.nextPreview.composition.skeleton} esqueleto`}
                {waveInfo.nextPreview.composition.tnt_blaster > 0 &&
                  ` · ${waveInfo.nextPreview.composition.tnt_blaster} blaster TNT`}
                {waveInfo.nextPreview.composition.blaster_zombie > 0 &&
                  ` · ${waveInfo.nextPreview.composition.blaster_zombie} blaster zombie`}
                {waveInfo.nextPreview.composition.large_zombie > 0 &&
                  ` · ${waveInfo.nextPreview.composition.large_zombie} zumbi grande`}
                {waveInfo.nextPreview.composition.creeper > 0 &&
                  ` · ${waveInfo.nextPreview.composition.creeper} creeper`}
                {waveInfo.nextPreview.composition.christmas_zombie > 0 &&
                  ` · ${waveInfo.nextPreview.composition.christmas_zombie} zumbi natalino`}
                {waveInfo.nextPreview.composition.christmas_skeleton > 0 &&
                  ` · ${waveInfo.nextPreview.composition.christmas_skeleton} esqueleto natalino`}
              </div>
            </div>
            {waveInfo.countdown > 0.6 && (
              <button
                type="button"
                onClick={onSkipCountdown}
                className="voxel-btn flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-white whitespace-nowrap shrink-0 cursor-pointer"
              >
                <FastForward className="w-3.5 h-3.5" />
                <span>Chamar (N)</span>
              </button>
            )}
          </div>
        )}

        {hud.banner && waveInfo.state !== 'countdown' && (
          <div className="px-4 py-1.5 text-center">
            <div
              className={`font-display text-xl sm:text-2xl text-voxel-shadow tracking-tight ${
                hud.banner.tone === 'boss'
                  ? 'text-[#ff786b]'
                  : hud.banner.tone === 'reward'
                  ? 'text-[#ffe066]'
                  : hud.banner.tone === 'level'
                  ? 'text-[#d4adff]'
                  : 'text-white'
              }`}
            >
              {hud.banner.title}
            </div>
            {hud.banner.subtitle && (
              <div className="text-xs sm:text-sm font-medium text-white/95 text-voxel-shadow-sm mt-0.5 tabular-nums">
                {hud.banner.subtitle}
              </div>
            )}
          </div>
        )}
      </div>

      {/* BOTTOM ROW: [Analog Joystick Left] — [Status + Single Sword Center] — [4 Action Buttons Right] */}
      <div className="relative w-full flex items-end justify-between gap-3">
        {/* BOTTOM-LEFT: Analog Virtual Joystick (Desktop mouse drag + Mobile touch) */}
        <div
          className={`shrink-0 rounded-full ${
            tutAction === 'move' ? 'ring-2 ring-[#ffe082] ring-offset-2 ring-offset-transparent' : ''
          }`}
        >
          <div className="hidden sm:block">
            <AnalogJoystick onChange={handleStickChange} size={136} />
          </div>
          <div className="sm:hidden">
            <AnalogJoystick onChange={handleStickChange} size={114} />
          </div>
        </div>

        {/* BOTTOM-CENTER: HP bar, Stamina, XP bar, Single Weapon Slot & Collapsible Options */}
        <div className="hidden md:flex flex-col items-center min-w-0 flex-1 max-w-md mx-auto pb-1">
          {/* HP Bar + Energia */}
          <div className="w-full max-w-[360px] flex items-end justify-between gap-2.5 mb-1.5">
            <div
              className="flex-1 min-w-0"
              role="progressbar"
              aria-label={`HP: ${hpCurrent} de ${hpMax}`}
              aria-valuenow={hpCurrent}
              aria-valuemin={0}
              aria-valuemax={hpMax}
            >
              <div className="flex items-baseline justify-between gap-1 mb-0.5">
                <span className="font-display text-[11px] text-[#ffb8b3] text-voxel-shadow-sm tracking-wide">
                  HP
                </span>
                <span className="font-display text-xs text-white text-voxel-shadow-sm tabular-nums">
                  {hpCurrent} / {hpMax}
                </span>
              </div>
              <div
                className={`relative h-4 bg-[#1a0d0d]/95 border-2 border-[#080a08] overflow-hidden shadow-[inset_0_2px_0_rgba(0,0,0,0.45)] ${
                  hpLow ? 'animate-pulse' : ''
                }`}
              >
                <div
                  className="h-full transition-[width] duration-150 relative"
                  style={{ width: `${hpPct}%`, backgroundColor: hpFill }}
                >
                  <div
                    className="absolute inset-x-0 top-0 h-1 opacity-75"
                    style={{ backgroundColor: hpHighlight }}
                  />
                </div>
              </div>
            </div>

            <div className="flex flex-col items-end shrink-0" title="Energia para correr e esquivar">
              <span className="text-[10px] font-medium text-white/85 text-voxel-shadow-sm mb-0.5">
                Energia
              </span>
              <div className="w-20 h-4 bg-[#141715]/95 border-2 border-[#080a08] overflow-hidden">
                <div
                  className="h-full transition-[width] duration-100"
                  style={{
                    width: `${hud.stamina}%`,
                    backgroundColor: hud.sprinting
                      ? '#ffd54a'
                      : canDodge
                      ? '#5ce1e6'
                      : '#69787a',
                  }}
                />
              </div>
            </div>
          </div>

          {/* Emerald XP bar + level number */}
          <div className="relative w-full max-w-[360px] mb-2">
            <div className="h-2 bg-[#101410]/90 border border-[#070907]">
              <div
                className="h-full bg-[#7ee038] transition-[width] duration-150"
                style={{ width: `${xpPct}%` }}
              />
            </div>
            <span
              className="absolute left-1/2 -top-2.5 -translate-x-1/2 font-display text-xs text-[#9dff5c] text-voxel-shadow-sm tabular-nums"
              title={`Nível ${hud.level} (${hud.xp}/${hud.xpToNext} XP)`}
            >
              {hud.level}
            </span>
          </div>

          {/* Single equipped weapon slot */}
          <div className="flex items-center gap-2.5 px-2.5 py-1.5 bg-[#121613]/90 border-2 border-[#080a08]">
            <div className="voxel-slot-active w-11 h-11 flex items-center justify-center shrink-0">
              {hasCore ? (
                <VoxelCoreIcon size={28} active={coreActive} />
              ) : isCannon ? (
                <VoxelTankCannonIcon size={28} enchanted={hasSwordEnchant} fire={hasFire} />
              ) : isBlaster ? (
                isEndermanCannon ? (
                  <VoxelEndermanCannonIcon size={28} enchanted={hasSwordEnchant} fire={hasFire} />
                ) : (
                  <VoxelBlasterIcon size={28} enchanted={hasSwordEnchant} fire={hasFire} />
                )
              ) : isBow ? (
                <VoxelBowIcon size={28} enchanted={hasSwordEnchant} fire={hasFire} />
              ) : hasTransform ? (
                <VoxelOioioiIcon size={28} mode={hud.oioioiMode} />
              ) : isFists ? (
                <VoxelFistIcon size={28} enchanted={hasSwordEnchant} fire={hasFire} />
              ) : hud.dualWield ? (
                <VoxelDualSwordIcon
                  size={28}
                  enchanted={hasSwordEnchant}
                  fire={hasFire}
                  swordId={hud.activeSwordId}
                />
              ) : (
                <VoxelSwordIcon
                  size={28}
                  enchanted={hasSwordEnchant}
                  fire={hasFire}
                  swordId={hud.activeSwordId}
                />
              )}
            </div>
            <div className="pr-1">
              <div className="text-xs font-semibold text-white leading-tight whitespace-nowrap">
                {hud.activeSwordLabel}
              </div>
              <div className="text-[11px] text-white/70 leading-tight mt-0.5 whitespace-nowrap tabular-nums">
                {hud.isFlying
                  ? `Voando ${hud.flightActiveTimer.toFixed(1)}s · Núcleo ${hud.coreDamage} · Blaster ${hud.playerDamage}`
                  : hud.isAirborne
                  ? hasCore
                    ? isBlaster
                      ? 'Atire, ataque ou use o Núcleo!'
                      : 'Ataque com a espada ou use o Núcleo!'
                    : isCannon
                    ? 'Dispare no ar para crítico!'
                    : isBlaster
                    ? 'Atire ou ataque para crítico!'
                    : isBow
                    ? 'Atire para crítico!'
                    : 'Ataque para crítico!'
                  : hasCore
                  ? `${isBlaster ? `${hud.playerDamage} blaster · ` : ''}${hud.swordDamage} espada · ${
                      coreActive
                        ? `Núcleo ${hud.coreAttackActiveTimer.toFixed(1)}s`
                        : coreOnCooldown
                        ? `Núcleo ${Math.ceil(hud.coreAttackCooldown)}s`
                        : `Núcleo ${hud.coreDamage} (G)`
                    }${
                      hasFlight
                        ? flightOnCooldown
                          ? ` · Voo ${Math.ceil(hud.flightCooldown)}s`
                          : ' · Voar (T)'
                        : ''
                    }`
                  : hasSummons
                  ? `${hud.playerDamage} dano · Aliados ${hud.summonCount}/${hud.maxSummons} · G invocar · Q tropa`
                  : hasTransform
                  ? `${hud.playerDamage} dano · ${
                      isTransformMode ? 'Transforma em aliados vermelhos' : 'Queima zumbis'
                    } · Aliados ${hud.convertedAllyCount}/${hud.maxConvertedAllies}`
                  : isCannon
                  ? `${hud.playerDamage} dano · Explosão em área`
                  : isBlaster
                  ? `${hud.playerDamage} ${isEndermanCannon ? 'canhão' : 'blaster'} · ${hud.swordDamage} espada`
                  : isBow
                  ? `${hud.playerDamage} dano / flecha`
                  : `${hud.playerDamage} dano · Pule = crítico`}
              </div>
            </div>
          </div>

          {/* Collapsible options drawer */}
          <div className="pointer-events-auto mt-1.5 flex flex-col items-center">
            <button
              type="button"
              onPointerDown={(e) => e.stopPropagation()}
              onClick={() => setDockExpanded((v) => !v)}
              className="flex items-center gap-1 px-2.5 py-0.5 text-[11px] font-medium text-white/80 hover:text-white text-voxel-shadow-sm cursor-pointer whitespace-nowrap"
            >
              {dockExpanded ? (
                <>
                  <ChevronDown className="w-3.5 h-3.5" />
                  <span>Ocultar opções (H)</span>
                </>
              ) : (
                <>
                  <ChevronUp className="w-3.5 h-3.5" />
                  <span>Opções (H)</span>
                </>
              )}
            </button>

            {dockExpanded && (
              <div
                onPointerDown={(e) => e.stopPropagation()}
                className="voxel-panel mt-1.5 px-3.5 py-2 flex flex-col gap-2 text-xs text-white/90"
              >
                <div className="flex flex-wrap items-center justify-center gap-x-4 gap-y-1.5">
                  <div className="flex items-center gap-1">
                    <span className="text-white/65 text-[11px]">Câmera:</span>
                    {(['action', 'chase', 'first'] as CameraMode[]).map((mode) => (
                      <button
                        key={mode}
                        type="button"
                        onClick={() => onSetCameraMode(mode)}
                        className={`px-2 py-0.5 text-[11px] font-medium cursor-pointer whitespace-nowrap shrink-0 border ${
                          hud.cameraMode === mode
                            ? 'bg-[#4f8c39] border-[#8be068] text-white'
                            : 'bg-[#222724] border-[#101311] text-white/75 hover:text-white'
                        }`}
                      >
                        {CAMERA_LABELS[mode]}
                      </button>
                    ))}
                  </div>

                  <div className="flex items-center gap-1">
                    <span className="text-white/65 text-[11px]">Clima:</span>
                    {(['auto', 'day', 'sunset', 'night'] as TimePreset[]).map((preset) => (
                      <button
                        key={preset}
                        type="button"
                        onClick={() => onSetTimePreset(preset)}
                        className={`px-2 py-0.5 text-[11px] font-medium cursor-pointer whitespace-nowrap shrink-0 border ${
                          hud.timePreset === preset
                            ? 'bg-[#4f8c39] border-[#8be068] text-white'
                            : 'bg-[#222724] border-[#101311] text-white/75 hover:text-white'
                        }`}
                      >
                        {TIME_LABELS[preset]}
                      </button>
                    ))}
                  </div>
                </div>
                <div className="text-[11px] text-white/65 text-center border-t border-white/10 pt-1">
                  {hasCore
                    ? `Analógico ou WASD · C correr · Shift esquivar · Espaço pular · J/Clique espada${
                        isBlaster ? ' · F blaster' : ''
                      } · G núcleo${hasFlight ? ' · T voar' : ''} · Q/E girar câmera`
                    : hasSummons
                    ? 'Analógico ou WASD · C correr · Shift esquivar · Espaço pular · J/Clique atacar · G invocar · Q trocar tropa'
                    : hasTransform
                    ? 'Analógico ou WASD · C correr · Shift esquivar · Espaço pular · J/Clique atacar · Q alternar Queimar/Transformar'
                    : isBlaster
                    ? `Analógico ou WASD · C correr · Shift esquivar · Espaço pular · J/Clique espada · F ${
                        isEndermanCannon ? 'canhão' : 'blaster'
                      } · Q/E girar câmera`
                    : 'Analógico ou WASD · C correr · Shift esquivar · Espaço pular · J/Clique atacar · Q/E girar câmera'}
                </div>
              </div>
            )}
          </div>
        </div>

        {/* BOTTOM-RIGHT: Action Buttons (plus dedicated Blaster button exclusively for Blaster Steve) */}
        <div
          onPointerDown={(e) => e.stopPropagation()}
          className="pointer-events-auto shrink-0 flex flex-col items-end gap-2.5 touch-none select-none"
        >
          {/* Compact HP + XP + Energia strip on narrow mobile screens where center dock hides */}
          <div className="md:hidden fixed left-1/2 bottom-4 -translate-x-1/2 flex flex-col items-center pointer-events-none w-32">
            <div
              className={`relative w-full h-4 bg-[#1a0d0d]/95 border border-[#070907] mb-1 overflow-hidden ${
                hpLow ? 'animate-pulse' : ''
              }`}
              aria-label={`HP: ${hpCurrent} de ${hpMax}`}
            >
              <div
                className="h-full transition-[width] duration-150 relative"
                style={{ width: `${hpPct}%`, backgroundColor: hpFill }}
              >
                <div
                  className="absolute inset-x-0 top-0 h-0.5 opacity-75"
                  style={{ backgroundColor: hpHighlight }}
                />
              </div>
              <span className="absolute inset-0 flex items-center justify-center font-display text-[9px] text-white text-voxel-shadow-sm tabular-nums leading-none">
                {hpCurrent}/{hpMax} HP
              </span>
            </div>
            <div className="w-full h-1.5 bg-[#101410]/90 border border-[#070907]">
              <div className="h-full bg-[#7ee038]" style={{ width: `${xpPct}%` }} />
            </div>
            <div className="w-full h-1.5 mt-0.5 bg-[#141715]/90 border border-[#0a0c0a]">
              <div
                className="h-full transition-[width] duration-100"
                style={{
                  width: `${hud.stamina}%`,
                  backgroundColor: hud.sprinting
                    ? '#ffd54a'
                    : canDodge
                    ? '#5ce1e6'
                    : '#69787a',
                }}
              />
            </div>
            <span className="mt-0.5 font-display text-[10px] text-[#9dff5c] text-voxel-shadow-sm tabular-nums">
              Nv. {hud.level}
            </span>
          </div>

          {isBlaster ? (
            <div className="flex items-end gap-2.5">
              {/* Left utility column: Optional Voar (Super Steve) + Correr, Pular, Esquivar */}
              <div className={`flex flex-col items-end ${hasFlight ? 'gap-1.5' : 'gap-2'}`}>
                {hasFlight && (
                  <button
                    type="button"
                    disabled={!flightReady}
                    onPointerDown={(e) => {
                      e.stopPropagation();
                      e.preventDefault();
                      if (flightReady) onFlight();
                    }}
                    className={`relative overflow-hidden touch-none min-w-[84px] sm:min-w-[96px] h-11 sm:h-12 px-3 flex flex-col items-center justify-center gap-0.5 whitespace-nowrap shrink-0 border-2 select-none focus-visible:outline-2 focus-visible:outline-white ${
                      flightActive
                        ? 'bg-[#1a6885] border-[#a8f7ff] text-white shadow-[0_0_12px_rgba(78,243,255,0.6),inset_2px_2px_0_rgba(255,255,255,0.35)] cursor-default'
                        : flightReady
                        ? 'bg-[#364d5c] hover:bg-[#415f72] border-[#b4e4ff] text-white shadow-[inset_2px_2px_0_rgba(255,255,255,0.28),inset_-2px_-2px_0_rgba(0,0,0,0.4),0_3px_0_#152129] cursor-pointer active:translate-y-0.5'
                        : 'bg-[#1c2226]/90 border-[#2b343b] text-white/50 cursor-not-allowed'
                    }`}
                    title={
                      flightActive
                        ? `Voando com jetpack (${hud.flightActiveTimer.toFixed(1)}s)`
                        : flightOnCooldown
                        ? `Jetpack recarregando (${Math.ceil(hud.flightCooldown)}s de ${hud.flightMaxCooldown}s)`
                        : 'Voar por 10s com Jetpack de Bloco de Ferro (Tecla T)'
                    }
                  >
                    <VoxelJetpackIcon size={18} active={flightActive} />
                    <span className="font-display text-[10px] sm:text-[11px] leading-none tabular-nums">
                      {flightActive
                        ? `Voando ${hud.flightActiveTimer.toFixed(1)}s`
                        : flightOnCooldown
                        ? `Voo ${Math.ceil(hud.flightCooldown)}s`
                        : 'Voar (T)'}
                    </span>
                    {(flightActive || flightOnCooldown) && (
                      <div className="absolute inset-x-0 bottom-0 h-1 bg-black/50">
                        <div
                          className={`h-full transition-[width] duration-100 ${
                            flightActive ? 'bg-[#8efaff]' : 'bg-[#5c8fa6]'
                          }`}
                          style={{ width: `${flightProgressPct}%` }}
                        />
                      </div>
                    )}
                  </button>
                )}

                <button
                  type="button"
                  onPointerDown={(e) => {
                    e.stopPropagation();
                    e.preventDefault();
                    if (sprintPressRef.current !== null) return;
                    e.currentTarget.setPointerCapture(e.pointerId);
                    const turningOn = !hud.sprinting;
                    sprintPressRef.current = {
                      pointerId: e.pointerId,
                      startedAt: performance.now(),
                      turnedOnByPress: turningOn,
                    };
                    onSetSprint(turningOn);
                  }}
                  onPointerUp={(e) => {
                    e.stopPropagation();
                    if (e.currentTarget.hasPointerCapture(e.pointerId)) {
                      e.currentTarget.releasePointerCapture(e.pointerId);
                    }
                    const press = sprintPressRef.current;
                    if (!press || press.pointerId !== e.pointerId) return;
                    sprintPressRef.current = null;
                    if (press.turnedOnByPress && performance.now() - press.startedAt >= 260) {
                      onSetSprint(false);
                    }
                  }}
                  onPointerCancel={(e) => {
                    e.stopPropagation();
                    const press = sprintPressRef.current;
                    if (!press || press.pointerId !== e.pointerId) return;
                    sprintPressRef.current = null;
                    if (press.turnedOnByPress && performance.now() - press.startedAt >= 260) {
                      onSetSprint(false);
                    }
                  }}
                  onLostPointerCapture={(e) => {
                    const press = sprintPressRef.current;
                    if (!press || press.pointerId !== e.pointerId) return;
                    sprintPressRef.current = null;
                    if (press.turnedOnByPress && performance.now() - press.startedAt >= 260) {
                      onSetSprint(false);
                    }
                  }}
                  onClick={(e) => {
                    if (e.detail === 0) {
                      onToggleSprint();
                    }
                  }}
                  aria-pressed={hud.sprinting}
                  className={`touch-none min-w-[84px] sm:min-w-[96px] ${
                    hasFlight ? 'h-10 sm:h-11' : 'h-11 sm:h-12'
                  } px-3 flex flex-col items-center justify-center gap-0.5 cursor-pointer whitespace-nowrap shrink-0 border-2 select-none transition-transform duration-100 active:translate-y-0.5 focus-visible:outline-2 focus-visible:outline-white ${
                    hud.sprinting
                      ? 'bg-[#c98b1e] border-[#ffeb99] text-white shadow-[inset_2px_2px_0_rgba(255,255,255,0.35),0_3px_0_#4a3006]'
                      : hud.stamina < 4
                      ? 'bg-[#22292a]/80 border-[#0f1314] text-white/45'
                      : 'voxel-btn-stone text-white/95'
                  } ${tutAction === 'sprint' ? 'ring-2 ring-[#ffe082]' : ''}`}
                  title="Correr: toque para alternar ou segure (C ou Ctrl)"
                >
                  <Footprints className="w-4 h-4 shrink-0" />
                  <span className="font-display text-[10px] sm:text-[11px] leading-none">
                    {hud.sprinting ? 'Correndo' : 'Correr'}
                  </span>
                </button>

                <button
                  type="button"
                  onPointerDown={(e) => {
                    e.stopPropagation();
                    e.preventDefault();
                    onJump();
                  }}
                  className={`touch-none voxel-btn-stone min-w-[84px] sm:min-w-[96px] ${
                    hasFlight ? 'h-10 sm:h-11' : 'h-11 sm:h-12'
                  } px-3 flex flex-col items-center justify-center gap-0.5 text-white cursor-pointer whitespace-nowrap shrink-0 select-none active:translate-y-0.5 focus-visible:outline-2 focus-visible:outline-white ${
                    tutAction === 'jump' ? 'ring-2 ring-[#ffe082]' : ''
                  }`}
                  title="Pular (Espaço)"
                >
                  <ArrowUp className="w-4 h-4 shrink-0" />
                  <span className="font-display text-[10px] sm:text-[11px] leading-none">
                    Pular
                  </span>
                </button>

                <button
                  type="button"
                  onPointerDown={(e) => {
                    e.stopPropagation();
                    e.preventDefault();
                    onDodge();
                  }}
                  disabled={!canDodge && !hud.isDodging}
                  className={`touch-none min-w-[84px] sm:min-w-[96px] ${
                    hasFlight ? 'h-11 sm:h-12' : 'h-13 sm:h-14'
                  } px-3 flex flex-col items-center justify-center gap-1 cursor-pointer whitespace-nowrap shrink-0 border-2 select-none transition-transform duration-100 active:translate-y-0.5 focus-visible:outline-2 focus-visible:outline-white ${
                    hud.isDodging
                      ? 'bg-[#219eb0] border-[#b4fcff] text-white shadow-[inset_2px_2px_0_rgba(255,255,255,0.4)]'
                      : canDodge
                      ? 'bg-[#255b66] hover:bg-[#2c6f7c] border-[#0f2429] text-white shadow-[inset_2px_2px_0_rgba(255,255,255,0.22),inset_-2px_-2px_0_rgba(0,0,0,0.4),0_3px_0_#0f2429]'
                      : 'bg-[#22292a]/80 border-[#0f1314] text-white/40 cursor-not-allowed'
                  } ${tutAction === 'dodge' ? 'ring-2 ring-[#ffe082]' : ''}`}
                  title="Esquivar com invulnerabilidade (Shift)"
                >
                  <Wind className="w-4 h-4 shrink-0" />
                  <span className="font-display text-[10px] sm:text-[11px] leading-none">
                    Esquivar
                  </span>
                </button>
              </div>

              {/* Right combat column: Optional Diamond Core button (Super Steve) + Blaster + Sword Atacar */}
              <div className={`flex flex-col items-end ${hasCore ? 'gap-1.5' : 'gap-2'}`}>
                {hasCore && (
                  <button
                    type="button"
                    disabled={!coreReady}
                    onPointerDown={(e) => {
                      e.stopPropagation();
                      e.preventDefault();
                      if (coreReady) onCoreAttack();
                    }}
                    className={`relative overflow-hidden touch-none w-24 h-14 sm:w-28 sm:h-15 flex flex-col items-center justify-center gap-0.5 whitespace-nowrap shrink-0 border-2 select-none focus-visible:outline-2 focus-visible:outline-white ${
                      coreActive
                        ? 'bg-[#0e7c8f] border-[#b6fcff] text-white shadow-[0_0_14px_rgba(78,243,255,0.65),inset_2px_2px_0_rgba(255,255,255,0.4)] cursor-default'
                        : coreReady
                        ? 'bg-[#125d70] hover:bg-[#16748c] border-[#4ef3ff] text-white shadow-[inset_2px_2px_0_rgba(198,252,255,0.36),inset_-2px_-2px_0_rgba(0,0,0,0.42),0_3px_0_#082933] cursor-pointer active:translate-y-0.5'
                        : 'bg-[#172126]/90 border-[#283942] text-white/55 cursor-not-allowed'
                    }`}
                    title={
                      coreActive
                        ? `Núcleo ativo (${hud.coreAttackActiveTimer.toFixed(1)}s)`
                        : coreOnCooldown
                        ? `Núcleo recarregando (${Math.ceil(hud.coreAttackCooldown)}s de 30s)`
                        : `Núcleo de Diamante · 5s de raio (${hud.coreDamage} dano/tick · Cooldown 30s · Tecla G)`
                    }
                  >
                    <VoxelCoreIcon size={24} active={coreActive} />
                    <span className="font-display text-[10px] sm:text-[11px] leading-none text-voxel-shadow-sm tabular-nums">
                      {coreActive
                        ? `Ativo ${hud.coreAttackActiveTimer.toFixed(1)}s`
                        : coreOnCooldown
                        ? `Núcleo ${Math.ceil(hud.coreAttackCooldown)}s`
                        : 'Núcleo (G)'}
                    </span>
                    {(coreActive || coreOnCooldown) && (
                      <div className="absolute inset-x-0 bottom-0 h-1 bg-black/50">
                        <div
                          className={`h-full transition-[width] duration-100 ${
                            coreActive ? 'bg-[#8efaff]' : 'bg-[#3895a8]'
                          }`}
                          style={{ width: `${coreProgressPct}%` }}
                        />
                      </div>
                    )}
                  </button>
                )}

                {hud.canToggleBlasterMode && (
                  <button
                    type="button"
                    onPointerDown={(e) => {
                      e.stopPropagation();
                      e.preventDefault();
                      onToggleBlasterMode();
                    }}
                    className={`touch-none w-24 sm:w-28 h-11 px-2 flex flex-col items-center justify-center leading-none cursor-pointer whitespace-nowrap shrink-0 border-2 select-none transition-transform duration-100 active:translate-y-0.5 focus-visible:outline-2 focus-visible:outline-white ${
                      hud.blasterMode === 'laser'
                        ? 'bg-[#0e6b7c] hover:bg-[#138296] border-[#96faff] text-white shadow-[0_0_12px_rgba(78,243,255,0.45),inset_2px_2px_0_rgba(220,253,255,0.32),0_3px_0_#083138]'
                        : 'bg-[#1a343b] hover:bg-[#22454f] border-[#4ef3ff] text-white shadow-[inset_2px_2px_0_rgba(195,253,255,0.22),0_3px_0_#0c1a1f]'
                    }`}
                    title="Alternar ataque do Blaster: Tiros ou Laser contínuo (Tecla Q)"
                  >
                    <span className="font-display text-[9px] uppercase tracking-wider text-[#ffe082]">
                      Modo (Q)
                    </span>
                    <span className="font-display text-[11px] text-white mt-0.5">
                      {hud.blasterMode === 'laser' ? 'Laser' : 'Tiros'}
                    </span>
                  </button>
                )}

                <button
                  type="button"
                  onPointerDown={(e) => {
                    e.stopPropagation();
                    e.preventDefault();
                    e.currentTarget.setPointerCapture(e.pointerId);
                    onBlaster();
                    onAnalogInput({ blasting: true });
                  }}
                  onPointerUp={(e) => {
                    e.stopPropagation();
                    if (e.currentTarget.hasPointerCapture(e.pointerId)) {
                      e.currentTarget.releasePointerCapture(e.pointerId);
                    }
                    onAnalogInput({ blasting: false });
                  }}
                  onPointerCancel={(e) => {
                    e.stopPropagation();
                    onAnalogInput({ blasting: false });
                  }}
                  onLostPointerCapture={() => {
                    onAnalogInput({ blasting: false });
                  }}
                  className={`touch-none w-24 sm:w-28 flex flex-col items-center justify-center gap-1 text-white cursor-pointer whitespace-nowrap shrink-0 border-2 active:translate-y-0.5 focus-visible:outline-2 focus-visible:outline-white ${
                    isEndermanCannon
                      ? 'bg-[#4f341b] hover:bg-[#664322] border-[#ff9b38] shadow-[inset_2px_2px_0_rgba(255,224,160,0.34),inset_-2px_-2px_0_rgba(0,0,0,0.42),0_4px_0_#2b1a0c]'
                      : 'bg-[#146575] hover:bg-[#197b8e] border-[#4ef3ff] shadow-[inset_2px_2px_0_rgba(195,253,255,0.34),inset_-2px_-2px_0_rgba(0,0,0,0.42),0_4px_0_#092d34]'
                  } ${hasCore ? 'h-14 sm:h-16' : 'h-18 sm:h-20'}`}
                  title={
                    isEndermanCannon
                      ? `Usar Canhão (${hud.playerDamage} dano · Tecla F)`
                      : hud.canToggleBlasterMode && hud.blasterMode === 'laser'
                      ? `Disparar Laser do Blaster (${Math.max(1, Math.round(hud.playerDamage * 0.72))} dano/tick · Segure F)`
                      : `Usar Blaster (${hud.playerDamage} dano · Tecla F)`
                  }
                >
                  {isEndermanCannon ? (
                    <VoxelEndermanCannonIcon
                      size={hasCore ? 26 : 30}
                      enchanted={hasSwordEnchant}
                      fire={hasFire}
                    />
                  ) : (
                    <VoxelBlasterIcon size={hasCore ? 26 : 30} enchanted={hasSwordEnchant} fire={hasFire} />
                  )}
                  <span className="font-display text-xs sm:text-[13px] leading-none text-voxel-shadow-sm">
                    {isEndermanCannon
                      ? 'Canhão'
                      : hud.canToggleBlasterMode && hud.blasterMode === 'laser'
                      ? 'Laser'
                      : 'Blaster'}
                  </span>
                </button>

                <button
                  type="button"
                  onPointerDown={(e) => {
                    e.stopPropagation();
                    e.preventDefault();
                    e.currentTarget.setPointerCapture(e.pointerId);
                    onAttack();
                    onAnalogInput({ attacking: true });
                  }}
                  onPointerUp={(e) => {
                    e.stopPropagation();
                    if (e.currentTarget.hasPointerCapture(e.pointerId)) {
                      e.currentTarget.releasePointerCapture(e.pointerId);
                    }
                    onAnalogInput({ attacking: false });
                  }}
                  onPointerCancel={(e) => {
                    e.stopPropagation();
                    onAnalogInput({ attacking: false });
                  }}
                  onLostPointerCapture={() => {
                    onAnalogInput({ attacking: false });
                  }}
                  className={`voxel-btn w-24 sm:w-28 flex flex-col items-center justify-center gap-1 text-white cursor-pointer whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-white ${
                    hasCore ? 'h-14 sm:h-16' : 'h-18 sm:h-20'
                  } ${tutAction === 'attack' ? 'ring-2 ring-[#ffe082]' : ''}`}
                  title={`Atacar com ${hud.activeSwordLabel} (${hud.swordDamage} dano · Clique ou J)`}
                >
                  <VoxelSwordIcon
                    size={hasCore ? 26 : 30}
                    enchanted={hasSwordEnchant}
                    fire={hasFire}
                    swordId={hud.activeSwordId}
                  />
                  <span className="font-display text-xs sm:text-[13px] leading-none text-voxel-shadow-sm">
                    Atacar
                  </span>
                </button>
              </div>
            </div>
          ) : (
            <>
              {/* Diamond Core Button Row (for non-blaster core users like Core Steve 1.0) */}
              {hasCore && (
                <button
                  type="button"
                  disabled={!coreReady}
                  onPointerDown={(e) => {
                    e.stopPropagation();
                    e.preventDefault();
                    if (coreReady) onCoreAttack();
                  }}
                  className={`relative overflow-hidden touch-none w-28 sm:w-32 h-12 sm:h-13 px-3 flex items-center justify-center gap-2 whitespace-nowrap shrink-0 border-2 select-none focus-visible:outline-2 focus-visible:outline-white ${
                    coreActive
                      ? 'bg-[#0e7c8f] border-[#b6fcff] text-white shadow-[0_0_14px_rgba(78,243,255,0.65),inset_2px_2px_0_rgba(255,255,255,0.4)] cursor-default'
                      : coreReady
                      ? 'bg-[#125d70] hover:bg-[#16748c] border-[#4ef3ff] text-white shadow-[inset_2px_2px_0_rgba(198,252,255,0.36),inset_-2px_-2px_0_rgba(0,0,0,0.42),0_3px_0_#082933] cursor-pointer active:translate-y-0.5'
                      : 'bg-[#172126]/90 border-[#283942] text-white/55 cursor-not-allowed'
                  }`}
                  title={
                    coreActive
                      ? `Núcleo ativo (${hud.coreAttackActiveTimer.toFixed(1)}s)`
                      : coreOnCooldown
                      ? `Núcleo recarregando (${Math.ceil(hud.coreAttackCooldown)}s de 30s)`
                      : `Núcleo de Diamante · 5s de raio (${hud.coreDamage} dano/tick · Cooldown 30s · Tecla G)`
                  }
                >
                  <VoxelCoreIcon size={22} active={coreActive} />
                  <span className="font-display text-[11px] sm:text-xs leading-none text-voxel-shadow-sm tabular-nums">
                    {coreActive
                      ? `Ativo ${hud.coreAttackActiveTimer.toFixed(1)}s`
                      : coreOnCooldown
                      ? `Núcleo ${Math.ceil(hud.coreAttackCooldown)}s`
                      : 'Núcleo (G)'}
                  </span>
                  {(coreActive || coreOnCooldown) && (
                    <div className="absolute inset-x-0 bottom-0 h-1 bg-black/50">
                      <div
                        className={`h-full transition-[width] duration-100 ${
                          coreActive ? 'bg-[#8efaff]' : 'bg-[#3895a8]'
                        }`}
                        style={{ width: `${coreProgressPct}%` }}
                      />
                    </div>
                  )}
                </button>
              )}

              {/* Commander Steve Summon Row (only rendered for Commander Steve) */}
              {hasSummons && (
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onPointerDown={(e) => {
                      e.stopPropagation();
                      e.preventDefault();
                      onCycleSummonKind();
                    }}
                    className="touch-none min-w-[84px] sm:min-w-[96px] h-12 sm:h-13 px-2.5 flex flex-col items-center justify-center gap-0.5 cursor-pointer whitespace-nowrap shrink-0 border-2 select-none bg-[#26311d] hover:bg-[#314025] border-[#829b59] text-[#eef8d6] shadow-[inset_2px_2px_0_rgba(255,255,255,0.2),0_3px_0_#13190e] transition-transform duration-100 active:translate-y-0.5 focus-visible:outline-2 focus-visible:outline-white"
                    title="Alternar tipo de Steve invocado: Rotação, Steve, Large, Ninja ou Bow (Q)"
                  >
                    <span className="font-display text-[9px] uppercase tracking-wider text-[#f2c94c] leading-none">
                      Tropa (Q)
                    </span>
                    <span className="font-display text-[11px] leading-none text-white">
                      {summonChoiceLabels[hud.selectedSummonKind]}
                    </span>
                  </button>

                  <button
                    type="button"
                    onPointerDown={(e) => {
                      e.stopPropagation();
                      e.preventDefault();
                      onSummonAlly();
                    }}
                    disabled={!summonReady}
                    className={`touch-none relative overflow-hidden min-w-[104px] sm:min-w-[116px] h-12 sm:h-13 px-3 flex items-center justify-center gap-2 border-2 select-none transition-transform duration-100 focus-visible:outline-2 focus-visible:outline-white ${
                      summonReady
                        ? 'bg-[#3c5426] hover:bg-[#49662e] border-[#f2c94c] text-white cursor-pointer active:translate-y-0.5 shadow-[inset_2px_2px_0_rgba(255,255,255,0.28),0_3px_0_#1a2610]'
                        : 'bg-[#1c2317]/90 border-[#3d4a31] text-white/60 cursor-not-allowed'
                    }`}
                    title={
                      summonAtCap
                        ? `Limite máximo de ${hud.maxSummons} invocações atingido`
                        : `Invocar ${summonChoiceLabels[hud.selectedSummonKind]} (${hud.summonCount}/${hud.maxSummons} · Tecla G)`
                    }
                  >
                    {summonOnCooldown && !summonAtCap && (
                      <div
                        className="absolute inset-y-0 left-0 bg-[#7fb846]/30 transition-[width] duration-75"
                        style={{ width: `${summonProgressPct}%` }}
                      />
                    )}
                    <VoxelSummonIcon size={22} active={summonReady} />
                    <div className="relative z-10 flex flex-col items-start leading-none">
                      <span className="font-display text-[11px] sm:text-xs text-voxel-shadow-sm">
                        {summonAtCap ? 'Máx.' : 'Invocar'}
                      </span>
                      <span className="font-display text-[10px] text-[#f2c94c] tabular-nums mt-0.5">
                        {hud.summonCount}/{hud.maxSummons} (G)
                      </span>
                    </div>
                  </button>
                </div>
              )}

              {/* Oioioi Burn / Crimson Transform Mode Toggle */}
              {hasTransform && (
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onPointerDown={(e) => {
                      e.stopPropagation();
                      e.preventDefault();
                      onToggleOioioiMode();
                    }}
                    className={`touch-none min-w-[144px] sm:min-w-[168px] h-12 sm:h-13 px-3 flex items-center justify-center gap-2 cursor-pointer whitespace-nowrap shrink-0 border-2 select-none transition-transform duration-100 active:translate-y-0.5 focus-visible:outline-2 focus-visible:outline-white ${
                      isTransformMode
                        ? 'bg-[#5c1414] hover:bg-[#731919] border-[#ff5247] text-white shadow-[0_0_12px_rgba(230,25,25,0.45),inset_2px_2px_0_rgba(255,180,175,0.28),0_3px_0_#2b0707]'
                        : 'bg-[#52290f] hover:bg-[#663414] border-[#ff8b38] text-white shadow-[0_0_10px_rgba(255,119,41,0.4),inset_2px_2px_0_rgba(255,220,168,0.28),0_3px_0_#291205]'
                    }`}
                    title="Alternar poder do Oioioi: Queimar zumbis ou Transformar em seres vermelhos aliados (Tecla Q)"
                  >
                    <VoxelOioioiIcon size={22} mode={hud.oioioiMode} />
                    <div className="flex flex-col items-start leading-none">
                      <span className="font-display text-[9px] uppercase tracking-wider text-[#ffe082]">
                        Modo (Q)
                      </span>
                      <span className="font-display text-[11px] sm:text-xs text-white tabular-nums mt-0.5">
                        {isTransformMode
                          ? `Vermelho ${hud.convertedAllyCount}/${hud.maxConvertedAllies}`
                          : 'Queimar'}
                      </span>
                    </div>
                  </button>
                </div>
              )}

              {/* Upper row: Correr + Pular */}
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onPointerDown={(e) => {
                    e.stopPropagation();
                    e.preventDefault();
                    if (sprintPressRef.current !== null) return;
                    e.currentTarget.setPointerCapture(e.pointerId);
                    const turningOn = !hud.sprinting;
                    sprintPressRef.current = {
                      pointerId: e.pointerId,
                      startedAt: performance.now(),
                      turnedOnByPress: turningOn,
                    };
                    onSetSprint(turningOn);
                  }}
                  onPointerUp={(e) => {
                    e.stopPropagation();
                    if (e.currentTarget.hasPointerCapture(e.pointerId)) {
                      e.currentTarget.releasePointerCapture(e.pointerId);
                    }
                    const press = sprintPressRef.current;
                    if (!press || press.pointerId !== e.pointerId) return;
                    sprintPressRef.current = null;
                    // Hold-to-sprint: if held >= 260ms after activating, release stops sprinting.
                    // Quick tap (< 260ms): keeps sprint toggled on/off.
                    if (press.turnedOnByPress && performance.now() - press.startedAt >= 260) {
                      onSetSprint(false);
                    }
                  }}
                  onPointerCancel={(e) => {
                    e.stopPropagation();
                    const press = sprintPressRef.current;
                    if (!press || press.pointerId !== e.pointerId) return;
                    sprintPressRef.current = null;
                    if (press.turnedOnByPress && performance.now() - press.startedAt >= 260) {
                      onSetSprint(false);
                    }
                  }}
                  onLostPointerCapture={(e) => {
                    const press = sprintPressRef.current;
                    if (!press || press.pointerId !== e.pointerId) return;
                    sprintPressRef.current = null;
                    if (press.turnedOnByPress && performance.now() - press.startedAt >= 260) {
                      onSetSprint(false);
                    }
                  }}
                  onClick={(e) => {
                    // Keyboard activation only (Enter/Space) — pointer clicks handled onPointerDown
                    if (e.detail === 0) {
                      onToggleSprint();
                    }
                  }}
                  aria-pressed={hud.sprinting}
                  className={`touch-none min-w-[84px] sm:min-w-[96px] h-12 sm:h-13 px-3 flex flex-col items-center justify-center gap-0.5 cursor-pointer whitespace-nowrap shrink-0 border-2 select-none transition-transform duration-100 active:translate-y-0.5 focus-visible:outline-2 focus-visible:outline-white ${
                    hud.sprinting
                      ? 'bg-[#c98b1e] border-[#ffeb99] text-white shadow-[inset_2px_2px_0_rgba(255,255,255,0.35),0_3px_0_#4a3006]'
                      : hud.stamina < 4
                      ? 'bg-[#22292a]/80 border-[#0f1314] text-white/45'
                      : 'voxel-btn-stone text-white/95'
                  } ${tutAction === 'sprint' ? 'ring-2 ring-[#ffe082]' : ''}`}
                  title="Correr: toque para alternar ou segure (C ou Ctrl)"
                >
                  <Footprints className="w-4 h-4 shrink-0" />
                  <span className="font-display text-[10px] sm:text-[11px] leading-none">
                    {hud.sprinting ? 'Correndo' : 'Correr'}
                  </span>
                </button>

                <button
                  type="button"
                  onPointerDown={(e) => {
                    e.stopPropagation();
                    e.preventDefault();
                    onJump();
                  }}
                  className={`touch-none voxel-btn-stone min-w-[78px] sm:min-w-[92px] h-12 sm:h-13 px-3 flex flex-col items-center justify-center gap-0.5 text-white cursor-pointer whitespace-nowrap shrink-0 select-none active:translate-y-0.5 focus-visible:outline-2 focus-visible:outline-white ${
                    tutAction === 'jump' ? 'ring-2 ring-[#ffe082]' : ''
                  }`}
                  title="Pular (Espaço)"
                >
                  <ArrowUp className="w-4 h-4 shrink-0" />
                  <span className="font-display text-[10px] sm:text-[11px] leading-none">
                    Pular
                  </span>
                </button>
              </div>

              {/* Lower row: Esquivar + Atacar (Hero primary button with active weapon) */}
              <div className="flex items-end gap-2.5">
                <button
                  type="button"
                  onPointerDown={(e) => {
                    e.stopPropagation();
                    e.preventDefault();
                    onDodge();
                  }}
                  disabled={!canDodge && !hud.isDodging}
                  className={`touch-none min-w-[88px] sm:min-w-[100px] h-14 sm:h-15 px-3 flex flex-col items-center justify-center gap-1 cursor-pointer whitespace-nowrap shrink-0 border-2 select-none transition-transform duration-100 active:translate-y-0.5 focus-visible:outline-2 focus-visible:outline-white ${
                    hud.isDodging
                      ? 'bg-[#219eb0] border-[#b4fcff] text-white shadow-[inset_2px_2px_0_rgba(255,255,255,0.4)]'
                      : canDodge
                      ? 'bg-[#255b66] hover:bg-[#2c6f7c] border-[#0f2429] text-white shadow-[inset_2px_2px_0_rgba(255,255,255,0.22),inset_-2px_-2px_0_rgba(0,0,0,0.4),0_3px_0_#0f2429]'
                      : 'bg-[#22292a]/80 border-[#0f1314] text-white/40 cursor-not-allowed'
                  } ${tutAction === 'dodge' ? 'ring-2 ring-[#ffe082]' : ''}`}
                  title="Esquivar com invulnerabilidade (Shift)"
                >
                  <Wind className="w-4 h-4 shrink-0" />
                  <span className="font-display text-[10px] sm:text-[11px] leading-none">
                    Esquivar
                  </span>
                </button>

                <button
                  type="button"
                  onPointerDown={(e) => {
                    e.stopPropagation();
                    e.preventDefault();
                    e.currentTarget.setPointerCapture(e.pointerId);
                    onAttack();
                    onAnalogInput({ attacking: true });
                  }}
                  onPointerUp={(e) => {
                    e.stopPropagation();
                    if (e.currentTarget.hasPointerCapture(e.pointerId)) {
                      e.currentTarget.releasePointerCapture(e.pointerId);
                    }
                    onAnalogInput({ attacking: false });
                  }}
                  onPointerCancel={(e) => {
                    e.stopPropagation();
                    onAnalogInput({ attacking: false });
                  }}
                  className={`voxel-btn w-24 h-20 sm:w-28 sm:h-22 flex flex-col items-center justify-center gap-1 text-white cursor-pointer whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-white ${
                    tutAction === 'attack' ? 'ring-2 ring-[#ffe082]' : ''
                  }`}
                  title={
                    hasTransform
                      ? isTransformMode
                        ? `Transformar zumbis em seres vermelhos aliados (Clique ou J)`
                        : `Queimar zumbis com chamas (${hud.playerDamage} dano · Clique ou J)`
                      : isCannon
                      ? `Disparar canhão (${hud.playerDamage} dano + explosão · Clique ou J)`
                      : isBow
                      ? `Atirar flecha (${hud.playerDamage} dano · Clique ou J)`
                      : isFists
                      ? `Golpear com as mãos (${hud.playerDamage} dano · Clique ou J)`
                      : `Atacar com ${hud.activeSwordLabel} (${hud.playerDamage} dano · Clique ou J)`
                  }
                >
                  {hasTransform ? (
                    <VoxelOioioiIcon size={34} mode={hud.oioioiMode} />
                  ) : isCannon ? (
                    <VoxelTankCannonIcon size={34} enchanted={hasSwordEnchant} fire={hasFire} />
                  ) : isBow ? (
                    <VoxelBowIcon size={34} enchanted={hasSwordEnchant} fire={hasFire} />
                  ) : isFists ? (
                    <VoxelFistIcon size={34} enchanted={hasSwordEnchant} fire={hasFire} />
                  ) : hud.dualWield ? (
                    <VoxelDualSwordIcon
                      size={34}
                      enchanted={hasSwordEnchant}
                      fire={hasFire}
                      swordId={hud.activeSwordId}
                    />
                  ) : (
                    <VoxelSwordIcon
                      size={34}
                      enchanted={hasSwordEnchant}
                      fire={hasFire}
                      swordId={hud.activeSwordId}
                    />
                  )}
                  <span className="font-display text-xs sm:text-[13px] leading-none text-voxel-shadow-sm">
                    {hasTransform
                      ? isTransformMode
                        ? 'Transformar'
                        : 'Queimar'
                      : isCannon
                      ? 'Disparar'
                      : isBow
                      ? 'Atirar'
                      : 'Atacar'}
                  </span>
                </button>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
