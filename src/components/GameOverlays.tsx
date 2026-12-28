import React from 'react';
import {
  ArrowLeft,
  Award,
  Ban,
  BookOpen,
  CheckCircle2,
  Eye,
  Gift,
  HelpCircle,
  LayoutGrid,
  Lock,
  LogIn,
  LogOut,
  Play,
  RotateCcw,
  Shield,
  Skull,
  Store,
  Swords,
  Trophy,
  Users,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { User } from 'firebase/auth';
import { CharacterId, getCharacterMeta } from '../firebase/catalog';
import { UserAccount } from '../firebase/userService';
import { EnchantmentId, GameMode, HudSnapshot } from '../game/types';
import type { PointsSyncState } from '../App';
import type { MpScoreboardEntry } from '../multiplayer/protocol';

interface GameOverlaysProps {
  hud: HudSnapshot;
  user: User | null;
  account: UserAccount | null;
  authLoading: boolean;
  authError: string | null;
  pendingPoints: number;
  pointsSyncState: PointsSyncState;
  pointsSyncError: string | null;
  onRetrySync: () => void;
  onOpenModes: () => void;
  onOpenShop: () => void;
  onOpenCredits: () => void;
  onOpenMultiplayer: () => void;
  onReturnToTitle: () => void;
  onStartMode: (mode: GameMode) => void;
  onRestart: () => void;
  onResume: () => void;
  onSelectEnchant: (id: EnchantmentId) => void;
  onToggleMute: () => void;
  onSignIn: () => void;
  onSignOut: () => void;
  onRetryProfile?: () => void;
  onSelectCharacter: (characterId: CharacterId) => void;
  mpScoreboard?: MpScoreboardEntry[];
  mpIsHost?: boolean;
  onMpRestart?: () => void;
  onMpReturnLobby?: () => void;
  onMpLeave?: () => void;
}

export function GameOverlays({
  hud,
  user,
  account,
  authLoading,
  authError,
  pendingPoints,
  pointsSyncState,
  pointsSyncError,
  onRetrySync,
  onOpenModes,
  onOpenShop,
  onOpenCredits,
  onOpenMultiplayer,
  onReturnToTitle,
  onStartMode,
  onRestart,
  onResume,
  onSelectEnchant,
  onToggleMute,
  onSignIn,
  onSignOut,
  onRetryProfile,
  onSelectCharacter,
  mpScoreboard = [],
  mpIsHost = false,
  onMpRestart,
  onMpReturnLobby,
  onMpLeave,
}: GameOverlaysProps) {
  if (hud.webglLost) {
    return (
      <div className="fixed inset-0 z-30 flex flex-col items-center justify-center bg-[#182018] p-6 text-center">
        <h2 className="font-display text-2xl text-white mb-2">Contexto 3D interrompido</h2>
        <p className="text-sm text-white/75 max-w-md mb-6">
          O renderizador WebGL foi suspenso pelo navegador. Recarregue a página ou tente reiniciar a partida.
        </p>
        <button
          type="button"
          onClick={() => window.location.reload()}
          className="voxel-btn px-6 py-3 font-display text-sm text-white cursor-pointer"
        >
          Recarregar
        </button>
      </div>
    );
  }

  // REAL-TIME BAN BLOCKER (enforced immediately when banned in Firestore)
  if (account?.banned) {
    return (
      <div
        className="fixed inset-0 z-40 flex items-center justify-center p-6"
        style={{ backgroundColor: 'rgba(18, 10, 10, 0.88)' }}
      >
        <div className="voxel-panel w-full max-w-md p-7 text-center border-[#6e2420]">
          <div className="mx-auto mb-4 w-12 h-12 flex items-center justify-center bg-[#3b1514] border-2 border-[#a8322a] text-[#ff8a80]">
            <Ban className="w-6 h-6" />
          </div>
          <h2 className="font-display text-2xl sm:text-3xl text-[#ff8a80] text-voxel-shadow-sm">
            Conta Banida
          </h2>
          <p className="mt-2.5 text-sm text-white/85 leading-relaxed">
            Seu acesso ao jogo foi suspenso por um desenvolvedor.
          </p>

          <div className="mt-5 p-3.5 bg-[#120b0b] border border-white/12 text-left">
            <div className="text-[11px] text-white/55">Motivo</div>
            <div className="mt-1 text-sm text-white/95 break-words">
              {account.banReason || 'Violação das regras.'}
            </div>
          </div>

          <p className="mt-4 text-[11px] text-white/45 break-all tabular-nums">
            {account.email || user?.email} · UID: {account.uid}
          </p>

          <button
            type="button"
            onClick={onSignOut}
            className="voxel-btn-stone mt-5 w-full flex items-center justify-center gap-2 py-2.5 text-sm font-medium text-white cursor-pointer"
          >
            <LogOut className="w-4 h-4" />
            <span>Sair da conta</span>
          </button>
        </div>
      </div>
    );
  }

  const bestScoreDisplay = Math.max(hud.bestScore, account?.bestScore ?? 0);
  const bestWaveDisplay = Math.max(hud.bestWave, account?.bestWave ?? 1);
  const waveSuffix = hud.waveInfo.maxWaves ? `/${hud.waveInfo.maxWaves}` : '';

  // TITLE SCREEN: Keep center viewport completely open so Steve & voxel village shine.
  if (hud.phase === 'title') {
    const unlockedChars = account?.unlockedCharacters ?? ['steve'];
    const activeChar = account?.activeCharacter ?? 'steve';

    return (
      <div className="fixed inset-0 z-20 overflow-y-auto overscroll-contain touch-pan-y flex flex-col items-center justify-between gap-4 pt-16 pb-8 sm:pt-16 sm:pb-10 px-6 pointer-events-auto">
        <div
          className="fixed inset-x-0 top-0 h-44 pointer-events-none"
          style={{
            background: 'linear-gradient(to bottom, rgba(12, 18, 14, 0.56), transparent)',
          }}
        />
        <div
          className="fixed inset-x-0 bottom-0 h-52 pointer-events-none"
          style={{
            background: 'linear-gradient(to top, rgba(12, 18, 14, 0.72), transparent)',
          }}
        />

        {/* Quiet player account button at top-left */}
        <div className="fixed top-5 left-5 pointer-events-auto z-30 flex flex-col items-start gap-1 max-w-[68vw]">
          {!user ? (
            <>
              <button
                type="button"
                disabled={authLoading}
                onClick={onSignIn}
                className="voxel-btn-stone flex items-center gap-2 px-3 py-2 text-xs font-medium text-white whitespace-nowrap cursor-pointer disabled:opacity-60 focus-visible:outline-2 focus-visible:outline-white"
              >
                <LogIn className="w-3.5 h-3.5 shrink-0" />
                <span>{authLoading ? 'Entrando...' : 'Entrar com Google'}</span>
              </button>
              {pendingPoints > 0 && (
                <span className="text-[11px] text-[#ffe082] text-voxel-shadow-sm tabular-nums">
                  +{pendingPoints.toLocaleString('pt-BR')} pts pendentes para salvar
                </span>
              )}
            </>
          ) : (
            <div className="flex items-center gap-2 text-xs text-white text-voxel-shadow-sm">
              <span className="font-semibold truncate max-w-[140px] sm:max-w-[200px]">
                {account ? account.displayName : 'Carregando...'}
              </span>
              {account && (
                <>
                  <span className="text-white/50" aria-hidden="true">·</span>
                  <span className="text-[#ffe082] font-medium tabular-nums whitespace-nowrap">
                    {account.points.toLocaleString('pt-BR')} pts
                  </span>
                </>
              )}
              <span className="text-white/50" aria-hidden="true">·</span>
              <button
                type="button"
                onClick={onSignOut}
                className="text-white/80 hover:text-white underline underline-offset-2 cursor-pointer whitespace-nowrap"
              >
                Sair
              </button>
            </div>
          )}
          {authError && (
            <p className="text-[11px] text-[#ffb4ab] text-voxel-shadow-sm max-w-xs">
              {authError}
              {user && !account && (
                <>
                  {' '}
                  <button
                    type="button"
                    onClick={onRetryProfile}
                    className="underline text-white cursor-pointer"
                  >
                    Tentar novamente
                  </button>
                </>
              )}
            </p>
          )}
          {user && pointsSyncState === 'error' && pointsSyncError && (
            <p className="text-[11px] text-[#ffb4ab] text-voxel-shadow-sm max-w-xs">
              {pointsSyncError}{' '}
              <button
                type="button"
                onClick={onRetrySync}
                className="underline text-white cursor-pointer"
              >
                Tentar novamente
              </button>
            </p>
          )}
        </div>

        {/* Quiet credits & sound controls at top-right */}
        <div className="fixed top-5 right-5 pointer-events-auto z-30 flex items-center gap-2">
          <button
            type="button"
            onClick={onOpenCredits}
            className="voxel-btn-stone flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-white whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-white"
          >
            <Award className="w-3.5 h-3.5 text-[#ffe082] shrink-0" />
            <span>Créditos</span>
          </button>
          <button
            type="button"
            onClick={onToggleMute}
            className="voxel-btn-stone p-2.5 text-white cursor-pointer shrink-0 focus-visible:outline-2 focus-visible:outline-white"
            aria-label={hud.muted ? 'Ativar som' : 'Silenciar som'}
          >
            {hud.muted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
          </button>
        </div>

        {/* Upper Title Block */}
        <div className="relative z-10 text-center max-w-2xl mt-2 sm:mt-4 shrink-0">
          <p className="text-xs sm:text-sm font-medium text-[#e9f5e1] text-voxel-shadow-sm mb-2">
            Bloco Vivo · Por JZINN · Série de MGM141
          </p>
          <h1
            className="font-display text-4xl sm:text-6xl font-bold text-white text-voxel-shadow tracking-tight leading-none"
            style={{ textWrap: 'balance' }}
          >
            The Zombie
          </h1>
          <p className="mt-3 text-sm sm:text-base text-white/95 text-voxel-shadow-sm max-w-lg mx-auto">
            Defenda a vila com sua espada contra ondas de zumbis cada vez maiores e mais rápidas.
          </p>
          <p className="mt-2 font-display text-xs sm:text-sm tracking-wide text-[#ffe082] text-voxel-shadow-sm">
            A emboscada astral está próxima
          </p>
        </div>

        {/* Lower Primary Action Block */}
        <div className="relative z-10 flex flex-col items-center gap-3 pointer-events-auto max-w-full">
          {account && unlockedChars.length > 1 && (
            <div className="w-full max-w-3xl max-h-24 sm:max-h-28 overflow-y-auto overscroll-contain touch-pan-y px-1 py-0.5 flex flex-wrap items-center justify-center gap-1.5">
              {unlockedChars.map((cid) => {
                const meta = getCharacterMeta(cid);
                const selected = cid === activeChar;
                return (
                  <button
                    key={cid}
                    type="button"
                    onClick={() => onSelectCharacter(cid)}
                    className={`flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium cursor-pointer border-2 whitespace-nowrap transition-colors ${
                      selected
                        ? 'bg-[#3c6e2b] border-[#a5f082] text-white'
                        : 'bg-[#1a1f1c]/90 border-[#0b0d0b] text-white/80 hover:text-white'
                    }`}
                  >
                    <span
                      className="w-2.5 h-2.5 shrink-0 border border-black/60"
                      style={{ backgroundColor: meta.swatch }}
                      aria-hidden="true"
                    />
                    <span>{meta.name}</span>
                  </button>
                );
              })}
            </div>
          )}

          <div className="flex flex-wrap items-center justify-center gap-3">
            <button
              type="button"
              onClick={onOpenModes}
              className="voxel-btn flex items-center gap-2.5 px-8 sm:px-10 py-3.5 font-display text-base sm:text-lg text-white cursor-pointer whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-white"
            >
              <Play className="w-5 h-5 fill-current" />
              <span>Jogar</span>
            </button>

            <button
              type="button"
              onClick={onOpenShop}
              className="voxel-btn-gold flex items-center gap-2 px-6 sm:px-7 py-3.5 font-display text-base sm:text-lg text-white text-voxel-shadow-sm cursor-pointer whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-white"
            >
              <Store className="w-5 h-5 shrink-0" />
              <span>LOJA</span>
            </button>

            <button
              type="button"
              onClick={onOpenMultiplayer}
              className="voxel-btn-stone flex items-center gap-2 px-5 sm:px-6 py-3.5 font-display text-base sm:text-lg text-[#e3f2ff] border-[#5ea2eb]/70 cursor-pointer whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-white"
            >
              <Users className="w-5 h-5 shrink-0 text-[#7ec8ff]" />
              <span>Multiplayer</span>
              <span className="ml-0.5 px-1.5 py-0.5 text-[10px] font-display tracking-wider uppercase bg-[#ffe082]/20 border border-[#ffe082]/60 text-[#ffe082] leading-none">
                BETA
              </span>
            </button>
          </div>

          <div className="flex flex-wrap items-center justify-center gap-x-2.5 gap-y-1 text-xs text-white/90 text-voxel-shadow-sm tabular-nums">
            <span>Analógico ou WASD</span>
            <span aria-hidden="true">·</span>
            <span>Atacar</span>
            <span aria-hidden="true">·</span>
            <span>Correr</span>
            <span aria-hidden="true">·</span>
            <span>Esquivar</span>
            <span aria-hidden="true">·</span>
            <span>Pular</span>
            {bestScoreDisplay > 0 && (
              <>
                <span aria-hidden="true">·</span>
                <span className="text-[#ffe082]">
                  Recorde {bestScoreDisplay} pts (Onda {bestWaveDisplay})
                </span>
              </>
            )}
          </div>
        </div>
      </div>
    );
  }

  // MODE SELECTION SCREEN (after pressing "Jogar")
  if (hud.phase === 'modes') {
    const hasNormalBadge = Boolean(account?.badges.includes('normal_champion'));
    return (
      <div
        className="fixed inset-0 z-20 overflow-y-auto overscroll-contain px-5 sm:px-8 pt-16 pb-10 sm:pt-18 sm:pb-12 flex flex-col items-center justify-start touch-pan-y"
        style={{ backgroundColor: 'rgba(11, 16, 13, 0.56)' }}
      >
        {/* Top bar controls */}
        <div className="fixed top-5 left-5 z-30">
          <button
            type="button"
            onClick={onReturnToTitle}
            className="voxel-btn-stone flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-white cursor-pointer whitespace-nowrap focus-visible:outline-2 focus-visible:outline-white"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Voltar</span>
          </button>
        </div>

        <div className="fixed top-5 right-5 z-30">
          <button
            type="button"
            onClick={onToggleMute}
            className="voxel-btn-stone p-2.5 text-white cursor-pointer focus-visible:outline-2 focus-visible:outline-white"
            aria-label={hud.muted ? 'Ativar som' : 'Silenciar som'}
          >
            {hud.muted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
          </button>
        </div>

        <div className="w-full max-w-4xl my-auto">
          <div className="text-center mb-6 sm:mb-8">
            <p className="text-xs font-medium text-[#b8ff9c] text-voxel-shadow-sm mb-1.5">
              Seleção de Modo
            </p>
            <h2 className="font-display text-3xl sm:text-4xl text-white text-voxel-shadow tracking-tight">
              Escolha como jogar
            </h2>
            <p className="mt-2 text-xs sm:text-sm text-white/85 text-voxel-shadow-sm">
              Treine no tutorial, enfrente os modos Fácil, Normal, Difícil, Crossover 01 ou Evento Natalino.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 sm:gap-5">
            {/* Tutorial Card */}
            <div className="voxel-panel p-5 sm:p-6 flex flex-col justify-between gap-5">
              <div>
                <div className="flex items-center justify-between gap-2 mb-3">
                  <div className="w-10 h-10 bg-[#1e2e33] border-2 border-[#4ea6b8] flex items-center justify-center text-[#7ee8fa]">
                    <BookOpen className="w-5 h-5" />
                  </div>
                  <span className="text-[11px] font-medium text-[#7ee8fa] tabular-nums">
                    5 etapas · sem dano fatal
                  </span>
                </div>

                <h3 className="font-display text-xl text-white text-voxel-shadow-sm">
                  Tutorial
                </h3>
                <p className="mt-2 text-xs sm:text-sm text-white/80 leading-relaxed">
                  Guia prático passo a passo dentro da vila para dominar cada comando antes da batalha.
                </p>

                <ul className="mt-4 space-y-1.5 text-xs text-white/75 border-t border-white/10 pt-3">
                  <li>1. Andar com o analógico ou WASD</li>
                  <li>2. Correr para ganhar velocidade</li>
                  <li>3. Pular e aplicar golpes críticos</li>
                  <li>4. Esquivar com invulnerabilidade</li>
                  <li>5. Atacar zumbis de treino com a espada</li>
                </ul>
              </div>

              <button
                type="button"
                onClick={() => onStartMode('tutorial')}
                className="voxel-btn-stone w-full flex items-center justify-center gap-2 py-3 font-display text-xs sm:text-sm text-white cursor-pointer hover:border-[#7ee8fa] focus-visible:outline-2 focus-visible:outline-white"
              >
                <BookOpen className="w-4 h-4" />
                <span>Iniciar Tutorial</span>
              </button>
            </div>

            {/* Easy Mode Card */}
            <div className="voxel-panel p-5 sm:p-6 flex flex-col justify-between gap-5 border-[#4e8a38]">
              <div>
                <div className="flex items-center justify-between gap-2 mb-3">
                  <div className="w-10 h-10 bg-[#233b1c] border-2 border-[#72c752] flex items-center justify-center text-[#9dff5c]">
                    <Swords className="w-5 h-5" />
                  </div>
                  <span className="text-[11px] font-medium text-[#ffe082] tabular-nums">
                    10 ondas · 1 chefão
                  </span>
                </div>

                <h3 className="font-display text-xl text-white text-voxel-shadow-sm">
                  Modo Fácil
                </h3>
                <p className="mt-2 text-xs sm:text-sm text-white/80 leading-relaxed">
                  Defenda a vila por 10 ondas com dificuldade progressiva e enfrente o chefão final.
                </p>

                <ul className="mt-4 space-y-1.5 text-xs text-white/75 border-t border-white/10 pt-3 tabular-nums">
                  <li>· Ondas 1 a 9: zumbis cada vez mais rápidos</li>
                  <li>· Onda 10: 1 Zumbi Gigante (Chefão Final)</li>
                  <li>· Encantamentos liberados ao subir de nível</li>
                  <li>· Conta pontos e recorde pessoal</li>
                  {bestScoreDisplay > 0 && (
                    <li className="text-[#ffe082]">
                      · Seu recorde: {bestScoreDisplay} pts (Onda {Math.min(10, bestWaveDisplay)}/10)
                    </li>
                  )}
                </ul>
              </div>

              <button
                type="button"
                onClick={() => onStartMode('easy')}
                className="voxel-btn w-full flex items-center justify-center gap-2 py-3 font-display text-xs sm:text-sm text-white cursor-pointer focus-visible:outline-2 focus-visible:outline-white"
              >
                <Play className="w-4 h-4 fill-current" />
                <span>Jogar Fácil</span>
              </button>
            </div>

            {/* Normal Mode Card */}
            <div className="voxel-panel p-5 sm:p-6 flex flex-col justify-between gap-5 border-[#4c7ec2]">
              <div>
                <div className="flex items-center justify-between gap-2 mb-3">
                  <div className="w-10 h-10 bg-[#18263b] border-2 border-[#649ee6] flex items-center justify-center text-[#9ecaff]">
                    <Shield className="w-5 h-5" />
                  </div>
                  <span className="text-[11px] font-medium text-[#9ecaff] tabular-nums">
                    20 ondas · 2 chefões
                  </span>
                </div>

                <h3 className="font-display text-xl text-white text-voxel-shadow-sm">
                  Modo Normal
                </h3>
                <p className="mt-2 text-xs sm:text-sm text-white/80 leading-relaxed">
                  Desafio completo de 20 ondas com esqueletos, lançadores de TNT e dois chefões épicos.
                </p>

                <ul className="mt-4 space-y-1.5 text-xs text-white/75 border-t border-white/10 pt-3 tabular-nums">
                  <li>· Ondas 1 a 19: zumbis, esqueletos e lançadores de TNT</li>
                  <li>· Onda 10: Zumbi Gigante · Onda 20: Enderman</li>
                  <li>· Concede a badge Campeão do Modo Normal</li>
                  <li>· Conta pontos e recorde pessoal</li>
                  {bestScoreDisplay > 0 && (
                    <li className="text-[#ffe082]">
                      · Seu recorde: {bestScoreDisplay} pts (Onda {Math.min(20, bestWaveDisplay)}/20)
                    </li>
                  )}
                </ul>
              </div>

              <button
                type="button"
                onClick={() => onStartMode('normal')}
                className="voxel-btn w-full flex items-center justify-center gap-2 py-3 font-display text-xs sm:text-sm text-white cursor-pointer focus-visible:outline-2 focus-visible:outline-white"
              >
                <Play className="w-4 h-4 fill-current" />
                <span>Jogar Normal</span>
              </button>
            </div>

            {/* Hard Mode Card */}
            <div
              className={`voxel-panel p-5 sm:p-6 flex flex-col justify-between gap-5 ${
                hasNormalBadge ? 'border-[#b84639]' : 'border-[#5c3632] opacity-85'
              }`}
              aria-disabled={!hasNormalBadge}
            >
              <div>
                <div className="flex items-center justify-between gap-2 mb-3">
                  <div className="w-10 h-10 bg-[#361614] border-2 border-[#e05b4d] flex items-center justify-center text-[#ff9f94]">
                    <Skull className="w-5 h-5" />
                  </div>
                  <span className="text-[11px] font-medium text-[#ff9f94] tabular-nums">
                    30 ondas · 3 chefões
                  </span>
                </div>

                <h3 className="font-display text-xl text-white text-voxel-shadow-sm">
                  Modo Difícil
                </h3>
                <p className="mt-2 text-xs sm:text-sm text-white/80 leading-relaxed">
                  Desafio extremo de 30 ondas com hordas implacáveis e 3 chefões, culminando no Esqueleto Gigante.
                </p>

                <ul className="mt-4 space-y-1.5 text-xs text-white/75 border-t border-white/10 pt-3 tabular-nums">
                  <li>· Ondas 1 a 29: zumbis grandes, creepers, blaster zombies e TNT</li>
                  <li>· Onda 10: Zumbi Gigante · Onda 20: Enderman</li>
                  <li>· Onda 30: Esqueleto Gigante (3º Chefão)</li>
                  <li>· Concede a badge Campeão do Modo Difícil (requisito do Upgraded Titan Steve)</li>
                  <li>· Conta pontos e recorde pessoal</li>
                  {!hasNormalBadge && (
                    <li className="text-[#ffb4ab] flex items-center gap-1.5 pt-1">
                      <Lock className="w-3.5 h-3.5 shrink-0" />
                      <span>
                        {user
                          ? 'Requer a badge Campeão do Modo Normal para liberar.'
                          : 'Entre com o Google e conquiste a badge Campeão do Modo Normal.'}
                      </span>
                    </li>
                  )}
                  {bestScoreDisplay > 0 && (
                    <li className="text-[#ffe082]">
                      · Seu recorde: {bestScoreDisplay} pts (Onda {Math.min(30, bestWaveDisplay)}/30)
                    </li>
                  )}
                </ul>
              </div>

              {hasNormalBadge ? (
                <button
                  type="button"
                  onClick={() => onStartMode('hard')}
                  className="voxel-btn w-full flex items-center justify-center gap-2 py-3 font-display text-xs sm:text-sm text-white cursor-pointer focus-visible:outline-2 focus-visible:outline-white"
                >
                  <Play className="w-4 h-4 fill-current" />
                  <span>Jogar Difícil</span>
                </button>
              ) : (
                <button
                  type="button"
                  disabled
                  className="voxel-btn-stone w-full flex items-center justify-center gap-2 py-3 font-display text-xs sm:text-sm text-white/55 cursor-not-allowed opacity-75"
                >
                  <Lock className="w-4 h-4" />
                  <span>Requer Badge do Normal</span>
                </button>
              )}
            </div>

            {/* Crossover 01 Card */}
            <div className="voxel-panel p-5 sm:p-6 flex flex-col justify-between gap-5 border-[#d92626]">
              <div>
                <div className="flex items-center justify-between gap-2 mb-3">
                  <div className="w-10 h-10 bg-[#2e0e0e] border-2 border-[#ff2e2e] flex items-center justify-center text-[#ff7070]">
                    <Eye className="w-5 h-5" />
                  </div>
                  <span className="text-[11px] font-medium text-[#ff7d7d] tabular-nums">
                    1 onda · 1 chefão
                  </span>
                </div>

                <h3 className="font-display text-xl text-white text-voxel-shadow-sm">
                  Crossover 01
                </h3>
                <p className="mt-2 text-xs sm:text-sm text-white/80 leading-relaxed">
                  Duelo único contra o <strong className="text-[#ff9c9c]">Oioioi</strong> (2.000 HP · 100 dano), que invoca zumbis e esqueletos vermelhos.
                </p>

                <ul className="mt-4 space-y-1.5 text-xs text-white/75 border-t border-white/10 pt-3 tabular-nums">
                  <li>· Apenas 1 onda contra o chefão Oioioi</li>
                  <li>· Boss gera zumbis e esqueletos vermelhos</li>
                  <li>· Personagem obrigatório: Steve</li>
                  <li>· Concede a badge Campeão do Crossover 01 (requisito do Oioioi)</li>
                  <li>· Conta pontos e recorde pessoal</li>
                </ul>
              </div>

              <button
                type="button"
                onClick={() => onStartMode('crossover_01')}
                className="voxel-btn w-full flex items-center justify-center gap-2 py-3 font-display text-xs sm:text-sm text-white cursor-pointer focus-visible:outline-2 focus-visible:outline-white"
              >
                <Play className="w-4 h-4 fill-current" />
                <span>Jogar Crossover 01</span>
              </button>
            </div>

            {/* Evento Natalino Card */}
            <div className="voxel-panel p-5 sm:p-6 flex flex-col justify-between gap-5 border-[#c93832]">
              <div>
                <div className="flex items-center justify-between gap-2 mb-3">
                  <div className="w-10 h-10 bg-[#3b1514] border-2 border-[#e3514b] flex items-center justify-center text-[#ffb3ad]">
                    <Gift className="w-5 h-5" />
                  </div>
                  <span className="text-[11px] font-medium text-[#ffb3ad] tabular-nums">
                    10 ondas · 1 chefão
                  </span>
                </div>

                <h3 className="font-display text-xl text-white text-voxel-shadow-sm">
                  Evento Natalino
                </h3>
                <p className="mt-2 text-xs sm:text-sm text-white/80 leading-relaxed">
                  Evento especial de 10 ondas com zumbis e esqueletos natalinos e o Zumbi Gigante Natalino.
                </p>

                <ul className="mt-4 space-y-1.5 text-xs text-white/75 border-t border-white/10 pt-3 tabular-nums">
                  <li>· Ondas 1 a 9: zumbis e esqueletos natalinos</li>
                  <li>· Onda 10: Zumbi Gigante Natalino (Chefão)</li>
                  <li>· Concede a badge Evento Natalino (libera Santa Steve por 400 pts)</li>
                  <li>· Conta pontos e recorde pessoal</li>
                  {bestScoreDisplay > 0 && (
                    <li className="text-[#ffe082]">
                      · Seu recorde: {bestScoreDisplay} pts (Onda {Math.min(10, bestWaveDisplay)}/10)
                    </li>
                  )}
                </ul>
              </div>

              <button
                type="button"
                onClick={() => onStartMode('christmas')}
                className="voxel-btn w-full flex items-center justify-center gap-2 py-3 font-display text-xs sm:text-sm text-white cursor-pointer focus-visible:outline-2 focus-visible:outline-white"
              >
                <Gift className="w-4 h-4" />
                <span>Jogar Evento Natalino</span>
              </button>
            </div>

            {/* Mystery Coming Soon Mode Card */}
            <div
              className="voxel-panel sm:col-span-2 p-5 sm:p-6 flex flex-col justify-between gap-5 border-[#49445c] opacity-85"
              aria-disabled="true"
            >
              <div>
                <div className="flex items-center justify-between gap-2 mb-3">
                  <div className="w-10 h-10 bg-[#191724] border-2 border-[#6e6787] flex items-center justify-center text-[#b7b0cf]">
                    <HelpCircle className="w-5 h-5" />
                  </div>
                  <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 bg-[#1b2c42] border border-[#5ea2eb]/60 text-[10px] font-display tracking-wider text-[#bfe0ff]">
                    <Lock className="w-3 h-3" />
                    EM BREVE
                  </span>
                </div>

                <h3 className="font-display text-xl text-white/90 text-voxel-shadow-sm">
                  ???
                </h3>
                <p className="mt-2 text-xs sm:text-sm text-white/65 leading-relaxed">
                  Um novo modo misterioso está sendo preparado e ainda não está disponível para jogar.
                </p>

                <ul className="mt-4 space-y-1.5 text-xs text-white/55 border-t border-white/10 pt-3">
                  <li>· Detalhes secretos</li>
                  <li>· Indisponível no momento</li>
                </ul>
              </div>

              <button
                type="button"
                disabled
                className="voxel-btn-stone w-full flex items-center justify-center gap-2 py-3 font-display text-xs sm:text-sm text-white/50 cursor-not-allowed opacity-70"
              >
                <Lock className="w-4 h-4" />
                <span>EM BREVE · Indisponível</span>
              </button>
            </div>
          </div>
        </div>
      </div>
    );
  }

  // PAUSE OVERLAY
  if (hud.phase === 'paused') {
    return (
      <div className="fixed inset-0 z-20 flex items-center justify-center bg-black/58 p-6">
        <div className="voxel-panel w-full max-w-sm p-6 text-center">
          <h2 className="font-display text-2xl text-white text-voxel-shadow-sm">
            Jogo Pausado
          </h2>
          <p className="mt-1.5 text-sm text-white/75 tabular-nums">
            {hud.mode === 'tutorial' && hud.tutorialInfo
              ? `Tutorial · Etapa ${hud.tutorialInfo.step}/${hud.tutorialInfo.totalSteps}`
              : `${
                  hud.mode === 'normal'
                    ? 'Modo Normal'
                    : hud.mode === 'hard'
                    ? 'Modo Difícil'
                    : hud.mode === 'crossover_01'
                    ? 'Crossover 01'
                    : hud.mode === 'christmas'
                    ? 'Evento Natalino'
                    : 'Modo Fácil'
                } · Onda ${hud.waveInfo.wave}${waveSuffix} · ${hud.score.toLocaleString('pt-BR')} pts`}
          </p>
          {hud.mode !== 'tutorial' && account && (
            <div className="mt-1 text-xs tabular-nums">
              <p className="text-[#b8ff9c]">
                Saldo da conta: {account.points.toLocaleString('pt-BR')} pts
                {pendingPoints > 0 && pointsSyncState !== 'error'
                  ? ` (+${pendingPoints.toLocaleString('pt-BR')} salvando...)`
                  : pointsSyncState === 'saving'
                  ? ' · salvando...'
                  : ''}
              </p>
              {pointsSyncState === 'error' && (
                <p className="mt-1 text-[#ffb4ab]">
                  {pointsSyncError || 'Falha ao salvar pontos.'}{' '}
                  <button
                    type="button"
                    onClick={onRetrySync}
                    className="underline text-white cursor-pointer"
                  >
                    Reenviar
                  </button>
                </p>
              )}
            </div>
          )}

          <div className="mt-6 flex flex-col gap-2.5">
            <button
              type="button"
              onClick={onResume}
              className="voxel-btn w-full flex items-center justify-center gap-2 py-3 font-display text-sm text-white cursor-pointer"
            >
              <Play className="w-4 h-4 fill-current" />
              <span>Continuar</span>
            </button>
            <button
              type="button"
              onClick={onRestart}
              className="voxel-btn-stone w-full flex items-center justify-center gap-2 py-2.5 text-sm font-medium text-white cursor-pointer"
            >
              <RotateCcw className="w-4 h-4" />
              <span>{hud.mode === 'tutorial' ? 'Reiniciar Tutorial' : 'Reiniciar Partida'}</span>
            </button>
            <button
              type="button"
              onClick={onOpenModes}
              className="voxel-btn-stone w-full flex items-center justify-center gap-2 py-2.5 text-sm font-medium text-white/90 cursor-pointer"
            >
              <LayoutGrid className="w-4 h-4" />
              <span>Trocar Modo</span>
            </button>
          </div>
        </div>
      </div>
    );
  }

  // ENCHANTMENT LEVEL-UP MODAL
  if (hud.phase === 'enchant') {
    return (
      <div className="fixed inset-0 z-20 flex items-center justify-center bg-black/66 p-4 sm:p-6">
        <div className="voxel-panel w-full max-w-2xl p-6 sm:p-7">
          <div className="text-center mb-6">
            <p className="text-xs font-medium text-[#cfa6ff] mb-1">
              Mesa de Encantamentos · Nível {hud.level}
            </p>
            <h2 className="font-display text-2xl sm:text-3xl text-white text-voxel-shadow-sm">
              Escolha um Encantamento
            </h2>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
            {hud.enchantChoices.map((opt, idx) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => onSelectEnchant(opt.id)}
                className="voxel-btn-stone text-left p-4 flex flex-col justify-between gap-4 cursor-pointer hover:border-[#b785ff] focus-visible:outline-2 focus-visible:outline-[#cfa6ff]"
              >
                <div>
                  <div className="flex items-center justify-between text-xs text-[#cfa6ff] font-medium mb-1.5">
                    <span>{opt.tierLabel}</span>
                    <span className="font-display text-white/55">[{idx + 1}]</span>
                  </div>
                  <div className="font-display text-base text-white leading-snug">
                    {opt.name}
                  </div>
                  <p className="mt-2 text-xs leading-relaxed text-white/80">
                    {opt.description}
                  </p>
                </div>
                <span className="text-xs font-semibold text-[#9dff5c]">
                  Aplicar
                </span>
              </button>
            ))}
          </div>
        </div>
      </div>
    );
  }

  // VICTORY OVERLAY (Tutorial completed OR Easy Mode 10/10 + Boss defeated!)
  if (hud.phase === 'victory') {
    if (hud.mode === 'tutorial') {
      return (
        <div
          className="fixed inset-0 z-20 flex items-center justify-center p-6"
          style={{ backgroundColor: 'rgba(12, 34, 20, 0.72)' }}
        >
          <div className="voxel-panel w-full max-w-md p-7 text-center border-[#5cb344]">
            <div className="mx-auto mb-3.5 w-12 h-12 flex items-center justify-center bg-[#21421a] border-2 border-[#7ee058] text-[#9dff5c]">
              <CheckCircle2 className="w-6 h-6" />
            </div>
            <h2 className="font-display text-2xl sm:text-3xl text-[#9dff5c] text-voxel-shadow">
              Tutorial Concluído!
            </h2>
            <p className="mt-2 text-sm text-white/85 leading-relaxed">
              Você já domina o analógico, corrida, pulo crítico, esquiva e ataques com a espada. Hora de defender a vila!
            </p>

            <div className="mt-6 flex flex-col gap-2.5">
              <button
                type="button"
                onClick={() => onStartMode('easy')}
                className="voxel-btn w-full flex items-center justify-center gap-2 py-3.5 font-display text-sm sm:text-base text-white cursor-pointer"
              >
                <Swords className="w-4 h-4" />
                <span>Jogar Modo Fácil</span>
              </button>
              <button
                type="button"
                onClick={() => onStartMode('tutorial')}
                className="voxel-btn-stone w-full flex items-center justify-center gap-2 py-2.5 text-sm font-medium text-white cursor-pointer"
              >
                <RotateCcw className="w-4 h-4" />
                <span>Repetir Tutorial</span>
              </button>
              <button
                type="button"
                onClick={onOpenModes}
                className="voxel-btn-stone w-full flex items-center justify-center gap-2 py-2.5 text-sm font-medium text-white/85 cursor-pointer"
              >
                <LayoutGrid className="w-4 h-4" />
                <span>Escolher Modo</span>
              </button>
            </div>
          </div>
        </div>
      );
    }

    return (
      <div
        className="fixed inset-0 z-20 flex items-center justify-center p-6"
        style={{ backgroundColor: 'rgba(18, 42, 16, 0.76)' }}
      >
        <div className="voxel-panel w-full max-w-md p-7 text-center border-[#d9b23b]">
          <div className="mx-auto mb-3.5 w-12 h-12 flex items-center justify-center bg-[#3d3110] border-2 border-[#f5c842] text-[#ffe082]">
            <Trophy className="w-6 h-6" />
          </div>
          <h2 className="font-display text-3xl sm:text-4xl text-[#ffe082] text-voxel-shadow">
            Vitória!
          </h2>
          <p className="mt-2 text-sm text-white/85">
            {hud.mode === 'hard'
              ? 'Você completou as 30 ondas do Modo Difícil e derrotou o Zumbi Gigante, o Enderman e o Esqueleto Gigante!'
              : hud.mode === 'normal'
              ? 'Você completou as 20 ondas do Modo Normal e derrotou o Zumbi Gigante e o Enderman!'
              : hud.mode === 'crossover_01'
              ? 'Você derrotou o Oioioi no Crossover 01 jogando com o Steve!'
              : hud.mode === 'christmas'
              ? 'Você completou as 10 ondas do Evento Natalino e derrotou o Zumbi Gigante Natalino!'
              : 'Você completou as 10 ondas do Modo Fácil e derrotou o Zumbi Gigante!'}
          </p>

          {hud.mode === 'normal' && (
            <div className="mt-3.5 inline-flex items-center gap-2 px-3 py-1.5 bg-[#1b2c1d] border border-[#6ad660]/55 text-xs font-medium text-[#b8ff9c]">
              <Award className="w-3.5 h-3.5 shrink-0" />
              <span>Badge Campeão do Modo Normal conquistada!</span>
            </div>
          )}

          {hud.mode === 'hard' && (
            <div className="mt-3.5 inline-flex items-center gap-2 px-3 py-1.5 bg-[#361614] border border-[#e05b4d]/65 text-xs font-medium text-[#ffc4bd]">
              <Award className="w-3.5 h-3.5 shrink-0" />
              <span>Badge Campeão do Modo Difícil conquistada! Requisito do Upgraded Titan Steve liberado.</span>
            </div>
          )}

          {hud.mode === 'crossover_01' && (
            <div className="mt-3.5 inline-flex items-center gap-2 px-3 py-1.5 bg-[#360f0f] border border-[#ff2e2e]/65 text-xs font-medium text-[#ffc4c4]">
              <Award className="w-3.5 h-3.5 shrink-0" />
              <span>Badge Campeão do Crossover 01 conquistada! Requisito do Oioioi liberado.</span>
            </div>
          )}

          {hud.mode === 'christmas' && (
            <div className="mt-3.5 inline-flex items-center gap-2 px-3 py-1.5 bg-[#2e1416] border border-[#e3514b]/65 text-xs font-medium text-[#ffd0cc]">
              <Award className="w-3.5 h-3.5 shrink-0" />
              <span>Badge Evento Natalino conquistada! Santa Steve liberado por 400 pts na loja.</span>
            </div>
          )}

          <div className="mt-6 grid grid-cols-2 gap-y-4 gap-x-6 border-y border-white/12 py-5 tabular-nums">
            <div>
              <div className="text-xs text-white/60">Ondas</div>
              <div className="font-display text-xl text-[#9dff5c] mt-0.5">
                {hud.mode === 'hard'
                  ? '30/30'
                  : hud.mode === 'normal'
                  ? '20/20'
                  : hud.mode === 'crossover_01'
                  ? '1/1'
                  : '10/10'}
              </div>
            </div>
            <div>
              <div className="text-xs text-white/60">
                {hud.mode === 'normal' || hud.mode === 'hard' ? 'Chefões' : 'Chefão'}
              </div>
              <div className="font-display text-xl text-[#ffe082] mt-0.5">
                {hud.mode === 'hard' ? '3/3' : hud.mode === 'normal' ? '2/2' : '1/1'}
              </div>
            </div>
            <div>
              <div className="text-xs text-white/60">Zumbis Derrotados</div>
              <div className="font-display text-xl text-white mt-0.5">
                {hud.zombiesKilled}
              </div>
            </div>
            <div>
              <div className="text-xs text-white/60">Pontuação</div>
              <div className="font-display text-xl text-[#9dff5c] mt-0.5">
                {hud.score.toLocaleString('pt-BR')}
              </div>
            </div>
          </div>

          <p className="mt-3.5 text-xs text-white/75 tabular-nums">
            Recorde pessoal: {bestScoreDisplay.toLocaleString('pt-BR')} pts
          </p>

          {account ? (
            <div className="mt-1.5 text-xs tabular-nums">
              {pointsSyncState === 'saving' ? (
                <span className="text-white/75">Somando pontos à sua conta...</span>
              ) : pointsSyncState === 'error' ? (
                <span className="text-[#ffb4ab]">
                  {pointsSyncError || 'Falha ao salvar pontos.'}{' '}
                  <button
                    type="button"
                    onClick={onRetrySync}
                    className="underline text-white cursor-pointer"
                  >
                    Tentar novamente
                  </button>
                </span>
              ) : (
                <span className="text-[#b8ff9c]">
                  +{hud.score.toLocaleString('pt-BR')} pts somados · Total:{' '}
                  {account.points.toLocaleString('pt-BR')} pts
                </span>
              )}
            </div>
          ) : (
            <div className="mt-3 pt-2.5 border-t border-white/10 flex flex-col items-center gap-1.5">
              <span className="text-[11px] text-[#ffe082] tabular-nums">
                Entre com o Google para somar +
                {Math.max(pendingPoints, hud.score).toLocaleString('pt-BR')} pts na sua conta.
              </span>
              <button
                type="button"
                disabled={authLoading}
                onClick={onSignIn}
                className="voxel-btn-stone flex items-center gap-1.5 px-3 py-1.5 text-xs text-white cursor-pointer disabled:opacity-60"
              >
                <LogIn className="w-3.5 h-3.5" />
                <span>{authLoading ? 'Entrando...' : 'Entrar com Google'}</span>
              </button>
            </div>
          )}

          {hud.isMultiplayer && mpScoreboard.length > 0 && (
            <div className="mt-4 text-left border border-white/12 bg-black/30 p-3 space-y-1.5">
              <div className="text-[11px] uppercase tracking-wider text-[#ffe082]">
                Placar da Equipe
              </div>
              {mpScoreboard.map((entry, idx) => (
                <div
                  key={entry.id}
                  className="flex items-center justify-between gap-2 text-xs tabular-nums"
                >
                  <span className="text-white truncate">
                    #{idx + 1} {entry.name}
                  </span>
                  <span className="text-[#b8ff9c] shrink-0">
                    {entry.score.toLocaleString('pt-BR')} pts · {entry.kills} abates
                  </span>
                </div>
              ))}
            </div>
          )}

          <div className="mt-5 flex flex-col gap-2.5">
            {hud.isMultiplayer ? (
              <>
                {mpIsHost && onMpRestart && (
                  <button
                    type="button"
                    onClick={onMpRestart}
                    className="voxel-btn w-full flex items-center justify-center gap-2 py-3.5 font-display text-sm sm:text-base text-white cursor-pointer"
                  >
                    <RotateCcw className="w-4 h-4" />
                    <span>Jogar Novamente</span>
                  </button>
                )}
                {mpIsHost && onMpReturnLobby && (
                  <button
                    type="button"
                    onClick={onMpReturnLobby}
                    className="voxel-btn-stone w-full flex items-center justify-center gap-2 py-2.5 text-sm font-medium text-white/90 cursor-pointer"
                  >
                    <Users className="w-4 h-4" />
                    <span>Voltar ao Lobby</span>
                  </button>
                )}
                {!mpIsHost && (
                  <p className="text-[11px] text-white/65">
                    Aguardando o anfitrião reiniciar ou voltar ao lobby...
                  </p>
                )}
                <button
                  type="button"
                  onClick={onMpLeave || onReturnToTitle}
                  className="voxel-btn-stone w-full flex items-center justify-center gap-2 py-2.5 text-sm font-medium text-white/90 cursor-pointer"
                >
                  <ArrowLeft className="w-4 h-4" />
                  <span>Sair da Sala</span>
                </button>
              </>
            ) : (
              <>
                <button
                  type="button"
                  onClick={() =>
                    onStartMode(
                      hud.mode === 'normal'
                        ? 'normal'
                        : hud.mode === 'hard'
                        ? 'hard'
                        : hud.mode === 'crossover_01'
                        ? 'crossover_01'
                        : hud.mode === 'christmas'
                        ? 'christmas'
                        : 'easy',
                    )
                  }
                  className="voxel-btn w-full flex items-center justify-center gap-2 py-3.5 font-display text-sm sm:text-base text-white cursor-pointer"
                >
                  <RotateCcw className="w-4 h-4" />
                  <span>Jogar Novamente</span>
                </button>
                <button
                  type="button"
                  onClick={onOpenModes}
                  className="voxel-btn-stone w-full flex items-center justify-center gap-2 py-2.5 text-sm font-medium text-white/90 cursor-pointer"
                >
                  <LayoutGrid className="w-4 h-4" />
                  <span>Escolher Modo</span>
                </button>
              </>
            )}
          </div>
        </div>
      </div>
    );
  }

  // GAME OVER OVERLAY (Classic Minecraft red-tinted defeat screen)
  if (hud.phase === 'gameover') {
    return (
      <div
        className="fixed inset-0 z-20 flex items-center justify-center p-6"
        style={{ backgroundColor: 'rgba(72, 12, 12, 0.68)' }}
      >
        <div className="voxel-panel w-full max-w-md p-7 text-center">
          <h2 className="font-display text-3xl sm:text-4xl text-[#ff877c] text-voxel-shadow">
            Você Morreu
          </h2>
          <p className="mt-2 text-sm text-white/80">
            Os zumbis dominaram a vila na onda {hud.waveInfo.wave}
            {waveSuffix}.
          </p>

          <div className="mt-6 grid grid-cols-2 gap-y-4 gap-x-6 border-y border-white/12 py-5 tabular-nums">
            <div>
              <div className="text-xs text-white/60">Onda Alcançada</div>
              <div className="font-display text-xl text-white mt-0.5">
                {hud.waveInfo.wave}
                {waveSuffix}
              </div>
            </div>
            <div>
              <div className="text-xs text-white/60">Velocidade Máx.</div>
              <div className="font-display text-xl text-[#ffe082] mt-0.5">
                {hud.waveInfo.speedMultiplier.toFixed(2).replace('.', ',')}×
              </div>
            </div>
            <div>
              <div className="text-xs text-white/60">Zumbis Derrotados</div>
              <div className="font-display text-xl text-white mt-0.5">
                {hud.zombiesKilled}
              </div>
            </div>
            <div>
              <div className="text-xs text-white/60">Pontuação</div>
              <div className="font-display text-xl text-[#9dff5c] mt-0.5">
                {hud.score.toLocaleString('pt-BR')}
              </div>
            </div>
          </div>

          <p className="mt-3.5 text-xs text-white/70 tabular-nums">
            Recorde pessoal: {bestScoreDisplay.toLocaleString('pt-BR')} pts · Melhor onda:{' '}
            {bestWaveDisplay}
          </p>

          {account ? (
            <div className="mt-1.5 text-xs tabular-nums">
              {pointsSyncState === 'saving' ? (
                <span className="text-white/75">Somando pontos à sua conta...</span>
              ) : pointsSyncState === 'error' ? (
                <span className="text-[#ffb4ab]">
                  {pointsSyncError || 'Falha ao salvar pontos.'}{' '}
                  <button
                    type="button"
                    onClick={onRetrySync}
                    className="underline text-white cursor-pointer"
                  >
                    Tentar novamente
                  </button>
                </span>
              ) : hud.score > 0 ? (
                <span className="text-[#b8ff9c]">
                  +{hud.score.toLocaleString('pt-BR')} pts somados · Total:{' '}
                  {account.points.toLocaleString('pt-BR')} pts
                </span>
              ) : (
                <span className="text-white/65">
                  Saldo total: {account.points.toLocaleString('pt-BR')} pts
                </span>
              )}
            </div>
          ) : (
            (pendingPoints > 0 || hud.score > 0) && (
              <div className="mt-3 pt-2.5 border-t border-white/10 flex flex-col items-center gap-1.5">
                <span className="text-[11px] text-[#ffe082] tabular-nums">
                  Entre com o Google para somar +
                  {Math.max(pendingPoints, hud.score).toLocaleString('pt-BR')} pts na sua conta.
                </span>
                <button
                  type="button"
                  disabled={authLoading}
                  onClick={onSignIn}
                  className="voxel-btn-stone flex items-center gap-1.5 px-3 py-1.5 text-xs text-white cursor-pointer disabled:opacity-60"
                >
                  <LogIn className="w-3.5 h-3.5" />
                  <span>{authLoading ? 'Entrando...' : 'Entrar com Google'}</span>
                </button>
              </div>
            )
          )}

          {hud.isMultiplayer && mpScoreboard.length > 0 && (
            <div className="mt-4 text-left border border-white/12 bg-black/30 p-3 space-y-1.5">
              <div className="text-[11px] uppercase tracking-wider text-[#ffe082]">
                Placar da Equipe
              </div>
              {mpScoreboard.map((entry, idx) => (
                <div
                  key={entry.id}
                  className="flex items-center justify-between gap-2 text-xs tabular-nums"
                >
                  <span className="text-white truncate">
                    #{idx + 1} {entry.name}
                  </span>
                  <span className="text-[#b8ff9c] shrink-0">
                    {entry.score.toLocaleString('pt-BR')} pts · {entry.kills} abates
                  </span>
                </div>
              ))}
            </div>
          )}

          <div className="mt-5 flex flex-col gap-2.5">
            {hud.isMultiplayer ? (
              <>
                {mpIsHost && onMpRestart && (
                  <button
                    type="button"
                    onClick={onMpRestart}
                    className="voxel-btn w-full flex items-center justify-center gap-2 py-3.5 font-display text-sm sm:text-base text-white cursor-pointer"
                  >
                    <RotateCcw className="w-4 h-4" />
                    <span>Jogar Novamente</span>
                  </button>
                )}
                {mpIsHost && onMpReturnLobby && (
                  <button
                    type="button"
                    onClick={onMpReturnLobby}
                    className="voxel-btn-stone w-full flex items-center justify-center gap-2 py-2.5 text-sm font-medium text-white/90 cursor-pointer"
                  >
                    <Users className="w-4 h-4" />
                    <span>Voltar ao Lobby</span>
                  </button>
                )}
                {!mpIsHost && (
                  <p className="text-[11px] text-white/65">
                    Aguardando o anfitrião reiniciar ou voltar ao lobby...
                  </p>
                )}
                <button
                  type="button"
                  onClick={onMpLeave || onReturnToTitle}
                  className="voxel-btn-stone w-full flex items-center justify-center gap-2 py-2.5 text-sm font-medium text-white/90 cursor-pointer"
                >
                  <ArrowLeft className="w-4 h-4" />
                  <span>Sair da Sala</span>
                </button>
              </>
            ) : (
              <>
                <button
                  type="button"
                  onClick={onRestart}
                  className="voxel-btn w-full flex items-center justify-center gap-2 py-3.5 font-display text-sm sm:text-base text-white cursor-pointer"
                >
                  <RotateCcw className="w-4 h-4" />
                  <span>Jogar Novamente</span>
                </button>
                <button
                  type="button"
                  onClick={onOpenModes}
                  className="voxel-btn-stone w-full flex items-center justify-center gap-2 py-2.5 text-sm font-medium text-white/90 cursor-pointer"
                >
                  <LayoutGrid className="w-4 h-4" />
                  <span>Trocar Modo</span>
                </button>
              </>
            )}
          </div>
        </div>
      </div>
    );
  }

  return null;
}
