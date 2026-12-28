import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  Ban,
  Check,
  Copy,
  Database,
  ExternalLink,
  History,
  LogIn,
  LogOut,
  Plus,
  RefreshCw,
  Search,
  Shield,
  ShieldCheck,
  Trash2,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
import { User } from 'firebase/auth';
import {
  AuditAction,
  BADGE_CATALOG,
  BadgeId,
  BOOTSTRAPPED_DEV_EMAIL,
  CharacterId,
  DB_GRANTABLE_CHARACTER_CATALOG,
  FIELD_LIMITS,
  ITEM_CATALOG,
  ItemId,
} from '../firebase/catalog';
import { FIREBASE_CONSOLE_DATA_URL, FIRESTORE_DATABASE_ID, FIREBASE_PROJECT_ID } from '../firebase/config';
import {
  AuditLogDoc,
  DashboardStats,
  devAddDeveloper,
  devAdjustUserPoints,
  devCreateUserRecord,
  DeveloperRoleDoc,
  devGetDashboardStats,
  devListAuditLogsPage,
  devListDevelopersPage,
  devListUsersPage,
  devLookupUserByUid,
  devRemoveDeveloper,
  devSetActiveCharacter,
  devSetUserBan,
  devToggleUserBadge,
  devToggleUserCharacter,
  devToggleUserItem,
  PaginatedCursor,
  UserAccount,
} from '../firebase/userService';

interface DeveloperConsoleProps {
  user: User | null;
  authReady: boolean;
  authLoading: boolean;
  authError: string | null;
  isDeveloper: boolean;
  devCheckLoading: boolean;
  onSignIn: () => void;
  onSignOut: () => void;
  onExitToGame: () => void;
}

type ConsoleTab = 'users' | 'developers' | 'logs';
type UserFilter = 'all' | 'online' | 'active' | 'banned';

const ONLINE_WINDOW_MS = 5 * 60 * 1000;

function isPlayerOnline(u: UserAccount, nowMs: number): boolean {
  if (u.banned || !u.isOnline || !u.lastSeenAt) return false;
  return nowMs - u.lastSeenAt.toMillis() <= ONLINE_WINDOW_MS;
}

