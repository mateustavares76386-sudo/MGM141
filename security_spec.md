# Security Specification — Bloco Vivo Firestore Rules

## 1. Data Invariants & Relationship Mapping
- **Master Source of Truth for RBAC**: Bootstrapped owner email (`mateustavares76386@gmail.com` with `request.auth.token.email_verified == true`) plus trusted documents in `/developers/{uid}`. Never read role flags from `/users/{uid}` or custom client token claims.
- **PII Isolation**: `/users/{userId}` stores `email`. Read (`get`) is restricted strictly to `isOwner(userId)` or `isDeveloper()`. Collection `list` on `/users` is restricted strictly to `isDeveloper()`. No blanket `isSignedIn()` reads exist anywhere.
- **Self-Registration Guard**: A new player can only create their own `/users/{request.auth.uid}` document with `banned == false`, `banReason == ""`, `points == 0`, `bestScore == 0`, `bestWave == 1`, `activeCharacter == "steve"`, `unlockedCharacters == ["steve"]`, `items == ["diamond_sword"]`, and exact server timestamps (`request.time`).
- **Ban Lock**: Once `existing().banned == true`, a regular player cannot perform ANY update on their own document. Only a developer can unban them.
- **No Self-Granting**: Regular players cannot add/remove `items`, add/remove `unlockedCharacters`, toggle `banned`, edit `banReason`, or decrease/arbitrarily inflate `points`.
- **Immutable Audit Trail**: `/audit_logs/{logId}` can only be created and read by verified developers, references an existing `/users/{targetUid}` document (unless adding/removing a developer record), and forbids all `update` and `delete` operations.
- **Default Deny**: `match /{document=**} { allow read, write: if false; }` sits first inside `match /databases/{database}/documents`.

## 2. The "Dirty Dozen" Attack Payloads (All MUST Return PERMISSION_DENIED)
1. **Self-Grant Developer Role**: Player creates `/developers/{myUid}` with `{ uid: myUid, email: "attacker@x.com", addedBy: myUid, note: "admin", createdAt: serverTimestamp() }`.
2. **Self-Grant Rare Items on Create**: Player creates `/users/{myUid}` with `items: ["diamond_sword", "netherite_sword", "flame_blade"]`.
3. **Self-Grant Rare Characters on Update**: Player updates `/users/{myUid}` changing `unlockedCharacters: ["steve", "nether"]`.
4. **Equip Locked Character**: Player updates `/users/{myUid}` setting `activeCharacter: "gold"` while `unlockedCharacters` is `["steve"]`.
5. **Self-Unban**: Banned player (`banned: true`) updates `/users/{myUid}` setting `banned: false, banReason: ""`.
6. **Spoof Identity on Create**: Player A creates `/users/{victimUid}` with `uid: victimUid`.
7. **Shadow Field Injection**: Player or developer updates `/users/{uid}` adding ghost key `isAdmin: true`.
8. **Email Spoofing (Unverified Token)**: Caller with `token.email == "mateustavares76386@gmail.com"` and `token.email_verified == false` tries to list `/users`.
9. **PII Scrape (`get` / `list`)**: Player A attempts `get(/users/playerB)` or `list(/users)`.
10. **ID Poisoning**: Attacker targets `/users/` with a 200-char or slash/symbol-containing ID `bad$$id...`.
11. **Client Timestamp Forgery**: Caller writes `createdAt: Timestamp(2020-01-01)` instead of `request.time`.
12. **Audit Log Tampering / Orphan**: Player reads `/audit_logs`, or developer attempts to `delete` or `update` an `/audit_logs/{id}` doc, or creates a log pointing to a non-existent `targetUid` for a `ban` action.
