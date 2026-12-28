import React, { useState } from 'react';
import {
  Check,
  Copy,
  Crown,
  Globe,
  Lock,
  LogOut,
  Play,
  Plus,
  RefreshCw,
  Users,
  X,
  Zap,
} from 'lucide-react';
import { CharacterId, getCharacterMeta } from '../firebase/catalog';
import type { MpConnectionStatus } from '../multiplayer/mpClient';
import {
  MP_MAX_PLAYERS,
  MP_MODE_LABELS,
  type MpMode,
  type MpRoomState,
  type MpRoomSummary,
} from '../multiplayer/protocol';

interface MultiplayerModalProps {
  open: boolean;
  connectionStatus: MpConnectionStatus;
  myPlayerId: string | null;
  playerName: string;
  activeCharacterId: CharacterId;
  hasNormalChampion: boolean;
  rooms: MpRoomSummary[];
  currentRoom: MpRoomState | null;
  error: string | null;
  onClose: () => void;
  onRefreshRooms: () => void;
  onCreateRoom: (params: { name: string; mode: MpMode; isPublic: boolean }) => void;
  onJoinRoom: (code: string) => void;
  onQuickJoin: () => void;
  onLeaveRoom: () => void;
  onStartMatch: () => void;
  onClearError: () => void;
}

const MODES_ORDER: MpMode[] = ['easy', 'normal', 'hard'];

function getCharacterSwatch(characterId: string): string {
  try {
    return getCharacterMeta(characterId as CharacterId).swatch || '#4aa8bd';
  } catch {
    return '#4aa8bd';
  }
}

function getCharacterName(characterId: string): string {
  try {
    return getCharacterMeta(characterId as CharacterId).name || 'Steve';
  } catch {
    return 'Steve';
  }
}