function formatLastSeen(
  ts: { toDate: () => Date; toMillis: () => number } | null,
  nowMs: number,
): string {
  if (!ts) return '—';
  try {
    const diffMs = Math.max(0, nowMs - ts.toMillis());
    const diffMin = Math.floor(diffMs / 60_000);
    if (diffMin < 1) return 'agora';
    if (diffMin < 60) return `há ${diffMin} min`;
    const diffHours = Math.floor(diffMin / 60);
    if (diffHours < 24) return `há ${diffHours} h`;
    const diffDays = Math.floor(diffHours / 24);
    if (diffDays < 7) return `há ${diffDays} d`;
    return ts.toDate().toLocaleString('pt-BR', {
      day: '2-digit',
      month: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return '—';
  }
}

function formatPlayTime(totalSeconds: number): string {
  const safe = Math.max(0, Math.floor(Number(totalSeconds) || 0));
  if (safe <= 0) return '—';
  if (safe < 60) return '< 1 min';
  const totalMin = Math.floor(safe / 60);
  if (totalMin < 60) return `${totalMin} min`;
  const hours = Math.floor(totalMin / 60);
  const mins = totalMin % 60;
  return `${hours}h ${String(mins).padStart(2, '0')}m`;
}

const USERS_PAGE_SIZE = 25;
const DEVS_PAGE_SIZE = 20;
const LOGS_PAGE_SIZE = 25;

const ACTION_LABELS: Record<AuditAction, string> = {
  ban: 'Banimento',
  unban: 'Desbanimento',
  grant_item: 'Concedeu item',
  revoke_item: 'Retirou item',
  grant_badge: 'Concedeu badge',
  revoke_badge: 'Retirou badge',
  grant_character: 'Personagem',
  revoke_character: 'Retirou personagem',
  adjust_points: 'Pontos',
  add_developer: 'Novo dev',
  remove_developer: 'Removeu dev',
};

function formatReadableError(err: unknown): string {
  const raw = err instanceof Error ? err.message : String(err);
  if (raw.includes('Quota exceeded')) {
    return 'Limite diário gratuito do Firestore atingido. A cota reinicia à meia-noite (horário do Pacífico).';
  }
  if (raw.includes('permission-denied') || raw.includes('Missing or insufficient permissions')) {
    return 'Permissão negada pelo Firestore. Confirme que seu e-mail está verificado e autorizado como desenvolvedor.';
  }
  if (raw.includes('failed-precondition') && raw.includes('index')) {
    return 'O Firestore exige um índice composto para esta consulta (definições em firestore.indexes.json). Crie ou implante os índices e atualize.';
  }
  try {
    const parsed = JSON.parse(raw) as { error?: string };
    if (parsed && typeof parsed.error === 'string') {
      if (parsed.error.includes('failed-precondition') && parsed.error.includes('index')) {
        return 'O Firestore exige um índice composto para esta consulta (definições em firestore.indexes.json). Crie ou implante os índices e atualize.';
      }
      return parsed.error;
    }
  } catch {
    // Plain Portuguese validation message from userService
  }
  return raw || 'Erro inesperado ao salvar no Firestore.';
}

function formatTimestamp(ts: { toDate: () => Date } | null): string {
  if (!ts) return '—';
  try {
    return ts.toDate().toLocaleString('pt-BR', {
      day: '2-digit',
      month: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return '—';
  }
}

export function DeveloperConsole({
  user,
  authReady,
  authLoading,
  authError,
  isDeveloper,
  devCheckLoading,
  onSignIn,
  onSignOut,
  onExitToGame,
}: DeveloperConsoleProps) {
  const [tab, setTab] = useState<ConsoleTab>('users');
  const [users, setUsers] = useState<UserAccount[]>([]);
  const [usersCursor, setUsersCursor] = useState<PaginatedCursor>(null);
  const [usersHasMore, setUsersHasMore] = useState(false);

  const [developers, setDevelopers] = useState<DeveloperRoleDoc[]>([]);
  const [devsCursor, setDevsCursor] = useState<PaginatedCursor>(null);
  const [devsHasMore, setDevsHasMore] = useState(false);
  const [devsLoaded, setDevsLoaded] = useState(false);

  const [logs, setLogs] = useState<AuditLogDoc[]>([]);
  const [logsCursor, setLogsCursor] = useState<PaginatedCursor>(null);
  const [logsHasMore, setLogsHasMore] = useState(false);
  const [logsLoaded, setLogsLoaded] = useState(false);
  const [logsTargetUid, setLogsTargetUid] = useState('');
  const [activeLogsTargetUid, setActiveLogsTargetUid] = useState('');

  const [dashboardStats, setDashboardStats] = useState<DashboardStats | null>(null);
  const [loadingData, setLoadingData] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  const [busyAction, setBusyAction] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{ tone: 'ok' | 'err'; text: string } | null>(null);

  // User list controls
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState<UserFilter>('all');
  const [selectedUid, setSelectedUid] = useState<string | null>(null);
  const [nowMs, setNowMs] = useState(() => Date.now());

  // Detail editor inputs
  const [banReasonDraft, setBanReasonDraft] = useState('');
  const [pointsDraft, setPointsDraft] = useState('100');
  const [copiedId, setCopiedId] = useState<string | null>(null);

  // Create user modal
  const [createOpen, setCreateOpen] = useState(false);
  const [newUid, setNewUid] = useState('');
  const [newName, setNewName] = useState('');
  const [newEmail, setNewEmail] = useState('');

  // Add developer form
  const [devUidInput, setDevUidInput] = useState('');
  const [devEmailInput, setDevEmailInput] = useState('');
  const [devNoteInput, setDevNoteInput] = useState('');
  const [confirmRemoveDevUid, setConfirmRemoveDevUid] = useState<string | null>(null);

  const showToast = useCallback((tone: 'ok' | 'err', text: string) => {
    setFeedback({ tone, text });
  }, []);

  // Unlock viewport scrolling, touch panning, and text selection while /#dev is mounted
  useEffect(() => {
    const html = document.documentElement;
    html.classList.add('dev-console-mode');
    const timer = window.setInterval(() => setNowMs(Date.now()), 30_000);
    return () => {
      window.clearInterval(timer);
      html.classList.remove('dev-console-mode');
    };
  }, []);

  const refreshStats = useCallback(async () => {
    if (!user || !isDeveloper) return;
    try {
      const nextStats = await devGetDashboardStats();
      setDashboardStats(nextStats);
    } catch {
      // Non-fatal fallback to loaded page summary
    }
  }, [user, isDeveloper]);

  const loadUsersPage = useCallback(
    async (reset: boolean, statusFilter: UserFilter) => {
      if (!user || !isDeveloper) return;
      if (reset) setLoadingData(true);
      else setLoadingMore(true);
      try {
        const page = await devListUsersPage({
          statusFilter: statusFilter === 'online' ? 'active' : statusFilter,
          pageSize: USERS_PAGE_SIZE,
          cursor: reset ? null : usersCursor,
        });
        setUsers((prev) => {
          if (reset) return page.items;
          const existing = new Set(prev.map((u) => u.uid));
          return [...prev, ...page.items.filter((u) => !existing.has(u.uid))];
        });
        setUsersCursor(page.lastDoc);
        setUsersHasMore(page.hasMore);
        if (reset) {
          setSelectedUid((prev) => {
            if (prev && page.items.some((u) => u.uid === prev)) return prev;
            return page.items[0]?.uid ?? null;
          });
        }
      } catch (err) {
        showToast('err', formatReadableError(err));
      } finally {
        if (reset) setLoadingData(false);
        else setLoadingMore(false);
      }
    },
    [user, isDeveloper, usersCursor, showToast],
  );

  const loadDevelopersPage = useCallback(
    async (reset: boolean) => {
      if (!user || !isDeveloper) return;
      if (reset) setLoadingData(true);
      else setLoadingMore(true);
      try {
        const page = await devListDevelopersPage({
          pageSize: DEVS_PAGE_SIZE,
          cursor: reset ? null : devsCursor,
        });
        setDevelopers((prev) => {
          if (reset) return page.items;
          const existing = new Set(prev.map((d) => d.uid));
          return [...prev, ...page.items.filter((d) => !existing.has(d.uid))];
        });
        setDevsCursor(page.lastDoc);
        setDevsHasMore(page.hasMore);
        setDevsLoaded(true);
      } catch (err) {
        showToast('err', formatReadableError(err));
      } finally {
        if (reset) setLoadingData(false);
        else setLoadingMore(false);
      }
    },
    [user, isDeveloper, devsCursor, showToast],
  );

  const loadLogsPage = useCallback(
    async (reset: boolean, targetUidOverride?: string) => {
      if (!user || !isDeveloper) return;
      const effectiveTarget = targetUidOverride !== undefined ? targetUidOverride : activeLogsTargetUid;
      if (reset) setLoadingData(true);
      else setLoadingMore(true);
      try {
        const page = await devListAuditLogsPage({
          pageSize: LOGS_PAGE_SIZE,
          cursor: reset ? null : logsCursor,
          targetUid: effectiveTarget || undefined,
        });
        setLogs((prev) => {
          if (reset) return page.items;
          const existing = new Set(prev.map((l) => l.id));
          return [...prev, ...page.items.filter((l) => !existing.has(l.id))];
        });
        setLogsCursor(page.lastDoc);
        setLogsHasMore(page.hasMore);
        setLogsLoaded(true);
      } catch (err) {
        showToast('err', formatReadableError(err));
      } finally {
        if (reset) setLoadingData(false);
        else setLoadingMore(false);
      }
    },
    [user, isDeveloper, logsCursor, activeLogsTargetUid, showToast],
  );

  // Load server aggregations once on console auth (not on every status filter change)
  useEffect(() => {
    if (!authReady || !user || !isDeveloper) return;
    void refreshStats();
  }, [authReady, user, isDeveloper, refreshStats]);

  // Load initial users page on auth or status filter change
  useEffect(() => {
    if (!authReady || !user || !isDeveloper) return;
    void loadUsersPage(true, filter);
    // Intentionally excludes cursor callbacks so pagination doesn't re-trigger reset
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [authReady, user, isDeveloper, filter]);

  // Lazy-load Developers or Logs only when their tab is opened for the first time
  useEffect(() => {
    if (!authReady || !user || !isDeveloper) return;
    if (tab === 'developers' && !devsLoaded) {
      void loadDevelopersPage(true);
    } else if (tab === 'logs' && !logsLoaded) {
      void loadLogsPage(true);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [authReady, user, isDeveloper, tab, devsLoaded, logsLoaded]);

  const refreshActiveTab = useCallback(async () => {
    if (!user || !isDeveloper) return;
    void refreshStats();
    if (tab === 'users') await loadUsersPage(true, filter);
    else if (tab === 'developers') await loadDevelopersPage(true);
    else await loadLogsPage(true);
  }, [user, isDeveloper, tab, filter, refreshStats, loadUsersPage, loadDevelopersPage, loadLogsPage]);

  const selectedUser = useMemo(
    () => users.find((u) => u.uid === selectedUid) ?? null,
    [users, selectedUid],
  );

  useEffect(() => {
    if (selectedUser) {
      setBanReasonDraft(selectedUser.banReason || '');
    }
  }, [selectedUser?.uid, selectedUser?.banReason]);

  const filteredUsers = useMemo(() => {
    const q = search.trim().toLowerCase();
    return users.filter((u) => {
      if (filter === 'online' && (u.banned || !isPlayerOnline(u, nowMs))) return false;
      if (filter === 'active' && u.banned) return false;
      if (filter === 'banned' && !u.banned) return false;
      if (!q) return true;
      return (
        u.displayName.toLowerCase().includes(q) ||
        u.email.toLowerCase().includes(q) ||
        u.uid.toLowerCase().includes(q)
      );
    });
  }, [users, search, filter, nowMs]);

  const canLookupUidOnServer = useMemo(() => {
    const trimmed = search.trim();
    return (
      trimmed.length >= 6 &&
      FIELD_LIMITS.idPattern.test(trimmed) &&
      !users.some((u) => u.uid === trimmed)
    );
  }, [search, users]);

  const handleLookupUid = async () => {
    const trimmed = search.trim();
    if (!trimmed || !FIELD_LIMITS.idPattern.test(trimmed)) return;
    setBusyAction('lookup_uid');
    try {
      const found = await devLookupUserByUid(trimmed);
      if (!found) {
        showToast('err', `Nenhum jogador encontrado com o UID "${trimmed}".`);
        return;
      }
      setUsers((prev) => [found, ...prev.filter((u) => u.uid !== found.uid)]);
      setSelectedUid(found.uid);
      showToast('ok', `Jogador ${found.displayName} carregado pelo UID.`);
    } catch (err) {
      showToast('err', formatReadableError(err));
    } finally {
      setBusyAction(null);
    }
  };

  const stats = useMemo(() => {
    const hasOwnerDoc = developers.some(
      (d) => d.email.toLowerCase() === BOOTSTRAPPED_DEV_EMAIL.toLowerCase(),
    );
    const localTotal = users.length;
    const localOnline = users.filter((u) => isPlayerOnline(u, nowMs)).length;
    const localBanned = users.filter((u) => u.banned).length;
    const localPoints = users.reduce((acc, u) => acc + u.points, 0);
    const localDevs = developers.length + (hasOwnerDoc ? 0 : 1);

    if (dashboardStats) {
      const serverDevs =
        dashboardStats.developerDocsCount !== null
          ? dashboardStats.developerDocsCount + (devsLoaded && hasOwnerDoc ? 0 : 1)
          : localDevs;
      return {
        total:
          dashboardStats.totalUsers !== null
            ? Math.max(dashboardStats.totalUsers, localTotal)
            : localTotal,
        online: localOnline,
        banned:
          dashboardStats.bannedUsers !== null
            ? Math.max(dashboardStats.bannedUsers, localBanned)
            : localBanned,
        totalPoints:
          dashboardStats.totalPoints !== null
            ? Math.max(dashboardStats.totalPoints, localPoints)
            : localPoints,
        devCount: serverDevs,
      };
    }
    return {
      total: localTotal,
      online: localOnline,
      banned: localBanned,
      totalPoints: localPoints,
      devCount: localDevs,
    };
  }, [dashboardStats, users, developers, devsLoaded, nowMs]);

  const handleCopy = (value: string) => {
    if (!navigator.clipboard) return;
    void navigator.clipboard.writeText(value).then(() => {
      setCopiedId(value);
      window.setTimeout(() => setCopiedId((prev) => (prev === value ? null : prev)), 1500);
    });
  };

  const prependAuditLog = useCallback((entry?: AuditLogDoc | null) => {
    if (!entry) return;
    setLogs((prev) => [entry, ...prev.filter((l) => l.id !== entry.id)]);
  }, []);

  // --- Mutations ---

  const handleToggleBan = async (target: UserAccount, nextBanned: boolean) => {
    if (!user) return;
    setBusyAction('ban');
    try {
      const { auditLog } = await devSetUserBan(user, target, nextBanned, banReasonDraft);
      const reasonApplied = nextBanned
        ? banReasonDraft.trim().slice(0, FIELD_LIMITS.banReasonMax) || 'Violação das regras.'
        : '';
      setUsers((prev) =>
        prev.map((u) =>
          u.uid === target.uid ? { ...u, banned: nextBanned, banReason: reasonApplied } : u,
        ),
      );
      if (target.banned !== nextBanned) {
        setDashboardStats((prev) =>
          prev && prev.bannedUsers !== null
            ? { ...prev, bannedUsers: Math.max(0, prev.bannedUsers + (nextBanned ? 1 : -1)) }
            : prev,
        );
      }
      prependAuditLog(auditLog);
      showToast(
        'ok',
        nextBanned
          ? `${target.displayName} foi banido com sucesso.`
          : `${target.displayName} foi desbanido.`,
      );
    } catch (err) {
      showToast('err', formatReadableError(err));
    } finally {
      setBusyAction(null);
    }
  };

  const handleAdjustPoints = async (
    target: UserAccount,
    mode: 'add' | 'subtract' | 'set',
    amount: number,
  ) => {
    if (!user) return;
    const clean = Math.floor(Number(amount) || 0);
    if (clean < 0 || (mode !== 'set' && clean === 0)) {
      showToast('err', 'Informe uma quantidade válida de pontos.');
      return;
    }
    setBusyAction('points');
    try {
      const { nextPoints, auditLog } = await devAdjustUserPoints(user, target, mode, clean);
      const pointsDelta = nextPoints - target.points;
      setUsers((prev) =>
        prev.map((u) => (u.uid === target.uid ? { ...u, points: nextPoints } : u)),
      );
      setDashboardStats((prev) =>
        prev && prev.totalPoints !== null
          ? { ...prev, totalPoints: Math.max(0, prev.totalPoints + pointsDelta) }
          : prev,
      );
      prependAuditLog(auditLog);
      showToast(
        'ok',
        `Saldo de ${target.displayName} atualizado para ${nextPoints.toLocaleString('pt-BR')} pts.`,
      );
    } catch (err) {
      showToast('err', formatReadableError(err));
    } finally {
      setBusyAction(null);
    }
  };

  const handleToggleItem = async (target: UserAccount, itemId: ItemId, grant: boolean) => {
    if (!user) return;
    setBusyAction(`item:${itemId}`);
    try {
      const { items: nextItems, auditLog } = await devToggleUserItem(user, target, itemId, grant);
      setUsers((prev) =>
        prev.map((u) => (u.uid === target.uid ? { ...u, items: nextItems } : u)),
      );
      prependAuditLog(auditLog);
      showToast(
        'ok',
        grant ? `Item concedido a ${target.displayName}.` : `Item retirado de ${target.displayName}.`,
      );
    } catch (err) {
      showToast('err', formatReadableError(err));
    } finally {
      setBusyAction(null);
    }
  };

  const handleToggleBadge = async (target: UserAccount, badgeId: BadgeId, grant: boolean) => {
    if (!user) return;
    setBusyAction(`badge:${badgeId}`);
    try {
      const res = await devToggleUserBadge(user, target, badgeId, grant);
      setUsers((prev) =>
        prev.map((u) =>
          u.uid === target.uid ? { ...u, badges: res.badges, items: res.items } : u,
        ),
      );
      prependAuditLog(res.auditLog);
      showToast(
        'ok',
        grant
          ? `Badge concedida a ${target.displayName}.`
          : `Badge retirada de ${target.displayName}.`,
      );
    } catch (err) {
      showToast('err', formatReadableError(err));
    } finally {
      setBusyAction(null);
    }
  };

  const handleToggleCharacter = async (
    target: UserAccount,
    characterId: CharacterId,
    grant: boolean,
  ) => {
    if (!user) return;
    setBusyAction(`char:${characterId}`);
    try {
      const res = await devToggleUserCharacter(user, target, characterId, grant);
      setUsers((prev) =>
        prev.map((u) =>
          u.uid === target.uid
            ? {
                ...u,
                unlockedCharacters: res.unlockedCharacters,
                activeCharacter: res.activeCharacter,
              }
            : u,
        ),
      );
      prependAuditLog(res.auditLog);
      showToast(
        'ok',
        grant
          ? `Personagem concedido a ${target.displayName}.`
          : `Personagem retirado de ${target.displayName}.`,
      );
    } catch (err) {
      showToast('err', formatReadableError(err));
    } finally {
      setBusyAction(null);
    }
  };

  const handleEquipCharacter = async (target: UserAccount, characterId: CharacterId) => {
    if (!user) return;
    setBusyAction(`equip:${characterId}`);
    try {
      const res = await devSetActiveCharacter(user, target, characterId);
      setUsers((prev) =>
        prev.map((u) => (u.uid === target.uid ? { ...u, activeCharacter: characterId } : u)),
      );
      prependAuditLog(res?.auditLog);
      showToast('ok', `Personagem equipado em ${target.displayName}.`);
    } catch (err) {
      showToast('err', formatReadableError(err));
    } finally {
      setBusyAction(null);
    }
  };

  const handleCreateUser = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return;
    setBusyAction('create_user');
    try {
      const { account: created, auditLog } = await devCreateUserRecord(
        user,
        newUid,
        newName,
        newEmail,
      );
      setUsers((prev) => [created, ...prev]);
      setSelectedUid(created.uid);
      setDashboardStats((prev) =>
        prev && prev.totalUsers !== null ? { ...prev, totalUsers: prev.totalUsers + 1 } : prev,
      );
      prependAuditLog(auditLog);
      setCreateOpen(false);
      setNewUid('');
      setNewName('');
      setNewEmail('');
      showToast('ok', `Registro de ${created.displayName} criado no Firestore.`);
    } catch (err) {
      showToast('err', formatReadableError(err));
    } finally {
      setBusyAction(null);
    }
  };

  const handleAddDeveloper = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return;
    setBusyAction('add_dev');
    try {
      const { developer, auditLog } = await devAddDeveloper(
        user,
        devUidInput,
        devEmailInput,
        devNoteInput,
      );
      const isNew = !developers.some((d) => d.uid === developer.uid);
      setDevelopers((prev) => [developer, ...prev.filter((d) => d.uid !== developer.uid)]);
      if (isNew) {
        setDashboardStats((prev) =>
          prev && prev.developerDocsCount !== null
            ? { ...prev, developerDocsCount: prev.developerDocsCount + 1 }
            : prev,
        );
      }
      prependAuditLog(auditLog);
      setDevUidInput('');
      setDevEmailInput('');
      setDevNoteInput('');
      showToast('ok', 'Desenvolvedor autorizado com sucesso.');
    } catch (err) {
      showToast('err', formatReadableError(err));
    } finally {
      setBusyAction(null);
    }
  };

  const handleRemoveDeveloper = async (dev: DeveloperRoleDoc) => {
    if (!user || dev.uid === user.uid) return;
    setBusyAction(`rem_dev:${dev.uid}`);
    try {
      const { auditLog } = await devRemoveDeveloper(user, dev.uid, dev.email);
      setConfirmRemoveDevUid(null);
      setDevelopers((prev) => prev.filter((d) => d.uid !== dev.uid));
      setDashboardStats((prev) =>
        prev && prev.developerDocsCount !== null
          ? { ...prev, developerDocsCount: Math.max(0, prev.developerDocsCount - 1) }
          : prev,
      );
      prependAuditLog(auditLog);
      showToast('ok', `Permissão de ${dev.email || dev.uid} removida.`);
    } catch (err) {
      showToast('err', formatReadableError(err));
    } finally {
      setBusyAction(null);
    }
  };

  // --- Auth Gate Views ---

  if (!authReady || devCheckLoading) {
    return (
      <div className="min-h-dvh bg-[#0f1315] text-white/80 flex items-center justify-center p-6 text-sm overflow-auto touch-auto select-text">
        Verificando autenticação e permissões...
      </div>
    );
  }

  if (!user) {
    return (
      <div className="min-h-dvh bg-[#0f1315] text-white flex items-center justify-center p-6 overflow-auto touch-auto select-text">
        <div className="w-full max-w-md bg-[#161b1f] border border-white/10 p-7">
          <div className="flex items-center gap-2.5 text-[#72d665] mb-3">
            <Database className="w-5 h-5" />
            <span className="text-xs font-semibold uppercase tracking-wider">
              Console do Desenvolvedor
            </span>
          </div>
          <h1 className="text-xl font-semibold text-white">
            Banco de Dados · Bloco Vivo
          </h1>
          <p className="mt-2 text-sm text-white/70 leading-relaxed">
            Área isolada do jogo para gerenciar banimentos, pontos, itens e personagens no Firestore. Entre com uma conta Google autorizada.
          </p>

          {authError && (
            <div className="mt-4 p-3 bg-[#361615] border border-[#8f302b] text-xs text-[#ffb4ab]">
              {authError}
            </div>
          )}

          <div className="mt-6 flex flex-col gap-2.5">
            <button
              type="button"
              disabled={authLoading}
              onClick={onSignIn}
              className="w-full flex items-center justify-center gap-2 px-4 py-2.5 bg-[#36853c] hover:bg-[#3f9946] text-white text-sm font-medium cursor-pointer disabled:opacity-60"
            >
              <LogIn className="w-4 h-4" />
              <span>{authLoading ? 'Entrando...' : 'Entrar com Google'}</span>
            </button>
            <button
              type="button"
              onClick={onExitToGame}
              className="w-full flex items-center justify-center gap-2 px-4 py-2.5 bg-[#20272c] hover:bg-[#273036] border border-white/10 text-white/85 text-sm cursor-pointer"
            >
              <ArrowLeft className="w-4 h-4" />
              <span>Voltar ao jogo</span>
            </button>
          </div>
        </div>
      </div>
    );
  }

  if (!isDeveloper) {
    return (
      <div className="min-h-dvh bg-[#0f1315] text-white flex items-center justify-center p-6 overflow-auto touch-auto select-text">
        <div className="w-full max-w-md bg-[#161b1f] border border-white/10 p-7">
          <div className="flex items-center gap-2 text-[#ff8a80] mb-3">
            <Shield className="w-5 h-5" />
            <span className="text-xs font-semibold uppercase tracking-wider">
              Acesso Restrito
            </span>
          </div>
          <h1 className="text-xl font-semibold text-white">
            Conta sem permissão de desenvolvedor
          </h1>
          <p className="mt-2 text-sm text-white/70 leading-relaxed">
            Sua conta Google não está listada na coleção <code className="text-white/90">developers</code> do Firestore. Peça ao administrador para adicionar o seu UID abaixo.
          </p>

          <div className="mt-5 p-3.5 bg-[#0f1315] border border-white/10 space-y-2 text-xs">
            <div>
              <span className="text-white/50">E-mail: </span>
              <span className="text-white/90">{user.email || '—'}</span>
            </div>
            <div className="flex items-center justify-between gap-2">
              <div className="truncate">
                <span className="text-white/50">UID: </span>
                <span className="text-white/90 font-mono">{user.uid}</span>
              </div>
              <button
                type="button"
                onClick={() => handleCopy(user.uid)}
                className="flex items-center gap-1 px-2 py-1 bg-[#20272c] hover:bg-[#2a333a] text-white/85 cursor-pointer shrink-0"
              >
                {copiedId === user.uid ? <Check className="w-3.5 h-3.5 text-[#72d665]" /> : <Copy className="w-3.5 h-3.5" />}
                <span>{copiedId === user.uid ? 'Copiado' : 'Copiar'}</span>
              </button>
            </div>
          </div>

          <div className="mt-6 flex items-center gap-2.5">
            <button
              type="button"
              onClick={onExitToGame}
              className="flex-1 flex items-center justify-center gap-2 px-4 py-2.5 bg-[#20272c] hover:bg-[#2a333a] border border-white/10 text-sm text-white cursor-pointer"
            >
              <ArrowLeft className="w-4 h-4" />
              <span>Voltar ao jogo</span>
            </button>
            <button
              type="button"
              onClick={onSignOut}
              className="flex items-center justify-center gap-2 px-4 py-2.5 bg-[#2a1d1d] hover:bg-[#382323] border border-[#6e302c] text-sm text-[#ffb4ab] cursor-pointer"
            >
              <LogOut className="w-4 h-4" />
              <span>Sair</span>
            </button>
          </div>
        </div>
      </div>
    );
  }

  // --- Authorized Developer Console ---

  return (
    <div className="h-dvh w-full overflow-auto overscroll-contain touch-auto select-text bg-[#0f1315] text-white flex flex-col">
      {/* Top 3-zone bar */}
      <header className="sticky top-0 z-20 shrink-0 bg-[#14191c] border-b border-white/10 px-4 sm:px-6 h-14 flex items-center justify-between gap-4 min-w-0">
        <div className="flex items-center gap-2.5 min-w-0 shrink-0">
          <Database className="w-4.5 h-4.5 text-[#72d665] shrink-0" />
          <div className="leading-tight">
            <div className="text-sm font-semibold text-white whitespace-nowrap">
              Banco de Dados
            </div>
            <div className="text-[11px] text-white/50 hidden sm:block whitespace-nowrap">
              Bloco Vivo · Firestore
            </div>
          </div>
        </div>

        <nav className="flex items-center gap-1 overflow-x-auto" aria-label="Seções do banco de dados">
          <button
            type="button"
            onClick={() => setTab('users')}
            className={`flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium cursor-pointer whitespace-nowrap shrink-0 border-b-2 transition-colors ${
              tab === 'users'
                ? 'border-[#72d665] text-white'
                : 'border-transparent text-white/65 hover:text-white'
            }`}
          >
            <Users className="w-3.5 h-3.5" />
            <span>Jogadores</span>
          </button>
          <button
            type="button"
            onClick={() => setTab('developers')}
            className={`flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium cursor-pointer whitespace-nowrap shrink-0 border-b-2 transition-colors ${
              tab === 'developers'
                ? 'border-[#72d665] text-white'
                : 'border-transparent text-white/65 hover:text-white'
            }`}
          >
            <ShieldCheck className="w-3.5 h-3.5" />
            <span>Desenvolvedores</span>
          </button>
          <button
            type="button"
            onClick={() => setTab('logs')}
            className={`flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium cursor-pointer whitespace-nowrap shrink-0 border-b-2 transition-colors ${
              tab === 'logs'
                ? 'border-[#72d665] text-white'
                : 'border-transparent text-white/65 hover:text-white'
            }`}
          >
            <History className="w-3.5 h-3.5" />
            <span>Histórico</span>
          </button>
        </nav>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            disabled={loadingData}
            onClick={() => void refreshActiveTab()}
            className="flex items-center gap-1.5 px-2.5 py-1.5 bg-[#1e252a] hover:bg-[#262f36] border border-white/10 text-xs text-white cursor-pointer whitespace-nowrap shrink-0 disabled:opacity-50"
            title="Recarregar aba atual do Firestore"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loadingData ? 'animate-spin' : ''}`} />
            <span className="hidden md:inline">Atualizar</span>
          </button>
          <a
            href={FIREBASE_CONSOLE_DATA_URL}
            target="_blank"
            rel="noopener noreferrer"
            className="hidden lg:flex items-center gap-1.5 px-2.5 py-1.5 bg-[#1e252a] hover:bg-[#262f36] border border-white/10 text-xs text-white/90 whitespace-nowrap shrink-0"
            title="Abrir banco diretamente no Firebase Console"
          >
            <span>Firebase Console</span>
            <ExternalLink className="w-3 h-3 text-white/60" />
          </a>
          <button
            type="button"
            onClick={onExitToGame}
            className="flex items-center gap-1.5 px-2.5 py-1.5 bg-[#1e252a] hover:bg-[#262f36] border border-white/10 text-xs text-white/85 cursor-pointer whitespace-nowrap shrink-0"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Jogo</span>
          </button>
          <button
            type="button"
            onClick={onSignOut}
            className="p-1.5 bg-[#1e252a] hover:bg-[#2b2020] border border-white/10 text-white/75 hover:text-[#ffb4ab] cursor-pointer shrink-0"
            aria-label="Sair"
            title={`Sair (${user.email})`}
          >
            <LogOut className="w-3.5 h-3.5" />
          </button>
        </div>
      </header>

      <main className="flex-1 shrink-0 w-full max-w-7xl mx-auto px-4 sm:px-6 py-6 space-y-6">
        {/* Compact KPI Strip */}
        <section className="grid grid-cols-2 lg:grid-cols-4 border border-white/10 bg-[#151a1d] divide-x divide-y lg:divide-y-0 divide-white/10 tabular-nums">
          <div className="p-4">
            <div className="text-xs text-white/55">Jogadores</div>
            <div className="mt-1 flex items-baseline gap-2.5">
              <span className="text-2xl font-semibold text-white">{stats.total}</span>
              <span className="inline-flex items-center gap-1.5 text-[11px] text-[#72d665]">
                <span className={`w-1.5 h-1.5 rounded-full ${stats.online > 0 ? 'bg-[#72d665]' : 'bg-white/25'}`} />
                <span className={stats.online > 0 ? 'text-[#72d665]' : 'text-white/45'}>
                  {stats.online} online
                </span>
              </span>
            </div>
          </div>
          <div className="p-4">
            <div className="text-xs text-white/55">Banidos</div>
            <div className={`mt-1 text-2xl font-semibold ${stats.banned > 0 ? 'text-[#ff8a80]' : 'text-white'}`}>
              {stats.banned}
            </div>
          </div>
          <div className="p-4">
            <div className="text-xs text-white/55">Pontos Totais</div>
            <div className="mt-1 text-2xl font-semibold text-[#ffe082]">
              {stats.totalPoints.toLocaleString('pt-BR')}
            </div>
          </div>
          <div className="p-4">
            <div className="text-xs text-white/55">Desenvolvedores</div>
            <div className="mt-1 text-2xl font-semibold text-[#72d665]">{stats.devCount}</div>
          </div>
        </section>

        {/* Quiet project/console reference strip */}
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-white/55">
          <div className="truncate">
            Projeto <span className="text-white/80 font-mono">{FIREBASE_PROJECT_ID}</span>
            <span className="mx-2" aria-hidden="true">·</span>
            Banco <span className="text-white/80 font-mono">{FIRESTORE_DATABASE_ID}</span>
            <span className="mx-2" aria-hidden="true">·</span>
            Conectado como <span className="text-white/80">{user.email}</span>
          </div>
          <a
            href={FIREBASE_CONSOLE_DATA_URL}
            target="_blank"
            rel="noopener noreferrer"
            className="lg:hidden inline-flex items-center gap-1 text-[#72d665] hover:underline"
          >
            <span>Abrir no Firebase Console</span>
            <ExternalLink className="w-3 h-3" />
          </a>
        </div>

        {/* Inline feedback message */}
        {feedback && (
          <div
            className={`flex items-center justify-between gap-3 px-4 py-2.5 text-xs border ${
              feedback.tone === 'ok'
                ? 'bg-[#142918] border-[#2f6e39] text-[#b4f2a8]'
                : 'bg-[#331615] border-[#8c322d] text-[#ffb4ab]'
            }`}
          >
            <span>{feedback.text}</span>
            <button
              type="button"
              onClick={() => setFeedback(null)}
              className="text-current opacity-75 hover:opacity-100 cursor-pointer"
              aria-label="Fechar aviso"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        )}

        {/* TAB 1: JOGADORES */}
        {tab === 'users' && (
          <div className="space-y-4">
            {/* Search & filters toolbar */}
            <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
              <div className="flex flex-1 items-center gap-2">
                <div className="relative flex-1 max-w-md">
                  <Search className="w-4 h-4 text-white/40 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="text"
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    placeholder="Buscar por nome, e-mail ou UID..."
                    className="w-full pl-9 pr-3 py-2 bg-[#151a1d] border border-white/12 text-xs text-white placeholder:text-white/40 focus:outline-none focus:border-[#72d665]"
                  />
                </div>
                {canLookupUidOnServer && (
                  <button
                    type="button"
                    disabled={busyAction !== null}
                    onClick={() => void handleLookupUid()}
                    className="px-2.5 py-2 bg-[#1f292e] hover:bg-[#29373e] border border-white/12 text-xs text-[#72d665] cursor-pointer whitespace-nowrap disabled:opacity-50"
                    title="Buscar este UID diretamente no servidor"
                  >
                    {busyAction === 'lookup_uid' ? 'Buscando...' : 'Buscar UID'}
                  </button>
                )}
                <div className="flex items-center border border-white/12 bg-[#151a1d] overflow-x-auto">
                  {(['all', 'online', 'active', 'banned'] as UserFilter[]).map((f) => (
                    <button
                      key={f}
                      type="button"
                      onClick={() => setFilter(f)}
                      className={`px-2.5 py-2 text-xs cursor-pointer whitespace-nowrap ${
                        filter === f
                          ? 'bg-[#263138] text-white font-medium'
                          : 'text-white/60 hover:text-white'
                      }`}
                    >
                      {f === 'all'
                        ? 'Todos'
                        : f === 'online'
                        ? 'Online'
                        : f === 'active'
                        ? 'Ativos'
                        : 'Banidos'}
                    </button>
                  ))}
                </div>
              </div>

              <button
                type="button"
                onClick={() => setCreateOpen(true)}
                className="flex items-center justify-center gap-1.5 px-3.5 py-2 bg-[#36853c] hover:bg-[#3f9946] text-xs font-medium text-white cursor-pointer whitespace-nowrap shrink-0"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Novo registro</span>
              </button>
            </div>

            {/* Master-Detail grid */}
            <div className="grid grid-cols-1 lg:grid-cols-[1.05fr_1fr] gap-5 items-start">
              {/* Users Table */}
              <div className="bg-[#151a1d] border border-white/10 overflow-x-auto">
                <table className="w-full text-left text-xs border-collapse">
                  <thead>
                    <tr className="border-b border-white/10 text-white/55">
                      <th className="py-2.5 px-3.5 font-medium">Jogador</th>
                      <th className="py-2.5 px-3 font-medium">Presença</th>
                      <th className="py-2.5 px-3 font-medium">Status</th>
                      <th className="py-2.5 px-3 font-medium text-right hidden sm:table-cell">Jogado</th>
                      <th className="py-2.5 px-3 font-medium text-right">Pontos</th>
                      <th className="py-2.5 px-3 font-medium text-right hidden sm:table-cell">Recorde</th>
                      <th className="py-2.5 px-3.5 font-medium text-right hidden sm:table-cell">Itens</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-white/8 tabular-nums">
                    {filteredUsers.length === 0 ? (
                      <tr>
                        <td colSpan={7} className="py-10 px-4 text-center text-white/50">
                          {loadingData
                            ? 'Carregando jogadores...'
                            : 'Nenhum jogador encontrado. Contas aparecem aqui assim que entram com Google no jogo ou via "Novo registro".'}
                        </td>
                      </tr>
                    ) : (
                      filteredUsers.map((u) => {
                        const active = u.uid === selectedUid;
                        const online = isPlayerOnline(u, nowMs);
                        const lastSeenRef = u.lastSeenAt ?? u.updatedAt;
                        return (
                          <tr
                            key={u.uid}
                            onClick={() => setSelectedUid(u.uid)}
                            className={`cursor-pointer transition-colors ${
                              active ? 'bg-[#1f292e]' : 'hover:bg-white/[0.03]'
                            }`}
                          >
                            <td className="py-2.5 px-3.5 max-w-[200px]">
                              <div className="font-medium text-white truncate">
                                {u.displayName}
                              </div>
                              <div className="text-[11px] text-white/45 truncate">
                                {u.email || u.uid}
                              </div>
                            </td>
                            <td className="py-2.5 px-3 whitespace-nowrap">
                              <div className="flex items-center gap-1.5">
                                <span
                                  className={`w-1.5 h-1.5 rounded-full shrink-0 ${
                                    online ? 'bg-[#72d665]' : 'bg-white/25'
                                  }`}
                                />
                                <span className={online ? 'text-[#72d665] font-medium' : 'text-white/50'}>
                                  {online ? 'Online' : 'Offline'}
                                </span>
                              </div>
                              <div
                                className="text-[10px] text-white/40 mt-0.5"
                                title={formatTimestamp(lastSeenRef)}
                              >
                                {online ? 'Agora no jogo' : formatLastSeen(lastSeenRef, nowMs)}
                              </div>
                            </td>
                            <td className="py-2.5 px-3 whitespace-nowrap">
                              <span
                                className={
                                  u.banned
                                    ? 'text-[#ff8a80] font-medium'
                                    : 'text-[#72d665]'
                                }
                              >
                                {u.banned ? 'Banido' : 'Ativo'}
                              </span>
                            </td>
                            <td
                              className="py-2.5 px-3 text-right text-white/75 whitespace-nowrap hidden sm:table-cell"
                              title="Tempo acumulado com o jogo aberto e visível"
                            >
                              {formatPlayTime(u.playTimeSeconds)}
                            </td>
                            <td className="py-2.5 px-3 text-right text-[#ffe082] font-medium whitespace-nowrap">
                              {u.points.toLocaleString('pt-BR')}
                            </td>
                            <td className="py-2.5 px-3 text-right text-white/75 whitespace-nowrap hidden sm:table-cell">
                              {u.bestScore.toLocaleString('pt-BR')} · O{u.bestWave}
                            </td>
                            <td className="py-2.5 px-3.5 text-right text-white/75 whitespace-nowrap hidden sm:table-cell">
                              {u.items.length}
                            </td>
                          </tr>
                        );
                      })
                    )}
                  </tbody>
                </table>
                {usersHasMore && (
                  <div className="border-t border-white/10 p-3 flex items-center justify-between gap-2 bg-[#121619]">
                    <span className="text-[11px] text-white/50">
                      Exibindo {users.length} jogadores carregados
                    </span>
                    <button
                      type="button"
                      disabled={loadingMore}
                      onClick={() => void loadUsersPage(false, filter)}
                      className="px-3 py-1.5 bg-[#1e262b] hover:bg-[#273239] border border-white/10 text-xs text-white cursor-pointer disabled:opacity-50"
                    >
                      {loadingMore ? 'Carregando...' : 'Carregar mais'}
                    </button>
                  </div>
                )}
              </div>

              {/* Selected Player Editor */}
              <div className="bg-[#151a1d] border border-white/10 p-5 space-y-6">
                {!selectedUser ? (
                  <div className="py-12 text-center text-xs text-white/50">
                    Selecione um jogador na lista ao lado para gerenciar banimento, pontos, itens e personagens.
                  </div>
                ) : (
                  <>
                    {/* Player Header */}
                    <div className="flex items-start justify-between gap-3 border-b border-white/10 pb-4">
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <h2 className="text-base font-semibold text-white truncate">
                            {selectedUser.displayName}
                          </h2>
                          <span
                            className={`text-xs font-medium ${
                              selectedUser.banned ? 'text-[#ff8a80]' : 'text-[#72d665]'
                            }`}
                          >
                            · {selectedUser.banned ? 'Banido' : 'Ativo'}
                          </span>
                        </div>
                        <p className="text-xs text-white/60 truncate mt-0.5">
                          {selectedUser.email || 'Sem e-mail'}
                        </p>
                        <div className="mt-1.5 flex items-center gap-2 text-[11px] text-white/45 font-mono">
                          <span className="truncate">{selectedUser.uid}</span>
                          <button
                            type="button"
                            onClick={() => handleCopy(selectedUser.uid)}
                            className="text-white/60 hover:text-white cursor-pointer shrink-0"
                            title="Copiar UID"
                          >
                            {copiedId === selectedUser.uid ? (
                              <Check className="w-3 h-3 text-[#72d665]" />
                            ) : (
                              <Copy className="w-3 h-3" />
                            )}
                          </button>
                        </div>
                      </div>
                      <div className="text-right text-[11px] text-white/50 tabular-nums shrink-0 space-y-0.5">
                        <div className="inline-flex items-center justify-end gap-1.5">
                          <span
                            className={`w-1.5 h-1.5 rounded-full ${
                              isPlayerOnline(selectedUser, nowMs) ? 'bg-[#72d665]' : 'bg-white/25'
                            }`}
                          />
                          <span
                            className={
                              isPlayerOnline(selectedUser, nowMs)
                                ? 'text-[#72d665] font-medium'
                                : 'text-white/55'
                            }
                          >
                            {isPlayerOnline(selectedUser, nowMs) ? 'Online agora' : 'Offline'}
                          </span>
                        </div>
                        <div>
                          Último acesso: {formatTimestamp(selectedUser.lastSeenAt ?? selectedUser.updatedAt)}
                        </div>
                        <div title="Tempo acumulado com o jogo aberto e visível">
                          Tempo jogado: <span className="text-white/85">{formatPlayTime(selectedUser.playTimeSeconds)}</span>
                        </div>
                        <div>Recorde: {selectedUser.bestScore.toLocaleString('pt-BR')}</div>
                        <div>Melhor onda: {selectedUser.bestWave}</div>
                      </div>
                    </div>

                    {/* Ban Control */}
                    <section className="space-y-2.5">
                      <h3 className="text-xs font-semibold uppercase tracking-wider text-white/60">
                        Banimento
                      </h3>
                      <input
                        type="text"
                        maxLength={FIELD_LIMITS.banReasonMax}
                        value={banReasonDraft}
                        onChange={(e) => setBanReasonDraft(e.target.value)}
                        placeholder="Motivo do banimento (exibido ao jogador)..."
                        className="w-full px-3 py-2 bg-[#0f1315] border border-white/12 text-xs text-white placeholder:text-white/35 focus:outline-none focus:border-white/35"
                      />
                      <div className="flex items-center justify-between gap-3">
                        <span className="text-[11px] text-white/45">
                          {selectedUser.banned
                            ? 'Acesso bloqueado em tempo real no jogo.'
                            : 'Jogador pode iniciar partidas normalmente.'}
                        </span>
                        {selectedUser.banned ? (
                          <button
                            type="button"
                            disabled={busyAction !== null}
                            onClick={() => void handleToggleBan(selectedUser, false)}
                            className="px-3.5 py-1.5 bg-[#2e6e36] hover:bg-[#378241] text-xs font-medium text-white cursor-pointer whitespace-nowrap disabled:opacity-50"
                          >
                            Desbanir usuário
                          </button>
                        ) : (
                          <button
                            type="button"
                            disabled={busyAction !== null}
                            onClick={() => void handleToggleBan(selectedUser, true)}
                            className="flex items-center gap-1.5 px-3.5 py-1.5 bg-[#9e2b25] hover:bg-[#b5332c] text-xs font-medium text-white cursor-pointer whitespace-nowrap disabled:opacity-50"
                          >
                            <Ban className="w-3.5 h-3.5" />
                            <span>Banir usuário</span>
                          </button>
                        )}
                      </div>
                    </section>

                    {/* Points Control */}
                    <section className="space-y-2.5 border-t border-white/10 pt-5">
                      <div className="flex items-baseline justify-between">
                        <h3 className="text-xs font-semibold uppercase tracking-wider text-white/60">
                          Pontos
                        </h3>
                        <span className="text-lg font-semibold text-[#ffe082] tabular-nums">
                          {selectedUser.points.toLocaleString('pt-BR')} pts
                        </span>
                      </div>

                      <div className="flex flex-wrap gap-1.5 tabular-nums">
                        {[100, 500, 1000].map((v) => (
                          <button
                            key={v}
                            type="button"
                            disabled={busyAction !== null}
                            onClick={() => void handleAdjustPoints(selectedUser, 'add', v)}
                            className="px-2.5 py-1 bg-[#1e262b] hover:bg-[#29343b] border border-white/10 text-xs text-[#b4f2a8] cursor-pointer disabled:opacity-50"
                          >
                            +{v.toLocaleString('pt-BR')}
                          </button>
                        ))}
                        <button
                          type="button"
                          disabled={busyAction !== null || selectedUser.points === 0}
                          onClick={() => void handleAdjustPoints(selectedUser, 'subtract', 100)}
                          className="px-2.5 py-1 bg-[#261c1c] hover:bg-[#332222] border border-white/10 text-xs text-[#ffb4ab] cursor-pointer disabled:opacity-40"
                        >
                          -100
                        </button>
                      </div>

                      <div className="flex flex-wrap items-center gap-2">
                        <input
                          type="number"
                          min={0}
                          max={FIELD_LIMITS.maxPoints}
                          value={pointsDraft}
                          onChange={(e) => setPointsDraft(e.target.value)}
                          className="w-28 px-2.5 py-1.5 bg-[#0f1315] border border-white/12 text-xs text-white tabular-nums focus:outline-none focus:border-[#72d665]"
                        />
                        <button
                          type="button"
                          disabled={busyAction !== null}
                          onClick={() =>
                            void handleAdjustPoints(selectedUser, 'add', Number(pointsDraft))
                          }
                          className="px-3 py-1.5 bg-[#2e6e36] hover:bg-[#378241] text-xs font-medium text-white cursor-pointer disabled:opacity-50"
                        >
                          Conceder
                        </button>
                        <button
                          type="button"
                          disabled={busyAction !== null}
                          onClick={() =>
                            void handleAdjustPoints(selectedUser, 'subtract', Number(pointsDraft))
                          }
                          className="px-3 py-1.5 bg-[#7a2c28] hover:bg-[#913530] text-xs font-medium text-white cursor-pointer disabled:opacity-50"
                        >
                          Retirar
                        </button>
                        <button
                          type="button"
                          disabled={busyAction !== null}
                          onClick={() =>
                            void handleAdjustPoints(selectedUser, 'set', Number(pointsDraft))
                          }
                          className="px-3 py-1.5 bg-[#232b30] hover:bg-[#2d373e] border border-white/10 text-xs text-white/90 cursor-pointer disabled:opacity-50"
                        >
                          Definir
                        </button>
                      </div>
                    </section>

                    {/* Items Control */}
                    <section className="space-y-2.5 border-t border-white/10 pt-5">
                      <div className="flex items-baseline justify-between">
                        <h3 className="text-xs font-semibold uppercase tracking-wider text-white/60">
                          Itens ({selectedUser.items.length}/{ITEM_CATALOG.length})
                        </h3>
                        <span className="text-[11px] text-white/45">
                          Melhor espada é equipada automaticamente
                        </span>
                      </div>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                        {ITEM_CATALOG.map((item) => {
                          const owned = selectedUser.items.includes(item.id);
                          const isBusy = busyAction === `item:${item.id}`;
                          return (
                            <div
                              key={item.id}
                              className={`p-2.5 border flex flex-col justify-between gap-2 ${
                                owned
                                  ? 'bg-[#1a241d] border-[#3b6e44]'
                                  : 'bg-[#0f1315] border-white/8'
                              }`}
                            >
                              <div className="flex items-start gap-2">
                                <span
                                  className="w-3 h-3 mt-0.5 shrink-0 border border-black/60"
                                  style={{ backgroundColor: item.swatch }}
                                  aria-hidden="true"
                                />
                                <div className="min-w-0">
                                  <div className="text-xs font-medium text-white leading-tight">
                                    {item.name}
                                  </div>
                                  <div className="text-[11px] text-white/50 mt-0.5 leading-snug">
                                    {item.category} · {item.effect}
                                  </div>
                                </div>
                              </div>
                              <button
                                type="button"
                                disabled={busyAction !== null}
                                onClick={() => void handleToggleItem(selectedUser, item.id, !owned)}
                                className={`w-full py-1 text-[11px] font-medium cursor-pointer disabled:opacity-50 ${
                                  owned
                                    ? 'bg-[#361e1d] hover:bg-[#472625] text-[#ffb4ab] border border-[#6e322e]'
                                    : 'bg-[#1f292e] hover:bg-[#29373e] text-white border border-white/10'
                                }`}
                              >
                                {isBusy ? 'Salvando...' : owned ? 'Retirar' : 'Conceder'}
                              </button>
                            </div>
                          );
                        })}
                      </div>
                    </section>

                    {/* Badges Control */}
                    <section className="space-y-2.5 border-t border-white/10 pt-5">
                      <div className="flex flex-wrap items-baseline justify-between gap-2">
                        <h3 className="text-xs font-semibold uppercase tracking-wider text-white/60">
                          Badges ({selectedUser.badges.length}/{BADGE_CATALOG.length})
                        </h3>
                        <span className="text-[11px] text-white/45">
                          Badges liberam personagens especiais na loja
                        </span>
                      </div>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                        {BADGE_CATALOG.map((badge) => {
                          const owned = selectedUser.badges.includes(badge.id);
                          const isBusy = busyAction === `badge:${badge.id}`;
                          return (
                            <div
                              key={badge.id}
                              className={`p-2.5 border flex flex-col justify-between gap-2 ${
                                owned
                                  ? 'bg-[#1a241d] border-[#3b6e44]'
                                  : 'bg-[#0f1315] border-white/8'
                              }`}
                            >
                              <div className="flex items-start gap-2">
                                <span
                                  className="w-3 h-3 mt-0.5 shrink-0 border border-black/60"
                                  style={{ backgroundColor: badge.color }}
                                  aria-hidden="true"
                                />
                                <div className="min-w-0">
                                  <div className="text-xs font-medium text-white leading-tight">
                                    {badge.name}
                                  </div>
                                  <div className="text-[11px] text-white/50 mt-0.5 leading-snug">
                                    {badge.description}
                                  </div>
                                </div>
                              </div>
                              <button
                                type="button"
                                disabled={busyAction !== null}
                                onClick={() => void handleToggleBadge(selectedUser, badge.id, !owned)}
                                className={`w-full py-1 text-[11px] font-medium cursor-pointer disabled:opacity-50 ${
                                  owned
                                    ? 'bg-[#361e1d] hover:bg-[#472625] text-[#ffb4ab] border border-[#6e322e]'
                                    : 'bg-[#1f292e] hover:bg-[#29373e] text-white border border-white/10'
                                }`}
                              >
                                {isBusy ? 'Salvando...' : owned ? 'Retirar' : 'Conceder'}
                              </button>
                            </div>
                          );
                        })}
                      </div>
                    </section>

                    {/* Characters Control (only non-shop exclusive/special characters can be granted via DB) */}
                    <section className="space-y-2.5 border-t border-white/10 pt-5">
                      <div className="flex flex-wrap items-baseline justify-between gap-2">
                        <h3 className="text-xs font-semibold uppercase tracking-wider text-white/60">
                          Concessão de Personagens ({DB_GRANTABLE_CHARACTER_CATALOG.filter((c) => selectedUser.unlockedCharacters.includes(c.id)).length}/{DB_GRANTABLE_CHARACTER_CATALOG.length})
                        </h3>
                        <span className="text-[11px] text-white/45">
                          Steve, Bow Steve, Large Steve, Ninja Steve e Golden Steve (item Golden_bar) são obtidos na loja; Santa Steve custa 400 pts após a badge Evento Natalino.
                        </span>
                      </div>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                        {DB_GRANTABLE_CHARACTER_CATALOG.map((ch) => {
                          const unlocked = selectedUser.unlockedCharacters.includes(ch.id);
                          const equipped = selectedUser.activeCharacter === ch.id;
                          const onlyOne = unlocked && selectedUser.unlockedCharacters.length <= 1;
                          return (
                            <div
                              key={ch.id}
                              className={`p-2.5 border flex flex-col justify-between gap-2 ${
                                equipped
                                  ? 'bg-[#192820] border-[#66bd59]'
                                  : unlocked
                                  ? 'bg-[#171f23] border-white/18'
                                  : 'bg-[#0f1315] border-white/8'
                              }`}
                            >
                              <div className="flex items-start gap-2">
                                <span
                                  className="w-3.5 h-3.5 mt-0.5 shrink-0 border border-black/60"
                                  style={{ backgroundColor: ch.swatch }}
                                  aria-hidden="true"
                                />
                                <div className="min-w-0">
                                  <div className="text-xs font-medium text-white leading-tight">
                                    {ch.name}
                                    {ch.exclusive && (
                                      <span className="text-[#f7c948] font-normal"> · Exclusivo</span>
                                    )}
                                    {ch.comingSoon && (
                                      <span className="text-[#7ec2ff] font-normal"> · Em breve</span>
                                    )}
                                    {equipped && (
                                      <span className="text-[#72d665] font-normal"> · Em uso</span>
                                    )}
                                  </div>
                                  <div className="text-[11px] text-white/50 mt-0.5 leading-snug">
                                    {ch.description}
                                  </div>
                                </div>
                              </div>
                              <div className="flex items-center gap-1.5">
                                <button
                                  type="button"
                                  disabled={busyAction !== null || onlyOne}
                                  onClick={() =>
                                    void handleToggleCharacter(selectedUser, ch.id, !unlocked)
                                  }
                                  title={
                                    onlyOne
                                      ? 'O jogador precisa manter ao menos 1 personagem.'
                                      : undefined
                                  }
                                  className={`flex-1 py-1 text-[11px] font-medium cursor-pointer disabled:opacity-40 ${
                                    unlocked
                                      ? 'bg-[#361e1d] hover:bg-[#472625] text-[#ffb4ab] border border-[#6e322e]'
                                      : 'bg-[#1f292e] hover:bg-[#29373e] text-white border border-white/10'
                                  }`}
                                >
                                  {unlocked ? 'Retirar' : 'Conceder'}
                                </button>
                                {unlocked && !equipped && (
                                  <button
                                    type="button"
                                    disabled={busyAction !== null}
                                    onClick={() => void handleEquipCharacter(selectedUser, ch.id)}
                                    className="px-2.5 py-1 bg-[#2e6e36] hover:bg-[#378241] text-[11px] font-medium text-white cursor-pointer disabled:opacity-50"
                                  >
                                    Equipar
                                  </button>
                                )}
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    </section>
                  </>
                )}
              </div>
            </div>
          </div>
        )}

        {/* TAB 2: DESENVOLVEDORES */}
        {tab === 'developers' && (
          <div className="grid grid-cols-1 lg:grid-cols-[1fr_1.4fr] gap-5 items-start">
            <form
              onSubmit={(e) => void handleAddDeveloper(e)}
              className="bg-[#151a1d] border border-white/10 p-5 space-y-3.5"
            >
              <div className="flex items-center gap-2 text-sm font-semibold text-white">
                <UserPlus className="w-4 h-4 text-[#72d665]" />
                <span>Autorizar desenvolvedor</span>
              </div>
              <p className="text-xs text-white/55 leading-relaxed">
                Informe o UID e o e-mail Google verificado do desenvolvedor que poderá acessar este console e editar usuários.
              </p>
              <div className="space-y-1">
                <label className="text-xs text-white/70 block">UID do usuário</label>
                <input
                  type="text"
                  required
                  maxLength={FIELD_LIMITS.uidMax}
                  value={devUidInput}
                  onChange={(e) => setDevUidInput(e.target.value)}
                  placeholder="Ex.: aBcDeF123456..."
                  className="w-full px-3 py-2 bg-[#0f1315] border border-white/12 text-xs text-white font-mono focus:outline-none focus:border-[#72d665]"
                />
              </div>
              <div className="space-y-1">
                <label className="text-xs text-white/70 block">E-mail Google</label>
                <input
                  type="email"
                  required
                  maxLength={FIELD_LIMITS.emailMax}
                  value={devEmailInput}
                  onChange={(e) => setDevEmailInput(e.target.value)}
                  placeholder="dev@exemplo.com"
                  className="w-full px-3 py-2 bg-[#0f1315] border border-white/12 text-xs text-white focus:outline-none focus:border-[#72d665]"
                />
              </div>
              <div className="space-y-1">
                <label className="text-xs text-white/70 block">Nota (opcional)</label>
                <input
                  type="text"
                  maxLength={FIELD_LIMITS.noteMax}
                  value={devNoteInput}
                  onChange={(e) => setDevNoteInput(e.target.value)}
                  placeholder="Ex.: Moderador da comunidade"
                  className="w-full px-3 py-2 bg-[#0f1315] border border-white/12 text-xs text-white focus:outline-none focus:border-[#72d665]"
                />
              </div>
              <button
                type="submit"
                disabled={busyAction !== null}
                className="w-full py-2 bg-[#36853c] hover:bg-[#3f9946] text-xs font-medium text-white cursor-pointer disabled:opacity-50"
              >
                {busyAction === 'add_dev' ? 'Adicionando...' : 'Adicionar desenvolvedor'}
              </button>
            </form>

            <div className="bg-[#151a1d] border border-white/10 overflow-x-auto">
              <table className="w-full text-left text-xs border-collapse">
                <thead>
                  <tr className="border-b border-white/10 text-white/55">
                    <th className="py-2.5 px-3.5 font-medium">E-mail / UID</th>
                    <th className="py-2.5 px-3 font-medium">Nota</th>
                    <th className="py-2.5 px-3.5 font-medium text-right">Ação</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/8">
                  <tr>
                    <td className="py-3 px-3.5">
                      <div className="font-medium text-white">{BOOTSTRAPPED_DEV_EMAIL}</div>
                      <div className="text-[11px] text-[#72d665]">
                        Proprietário principal (regra de segurança)
                      </div>
                    </td>
                    <td className="py-3 px-3 text-white/55">Acesso permanente</td>
                    <td className="py-3 px-3.5 text-right text-white/35">—</td>
                  </tr>
                  {developers.map((d) => {
                    const isSelf = d.uid === user.uid;
                    const confirming = confirmRemoveDevUid === d.uid;
                    return (
                      <tr key={d.uid}>
                        <td className="py-3 px-3.5">
                          <div className="font-medium text-white">{d.email || '—'}</div>
                          <div className="text-[11px] text-white/45 font-mono">{d.uid}</div>
                        </td>
                        <td className="py-3 px-3 text-white/70">{d.note || '—'}</td>
                        <td className="py-3 px-3.5 text-right whitespace-nowrap">
                          {isSelf ? (
                            <span className="text-[11px] text-white/40">Você</span>
                          ) : confirming ? (
                            <div className="inline-flex items-center gap-1.5">
                              <button
                                type="button"
                                disabled={busyAction !== null}
                                onClick={() => void handleRemoveDeveloper(d)}
                                className="px-2 py-1 bg-[#9e2b25] hover:bg-[#b5332c] text-[11px] text-white cursor-pointer"
                              >
                                Confirmar
                              </button>
                              <button
                                type="button"
                                onClick={() => setConfirmRemoveDevUid(null)}
                                className="px-2 py-1 bg-[#232b30] text-[11px] text-white/80 cursor-pointer"
                              >
                                Cancelar
                              </button>
                            </div>
                          ) : (
                            <button
                              type="button"
                              onClick={() => setConfirmRemoveDevUid(d.uid)}
                              className="inline-flex items-center gap-1 text-[#ff8a80] hover:underline cursor-pointer"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                              <span>Remover</span>
                            </button>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
              {devsHasMore && (
                <div className="border-t border-white/10 p-3 flex items-center justify-end bg-[#121619]">
                  <button
                    type="button"
                    disabled={loadingMore}
                    onClick={() => void loadDevelopersPage(false)}
                    className="px-3 py-1.5 bg-[#1e262b] hover:bg-[#273239] border border-white/10 text-xs text-white cursor-pointer disabled:opacity-50"
                  >
                    {loadingMore ? 'Carregando...' : 'Carregar mais desenvolvedores'}
                  </button>
                </div>
              )}
            </div>
          </div>
        )}

        {/* TAB 3: HISTÓRICO (AUDIT LOGS) */}
        {tab === 'logs' && (
          <div className="space-y-3">
            <form
              onSubmit={(e) => {
                e.preventDefault();
                const cleaned = logsTargetUid.trim();
                if (cleaned && !FIELD_LIMITS.idPattern.test(cleaned)) {
                  showToast('err', 'UID inválido. Use apenas letras, números, hífen ou sublinhado.');
                  return;
                }
                setActiveLogsTargetUid(cleaned);
                void loadLogsPage(true, cleaned);
              }}
              className="flex flex-wrap items-center gap-2 bg-[#151a1d] border border-white/10 p-3"
            >
              <div className="relative flex-1 min-w-[200px]">
                <Search className="w-3.5 h-3.5 text-white/40 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  maxLength={FIELD_LIMITS.uidMax}
                  value={logsTargetUid}
                  onChange={(e) => setLogsTargetUid(e.target.value)}
                  placeholder="Filtrar histórico por UID do jogador..."
                  className="w-full pl-8 pr-3 py-1.5 bg-[#0f1315] border border-white/12 text-xs text-white font-mono focus:outline-none focus:border-[#72d665]"
                />
              </div>
              <button
                type="submit"
                disabled={loadingData}
                className="px-3 py-1.5 bg-[#36853c] hover:bg-[#3f9946] text-xs font-medium text-white cursor-pointer disabled:opacity-50"
              >
                Filtrar
              </button>
              {activeLogsTargetUid && (
                <button
                  type="button"
                  onClick={() => {
                    setLogsTargetUid('');
                    setActiveLogsTargetUid('');
                    void loadLogsPage(true, '');
                  }}
                  className="px-3 py-1.5 bg-[#232b30] hover:bg-[#2c363c] text-xs text-white/80 cursor-pointer"
                >
                  Limpar
                </button>
              )}
            </form>

            <div className="bg-[#151a1d] border border-white/10 overflow-x-auto">
              <table className="w-full text-left text-xs border-collapse">
                <thead>
                  <tr className="border-b border-white/10 text-white/55">
                    <th className="py-2.5 px-3.5 font-medium">Data</th>
                    <th className="py-2.5 px-3 font-medium">Ação</th>
                    <th className="py-2.5 px-3 font-medium">Autor</th>
                    <th className="py-2.5 px-3 font-medium">Alvo (UID)</th>
                    <th className="py-2.5 px-3.5 font-medium">Detalhe</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/8 tabular-nums">
                  {logs.length === 0 ? (
                    <tr>
                      <td colSpan={5} className="py-10 px-4 text-center text-white/50">
                        {loadingData
                          ? 'Carregando histórico...'
                          : activeLogsTargetUid
                            ? `Nenhum registro encontrado para o UID "${activeLogsTargetUid}".`
                            : 'Nenhuma ação administrativa registrada ainda.'}
                      </td>
                    </tr>
                  ) : (
                    logs.map((log) => (
                      <tr key={log.id} className="hover:bg-white/[0.02]">
                        <td className="py-2.5 px-3.5 text-white/60 whitespace-nowrap">
                          {formatTimestamp(log.createdAt)}
                        </td>
                        <td className="py-2.5 px-3 whitespace-nowrap font-medium text-white">
                          {ACTION_LABELS[log.action] ?? log.action}
                        </td>
                        <td className="py-2.5 px-3 text-white/75 whitespace-nowrap">
                          {log.actorEmail || log.actorUid}
                        </td>
                        <td className="py-2.5 px-3 whitespace-nowrap">
                          <button
                            type="button"
                            onClick={() => {
                              setLogsTargetUid(log.targetUid);
                              setActiveLogsTargetUid(log.targetUid);
                              void loadLogsPage(true, log.targetUid);
                            }}
                            title="Filtrar histórico por este jogador"
                            className="text-white/55 hover:text-[#72d665] font-mono text-[11px] cursor-pointer"
                          >
                            {log.targetUid}
                          </button>
                        </td>
                        <td className="py-2.5 px-3.5 text-white/85">{log.detail}</td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
              {logsHasMore && (
                <div className="border-t border-white/10 p-3 flex items-center justify-between gap-2 bg-[#121619]">
                  <span className="text-[11px] text-white/50">
                    Exibindo {logs.length} registros
                  </span>
                  <button
                    type="button"
                    disabled={loadingMore}
                    onClick={() => void loadLogsPage(false)}
                    className="px-3 py-1.5 bg-[#1e262b] hover:bg-[#273239] border border-white/10 text-xs text-white cursor-pointer disabled:opacity-50"
                  >
                    {loadingMore ? 'Carregando...' : 'Carregar mais registros'}
                  </button>
                </div>
              )}
            </div>
          </div>
        )}
      </main>

      {/* Modal: Novo registro manual */}
      {createOpen && (
        <div className="fixed inset-0 z-40 bg-black/70 flex items-center justify-center p-4">
          <form
            onSubmit={(e) => void handleCreateUser(e)}
            className="w-full max-w-md bg-[#161b1f] border border-white/15 p-6 space-y-4"
          >
            <div className="flex items-center justify-between">
              <h2 className="text-base font-semibold text-white">Novo registro de usuário</h2>
              <button
                type="button"
                onClick={() => setCreateOpen(false)}
                className="text-white/60 hover:text-white cursor-pointer"
                aria-label="Fechar"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <p className="text-xs text-white/60">
              Pré-registre um usuário pelo UID para banir ou conceder itens, pontos e personagens antes mesmo do primeiro login.
            </p>
            <div className="space-y-1">
              <label className="text-xs text-white/75 block">UID</label>
              <input
                type="text"
                required
                maxLength={FIELD_LIMITS.uidMax}
                value={newUid}
                onChange={(e) => setNewUid(e.target.value)}
                placeholder="Ex.: jogador_123"
                className="w-full px-3 py-2 bg-[#0f1315] border border-white/12 text-xs text-white font-mono focus:outline-none focus:border-[#72d665]"
              />
            </div>
            <div className="space-y-1">
              <label className="text-xs text-white/75 block">Nome de exibição</label>
              <input
                type="text"
                required
                maxLength={FIELD_LIMITS.displayNameMax}
                value={newName}
                onChange={(e) => setNewName(e.target.value)}
                placeholder="Ex.: Steve Brasileiro"
                className="w-full px-3 py-2 bg-[#0f1315] border border-white/12 text-xs text-white focus:outline-none focus:border-[#72d665]"
              />
            </div>
            <div className="space-y-1">
              <label className="text-xs text-white/75 block">E-mail</label>
              <input
                type="email"
                required
                maxLength={FIELD_LIMITS.emailMax}
                value={newEmail}
                onChange={(e) => setNewEmail(e.target.value)}
                placeholder="jogador@exemplo.com"
                className="w-full px-3 py-2 bg-[#0f1315] border border-white/12 text-xs text-white focus:outline-none focus:border-[#72d665]"
              />
            </div>
            <div className="flex items-center justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setCreateOpen(false)}
                className="px-3.5 py-2 bg-[#232b30] text-xs text-white/85 cursor-pointer"
              >
                Cancelar
              </button>
              <button
                type="submit"
                disabled={busyAction !== null}
                className="px-4 py-2 bg-[#36853c] hover:bg-[#3f9946] text-xs font-medium text-white cursor-pointer disabled:opacity-50"
              >
                {busyAction === 'create_user' ? 'Criando...' : 'Criar registro'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
