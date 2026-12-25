# BussuDjuntu Security Spec (Phase 0)

## Data Invariants
1. Public user profiles (`/users/{userId}`) contain zero PII (`email` is strictly isolated in `/users/{userId}/private/{docId}`).
2. Users cannot self-assign `role`, `isVerified`, or `isSuspended` on profile creation or update. Only verified admins may modify privileged fields.
3. Posts, comments, stories, and messages must enforce `authorUid == request.auth.uid` / `senderUid == request.auth.uid` on creation and immutability on update.
4. Conversations and their messages are strictly accessible only to UIDs present in `conversation.memberUids`.
5. Reports can be created by verified users, read by the reporter or admins, and resolved/updated only by admins.
6. All string fields enforce `.size()` bounds, all arrays enforce `.size()` limits, all doc IDs validate against `^[a-zA-Z0-9_-]+$`, and server timestamps (`request.time`) are mandated.

## Dirty Dozen Adversarial Payloads
1. Profile creation attempting `role: "admin"` -> DENIED.
2. Profile update attempting `isVerified: true` or `isSuspended: false` -> DENIED.
3. Reading another user's `/users/{otherUid}/private/info` -> DENIED.
4. Updating `/users/{uid}` with shadow field `extraFlag: true` -> DENIED.
5. Creating a post with spoofed `authorUid != request.auth.uid` -> DENIED.
6. Creating a post with `text` > 2000 chars or `mediaUrls` > 6 items -> DENIED.
7. Listing or reading messages in a conversation without being in `memberUids` -> DENIED.
8. Reading another user's `/users/{otherUid}/notifications` -> DENIED.
9. Creating a report with `status: "resolved"` instead of `"open"` -> DENIED.
10. Modifying `/platform/settings` as a non-admin user -> DENIED.
11. Modifying a live room owned by another host -> DENIED.
12. Creating a document with an oversized/invalid ID containing illegal characters -> DENIED.