export function MultiplayerModal({
  open,
  connectionStatus,
  myPlayerId,
  playerName,
  activeCharacterId,
  hasNormalChampion,
  rooms,
  currentRoom,
  error,
  onClose,
  onRefreshRooms,
  onCreateRoom,
  onJoinRoom,
  onQuickJoin,
  onLeaveRoom,
  onStartMatch,
  onClearError,
}: MultiplayerModalProps) {
  const [tab, setTab] = useState<'browse' | 'create'>('browse');
  const [roomCode, setRoomCode] = useState('');
  const [roomName, setRoomName] = useState(`Sala de ${playerName}`.slice(0, 28));
  const [roomNameEdited, setRoomNameEdited] = useState(false);
  const [mode, setMode] = useState<MpMode>('easy');
  const [isPublic, setIsPublic] = useState(true);
  const [copiedCode, setCopiedCode] = useState(false);

  React.useEffect(() => {
    if (!roomNameEdited) {
      setRoomName(`Sala de ${playerName}`.slice(0, 28));
    }
  }, [playerName, roomNameEdited]);

  if (!open) return null;

  const isHost = currentRoom !== null && currentRoom.hostId === myPlayerId;
  const isConnected = connectionStatus === 'connected';

  const handleCopyCode = async (code: string) => {
    try {
      await navigator.clipboard.writeText(code);
      setCopiedCode(true);
      setTimeout(() => setCopiedCode(false), 1800);
    } catch {
      // Clipboard blocked in some embedded contexts
    }
  };

  const handleCreateSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!isConnected) return;
    if (mode === 'hard' && !hasNormalChampion) return;
    onClearError();
    onCreateRoom({
      name: roomName.trim() || `Sala de ${playerName}`,
      mode,
      isPublic,
    });
  };

  const handleJoinSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = roomCode.trim().toUpperCase();
    if (!cleaned || !isConnected) return;
    onClearError();
    onJoinRoom(cleaned);
  };

  return (
    <div
      className="fixed inset-0 z-30 flex items-center justify-center p-4 sm:p-6"
      style={{ backgroundColor: 'rgba(10, 15, 11, 0.78)' }}
      role="dialog"
      aria-modal="true"
      aria-label="Multiplayer Cooperativo"
    >
      <div className="voxel-panel w-full max-w-2xl max-h-[90vh] flex flex-col overflow-hidden text-white">
        {/* Header */}
        <div className="flex items-center justify-between gap-3 px-5 py-4 border-b border-white/15 bg-black/25">
          <div className="flex items-center gap-2.5 min-w-0">
            <Users className="w-5 h-5 text-[#9dff5c] shrink-0" />
            <div className="min-w-0">
              <h2 className="font-display text-lg sm:text-xl text-white text-voxel-shadow-sm truncate flex items-center gap-2">
                <span className="truncate">
                  {currentRoom ? `Sala · ${currentRoom.name}` : 'Multiplayer Cooperativo'}
                </span>
                <span className="shrink-0 px-1.5 py-0.5 text-[10px] font-display tracking-wider uppercase bg-[#ffe082]/20 border border-[#ffe082]/60 text-[#ffe082] leading-none">
                  BETA
                </span>
              </h2>
              <p className="text-[11px] text-white/65 truncate">
                {connectionStatus === 'connected'
                  ? `Conectado como ${playerName} (${getCharacterName(activeCharacterId)})`
                  : connectionStatus === 'connecting'
                  ? 'Conectando ao servidor multiplayer...'
                  : 'Desconectado do servidor'}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar multiplayer"
            className="voxel-btn-stone p-2 text-white/85 cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Error banner */}
        {error && (
          <div className="mx-5 mt-4 px-3.5 py-2.5 bg-[#4d1414]/90 border border-[#ff7369]/60 text-xs text-[#ffd2ce] flex items-center justify-between gap-3">
            <span>{error}</span>
            <button
              type="button"
              onClick={onClearError}
              className="text-white/80 hover:text-white cursor-pointer"
              aria-label="Fechar aviso"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        )}

        {/* Content */}
        <div className="p-5 overflow-y-auto flex-1 space-y-4">
          {currentRoom ? (
            /* LOBBY VIEW */
            <>
              <div className="flex flex-wrap items-center justify-between gap-3 bg-black/30 border border-white/12 p-3.5">
                <div className="flex items-center gap-3 flex-wrap">
                  <div>
                    <div className="text-[10px] uppercase tracking-wider text-white/55">
                      Código da Sala
                    </div>
                    <div className="flex items-center gap-2 mt-0.5">
                      <span className="font-display text-2xl tracking-[0.18em] text-[#ffe082]">
                        {currentRoom.code}
                      </span>
                      <button
                        type="button"
                        onClick={() => void handleCopyCode(currentRoom.code)}
                        className="voxel-btn-stone flex items-center gap-1 px-2.5 py-1 text-[11px] text-white cursor-pointer"
                      >
                        {copiedCode ? (
                          <>
                            <Check className="w-3.5 h-3.5 text-[#9dff5c]" />
                            <span>Copiado</span>
                          </>
                        ) : (
                          <>
                            <Copy className="w-3.5 h-3.5" />
                            <span>Copiar</span>
                          </>
                        )}
                      </button>
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-2 text-xs">
                  <span className="px-2.5 py-1 bg-[#1e2d20] border border-[#5ba85a]/50 text-[#c2ffa6]">
                    Modo {MP_MODE_LABELS[currentRoom.mode]}
                  </span>
                  <span className="px-2.5 py-1 bg-black/40 border border-white/15 text-white/80 flex items-center gap-1">
                    {currentRoom.isPublic ? (
                      <>
                        <Globe className="w-3 h-3 text-[#7ec8ff]" />
                        Pública
                      </>
                    ) : (
                      <>
                        <Lock className="w-3 h-3 text-[#ffd57e]" />
                        Privada
                      </>
                    )}
                  </span>
                </div>
              </div>

              <div>
                <div className="text-xs text-white/70 mb-2">
                  Jogadores na sala ({currentRoom.players.length}/{MP_MAX_PLAYERS})
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  {Array.from({ length: MP_MAX_PLAYERS }).map((_, idx) => {
                    const p = currentRoom.players[idx];
                    if (!p) {
                      return (
                        <div
                          key={`empty-${idx}`}
                          className="border border-dashed border-white/15 bg-black/15 px-3.5 py-3 flex items-center justify-center text-xs text-white/35"
                        >
                          Vaga disponível
                        </div>
                      );
                    }
                    const isMe = p.id === myPlayerId;
                    return (
                      <div
                        key={p.id}
                        className={`px-3.5 py-3 border flex items-center justify-between gap-2 ${
                          isMe
                            ? 'bg-[#203322]/90 border-[#7bd85a]/70'
                            : 'bg-black/30 border-white/15'
                        }`}
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          <span
                            className="w-5 h-5 border border-black/60 shrink-0"
                            style={{ backgroundColor: getCharacterSwatch(p.characterId) }}
                          />
                          <div className="min-w-0">
                            <div className="text-sm font-medium text-white truncate flex items-center gap-1.5">
                              <span className="truncate">{p.name}</span>
                              {isMe && (
                                <span className="text-[10px] text-[#9dff5c] shrink-0">(Você)</span>
                              )}
                            </div>
                            <div className="text-[11px] text-white/55 truncate">
                              {getCharacterName(p.characterId)} · {p.maxHp} HP
                            </div>
                          </div>
                        </div>
                        {p.isHost && (
                          <span
                            title="Anfitrião da sala"
                            className="px-2 py-0.5 bg-[#3d3110] border border-[#f5c542]/70 text-[#ffe082] text-[10px] flex items-center gap-1 shrink-0"
                          >
                            <Crown className="w-3 h-3" />
                            Anfitrião
                          </span>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>

              <div className="pt-2 flex flex-wrap items-center justify-between gap-2.5 border-t border-white/12">
                <button
                  type="button"
                  onClick={onLeaveRoom}
                  className="voxel-btn-stone flex items-center gap-1.5 px-4 py-2.5 text-sm text-white/90 cursor-pointer"
                >
                  <LogOut className="w-4 h-4" />
                  <span>Sair da Sala</span>
                </button>

                {isHost ? (
                  <button
                    type="button"
                    onClick={onStartMatch}
                    disabled={!isConnected}
                    className="voxel-btn flex items-center gap-2 px-6 py-2.5 font-display text-sm sm:text-base text-white cursor-pointer disabled:opacity-50"
                  >
                    <Play className="w-4 h-4 fill-current" />
                    <span>Iniciar Partida</span>
                  </button>
                ) : (
                  <span className="text-xs text-white/65">
                    Aguardando o anfitrião iniciar a partida...
                  </span>
                )}
              </div>
            </>
          ) : (
            /* BROWSE / CREATE VIEW */
            <>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setTab('browse');
                      onClearError();
                    }}
                    className={`px-4 py-2 text-xs sm:text-sm font-display border cursor-pointer ${
                      tab === 'browse'
                        ? 'bg-[#2a422b] border-[#7bd85a] text-white'
                        : 'bg-black/30 border-white/15 text-white/70 hover:text-white'
                    }`}
                  >
                    Salas Abertas
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setTab('create');
                      onClearError();
                    }}
                    className={`px-4 py-2 text-xs sm:text-sm font-display border flex items-center gap-1.5 cursor-pointer ${
                      tab === 'create'
                        ? 'bg-[#2a422b] border-[#7bd85a] text-white'
                        : 'bg-black/30 border-white/15 text-white/70 hover:text-white'
                    }`}
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>Criar Sala</span>
                  </button>
                </div>

                {tab === 'browse' && (
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={onQuickJoin}
                      disabled={!isConnected}
                      className="voxel-btn-gold flex items-center gap-1.5 px-3 py-2 text-xs font-display text-white cursor-pointer disabled:opacity-50"
                    >
                      <Zap className="w-3.5 h-3.5" />
                      <span>Entrada Rápida</span>
                    </button>
                    <button
                      type="button"
                      onClick={onRefreshRooms}
                      disabled={!isConnected}
                      aria-label="Atualizar salas"
                      className="voxel-btn-stone p-2 text-white cursor-pointer disabled:opacity-50"
                    >
                      <RefreshCw className="w-4 h-4" />
                    </button>
                  </div>
                )}
              </div>

              {tab === 'browse' ? (
                <>
                  {/* Join by code */}
                  <form
                    onSubmit={handleJoinSubmit}
                    className="flex flex-wrap sm:flex-nowrap items-center gap-2 bg-black/30 border border-white/12 p-3"
                  >
                    <input
                      type="text"
                      value={roomCode}
                      onChange={(e) =>
                        setRoomCode(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 6))
                      }
                      placeholder="Código da sala (ex: AB12C)"
                      className="flex-1 min-w-[160px] bg-black/50 border border-white/20 px-3 py-2 text-sm text-white placeholder:text-white/40 uppercase tracking-widest focus:outline-none focus:border-[#7bd85a]"
                    />
                    <button
                      type="submit"
                      disabled={!isConnected || roomCode.trim().length < 3}
                      className="voxel-btn px-4 py-2 text-xs font-display text-white cursor-pointer disabled:opacity-50 shrink-0"
                    >
                      Entrar
                    </button>
                  </form>

                  {/* Open public rooms list */}
                  <div className="space-y-2">
                    {rooms.length === 0 ? (
                      <div className="border border-dashed border-white/15 bg-black/20 p-6 text-center">
                        <p className="text-sm text-white/75">Nenhuma sala pública aberta agora.</p>
                        <p className="text-xs text-white/50 mt-1">
                          Crie uma sala e compartilhe o código com seus amigos!
                        </p>
                      </div>
                    ) : (
                      rooms.map((r) => {
                        const isFull = r.playerCount >= r.maxPlayers;
                        return (
                          <div
                            key={r.code}
                            className="bg-black/30 border border-white/15 px-3.5 py-3 flex flex-wrap items-center justify-between gap-3"
                          >
                            <div className="min-w-0">
                              <div className="flex items-center gap-2 flex-wrap">
                                <span className="font-display text-sm text-white truncate">
                                  {r.name}
                                </span>
                                <span className="text-[10px] px-1.5 py-0.5 bg-[#1e2d20] border border-[#5ba85a]/50 text-[#b8ff9c]">
                                  {MP_MODE_LABELS[r.mode]}
                                </span>
                                <span className="text-[10px] px-1.5 py-0.5 bg-black/45 border border-white/15 text-white/75">
                                  {r.status === 'playing' ? `Em jogo · Onda ${r.wave}` : 'No Lobby'}
                                </span>
                              </div>
                              <div className="text-[11px] text-white/55 mt-0.5">
                                Anfitrião: {r.hostName} · Código {r.code} · {r.playerCount}/{r.maxPlayers} jogadores
                              </div>
                            </div>
                            <button
                              type="button"
                              disabled={!isConnected || isFull}
                              onClick={() => onJoinRoom(r.code)}
                              className="voxel-btn px-4 py-1.5 text-xs font-display text-white cursor-pointer disabled:opacity-50 shrink-0"
                            >
                              {isFull ? 'Cheia' : 'Entrar'}
                            </button>
                          </div>
                        );
                      })
                    )}
                  </div>
                </>
              ) : (
                /* CREATE ROOM FORM */
                <form onSubmit={handleCreateSubmit} className="space-y-4">
                  <div>
                    <label className="block text-xs text-white/75 mb-1.5" htmlFor="mp-room-name">
                      Nome da Sala
                    </label>
                    <input
                      id="mp-room-name"
                      type="text"
                      value={roomName}
                      onChange={(e) => {
                        setRoomNameEdited(true);
                        setRoomName(e.target.value.slice(0, 28));
                      }}
                      placeholder="Minha Sala Cooperativa"
                      className="w-full bg-black/45 border border-white/20 px-3 py-2.5 text-sm text-white placeholder:text-white/40 focus:outline-none focus:border-[#7bd85a]"
                    />
                  </div>

                  <div>
                    <div className="text-xs text-white/75 mb-1.5">Modo de Jogo</div>
                    <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                      {MODES_ORDER.map((m) => {
                        const locked = m === 'hard' && !hasNormalChampion;
                        const selected = mode === m;
                        return (
                          <button
                            key={m}
                            type="button"
                            disabled={locked}
                            onClick={() => setMode(m)}
                            className={`px-3 py-2 text-xs border text-left flex items-center justify-between gap-1.5 cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed ${
                              selected
                                ? 'bg-[#2a422b] border-[#7bd85a] text-white'
                                : 'bg-black/30 border-white/15 text-white/80 hover:border-white/35'
                            }`}
                          >
                            <span className="truncate font-display">{MP_MODE_LABELS[m]}</span>
                            {locked && <Lock className="w-3.5 h-3.5 text-[#ffe082] shrink-0" />}
                          </button>
                        );
                      })}
                    </div>
                    {!hasNormalChampion && (
                      <p className="text-[11px] text-[#ffe082]/80 mt-1.5">
                        Vença o modo Normal para liberar salas no Difícil.
                      </p>
                    )}
                  </div>

                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setIsPublic(true)}
                      className={`flex-1 px-3 py-2 text-xs border flex items-center justify-center gap-1.5 cursor-pointer ${
                        isPublic
                          ? 'bg-[#1e2f3d] border-[#5ea2eb] text-[#d5eaff]'
                          : 'bg-black/30 border-white/15 text-white/65'
                      }`}
                    >
                      <Globe className="w-3.5 h-3.5" />
                      <span>Pública (visível na lista)</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setIsPublic(false)}
                      className={`flex-1 px-3 py-2 text-xs border flex items-center justify-center gap-1.5 cursor-pointer ${
                        !isPublic
                          ? 'bg-[#362c15] border-[#f5c542] text-[#ffe082]'
                          : 'bg-black/30 border-white/15 text-white/65'
                      }`}
                    >
                      <Lock className="w-3.5 h-3.5" />
                      <span>Privada (só por código)</span>
                    </button>
                  </div>

                  <button
                    type="submit"
                    disabled={!isConnected}
                    className="voxel-btn w-full flex items-center justify-center gap-2 py-3 font-display text-sm sm:text-base text-white cursor-pointer disabled:opacity-50"
                  >
                    <Plus className="w-4 h-4" />
                    <span>Criar e Abrir Lobby</span>
                  </button>
                </form>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
}
