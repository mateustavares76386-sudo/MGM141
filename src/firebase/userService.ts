import { User } from 'firebase/auth';
import {
  arrayUnion,
  collection,
  doc,
  DocumentData,
  documentId,
  getAggregateFromServer,
  getCountFromServer,
  getDoc,
  getDocFromCache,
  getDocFromServer,
  getDocs,
  increment,
  limit,
  onSnapshot,
  orderBy,
  query,
  QueryConstraint,
  QueryDocumentSnapshot,
  runTransaction,
  serverTimestamp,
  setDoc,
  startAfter,
  sum,
  Timestamp,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import {
  ALLOWED_BADGE_IDS,
  ALLOWED_CHARACTER_IDS,
  ALLOWED_ITEM_IDS,
  AuditAction,
  BadgeId,
  BOOTSTRAPPED_DEV_EMAIL,
  CharacterId,
  FIELD_LIMITS,
  FIRESTORE_ALLOWED_CHARACTER_TOKENS,
  FIRESTORE_ALLOWED_ITEM_TOKENS,
  FIRESTORE_DB_GRANTABLE_TOKENS,
  getBadgeMeta,
  getCharacterMeta,
  getItemMeta,
  ItemId,
  normalizeBadgeId,
  normalizeCharacterId,
  normalizeItemId,
  SHOP_ONLY_CHARACTER_IDS,
} from './catalog';
import { auth, db, handleFirestoreError, OperationType } from './config';

export interface UserAccount {
  uid: string;
  displayName: string;
  email: string;
  banned: boolean;
  banReason: string;
  points: number;
  bestScore: number;
  bestWave: number;
  activeCharacter: CharacterId;
  unlockedCharacters: CharacterId[];
  items: ItemId[];
  badges: BadgeId[];
  isOnline: boolean;
  lastSeenAt: Timestamp | null;
  playTimeSeconds: number;
  createdAt: Timestamp | null;
  updatedAt: Timestamp | null;
}

export interface DeveloperRoleDoc {
  uid: string;
  email: string;
  addedBy: string;
  note: string;
  createdAt: Timestamp | null;
}

export interface AuditLogDoc {
  id: string;
  actorUid: string;
  actorEmail: string;
  targetUid: string;
  action: AuditAction;
  detail: string;
  createdAt: Timestamp | null;
}

function clampString(val: string, max: number, fallback = ''): string {
  const trimmed = (val || '').trim();
  if (!trimmed) return fallback;
  return trimmed.slice(0, max);
}

function makeLogId(): string {
  const rand = Math.random().toString(36).slice(2, 10);
  return `log_${Date.now()}_${rand}`;
}

const CANONICAL_USER_KEYS = [
  'uid',
  'displayName',
  'email',
  'banned',
  'banReason',
  'points',
  'bestScore',
  'bestWave',
  'activeCharacter',
  'unlockedCharacters',
  'items',
  'badges',
  'isOnline',
  'lastSeenAt',
  'playTimeSeconds',
  'createdAt',
  'updatedAt',
] as const;

const CANONICAL_USER_KEY_SET = new Set<string>(CANONICAL_USER_KEYS);

function parseSafeInt(
  raw: unknown,
  min = 0,
  max: number = FIELD_LIMITS.maxPoints,
  fallback = min,
): number {
  if (typeof raw === 'number' && Number.isFinite(raw)) {
    return Math.max(min, Math.min(max, Math.floor(raw)));
  }
  if (typeof raw === 'string') {
    const cleaned = raw.trim().replace(/[^\d.,-]/g, '');
    if (!cleaned) return fallback;
    // Handle thousand-grouped numbers like "17.838", "17.838 pts", or "17,838"
    let normalized = cleaned;
    if (/^-?\d{1,3}(\.\d{3})+$/.test(cleaned)) {
      normalized = cleaned.replace(/\./g, '');
    } else if (/^-?\d{1,3}(,\d{3})+$/.test(cleaned)) {
      normalized = cleaned.replace(/,/g, '');
    } else if (cleaned.includes(',') && !cleaned.includes('.')) {
      normalized = cleaned.replace(',', '.');
    } else {
      normalized = cleaned.replace(/,/g, '');
    }
    const n = Number(normalized);
    if (Number.isFinite(n)) {
      return Math.max(min, Math.min(max, Math.floor(n)));
    }
  }
  return fallback;
}

function isTimestampLike(v: unknown): v is Timestamp {
  if (v instanceof Timestamp) return true;
  return (
    typeof v === 'object' &&
    v !== null &&
    typeof (v as { toMillis?: unknown }).toMillis === 'function' &&
    typeof (v as { seconds?: unknown }).seconds === 'number' &&
    typeof (v as { nanoseconds?: unknown }).nanoseconds === 'number'
  );
}

function detectUserDocSchemaIssues(uid: string, raw: Record<string, unknown>): string[] {
  const issues: string[] = [];
  const keys = Object.keys(raw);
  for (const req of CANONICAL_USER_KEYS) {
    if (req === 'badges' || req === 'isOnline' || req === 'lastSeenAt' || req === 'playTimeSeconds') continue; // Optional for legacy docs until updated
    if (!(req in raw)) issues.push(`missing:${req}`);
  }
  for (const k of keys) {
    if (!CANONICAL_USER_KEY_SET.has(k)) issues.push(`extra:${k}`);
  }
  if (typeof raw.uid !== 'string' || raw.uid !== uid || !FIELD_LIMITS.idPattern.test(raw.uid)) {
    issues.push('bad:uid');
  }
  if (
    typeof raw.displayName !== 'string' ||
    raw.displayName.length < 1 ||
    raw.displayName.length > FIELD_LIMITS.displayNameMax
  ) {
    issues.push('bad:displayName');
  }
  if (
    typeof raw.email !== 'string' ||
    raw.email.length < 3 ||
    raw.email.length > FIELD_LIMITS.emailMax
  ) {
    issues.push('bad:email');
  }
  if (typeof raw.banned !== 'boolean') issues.push('bad:banned');
  if (typeof raw.banReason !== 'string' || raw.banReason.length > FIELD_LIMITS.banReasonMax) {
    issues.push('bad:banReason');
  }
  if (
    typeof raw.points !== 'number' ||
    !Number.isFinite(raw.points) ||
    raw.points < 0 ||
    raw.points > FIELD_LIMITS.maxPoints
  ) {
    issues.push('bad:points');
  }
  if (
    typeof raw.bestScore !== 'number' ||
    !Number.isFinite(raw.bestScore) ||
    raw.bestScore < 0 ||
    raw.bestScore > FIELD_LIMITS.maxPoints
  ) {
    issues.push('bad:bestScore');
  }
  if (
    typeof raw.bestWave !== 'number' ||
    !Number.isFinite(raw.bestWave) ||
    raw.bestWave < 1 ||
    raw.bestWave > FIELD_LIMITS.maxBestWave
  ) {
    issues.push('bad:bestWave');
  }
  if (
    typeof raw.activeCharacter !== 'string' ||
    !FIRESTORE_ALLOWED_CHARACTER_TOKENS.has(raw.activeCharacter)
  ) {
    issues.push('bad:activeCharacter');
  }
  if (
    !Array.isArray(raw.unlockedCharacters) ||
    raw.unlockedCharacters.length < 1 ||
    raw.unlockedCharacters.length > FIELD_LIMITS.maxCharacters ||
    raw.unlockedCharacters.some(
      (c) => typeof c !== 'string' || !FIRESTORE_ALLOWED_CHARACTER_TOKENS.has(c),
    ) ||
    (typeof raw.activeCharacter === 'string' &&
      !raw.unlockedCharacters.includes(raw.activeCharacter))
  ) {
    issues.push('bad:unlockedCharacters');
  }
  if (
    !Array.isArray(raw.items) ||
    raw.items.length > FIELD_LIMITS.maxItems ||
    raw.items.some((it) => typeof it !== 'string' || !FIRESTORE_ALLOWED_ITEM_TOKENS.has(it))
  ) {
    issues.push('bad:items');
  }
  if (
    'badges' in raw &&
    (!Array.isArray(raw.badges) ||
      raw.badges.length > FIELD_LIMITS.maxBadges ||
      raw.badges.some((b) => typeof b !== 'string' || !ALLOWED_BADGE_IDS.has(b)))
  ) {
    issues.push('bad:badges');
  }
  if ('isOnline' in raw && typeof raw.isOnline !== 'boolean') {
    issues.push('bad:isOnline');
  }
  if ('lastSeenAt' in raw && raw.lastSeenAt !== null && !isTimestampLike(raw.lastSeenAt)) {
    issues.push('bad:lastSeenAt');
  }
  if (
    'playTimeSeconds' in raw &&
    (typeof raw.playTimeSeconds !== 'number' ||
      !Number.isInteger(raw.playTimeSeconds) ||
      raw.playTimeSeconds < 0 ||
      raw.playTimeSeconds > 100_000_000)
  ) {
    issues.push('bad:playTimeSeconds');
  }
  if (!isTimestampLike(raw.createdAt)) issues.push('bad:createdAt');
  if (!isTimestampLike(raw.updatedAt)) issues.push('bad:updatedAt');
  return issues;
}

function buildCanonicalUserDoc(
  uid: string,
  raw: Record<string, unknown>,
  overrides: Partial<{
    displayName: string;
    banned: boolean;
    banReason: string;
    points: number;
    bestScore: number;
    bestWave: number;
    activeCharacter: CharacterId;
    unlockedCharacters: CharacterId[];
    items: ItemId[];
    badges: BadgeId[];
  }>,
  fallbackEmail?: string | null,
): Record<string, unknown> {
  const parsed = parseUserAccount(uid, raw);
  const rawEmail =
    typeof raw.email === 'string' &&
    raw.email.length >= 3 &&
    raw.email.length <= FIELD_LIMITS.emailMax
      ? raw.email
      : '';
  const email =
    rawEmail ||
    clampString(fallbackEmail || '', FIELD_LIMITS.emailMax) ||
    `${uid.slice(0, 24)}@local.user`;

  const unlockedInput = overrides.unlockedCharacters ?? parsed.unlockedCharacters;
  const unlockedUnique = Array.from(new Set<string>(unlockedInput))
    .filter((c) => FIRESTORE_ALLOWED_CHARACTER_TOKENS.has(c))
    .slice(0, FIELD_LIMITS.maxCharacters);
  if (unlockedUnique.length === 0) unlockedUnique.push('steve');

  const requestedActive = overrides.activeCharacter ?? parsed.activeCharacter;
  const activeCharacter: string = unlockedUnique.includes(requestedActive)
    ? requestedActive
    : unlockedUnique[0];

  const isBootstrappedDev =
    auth.currentUser?.email?.toLowerCase() === BOOTSTRAPPED_DEV_EMAIL.toLowerCase();
  let itemsUnique: ItemId[];
  if (overrides.items !== undefined) {
    itemsUnique = Array.from(new Set<ItemId>(overrides.items))
      .filter((it) => ALLOWED_ITEM_IDS.has(it))
      .slice(0, FIELD_LIMITS.maxItems);
  } else if (isBootstrappedDev) {
    itemsUnique = Array.from(new Set<ItemId>(parsed.items))
      .filter((it) => ALLOWED_ITEM_IDS.has(it))
      .slice(0, FIELD_LIMITS.maxItems);
    if (itemsUnique.length === 0 && (!Array.isArray(raw.items) || raw.items.length > 0)) {
      itemsUnique = ['diamond_sword'];
    }
  } else {
    const literalRawItems = Array.isArray(raw.items)
      ? raw.items.filter(
          (it): it is ItemId => typeof it === 'string' && FIRESTORE_ALLOWED_ITEM_TOKENS.has(it),
        )
      : [];
    itemsUnique = Array.from(new Set<ItemId>(literalRawItems)).slice(0, FIELD_LIMITS.maxItems);
    if (itemsUnique.length === 0 && !Array.isArray(raw.items)) {
      itemsUnique = ['diamond_sword'];
    }
  }

  const banned = overrides.banned ?? parsed.banned;
  const rawBanReasonValid =
    typeof raw.banReason === 'string' && raw.banReason.length <= FIELD_LIMITS.banReasonMax;
  const banReason =
    overrides.banReason !== undefined
      ? clampString(overrides.banReason, FIELD_LIMITS.banReasonMax, '')
      : rawBanReasonValid
        ? (raw.banReason as string)
        : clampString(parsed.banReason, FIELD_LIMITS.banReasonMax, '');

  const rawDisplayNameValid =
    typeof raw.displayName === 'string' &&
    raw.displayName.length >= 1 &&
    raw.displayName.length <= FIELD_LIMITS.displayNameMax;
  const displayName =
    overrides.displayName !== undefined
      ? clampString(overrides.displayName, FIELD_LIMITS.displayNameMax, 'Jogador')
      : rawDisplayNameValid
        ? (raw.displayName as string)
        : clampString(parsed.displayName, FIELD_LIMITS.displayNameMax, 'Jogador');

  const badgesUnique = Array.from(new Set<BadgeId>(overrides.badges ?? parsed.badges))
    .filter((b) => ALLOWED_BADGE_IDS.has(b))
    .slice(0, FIELD_LIMITS.maxBadges);

  const canonical: Record<string, unknown> = {
    uid,
    displayName,
    email,
    banned,
    banReason,
    points: Math.max(0, Math.min(FIELD_LIMITS.maxPoints, Math.floor(overrides.points ?? parsed.points))),
    bestScore: Math.max(
      0,
      Math.min(FIELD_LIMITS.maxPoints, Math.floor(overrides.bestScore ?? parsed.bestScore)),
    ),
    bestWave: Math.max(
      1,
      Math.min(FIELD_LIMITS.maxBestWave, Math.floor(overrides.bestWave ?? parsed.bestWave)),
    ),
    activeCharacter,
    unlockedCharacters: unlockedUnique,
    items: itemsUnique,
    badges: badgesUnique,
    createdAt: isTimestampLike(raw.createdAt) ? raw.createdAt : serverTimestamp(),
    updatedAt: serverTimestamp(),
  };
  if (typeof raw.isOnline === 'boolean') canonical.isOnline = raw.isOnline;
  if (isTimestampLike(raw.lastSeenAt)) canonical.lastSeenAt = raw.lastSeenAt;
  else if ('lastSeenAt' in raw) canonical.lastSeenAt = serverTimestamp();
  if (typeof raw.playTimeSeconds === 'number' && Number.isFinite(raw.playTimeSeconds) && raw.playTimeSeconds >= 0) {
    canonical.playTimeSeconds = Math.min(100_000_000, Math.floor(raw.playTimeSeconds));
  }
  return canonical;
}

function isPermissionDeniedError(err: unknown): boolean {
  const code = (err as { code?: string })?.code || '';
  const msg = err instanceof Error ? err.message : String(err);
  return (
    code === 'permission-denied' ||
    msg.includes('permission-denied') ||
    msg.includes('Missing or insufficient permissions')
  );
}

function isOfflineOrUnavailableError(err: unknown): boolean {
  const code = ((err as { code?: string })?.code || '').toLowerCase();
  const msg = (err instanceof Error ? err.message : String(err)).toLowerCase();
  return (
    code === 'unavailable' ||
    msg.includes('offline') ||
    msg.includes('unavailable') ||
    msg.includes('network') ||
    msg.includes('failed to get document')
  );
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function buildSafeDiagnosticTag(
  opName: string,
  issues: string[],
  raw: Record<string, unknown>,
  extra?: string,
): string {
  const parts = [`op=${opName}`];
  if (issues.length > 0) parts.push(`schema=${issues.join(',')}`);
  else parts.push(`keys=${Object.keys(raw).sort().join(',')}`);
  if (extra) parts.push(extra);
  return ` [${parts.join(' | ')}]`;
}

async function stageUserBatchUpdate(
  batch: ReturnType<typeof writeBatch>,
  uid: string,
  fallbackEmail: string,
  partialUpdate: Record<string, unknown>,
  canonicalOverrides: Parameters<typeof buildCanonicalUserDoc>[2],
): Promise<{ issues: string[]; raw: Record<string, unknown> }> {
  const ref = doc(db, 'users', uid);
  const snap = await getDoc(ref);
  if (snap.exists()) {
    const raw = snap.data() as Record<string, unknown>;
    const issues = detectUserDocSchemaIssues(uid, raw);
    if (issues.length > 0) {
      batch.set(ref, buildCanonicalUserDoc(uid, raw, canonicalOverrides, fallbackEmail));
      return { issues, raw };
    }
    batch.update(ref, {
      ...partialUpdate,
      updatedAt: serverTimestamp(),
    });
    return { issues, raw };
  }
  batch.update(ref, {
    ...partialUpdate,
    updatedAt: serverTimestamp(),
  });
  return { issues: ['missing_doc'], raw: {} };
}

// Remembers the exact Firestore string token (e.g. "golden steve" vs "golden_steve") stored in a user's doc
const rawCharTokenCache = new Map<string, Map<CharacterId, string>>();

function findExactStoredCharacterToken(
  rawUnlocked: unknown,
  characterId: CharacterId,
): string | null {
  if (!Array.isArray(rawUnlocked)) return null;
  for (const entry of rawUnlocked) {
    if (
      typeof entry === 'string' &&
      FIRESTORE_ALLOWED_CHARACTER_TOKENS.has(entry) &&
      normalizeCharacterId(entry) === characterId
    ) {
      return entry;
    }
  }
  return null;
}

function getCachedCharacterToken(uid: string, characterId: CharacterId): string {
  return rawCharTokenCache.get(uid)?.get(characterId) ?? characterId;
}

function parseUserAccount(uid: string, raw: Record<string, unknown>): UserAccount {
  const tokenMap = new Map<CharacterId, string>();
  const unlockedSet = new Set<CharacterId>();
  const unlockedRaw = Array.isArray(raw.unlockedCharacters) ? raw.unlockedCharacters : ['steve'];

  for (const entry of unlockedRaw) {
    const normalized = normalizeCharacterId(entry);
    if (normalized) {
      unlockedSet.add(normalized);
      if (
        typeof entry === 'string' &&
        FIRESTORE_ALLOWED_CHARACTER_TOKENS.has(entry) &&
        !tokenMap.has(normalized)
      ) {
        tokenMap.set(normalized, entry);
      }
    }
  }

  // Honor manual Firebase Console fields named `character` or `characters` ONLY for non-shop grantable characters
  // (steve, bow_steve, large_steve and ninja_steve are obtained strictly via shop points)
  const extraCharSources: unknown[] = [];
  if (typeof raw.character === 'string') extraCharSources.push(raw.character);
  else if (Array.isArray(raw.character)) extraCharSources.push(...raw.character);
  if (typeof raw.characters === 'string') extraCharSources.push(raw.characters);
  else if (Array.isArray(raw.characters)) extraCharSources.push(...raw.characters);

  for (const extra of extraCharSources) {
    const normalized = normalizeCharacterId(extra);
    if (normalized && !SHOP_ONLY_CHARACTER_IDS.has(normalized)) {
      unlockedSet.add(normalized);
      if (
        typeof extra === 'string' &&
        FIRESTORE_DB_GRANTABLE_TOKENS.has(extra) &&
        !tokenMap.has(normalized)
      ) {
        tokenMap.set(normalized, extra);
      }
    }
  }

  const activeNormalized = normalizeCharacterId(raw.activeCharacter);
  if (
    activeNormalized &&
    typeof raw.activeCharacter === 'string' &&
    !SHOP_ONLY_CHARACTER_IDS.has(activeNormalized)
  ) {
    unlockedSet.add(activeNormalized);
    if (
      FIRESTORE_DB_GRANTABLE_TOKENS.has(raw.activeCharacter) &&
      !tokenMap.has(activeNormalized)
    ) {
      tokenMap.set(activeNormalized, raw.activeCharacter);
    }
  }

  rawCharTokenCache.set(uid, tokenMap);

  const unlocked = Array.from(unlockedSet).slice(0, FIELD_LIMITS.maxCharacters);
  if (unlocked.length === 0) unlocked.push('steve');

  const activeCharacter: CharacterId =
    activeNormalized && unlocked.includes(activeNormalized) ? activeNormalized : unlocked[0];

  const itemsRaw = Array.isArray(raw.items)
    ? raw.items
    : typeof raw.items === 'string'
      ? [raw.items]
      : ['diamond_sword'];
  const itemsSet = new Set<ItemId>();
  for (const entry of itemsRaw) {
    const normalizedItem = normalizeItemId(entry);
    if (normalizedItem) itemsSet.add(normalizedItem);
  }
  const items = Array.from(itemsSet).slice(0, FIELD_LIMITS.maxItems);

  const badgesRaw = Array.isArray(raw.badges) ? raw.badges : [];
  const badgesSet = new Set<BadgeId>();
  for (const entry of badgesRaw) {
    const normalizedBadge = normalizeBadgeId(entry);
    if (normalizedBadge) badgesSet.add(normalizedBadge);
  }
  const badges = Array.from(badgesSet).slice(0, FIELD_LIMITS.maxBadges);

  return {
    uid: typeof raw.uid === 'string' ? raw.uid : uid,
    displayName: typeof raw.displayName === 'string' ? raw.displayName : 'Jogador',
    email: typeof raw.email === 'string' ? raw.email : '',
    banned: Boolean(raw.banned),
    banReason: typeof raw.banReason === 'string' ? raw.banReason : '',
    points: parseSafeInt(raw.points, 0, FIELD_LIMITS.maxPoints, 0),
    bestScore: parseSafeInt(raw.bestScore, 0, FIELD_LIMITS.maxPoints, 0),
    bestWave: parseSafeInt(raw.bestWave, 1, FIELD_LIMITS.maxBestWave, 1),
    activeCharacter,
    unlockedCharacters: unlocked,
    items,
    badges,
    isOnline: Boolean(raw.isOnline),
    lastSeenAt: isTimestampLike(raw.lastSeenAt) ? raw.lastSeenAt : null,
    playTimeSeconds: parseSafeInt(raw.playTimeSeconds, 0, 100_000_000, 0),
    createdAt: isTimestampLike(raw.createdAt) ? raw.createdAt : null,
    updatedAt: isTimestampLike(raw.updatedAt) ? raw.updatedAt : null,
  };
}

const claimingGrantPromises = new Map<string, Promise<Record<string, unknown> | null>>();

function getValidRawUnlockedTokens(rawUnlocked: unknown): string[] {
  if (!Array.isArray(rawUnlocked)) return [];
  const seen = new Set<string>();
  const out: string[] = [];
  for (const entry of rawUnlocked) {
    if (typeof entry !== 'string') continue;
    const token = FIRESTORE_ALLOWED_CHARACTER_TOKENS.has(entry)
      ? entry
      : normalizeCharacterId(entry);
    if (token && FIRESTORE_ALLOWED_CHARACTER_TOKENS.has(token) && !seen.has(token)) {
      seen.add(token);
      out.push(token);
    }
  }
  return out;
}

async function claimConsoleCharacterGrantIfNeeded(
  uid: string,
  raw: Record<string, unknown>,
  equipTokenOverride?: string,
): Promise<Record<string, unknown> | null> {
  if (typeof raw.banned === 'boolean' && raw.banned) return null;
  if (!auth.currentUser || auth.currentUser.uid !== uid || !auth.currentUser.emailVerified) {
    return null;
  }

  const inFlight = claimingGrantPromises.get(uid);
  if (inFlight) {
    return inFlight;
  }

  const rawCharGrant =
    typeof raw.character === 'string' && FIRESTORE_DB_GRANTABLE_TOKENS.has(raw.character)
      ? raw.character
      : null;
  const rawUnlockedArr = getValidRawUnlockedTokens(raw.unlockedCharacters);
  const rawActiveMissing =
    typeof raw.activeCharacter === 'string' &&
    FIRESTORE_DB_GRANTABLE_TOKENS.has(raw.activeCharacter) &&
    !rawUnlockedArr.includes(raw.activeCharacter)
      ? raw.activeCharacter
      : null;

  if (!rawCharGrant && !rawActiveMissing) return null;

  const task = (async () => {
    try {
      const nextUnlockedTokens = [...rawUnlockedArr];
      if (rawCharGrant && !nextUnlockedTokens.includes(rawCharGrant)) {
        nextUnlockedTokens.push(rawCharGrant);
      }
      if (rawActiveMissing && !nextUnlockedTokens.includes(rawActiveMissing)) {
        nextUnlockedTokens.push(rawActiveMissing);
      }
      if (nextUnlockedTokens.length === 0) nextUnlockedTokens.push('steve');

      const activeToken =
        equipTokenOverride && nextUnlockedTokens.includes(equipTokenOverride)
          ? equipTokenOverride
          : typeof raw.activeCharacter === 'string' &&
              FIRESTORE_ALLOWED_CHARACTER_TOKENS.has(raw.activeCharacter) &&
              nextUnlockedTokens.includes(raw.activeCharacter)
            ? raw.activeCharacter
            : nextUnlockedTokens[0];

      const canonical = buildCanonicalUserDoc(
        uid,
        raw,
        {},
        auth.currentUser?.email,
      );
      canonical.unlockedCharacters = nextUnlockedTokens.slice(0, FIELD_LIMITS.maxCharacters);
      canonical.activeCharacter = activeToken;

      await setDoc(doc(db, 'users', uid), canonical);
      return {
        ...canonical,
        createdAt: raw.createdAt instanceof Timestamp ? raw.createdAt : Timestamp.now(),
        updatedAt: Timestamp.now(),
      };
    } catch {
      return null;
    } finally {
      claimingGrantPromises.delete(uid);
    }
  })();

  claimingGrantPromises.set(uid, task);
  return task;
}

function buildInitialUserPayload(user: User) {
  const rawEmail = user.email || user.providerData?.find((p) => p?.email)?.email || '';
  const email = clampString(rawEmail, FIELD_LIMITS.emailMax) || `${user.uid.slice(0, 24)}@local.user`;
  const fallbackName = email ? email.split('@')[0] : 'Jogador';
  const displayName = clampString(
    user.displayName || fallbackName,
    FIELD_LIMITS.displayNameMax,
    'Jogador',
  );
  return {
    uid: user.uid,
    displayName,
    email,
    banned: false,
    banReason: '',
    points: 0,
    bestScore: 0,
    bestWave: 1,
    activeCharacter: 'steve' as CharacterId,
    unlockedCharacters: ['steve'] as CharacterId[],
    items: ['diamond_sword'] as ItemId[],
    badges: [] as BadgeId[],
    isOnline: true,
    lastSeenAt: serverTimestamp(),
    playTimeSeconds: 0,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };
}

export async function ensureUserProfile(user: User): Promise<UserAccount> {
  const path = `users/${user.uid}`;
  const ref = doc(db, 'users', user.uid);

  let snap;
  try {
    snap = await getDoc(ref);
  } catch (readErr) {
    if (!isOfflineOrUnavailableError(readErr)) {
      handleFirestoreError(readErr, OperationType.GET, path);
    }
    try {
      const cachedSnap = await getDocFromCache(ref);
      if (cachedSnap.exists()) {
        return parseUserAccount(cachedSnap.id, cachedSnap.data() as Record<string, unknown>);
      }
    } catch {
      // Cache miss while offline; retry read after brief backoff
    }
    await sleep(1200);
    try {
      snap = await getDoc(ref);
    } catch (retryErr) {
      handleFirestoreError(retryErr, OperationType.GET, path);
    }
  }

  if (snap.exists()) {
    const raw = snap.data() as Record<string, unknown>;
    void claimConsoleCharacterGrantIfNeeded(snap.id, raw);
    return parseUserAccount(snap.id, raw);
  }

  const payload = buildInitialUserPayload(user);

  try {
    await setDoc(ref, payload);
  } catch (writeErr) {
    if (!isOfflineOrUnavailableError(writeErr)) {
      handleFirestoreError(writeErr, OperationType.WRITE, path);
    }
    await sleep(1200);
    try {
      await setDoc(ref, payload);
    } catch (retryWriteErr) {
      handleFirestoreError(retryWriteErr, OperationType.WRITE, path);
    }
  }

  return {
    ...payload,
    isOnline: true,
    lastSeenAt: null,
    playTimeSeconds: 0,
    createdAt: null,
    updatedAt: null,
  };
}

/**
 * Lightweight presence heartbeat updating only isOnline, lastSeenAt, updatedAt,
 * and optionally incrementing playTimeSeconds atomically.
 * Never throws so transient offline/permission errors cannot disrupt gameplay.
 */
export async function updatePlayerPresence(
  uid: string,
  isOnline: boolean,
  addPlaySeconds = 0,
): Promise<void> {
  if (!uid || !auth.currentUser || auth.currentUser.uid !== uid || !auth.currentUser.emailVerified) {
    return;
  }
  const safeAdd = Math.max(0, Math.min(900, Math.floor(Number(addPlaySeconds) || 0)));
  const payload: Record<string, unknown> = {
    isOnline,
    lastSeenAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };
  if (safeAdd > 0) {
    payload.playTimeSeconds = increment(safeAdd);
  }
  try {
    await updateDoc(doc(db, 'users', uid), payload);
  } catch {
    // Non-fatal: presence updates never interrupt gameplay
  }
}

/**
 * Subscribes to the signed-in player's single profile document and bootstraps
 * it once if missing, avoiding a separate initial getDoc + onSnapshot double-read.
 */
export function subscribeAndEnsureUserProfile(
  user: User,
  onData: (account: UserAccount) => void,
  onError?: (err: unknown) => void,
): () => void {
  const path = `users/${user.uid}`;
  const ref = doc(db, 'users', user.uid);
  let active = true;
  let creating = false;

  const unsub = onSnapshot(
    ref,
    (snap) => {
      if (!active) return;
      if (!snap.exists()) {
        if (creating) return;
        creating = true;
        const payload = buildInitialUserPayload(user);
        void setDoc(ref, payload)
          .catch((writeErr) => {
            if (!active) return;
            if (onError) onError(writeErr);
            if (!isOfflineOrUnavailableError(writeErr) || !onError) {
              handleFirestoreError(writeErr, OperationType.WRITE, path);
            }
          })
          .finally(() => {
            creating = false;
          });
        return;
      }
      const raw = snap.data() as Record<string, unknown>;
      void claimConsoleCharacterGrantIfNeeded(snap.id, raw);
      onData(parseUserAccount(snap.id, raw));
    },
    (error) => {
      if (!active) return;
      if (onError) onError(error);
      if (!isOfflineOrUnavailableError(error) || !onError) {
        handleFirestoreError(error, OperationType.GET, path);
      }
    },
  );

  return () => {
    active = false;
    unsub();
  };
}

export function subscribeUserProfile(
  uid: string,
  onData: (account: UserAccount | null) => void,
  onError?: (err: unknown) => void,
): () => void {
  const path = `users/${uid}`;
  return onSnapshot(
    doc(db, 'users', uid),
    (snap) => {
      if (!snap.exists()) {
        onData(null);
        return;
      }
      const raw = snap.data() as Record<string, unknown>;
      void claimConsoleCharacterGrantIfNeeded(snap.id, raw);
      onData(parseUserAccount(snap.id, raw));
    },
    (error) => {
      if (onError) onError(error);
      handleFirestoreError(error, OperationType.GET, path);
    },
  );
}

export async function checkIsDeveloper(user: User | null): Promise<boolean> {
  if (!user || !user.emailVerified) return false;
  if ((user.email || '').toLowerCase() === BOOTSTRAPPED_DEV_EMAIL.toLowerCase()) return true;
  const path = `developers/${user.uid}`;
  try {
    const snap = await getDoc(doc(db, 'developers', user.uid));
    return snap.exists();
  } catch {
    return false;
  }
}

export async function selectPlayerCharacter(uid: string, characterId: CharacterId): Promise<void> {
  if (!ALLOWED_CHARACTER_IDS.has(characterId)) {
    throw new Error('Personagem inválido.');
  }
  const meta = getCharacterMeta(characterId);
  if (meta.hidePhoto || (meta.comingSoon && !meta.inShop)) {
    throw new Error('Este personagem ainda não está disponível para utilização.');
  }
  const path = `users/${uid}`;
  const ref = doc(db, 'users', uid);
  const initialToken = getCachedCharacterToken(uid, characterId);
  try {
    try {
      await updateDoc(ref, {
        activeCharacter: initialToken,
        updatedAt: serverTimestamp(),
      });
      return;
    } catch (firstErr) {
      if (!isPermissionDeniedError(firstErr)) throw firstErr;
      // Inspect server doc: first retry exact stored token (e.g. "golden steve") for Tier 2a players,
      // then repair schema drift via canonical setDoc if needed (Tier 1 developer).
      let snap;
      try {
        snap = await getDocFromServer(ref);
      } catch {
        snap = await getDoc(ref);
      }
      if (!snap.exists()) {
        throw new Error('Perfil não encontrado no banco de dados.');
      }
      const raw = snap.data() as Record<string, unknown>;
      const current = parseUserAccount(snap.id, raw);
      if (current.banned) {
        throw new Error('Conta banida não pode trocar de personagem.');
      }
      if (!current.unlockedCharacters.includes(characterId)) {
        throw new Error('Este personagem não está desbloqueado na sua conta.');
      }
      const exactToken =
        findExactStoredCharacterToken(raw.unlockedCharacters, characterId) ??
        (typeof raw.character === 'string' &&
        FIRESTORE_ALLOWED_CHARACTER_TOKENS.has(raw.character) &&
        normalizeCharacterId(raw.character) === characterId
          ? raw.character
          : null);
      if (await claimConsoleCharacterGrantIfNeeded(uid, raw, exactToken ?? undefined)) {
        return;
      }
      if (exactToken && exactToken !== initialToken) {
        try {
          await updateDoc(ref, {
            activeCharacter: exactToken,
            updatedAt: serverTimestamp(),
          });
          return;
        } catch (tokenErr) {
          if (!isPermissionDeniedError(tokenErr)) throw tokenErr;
        }
      }
      const issues = detectUserDocSchemaIssues(uid, raw);
      const rawUnlockedTokens = getValidRawUnlockedTokens(raw.unlockedCharacters);
      const equipToken = exactToken ?? characterId;
      const canonicalDoc = buildCanonicalUserDoc(
        uid,
        raw,
        { activeCharacter: characterId },
        auth.currentUser?.uid === uid ? auth.currentUser.email : current.email,
      );
      if (rawUnlockedTokens.length > 0 && rawUnlockedTokens.includes(equipToken)) {
        canonicalDoc.unlockedCharacters = rawUnlockedTokens.slice(0, FIELD_LIMITS.maxCharacters);
        canonicalDoc.activeCharacter = equipToken;
      }
      const diffKeys = Object.keys(canonicalDoc).filter((k) => {
        if (k === 'updatedAt') return true;
        return JSON.stringify(canonicalDoc[k]) !== JSON.stringify(raw[k]);
      });
      const selDiag = `char=${characterId},tok=${initialToken},ex=${String(exactToken)},cur=${String(raw.activeCharacter)},unlocked=${JSON.stringify(raw.unlockedCharacters)},items=${JSON.stringify(raw.items)},upd=${raw.updatedAt === null ? 'null' : typeof raw.updatedAt},diff=${diffKeys.join(',')}`;
      try {
        await setDoc(ref, canonicalDoc);
      } catch (repairErr) {
        const msg = repairErr instanceof Error ? repairErr.message : String(repairErr);
        throw new Error(`${msg}${buildSafeDiagnosticTag('selectCharacter', issues, raw, selDiag)}`);
      }
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export interface PurchaseCharacterOutcome {
  points: number;
  unlockedCharacters: CharacterId[];
  activeCharacter: CharacterId;
  alreadyOwned: boolean;
}

export async function purchasePlayerCharacter(
  uid: string,
  characterId: CharacterId,
): Promise<PurchaseCharacterOutcome> {
  const meta = getCharacterMeta(characterId);
  if (!ALLOWED_CHARACTER_IDS.has(characterId)) {
    throw new Error('Personagem inválido.');
  }
  if (!meta.inShop || meta.hidePhoto || meta.comingSoon) {
    throw new Error('Este personagem não está disponível na loja.');
  }

  const path = `users/${uid}`;
  const ref = doc(db, 'users', uid);
  let purchaseDiag = `char=${characterId},price=${Math.max(0, Math.floor(meta.price))}`;

  try {
    // Atomic server transaction for healthy-schema accounts (prevents concurrent double-spend/race)
    return await runTransaction(db, async (tx) => {
      const snap = await tx.get(ref);
      if (!snap.exists()) {
        throw new Error('Perfil não encontrado no banco de dados.');
      }

      const raw = snap.data() as Record<string, unknown>;
      const current = parseUserAccount(snap.id, raw);
      if (current.banned) {
        throw new Error('Conta banida não pode comprar personagens.');
      }

      const schemaIssues = detectUserDocSchemaIssues(uid, raw);
      const structuralIssues = schemaIssues.filter(
        (issue) => issue !== 'bad:points' && issue !== 'bad:updatedAt',
      );
      const rawUnlockedTokens = getValidRawUnlockedTokens(raw.unlockedCharacters);

      if (current.unlockedCharacters.includes(characterId)) {
        const exactToken =
          findExactStoredCharacterToken(raw.unlockedCharacters, characterId) ?? characterId;
        if (current.activeCharacter !== characterId || raw.activeCharacter !== exactToken) {
          if (structuralIssues.length > 0) {
            const equipUnlocked = rawUnlockedTokens.includes(exactToken)
              ? rawUnlockedTokens
              : [...rawUnlockedTokens, exactToken];
            const equipCanonical = buildCanonicalUserDoc(
              uid,
              raw,
              {},
              auth.currentUser?.uid === uid ? auth.currentUser.email : current.email,
            );
            equipCanonical.unlockedCharacters = (
              equipUnlocked.length > 0 ? equipUnlocked : [exactToken]
            ).slice(0, FIELD_LIMITS.maxCharacters);
            equipCanonical.activeCharacter = exactToken;
            tx.set(ref, equipCanonical);
          } else {
            tx.update(ref, {
              activeCharacter: exactToken,
              updatedAt: serverTimestamp(),
            });
          }
        }
        return {
          points: current.points,
          unlockedCharacters: current.unlockedCharacters,
          activeCharacter: characterId,
          alreadyOwned: true,
        };
      }

      if (meta.requiredBadge && !current.badges.includes(meta.requiredBadge)) {
        const badgeMeta = getBadgeMeta(meta.requiredBadge);
        const modeName =
          meta.requiredBadge === 'christmas_champion'
            ? 'Evento Natalino'
            : meta.requiredBadge === 'hard_champion'
              ? 'Modo Difícil'
              : meta.requiredBadge === 'crossover_01_champion'
                ? 'Crossover 01'
                : 'Modo Normal';
        throw new Error(
          `Requer a badge "${badgeMeta?.name ?? meta.requiredBadge}" (vença o ${modeName}) para comprar.`,
        );
      }

      if (meta.requiredItem && !current.items.includes(meta.requiredItem)) {
        throw new Error(
          'Requer um item exclusivo na conta para comprar este personagem.',
        );
      }

      const price = Math.max(0, Math.floor(meta.price));
      if (current.points < price) {
        throw new Error(
          `Pontos insuficientes. Custa ${price.toLocaleString('pt-BR')} pts.`,
        );
      }

      const nextPoints = Math.max(0, current.points - price);
      purchaseDiag = `char=${characterId},price=${price},pts=${current.points}->${nextPoints},cur=${String(raw.activeCharacter)},badges=${JSON.stringify(raw.badges)},items=${JSON.stringify(raw.items)},ev=${String(auth.currentUser?.emailVerified)}`;
      const nextUnlocked = Array.from(
        new Set<CharacterId>([...current.unlockedCharacters, characterId]),
      ).slice(0, FIELD_LIMITS.maxCharacters);
      const baseRawUnlocked = rawUnlockedTokens.length > 0 ? rawUnlockedTokens : ['steve'];
      const nextUnlockedTokens = (
        baseRawUnlocked.includes(characterId) ? baseRawUnlocked : [...baseRawUnlocked, characterId]
      ).slice(0, FIELD_LIMITS.maxCharacters);

      if (structuralIssues.length > 0 || typeof raw.points !== 'number' || !Number.isInteger(raw.points)) {
        const canonicalDoc = buildCanonicalUserDoc(
          uid,
          raw,
          {
            points: nextPoints,
            activeCharacter: characterId,
          },
          auth.currentUser?.uid === uid ? auth.currentUser.email : current.email,
        );
        canonicalDoc.unlockedCharacters = nextUnlockedTokens;
        canonicalDoc.activeCharacter = characterId;
        tx.set(ref, canonicalDoc);
      } else {
        tx.update(ref, {
          points: nextPoints,
          unlockedCharacters: arrayUnion(characterId),
          activeCharacter: characterId,
          updatedAt: serverTimestamp(),
        });
      }

      return {
        points: nextPoints,
        unlockedCharacters: nextUnlocked,
        activeCharacter: characterId,
        alreadyOwned: false,
      };
    });
  } catch (error) {
    if (
      error instanceof Error &&
      (error.message.includes('Pontos insuficientes') ||
        error.message.includes('Vença o Evento Natalino') ||
        error.message.includes('Requer a badge') ||
        error.message.includes('Requer um item') ||
        error.message.includes('Requer o item') ||
        error.message.includes('Personagem inválido') ||
        error.message.includes('não está disponível na loja') ||
        error.message.includes('Perfil não encontrado') ||
        error.message.includes('Conta banida'))
    ) {
      throw error;
    }
    const wrapped = isPermissionDeniedError(error)
      ? new Error(
          `${error instanceof Error ? error.message : String(error)} [op=purchase | ${purchaseDiag}]`,
        )
      : error;
    handleFirestoreError(wrapped, OperationType.UPDATE, path);
  }
}

export interface SyncPointsOutcome {
  addedPoints: number;
  newTotalPoints: number;
  bestScore: number;
  bestWave: number;
  badges: BadgeId[];
  items: ItemId[];
  skipped: boolean;
  badgeSyncError?: string;
}

/**
 * Atomically adds newly earned match points (`deltaPointsInput`) to the player's
 * authoritative Firestore `points` balance using `FieldValue.increment()` when
 * stored as a clean integer (avoiding transaction contention and preserving
 * concurrent developer edits), or normalizes safely when a developer edited the
 * field manually in the Firebase Console as a float or string (e.g. "17838").
 */
function prepareMatchSyncState(
  uid: string,
  raw: Record<string, unknown>,
  safeDelta: number,
  safeScore: number,
  safeWave: number,
  displayName?: string | null,
  wonNormalMode = false,
  wonHardMode = false,
  wonChristmasMode = false,
  wonCrossover01Mode = false,
) {
  const current = parseUserAccount(uid, raw);
  const schemaIssues = detectUserDocSchemaIssues(uid, raw);
  const structuralIssues = schemaIssues.filter(
    (issue) =>
      issue !== 'bad:points' &&
      issue !== 'bad:bestScore' &&
      issue !== 'bad:bestWave' &&
      issue !== 'bad:displayName' &&
      issue !== 'bad:updatedAt',
  );

  const rawPointsIsInt =
    typeof raw.points === 'number' && Number.isInteger(raw.points) && raw.points >= 0;
  const rawBestScoreIsInt =
    typeof raw.bestScore === 'number' && Number.isInteger(raw.bestScore) && raw.bestScore >= 0;
  const rawBestWaveIsInt =
    typeof raw.bestWave === 'number' && Number.isInteger(raw.bestWave) && raw.bestWave >= 1;

  const nextPoints = Math.min(FIELD_LIMITS.maxPoints, current.points + safeDelta);
  const actualAdded = nextPoints - current.points;
  const nextBestScore = Math.max(current.bestScore, safeScore);
  const nextBestWave = Math.max(
    current.bestWave,
    wonHardMode ? 30 : wonNormalMode ? 20 : wonChristmasMode ? 10 : safeWave,
  );

  const earnedBadges: BadgeId[] = [];
  if (wonNormalMode && nextBestWave >= 20 && !current.badges.includes('normal_champion')) {
    earnedBadges.push('normal_champion');
  }
  if (wonHardMode && nextBestWave >= 30 && !current.badges.includes('hard_champion')) {
    earnedBadges.push('hard_champion');
  }
  if (wonChristmasMode && nextBestWave >= 10 && !current.badges.includes('christmas_champion')) {
    earnedBadges.push('christmas_champion');
  }
  if (wonCrossover01Mode && nextBestScore >= 100 && !current.badges.includes('crossover_01_champion')) {
    earnedBadges.push('crossover_01_champion');
  }
  const nextBadges =
    earnedBadges.length > 0
      ? Array.from(new Set<BadgeId>([...current.badges, ...earnedBadges])).slice(
          0,
          FIELD_LIMITS.maxBadges,
        )
      : current.badges;

  const nextItems = current.items;

  const hasValidSavedName =
    typeof raw.displayName === 'string' &&
    raw.displayName.length >= 1 &&
    raw.displayName.length <= FIELD_LIMITS.displayNameMax;
  const fallbackName = clampString(
    (typeof raw.displayName === 'string' ? raw.displayName : '') || displayName || '',
    FIELD_LIMITS.displayNameMax,
    'Jogador',
  );

  const updatePayload: Record<string, unknown> = {};
  if (actualAdded > 0) {
    if (rawPointsIsInt && current.points + actualAdded <= FIELD_LIMITS.maxPoints) {
      updatePayload.points = increment(actualAdded);
    } else {
      updatePayload.points = nextPoints;
    }
  } else if (!rawPointsIsInt) {
    updatePayload.points = current.points;
  }

  if (nextBestScore > current.bestScore || !rawBestScoreIsInt) {
    updatePayload.bestScore = nextBestScore;
  }
  if (nextBestWave > current.bestWave || !rawBestWaveIsInt) {
    updatePayload.bestWave = nextBestWave;
  }
  if (schemaIssues.includes('bad:displayName')) {
    updatePayload.displayName = fallbackName;
  }
  if (earnedBadges.length > 0) {
    const rawBadgesValid =
      Array.isArray(raw.badges) &&
      raw.badges.length <= FIELD_LIMITS.maxBadges &&
      raw.badges.every((b) => typeof b === 'string' && ALLOWED_BADGE_IDS.has(b));
    updatePayload.badges = rawBadgesValid ? arrayUnion(...earnedBadges) : nextBadges;
  }
  const canonicalOverrides: Parameters<typeof buildCanonicalUserDoc>[2] = {
    points: nextPoints,
    bestScore: nextBestScore,
    bestWave: nextBestWave,
    badges: nextBadges,
  };
  if (!hasValidSavedName) {
    canonicalOverrides.displayName = fallbackName;
  }

  const canonicalDoc = buildCanonicalUserDoc(
    uid,
    raw,
    canonicalOverrides,
    auth.currentUser?.uid === uid ? auth.currentUser.email : current.email,
  );

  const rawUnlockedTokens = getValidRawUnlockedTokens(raw.unlockedCharacters);
  if (rawUnlockedTokens.length > 0) {
    canonicalDoc.unlockedCharacters = rawUnlockedTokens.slice(0, FIELD_LIMITS.maxCharacters);
    if (
      typeof raw.activeCharacter === 'string' &&
      FIRESTORE_ALLOWED_CHARACTER_TOKENS.has(raw.activeCharacter) &&
      (canonicalDoc.unlockedCharacters as string[]).includes(raw.activeCharacter)
    ) {
      canonicalDoc.activeCharacter = raw.activeCharacter;
    } else if (
      !(canonicalDoc.unlockedCharacters as string[]).includes(
        canonicalDoc.activeCharacter as string,
      )
    ) {
      canonicalDoc.activeCharacter = (canonicalDoc.unlockedCharacters as string[])[0];
    }
  }
  if (
    Array.isArray(raw.items) &&
    raw.items.length <= FIELD_LIMITS.maxItems &&
    raw.items.every((it) => typeof it === 'string' && FIRESTORE_ALLOWED_ITEM_TOKENS.has(it))
  ) {
    canonicalDoc.items = raw.items;
  }

  const diffKeys = Object.keys(canonicalDoc).filter((k) => {
    if (k === 'updatedAt') return true;
    return JSON.stringify(canonicalDoc[k]) !== JSON.stringify(raw[k]);
  });

  const ptDiag = 'playTimeSeconds' in raw ? `${typeof raw.playTimeSeconds}:${String(raw.playTimeSeconds)}` : 'none';
  const onDiag = 'isOnline' in raw ? typeof raw.isOnline : 'none';
  const lsDiag =
    !('lastSeenAt' in raw)
      ? 'none'
      : raw.lastSeenAt === null
        ? 'null'
        : isTimestampLike(raw.lastSeenAt)
          ? 'ts'
          : typeof raw.lastSeenAt === 'object'
            ? `obj(${Object.keys(raw.lastSeenAt as object).join('+')})`
            : typeof raw.lastSeenAt;
  const caDiag =
    raw.createdAt === null
      ? 'null'
      : isTimestampLike(raw.createdAt)
        ? 'ts'
        : typeof raw.createdAt === 'object'
          ? `obj(${Object.keys(raw.createdAt as object).join('+')})`
          : typeof raw.createdAt;
  const syncDiag = `ev=${String(auth.currentUser?.emailVerified)},banned=${String(raw.banned)},delta=${safeDelta},pts=${typeof raw.points}:${String(raw.points)}->${nextPoints},bs=${typeof raw.bestScore}:${String(raw.bestScore)}->${nextBestScore},bw=${typeof raw.bestWave}:${String(raw.bestWave)}->${nextBestWave},cur=${String(raw.activeCharacter)},pt=${ptDiag},on=${onDiag},ls=${lsDiag},ca=${caDiag},earned=${JSON.stringify(earnedBadges)},diff=${diffKeys.join(',')},rawBadges=${JSON.stringify(raw.badges)},items=${JSON.stringify(nextItems)},unlocked=${JSON.stringify(raw.unlockedCharacters)}`;

  return {
    current,
    schemaIssues,
    structuralIssues,
    nextPoints,
    actualAdded,
    nextBestScore,
    nextBestWave,
    nextBadges,
    earnedBadges,
    nextItems,
    updatePayload,
    canonicalDoc,
    syncDiag,
  };
}

export async function syncMatchResult(
  uid: string,
  deltaPointsInput: number,
  matchScoreInput: number,
  reachedWaveInput: number,
  displayName?: string | null,
  wonNormalMode = false,
  wonHardMode = false,
  wonChristmasMode = false,
  cachedAccount?: UserAccount | null,
  wonCrossover01Mode = false,
): Promise<SyncPointsOutcome> {
  const safeDelta = Math.max(
    0,
    Math.min(FIELD_LIMITS.maxPlayerMatchPointsDelta, Math.floor(Number(deltaPointsInput) || 0)),
  );
  const safeScore = Math.max(
    0,
    Math.min(FIELD_LIMITS.maxPoints, Math.floor(Number(matchScoreInput) || 0)),
  );
  const safeWave = Math.max(
    1,
    Math.min(FIELD_LIMITS.maxBestWave, Math.floor(Number(reachedWaveInput) || 1)),
  );

  const path = `users/${uid}`;
  const ref = doc(db, 'users', uid);

  // Fast path: when caller already holds a fresh onSnapshot profile and no badges are being granted,
  // apply an atomic increment directly without a redundant pre-read getDoc (cuts mid-match reads by 50%).
  const needsBadgeGrant = wonNormalMode || wonHardMode || wonChristmasMode || wonCrossover01Mode;
  let fastPathFailed = false;
  if (
    cachedAccount &&
    cachedAccount.uid === uid &&
    !cachedAccount.banned &&
    cachedAccount.createdAt instanceof Timestamp &&
    cachedAccount.updatedAt instanceof Timestamp &&
    !needsBadgeGrant
  ) {
    const fastNextPoints = Math.min(FIELD_LIMITS.maxPoints, cachedAccount.points + safeDelta);
    const fastAdded = fastNextPoints - cachedAccount.points;
    const fastNextBestScore = Math.max(cachedAccount.bestScore, safeScore);
    const fastNextBestWave = Math.max(cachedAccount.bestWave, safeWave);

    if (
      fastAdded === 0 &&
      fastNextBestScore <= cachedAccount.bestScore &&
      fastNextBestWave <= cachedAccount.bestWave
    ) {
      return {
        addedPoints: 0,
        newTotalPoints: cachedAccount.points,
        bestScore: cachedAccount.bestScore,
        bestWave: cachedAccount.bestWave,
        badges: cachedAccount.badges,
        items: cachedAccount.items,
        skipped: true,
      };
    }

    const fastPayload: Record<string, unknown> = {
      updatedAt: serverTimestamp(),
    };
    if (fastAdded > 0) fastPayload.points = increment(fastAdded);
    if (fastNextBestScore > cachedAccount.bestScore) fastPayload.bestScore = fastNextBestScore;
    if (fastNextBestWave > cachedAccount.bestWave) fastPayload.bestWave = fastNextBestWave;

    try {
      await updateDoc(ref, fastPayload);
      return {
        addedPoints: fastAdded,
        newTotalPoints: fastNextPoints,
        bestScore: fastNextBestScore,
        bestWave: fastNextBestWave,
        badges: cachedAccount.badges,
        items: cachedAccount.items,
        skipped: false,
      };
    } catch (fastErr) {
      if (!isPermissionDeniedError(fastErr) && (fastErr as { code?: string })?.code !== 'invalid-argument') {
        handleFirestoreError(fastErr, OperationType.UPDATE, path);
      }
      fastPathFailed = true;
      // Fall through to authoritative read + repair path for drifted/stale profiles
    }
  }

  try {
    let snap;
    if (fastPathFailed) {
      try {
        snap = await getDocFromServer(ref);
      } catch {
        snap = await getDoc(ref);
      }
    } else {
      snap = await getDoc(ref);
    }

    if (!snap.exists()) {
      return {
        addedPoints: 0,
        newTotalPoints: 0,
        bestScore: safeScore,
        bestWave: safeWave,
        badges: [],
        items: ['diamond_sword'],
        skipped: true,
      };
    }

    let raw = snap.data() as Record<string, unknown>;
    const claimedDoc = await claimConsoleCharacterGrantIfNeeded(uid, raw);
    if (claimedDoc) {
      raw = claimedDoc;
    }

    let state = prepareMatchSyncState(
      uid,
      raw,
      safeDelta,
      safeScore,
      safeWave,
      displayName,
      wonNormalMode,
      wonHardMode,
      wonChristmasMode,
      wonCrossover01Mode,
    );
    if (state.current.banned) {
      return {
        addedPoints: 0,
        newTotalPoints: state.current.points,
        bestScore: state.current.bestScore,
        bestWave: state.current.bestWave,
        badges: state.current.badges,
        items: state.current.items,
        skipped: true,
      };
    }

    // Skip no-op writes for quota efficiency when schema is already valid
    if (Object.keys(state.updatePayload).length === 0 && state.structuralIssues.length === 0) {
      return {
        addedPoints: 0,
        newTotalPoints: state.current.points,
        bestScore: state.current.bestScore,
        bestWave: state.current.bestWave,
        badges: state.current.badges,
        items: state.current.items,
        skipped: true,
      };
    }

    if (state.structuralIssues.length > 0) {
      // Repair documents drifted by manual Firebase Console edits while crediting points
      try {
        await setDoc(ref, state.canonicalDoc);
      } catch (repairErr) {
        // Fallback: try minimal atomic updateDoc so an unrelated field issue never blocks saving match points
        const fallbackUpdate: Record<string, unknown> = {
          ...state.updatePayload,
          updatedAt: serverTimestamp(),
        };
        if ('lastSeenAt' in raw && raw.lastSeenAt !== null && !isTimestampLike(raw.lastSeenAt)) {
          fallbackUpdate.lastSeenAt = serverTimestamp();
        }
        if (!isTimestampLike(raw.createdAt)) {
          fallbackUpdate.createdAt = serverTimestamp();
        }
        if (
          'playTimeSeconds' in raw &&
          typeof raw.playTimeSeconds === 'number' &&
          Number.isFinite(raw.playTimeSeconds) &&
          raw.playTimeSeconds >= 0 &&
          !Number.isInteger(raw.playTimeSeconds)
        ) {
          fallbackUpdate.playTimeSeconds = Math.min(100_000_000, Math.floor(raw.playTimeSeconds));
        }
        try {
          await updateDoc(ref, fallbackUpdate);
          return {
            addedPoints: state.actualAdded,
            newTotalPoints: state.nextPoints,
            bestScore: state.nextBestScore,
            bestWave: state.nextBestWave,
            badges: state.nextBadges,
            items: state.nextItems,
            skipped: false,
          };
        } catch (fbErr) {
          const fbCode = (fbErr as { code?: string })?.code || 'fb_err';
          const msg = repairErr instanceof Error ? repairErr.message : String(repairErr);
          throw new Error(
            `${msg}${buildSafeDiagnosticTag('syncRepair', state.schemaIssues, raw, `${state.syncDiag},fb=${fbCode}`)}`,
          );
        }
      }
    } else {
      state.updatePayload.updatedAt = serverTimestamp();
      try {
        await updateDoc(ref, state.updatePayload);
      } catch (updateErr) {
        if (
          !isPermissionDeniedError(updateErr) &&
          (updateErr as { code?: string })?.code !== 'invalid-argument'
        ) {
          throw updateErr;
        }
        let uCode = (updateErr as { code?: string })?.code || 'perm';

        // Re-read authoritative server state in case initial read used cache or raced with a concurrent write
        try {
          const freshSnap = await getDocFromServer(ref);
          if (freshSnap.exists()) {
            const freshRaw = freshSnap.data() as Record<string, unknown>;
            const freshState = prepareMatchSyncState(
              uid,
              freshRaw,
              safeDelta,
              safeScore,
              safeWave,
              displayName,
              wonNormalMode,
              wonHardMode,
              wonChristmasMode,
              wonCrossover01Mode,
            );
            if (freshState.current.banned) {
              return {
                addedPoints: 0,
                newTotalPoints: freshState.current.points,
                bestScore: freshState.current.bestScore,
                bestWave: freshState.current.bestWave,
                badges: freshState.current.badges,
                items: freshState.current.items,
                skipped: true,
              };
            }
            raw = freshRaw;
            state = freshState;
            if (
              Object.keys(state.updatePayload).length === 0 &&
              state.structuralIssues.length === 0
            ) {
              return {
                addedPoints: 0,
                newTotalPoints: state.current.points,
                bestScore: state.current.bestScore,
                bestWave: state.current.bestWave,
                badges: state.current.badges,
                items: state.current.items,
                skipped: true,
              };
            }
            if (state.structuralIssues.length === 0) {
              state.updatePayload.updatedAt = serverTimestamp();
              try {
                await updateDoc(ref, state.updatePayload);
                return {
                  addedPoints: state.actualAdded,
                  newTotalPoints: state.nextPoints,
                  bestScore: state.nextBestScore,
                  bestWave: state.nextBestWave,
                  badges: state.nextBadges,
                  items: state.nextItems,
                  skipped: false,
                };
              } catch (retryUpdateErr) {
                if (!isPermissionDeniedError(retryUpdateErr)) throw retryUpdateErr;
                uCode = `${(retryUpdateErr as { code?: string })?.code || 'perm'}_retry`;
              }
            }
          }
        } catch (refreshErr) {
          if (uCode.endsWith('_retry') || !isPermissionDeniedError(refreshErr)) {
            uCode = `${uCode}_norefresh`;
          }
        }

        try {
          await setDoc(ref, state.canonicalDoc);
        } catch (fallbackErr) {
          const fbMsg = fallbackErr instanceof Error ? fallbackErr.message : String(fallbackErr);
          const diagError = `${fbMsg}${buildSafeDiagnosticTag('syncFallback', state.schemaIssues, raw, `${state.syncDiag},u=${uCode}`)}`;

          // Never let a rejected badge write block the player's earned match points or wave/score records.
          if (state.earnedBadges.length > 0) {
            const progressOnlyPayload: Record<string, unknown> = { ...state.updatePayload };
            delete progressOnlyPayload.badges;
            delete progressOnlyPayload.updatedAt;
            if (Object.keys(progressOnlyPayload).length > 0) {
              progressOnlyPayload.updatedAt = serverTimestamp();
              try {
                await updateDoc(ref, progressOnlyPayload);
                console.error(
                  'Firestore badge sync denied (match points saved separately): ',
                  diagError,
                );
                return {
                  addedPoints: state.actualAdded,
                  newTotalPoints: state.nextPoints,
                  bestScore: state.nextBestScore,
                  bestWave: state.nextBestWave,
                  badges: state.current.badges,
                  items: state.nextItems,
                  skipped: false,
                  badgeSyncError: diagError,
                };
              } catch {
                // Fall through and throw the full diagnostic error below
              }
            }
          }

          throw new Error(diagError);
        }
      }
    }

    return {
      addedPoints: state.actualAdded,
      newTotalPoints: state.nextPoints,
      bestScore: state.nextBestScore,
      bestWave: state.nextBestWave,
      badges: state.nextBadges,
      items: state.nextItems,
      skipped: false,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

// --- Developer Database Operations (RBAC Protected + Paginated + Atomic Audit Log) ---

export type PaginatedCursor = QueryDocumentSnapshot<DocumentData> | null;

export interface PaginatedResult<T> {
  items: T[];
  lastDoc: PaginatedCursor;
  hasMore: boolean;
}

export interface DashboardStats {
  totalUsers: number | null;
  bannedUsers: number | null;
  totalPoints: number | null;
  developerDocsCount: number | null;
}

function isMissingIndexError(err: unknown): boolean {
  const code = ((err as { code?: string })?.code || '').toLowerCase();
  const msg = (err instanceof Error ? err.message : String(err)).toLowerCase();
  return (
    code === 'failed-precondition' ||
    msg.includes('failed-precondition') ||
    msg.includes('requires an index') ||
    msg.includes('missing index') ||
    msg.includes('create it here')
  );
}

function toMillis(ts: Timestamp | null | undefined): number {
  return ts instanceof Timestamp ? ts.toMillis() : 0;
}

function buildAuditEntry(
  actor: User,
  targetUid: string,
  action: AuditAction,
  detail: string,
): { logId: string; firestorePayload: Record<string, unknown>; clientLog: AuditLogDoc } {
  const logId = makeLogId();
  const actorEmail = clampString(actor.email || '', FIELD_LIMITS.emailMax);
  const safeDetail = clampString(detail, FIELD_LIMITS.detailMax);
  return {
    logId,
    firestorePayload: {
      actorUid: actor.uid,
      actorEmail,
      targetUid,
      action,
      detail: safeDetail,
      createdAt: serverTimestamp(),
    },
    clientLog: {
      id: logId,
      actorUid: actor.uid,
      actorEmail,
      targetUid,
      action,
      detail: safeDetail,
      createdAt: Timestamp.now(),
    },
  };
}

export async function devGetDashboardStats(): Promise<DashboardStats> {
  const usersCol = collection(db, 'users');
  const devsCol = collection(db, 'developers');
  const [totalRes, bannedRes, pointsRes, devsRes] = await Promise.allSettled([
    getCountFromServer(usersCol),
    getCountFromServer(query(usersCol, where('banned', '==', true))),
    getAggregateFromServer(usersCol, { totalPoints: sum('points') }),
    getCountFromServer(devsCol),
  ]);

  if (totalRes.status === 'rejected') {
    console.warn('devGetDashboardStats(totalUsers) failed:', totalRes.reason);
  }
  if (bannedRes.status === 'rejected') {
    console.warn('devGetDashboardStats(bannedUsers) failed:', bannedRes.reason);
  }
  if (pointsRes.status === 'rejected') {
    console.warn('devGetDashboardStats(totalPoints) failed:', pointsRes.reason);
  }
  if (devsRes.status === 'rejected') {
    console.warn('devGetDashboardStats(devs) failed:', devsRes.reason);
  }

  return {
    totalUsers: totalRes.status === 'fulfilled' ? totalRes.value.data().count : null,
    bannedUsers: bannedRes.status === 'fulfilled' ? bannedRes.value.data().count : null,
    totalPoints:
      pointsRes.status === 'fulfilled'
        ? Math.max(0, Math.floor(Number(pointsRes.value.data().totalPoints) || 0))
        : null,
    developerDocsCount: devsRes.status === 'fulfilled' ? devsRes.value.data().count : null,
  };
}

export async function devListUsersPage(options?: {
  statusFilter?: 'all' | 'active' | 'banned';
  pageSize?: number;
  cursor?: PaginatedCursor;
}): Promise<PaginatedResult<UserAccount>> {
  const path = 'users';
  const statusFilter = options?.statusFilter ?? 'all';
  const pageSize = Math.min(50, Math.max(1, options?.pageSize ?? 25));
  try {
    const constraints: QueryConstraint[] = [];
    if (statusFilter === 'active') {
      constraints.push(where('banned', '==', false));
    } else if (statusFilter === 'banned') {
      constraints.push(where('banned', '==', true));
    }
    constraints.push(orderBy('updatedAt', 'desc'), orderBy(documentId(), 'desc'));
    if (options?.cursor) {
      constraints.push(startAfter(options.cursor));
    }
    constraints.push(limit(pageSize + 1));

    const snap = await getDocs(query(collection(db, path), ...constraints));
    const hasMore = snap.docs.length > pageSize;
    const pageDocs = hasMore ? snap.docs.slice(0, pageSize) : snap.docs;
    return {
      items: pageDocs.map((d) => parseUserAccount(d.id, d.data())),
      lastDoc: pageDocs.length > 0 ? pageDocs[pageDocs.length - 1] : null,
      hasMore,
    };
  } catch (error) {
    if (isMissingIndexError(error)) {
      try {
        const fallbackConstraints: QueryConstraint[] = [];
        if (statusFilter === 'active') {
          fallbackConstraints.push(where('banned', '==', false), limit(pageSize));
        } else if (statusFilter === 'banned') {
          fallbackConstraints.push(where('banned', '==', true), limit(pageSize));
        } else {
          fallbackConstraints.push(limit(pageSize));
        }
        const fallbackSnap = await getDocs(query(collection(db, path), ...fallbackConstraints));
        const items = fallbackSnap.docs
          .map((d) => parseUserAccount(d.id, d.data()))
          .sort((a, b) => toMillis(b.updatedAt) - toMillis(a.updatedAt));
        return {
          items,
          lastDoc: null,
          hasMore: false,
        };
      } catch (fallbackErr) {
        handleFirestoreError(fallbackErr, OperationType.LIST, path);
      }
    }
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function devLookupUserByUid(uidInput: string): Promise<UserAccount | null> {
  const uid = uidInput.trim().slice(0, FIELD_LIMITS.uidMax);
  if (!uid || !FIELD_LIMITS.idPattern.test(uid)) return null;
  const path = `users/${uid}`;
  try {
    const snap = await getDoc(doc(db, 'users', uid));
    return snap.exists() ? parseUserAccount(snap.id, snap.data() as Record<string, unknown>) : null;
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export async function devCreateUserRecord(
  actor: User,
  uidInput: string,
  displayNameInput: string,
  emailInput: string,
): Promise<{ account: UserAccount; auditLog: AuditLogDoc }> {
  const uid = uidInput.trim().slice(0, FIELD_LIMITS.uidMax);
  if (!uid || !FIELD_LIMITS.idPattern.test(uid)) {
    throw new Error('UID inválido. Use apenas letras, números, hífen ou sublinhado.');
  }
  const email = clampString(emailInput, FIELD_LIMITS.emailMax);
  if (email.length < 3 || !email.includes('@')) {
    throw new Error('Informe um e-mail válido.');
  }
  const displayName = clampString(displayNameInput, FIELD_LIMITS.displayNameMax, 'Jogador');

  const path = `users/${uid}`;
  try {
    const ref = doc(db, 'users', uid);
    const existingSnap = await getDoc(ref);
    if (existingSnap.exists()) {
      throw new Error('Já existe um usuário com esse UID.');
    }

    const batch = writeBatch(db);
    const payload = {
      uid,
      displayName,
      email,
      banned: false,
      banReason: '',
      points: 0,
      bestScore: 0,
      bestWave: 1,
      activeCharacter: 'steve' as CharacterId,
      unlockedCharacters: ['steve'] as CharacterId[],
      items: ['diamond_sword'] as ItemId[],
      badges: [] as BadgeId[],
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };
    batch.set(ref, payload);

    const audit = buildAuditEntry(
      actor,
      uid,
      'adjust_points',
      `Conta registrada manualmente (${displayName}).`,
    );
    batch.set(doc(db, 'audit_logs', audit.logId), audit.firestorePayload);

    await batch.commit();
    return {
      account: {
        ...payload,
        isOnline: false,
        lastSeenAt: null,
        playTimeSeconds: 0,
        createdAt: Timestamp.now(),
        updatedAt: Timestamp.now(),
      },
      auditLog: audit.clientLog,
    };
  } catch (error) {
    if (error instanceof Error && (error.message.includes('UID') || error.message.includes('e-mail'))) {
      throw error;
    }
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function devSetUserBan(
  actor: User,
  target: UserAccount,
  banned: boolean,
  reasonInput: string,
): Promise<{ auditLog: AuditLogDoc | null }> {
  const banReason = banned ? clampString(reasonInput, FIELD_LIMITS.banReasonMax, 'Violação das regras.') : '';
  if (target.banned === banned && target.banReason === banReason) {
    return { auditLog: null };
  }
  const path = `users/${target.uid}`;
  let diag = { issues: [] as string[], raw: {} as Record<string, unknown> };
  try {
    const batch = writeBatch(db);
    diag = await stageUserBatchUpdate(
      batch,
      target.uid,
      target.email,
      { banned, banReason },
      { banned, banReason },
    );
    const audit = buildAuditEntry(
      actor,
      target.uid,
      banned ? 'ban' : 'unban',
      banned ? `Baniu ${target.displayName}: ${banReason}` : `Desbaniu ${target.displayName}`,
    );
    batch.set(doc(db, 'audit_logs', audit.logId), audit.firestorePayload);
    await batch.commit();
    return { auditLog: audit.clientLog };
  } catch (error) {
    const wrapped = isPermissionDeniedError(error)
      ? new Error(`${error instanceof Error ? error.message : String(error)}${buildSafeDiagnosticTag('devSetUserBan', diag.issues, diag.raw)}`)
      : error;
    handleFirestoreError(wrapped, OperationType.UPDATE, path);
  }
}

export async function devAdjustUserPoints(
  actor: User,
  target: UserAccount,
  mode: 'add' | 'subtract' | 'set',
  rawAmount: number,
): Promise<{ nextPoints: number; auditLog: AuditLogDoc | null }> {
  const amt = Math.max(0, Math.floor(Number(rawAmount) || 0));
  let nextPoints = target.points;
  if (mode === 'add') nextPoints = Math.min(FIELD_LIMITS.maxPoints, target.points + amt);
  else if (mode === 'subtract') nextPoints = Math.max(0, target.points - amt);
  else nextPoints = Math.min(FIELD_LIMITS.maxPoints, amt);

  if (nextPoints === target.points) {
    return { nextPoints, auditLog: null };
  }

  const verb =
    mode === 'add'
      ? `Concedeu +${amt} pts`
      : mode === 'subtract'
      ? `Retirou -${amt} pts`
      : `Definiu ${nextPoints} pts`;

  const path = `users/${target.uid}`;
  let diag = { issues: [] as string[], raw: {} as Record<string, unknown> };
  try {
    const batch = writeBatch(db);
    diag = await stageUserBatchUpdate(
      batch,
      target.uid,
      target.email,
      { points: nextPoints },
      { points: nextPoints },
    );
    const audit = buildAuditEntry(
      actor,
      target.uid,
      'adjust_points',
      `${verb} para ${target.displayName} (${target.points} -> ${nextPoints})`,
    );
    batch.set(doc(db, 'audit_logs', audit.logId), audit.firestorePayload);
    await batch.commit();
    return { nextPoints, auditLog: audit.clientLog };
  } catch (error) {
    const wrapped = isPermissionDeniedError(error)
      ? new Error(`${error instanceof Error ? error.message : String(error)}${buildSafeDiagnosticTag('devAdjustUserPoints', diag.issues, diag.raw)}`)
      : error;
    handleFirestoreError(wrapped, OperationType.UPDATE, path);
  }
}

export async function devToggleUserItem(
  actor: User,
  target: UserAccount,
  itemId: ItemId,
  grant: boolean,
): Promise<{ items: ItemId[]; auditLog: AuditLogDoc | null }> {
  const set = new Set<ItemId>(target.items);
  if (grant === set.has(itemId)) {
    return { items: target.items, auditLog: null };
  }
  if (grant) set.add(itemId);
  else set.delete(itemId);
  const nextItems = Array.from(set).slice(0, FIELD_LIMITS.maxItems);
  const itemLabel = getItemMeta(itemId)?.name ?? itemId;

  const path = `users/${target.uid}`;
  let diag = { issues: [] as string[], raw: {} as Record<string, unknown> };
  try {
    const batch = writeBatch(db);
    diag = await stageUserBatchUpdate(
      batch,
      target.uid,
      target.email,
      { items: nextItems },
      { items: nextItems },
    );
    const audit = buildAuditEntry(
      actor,
      target.uid,
      grant ? 'grant_item' : 'revoke_item',
      `${grant ? 'Concedeu' : 'Retirou'} item "${itemLabel}" (${target.displayName})`,
    );
    batch.set(doc(db, 'audit_logs', audit.logId), audit.firestorePayload);
    await batch.commit();
    return { items: nextItems, auditLog: audit.clientLog };
  } catch (error) {
    const wrapped = isPermissionDeniedError(error)
      ? new Error(`${error instanceof Error ? error.message : String(error)}${buildSafeDiagnosticTag('devToggleUserItem', diag.issues, diag.raw)}`)
      : error;
    handleFirestoreError(wrapped, OperationType.UPDATE, path);
  }
}

export async function devToggleUserBadge(
  actor: User,
  target: UserAccount,
  badgeId: BadgeId,
  grant: boolean,
): Promise<{ badges: BadgeId[]; items: ItemId[]; auditLog: AuditLogDoc | null }> {
  const badgeSet = new Set<BadgeId>(target.badges);
  if (grant === badgeSet.has(badgeId)) {
    return { badges: target.badges, items: [...target.items], auditLog: null };
  }
  if (grant) badgeSet.add(badgeId);
  else badgeSet.delete(badgeId);
  const nextBadges = Array.from(badgeSet).slice(0, FIELD_LIMITS.maxBadges);
  const nextItems = [...target.items];
  const badgeLabel = getBadgeMeta(badgeId)?.name ?? badgeId;
  const path = `users/${target.uid}`;
  let diag = { issues: [] as string[], raw: {} as Record<string, unknown> };
  try {
    const batch = writeBatch(db);
    diag = await stageUserBatchUpdate(
      batch,
      target.uid,
      target.email,
      { badges: nextBadges },
      { badges: nextBadges },
    );
    const audit = buildAuditEntry(
      actor,
      target.uid,
      grant ? 'grant_badge' : 'revoke_badge',
      `${grant ? 'Concedeu' : 'Retirou'} badge "${badgeLabel}" (${target.displayName})`,
    );
    batch.set(doc(db, 'audit_logs', audit.logId), audit.firestorePayload);
    await batch.commit();
    return { badges: nextBadges, items: nextItems, auditLog: audit.clientLog };
  } catch (error) {
    const wrapped = isPermissionDeniedError(error)
      ? new Error(`${error instanceof Error ? error.message : String(error)}${buildSafeDiagnosticTag('devToggleUserBadge', diag.issues, diag.raw, `badges=${JSON.stringify(nextBadges)}`)}`)
      : error;
    handleFirestoreError(wrapped, OperationType.UPDATE, path);
  }
}

export async function devToggleUserCharacter(
  actor: User,
  target: UserAccount,
  characterId: CharacterId,
  grant: boolean,
): Promise<{ unlockedCharacters: CharacterId[]; activeCharacter: CharacterId; auditLog: AuditLogDoc | null }> {
  if (grant && SHOP_ONLY_CHARACTER_IDS.has(characterId)) {
    throw new Error('Este personagem só pode ser obtido comprando na loja com pontos.');
  }
  const set = new Set<CharacterId>(target.unlockedCharacters);
  if (grant === set.has(characterId)) {
    return {
      unlockedCharacters: target.unlockedCharacters,
      activeCharacter: target.activeCharacter,
      auditLog: null,
    };
  }
  if (grant) {
    set.add(characterId);
  } else {
    if (set.size <= 1 && set.has(characterId)) {
      throw new Error('O jogador precisa manter ao menos 1 personagem desbloqueado.');
    }
    set.delete(characterId);
  }
  const unlockedCharacters = Array.from(set)
    .filter((c) => FIRESTORE_ALLOWED_CHARACTER_TOKENS.has(c))
    .slice(0, FIELD_LIMITS.maxCharacters);
  if (unlockedCharacters.length === 0) unlockedCharacters.push('steve');
  const activeCharacter = unlockedCharacters.includes(target.activeCharacter)
    ? target.activeCharacter
    : unlockedCharacters[0];

  const charLabel = getCharacterMeta(characterId).name;
  const path = `users/${target.uid}`;
  let diag = { issues: [] as string[], raw: {} as Record<string, unknown> };
  try {
    const batch = writeBatch(db);
    diag = await stageUserBatchUpdate(
      batch,
      target.uid,
      target.email,
      { unlockedCharacters, activeCharacter },
      { unlockedCharacters, activeCharacter },
    );
    const audit = buildAuditEntry(
      actor,
      target.uid,
      grant ? 'grant_character' : 'revoke_character',
      `${grant ? 'Concedeu' : 'Retirou'} personagem "${charLabel}" (${target.displayName})`,
    );
    batch.set(doc(db, 'audit_logs', audit.logId), audit.firestorePayload);
    await batch.commit();
    return { unlockedCharacters, activeCharacter, auditLog: audit.clientLog };
  } catch (error) {
    const wrapped = isPermissionDeniedError(error)
      ? new Error(`${error instanceof Error ? error.message : String(error)}${buildSafeDiagnosticTag('devToggleUserCharacter', diag.issues, diag.raw, `char=${characterId}`)}`)
      : error;
    handleFirestoreError(wrapped, OperationType.UPDATE, path);
  }
}

export async function devSetActiveCharacter(
  actor: User,
  target: UserAccount,
  characterId: CharacterId,
): Promise<{ auditLog: AuditLogDoc } | null> {
  if (!target.unlockedCharacters.includes(characterId)) return null;
  if (target.activeCharacter === characterId) return null;
  const path = `users/${target.uid}`;
  let diag = { issues: [] as string[], raw: {} as Record<string, unknown> };
  try {
    const batch = writeBatch(db);
    diag = await stageUserBatchUpdate(
      batch,
      target.uid,
      target.email,
      {
        activeCharacter: characterId,
      },
      {
        unlockedCharacters: target.unlockedCharacters,
        activeCharacter: characterId,
      },
    );
    const audit = buildAuditEntry(
      actor,
      target.uid,
      'grant_character',
      `Equipou "${getCharacterMeta(characterId).name}" em ${target.displayName}`,
    );
    batch.set(doc(db, 'audit_logs', audit.logId), audit.firestorePayload);
    await batch.commit();
    return { auditLog: audit.clientLog };
  } catch (error) {
    const wrapped = isPermissionDeniedError(error)
      ? new Error(`${error instanceof Error ? error.message : String(error)}${buildSafeDiagnosticTag('devSetActiveCharacter', diag.issues, diag.raw, `char=${characterId}`)}`)
      : error;
    handleFirestoreError(wrapped, OperationType.UPDATE, path);
  }
}

export async function devListDevelopersPage(options?: {
  pageSize?: number;
  cursor?: PaginatedCursor;
}): Promise<PaginatedResult<DeveloperRoleDoc>> {
  const path = 'developers';
  const pageSize = Math.min(50, Math.max(1, options?.pageSize ?? 20));
  try {
    const constraints: QueryConstraint[] = [
      orderBy('createdAt', 'desc'),
      orderBy(documentId(), 'desc'),
    ];
    if (options?.cursor) {
      constraints.push(startAfter(options.cursor));
    }
    constraints.push(limit(pageSize + 1));

    const snap = await getDocs(query(collection(db, path), ...constraints));
    const hasMore = snap.docs.length > pageSize;
    const pageDocs = hasMore ? snap.docs.slice(0, pageSize) : snap.docs;
    return {
      items: pageDocs.map((d) => {
        const data = d.data();
        return {
          uid: typeof data.uid === 'string' ? data.uid : d.id,
          email: typeof data.email === 'string' ? data.email : '',
          addedBy: typeof data.addedBy === 'string' ? data.addedBy : '',
          note: typeof data.note === 'string' ? data.note : '',
          createdAt: data.createdAt instanceof Timestamp ? data.createdAt : null,
        };
      }),
      lastDoc: pageDocs.length > 0 ? pageDocs[pageDocs.length - 1] : null,
      hasMore,
    };
  } catch (error) {
    if (isMissingIndexError(error)) {
      try {
        const fallbackSnap = await getDocs(query(collection(db, path), limit(pageSize)));
        const items = fallbackSnap.docs
          .map((d) => {
            const data = d.data();
            return {
              uid: typeof data.uid === 'string' ? data.uid : d.id,
              email: typeof data.email === 'string' ? data.email : '',
              addedBy: typeof data.addedBy === 'string' ? data.addedBy : '',
              note: typeof data.note === 'string' ? data.note : '',
              createdAt: data.createdAt instanceof Timestamp ? data.createdAt : null,
            };
          })
          .sort((a, b) => toMillis(b.createdAt) - toMillis(a.createdAt));
        return { items, lastDoc: null, hasMore: false };
      } catch (fallbackErr) {
        handleFirestoreError(fallbackErr, OperationType.LIST, path);
      }
    }
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function devAddDeveloper(
  actor: User,
  uidInput: string,
  emailInput: string,
  noteInput: string,
): Promise<{ developer: DeveloperRoleDoc; auditLog: AuditLogDoc }> {
  const uid = uidInput.trim().slice(0, FIELD_LIMITS.uidMax);
  if (!uid || !FIELD_LIMITS.idPattern.test(uid)) {
    throw new Error('UID inválido.');
  }
  const email = clampString(emailInput, FIELD_LIMITS.emailMax);
  if (email.length < 3 || !email.includes('@')) {
    throw new Error('Informe um e-mail válido.');
  }
  const note = clampString(noteInput, FIELD_LIMITS.noteMax);
  const path = `developers/${uid}`;
  try {
    const batch = writeBatch(db);
    batch.set(doc(db, 'developers', uid), {
      uid,
      email,
      addedBy: actor.uid,
      note,
      createdAt: serverTimestamp(),
    });
    const audit = buildAuditEntry(
      actor,
      uid,
      'add_developer',
      `Adicionou desenvolvedor ${email}`,
    );
    batch.set(doc(db, 'audit_logs', audit.logId), audit.firestorePayload);
    await batch.commit();
    return {
      developer: {
        uid,
        email,
        addedBy: actor.uid,
        note,
        createdAt: Timestamp.now(),
      },
      auditLog: audit.clientLog,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function devRemoveDeveloper(
  actor: User,
  devUid: string,
  devEmail: string,
): Promise<{ auditLog: AuditLogDoc }> {
  const path = `developers/${devUid}`;
  try {
    const batch = writeBatch(db);
    batch.delete(doc(db, 'developers', devUid));
    const audit = buildAuditEntry(
      actor,
      devUid,
      'remove_developer',
      `Removeu desenvolvedor ${devEmail || devUid}`,
    );
    batch.set(doc(db, 'audit_logs', audit.logId), audit.firestorePayload);
    await batch.commit();
    return { auditLog: audit.clientLog };
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function devListAuditLogsPage(options?: {
  pageSize?: number;
  cursor?: PaginatedCursor;
  targetUid?: string;
}): Promise<PaginatedResult<AuditLogDoc>> {
  const path = 'audit_logs';
  const pageSize = Math.min(50, Math.max(1, options?.pageSize ?? 25));
  const targetUid = options?.targetUid?.trim().slice(0, FIELD_LIMITS.uidMax) || '';
  try {
    const constraints: QueryConstraint[] = [];
    if (targetUid && FIELD_LIMITS.idPattern.test(targetUid)) {
      constraints.push(where('targetUid', '==', targetUid));
    }
    constraints.push(orderBy('createdAt', 'desc'), orderBy(documentId(), 'desc'));
    if (options?.cursor) {
      constraints.push(startAfter(options.cursor));
    }
    constraints.push(limit(pageSize + 1));

    const snap = await getDocs(query(collection(db, path), ...constraints));
    const hasMore = snap.docs.length > pageSize;
    const pageDocs = hasMore ? snap.docs.slice(0, pageSize) : snap.docs;
    return {
      items: pageDocs.map((d) => {
        const data = d.data();
        return {
          id: d.id,
          actorUid: typeof data.actorUid === 'string' ? data.actorUid : '',
          actorEmail: typeof data.actorEmail === 'string' ? data.actorEmail : '',
          targetUid: typeof data.targetUid === 'string' ? data.targetUid : '',
          action: (data.action as AuditAction) || 'adjust_points',
          detail: typeof data.detail === 'string' ? data.detail : '',
          createdAt: data.createdAt instanceof Timestamp ? data.createdAt : null,
        };
      }),
      lastDoc: pageDocs.length > 0 ? pageDocs[pageDocs.length - 1] : null,
      hasMore,
    };
  } catch (error) {
    if (isMissingIndexError(error)) {
      try {
        const fallbackConstraints: QueryConstraint[] = [];
        if (targetUid && FIELD_LIMITS.idPattern.test(targetUid)) {
          fallbackConstraints.push(where('targetUid', '==', targetUid));
        }
        fallbackConstraints.push(limit(pageSize));
        const fallbackSnap = await getDocs(query(collection(db, path), ...fallbackConstraints));
        const items = fallbackSnap.docs
          .map((d) => {
            const data = d.data();
            return {
              id: d.id,
              actorUid: typeof data.actorUid === 'string' ? data.actorUid : '',
              actorEmail: typeof data.actorEmail === 'string' ? data.actorEmail : '',
              targetUid: typeof data.targetUid === 'string' ? data.targetUid : '',
              action: (data.action as AuditAction) || 'adjust_points',
              detail: typeof data.detail === 'string' ? data.detail : '',
              createdAt: data.createdAt instanceof Timestamp ? data.createdAt : null,
            };
          })
          .sort((a, b) => toMillis(b.createdAt) - toMillis(a.createdAt));
        return { items, lastDoc: null, hasMore: false };
      } catch (fallbackErr) {
        handleFirestoreError(fallbackErr, OperationType.LIST, path);
      }
    }
    handleFirestoreError(error, OperationType.LIST, path);
  }
}
