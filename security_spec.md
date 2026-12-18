# WWLLDDD Security Specification (Payload-First TDD)

## 1. Data Invariants
1. **Identity Integrity**: No user may create or mutate a user profile, post, comment, like, follow edge, or chat message with an `authorId`, `uid`, `senderId`, `followerId`, or `requesterId` different from `request.auth.uid` (except private-account follow acceptance where the target profile owner creates the approved edge from a verified pending `followRequests` document).
2. **PII Isolation**: User email addresses and private notification preferences live exclusively at `/users/{userId}/private/info` and are readable/writable only by `userId == request.auth.uid`.
3. **Private Profile Enforcement**: Posts belonging to a user with `isPrivate == true` have `isPrivateAuthor == true` and cannot be listed via `collectionGroup('posts')` by non-owners; listing `/users/{userId}/posts` requires `request.auth.uid == userId`, `user.isPrivate == false`, or an existing `/users/{userId}/followers/{request.auth.uid}` edge.
4. **Atomic Counters**: `likesCount`, `commentsCount`, `followersCount`, `followingCount`, and `postsCount` may only change in lockstep (`+1` or `-1`) with the corresponding subcollection document creation/deletion verified via `existsAfter` / `exists`.
5. **Immutable Ownership & Timestamps**: `uid`, `authorId`, `createdAt`, and `senderId` are immutable once created, and all `createdAt` / `updatedAt` timestamps must equal `request.time`.
6. **Strict Payload Boundaries**: Every create uses `keys().hasAll(...) && keys().hasOnly(...)` and every update uses `affectedKeys().hasOnly(...)` alongside strict string `.size()` bounds.

## 2. The "Dirty Dozen" Attack Payloads
1. **Ghost Field Injection on User Create**: `{ uid: "u1", username: "alice", ..., isVerified: true, role: "admin" }` -> Rejected by `keys().hasOnly(...)`.
2. **PII Scrape on Private Info**: User `u2` calls `getDoc(doc(db, "users/u1/private/info"))` -> Rejected (`request.auth.uid != "u1"`).
3. **Identity Spoofing on Post Create**: User `u2` creates `/users/u1/posts/p1` with `authorId: "u1"` -> Rejected (`userId == request.auth.uid` and `authorId == request.auth.uid`).
4. **Timestamp Forgery**: User `u1` creates a post with `createdAt: Timestamp.fromMillis(1000)` -> Rejected (`createdAt == request.time`).
5. **Oversized ID Poisoning**: User `u1` writes `/users/u1/posts/<200-char-id>` -> Rejected by `isValidId(postId)` (`<= 128` chars & regex).
6. **Private Profile Bypass on Follow**: User `u2` writes `/users/u1/followers/u2` while `u1.isPrivate == true` -> Rejected (`get(.../users/u1).data.isPrivate == false` fails).
7. **Private Post List Scrape**: User `u2` (not following private `u1`) queries `collection(db, "users/u1/posts")` -> Rejected (`exists(.../followers/u2)` fails).
8. **Fake Like Count Inflation**: User `u2` updates `/users/u1/posts/p1` setting `likesCount: 9999` without creating `/likes/u2` -> Rejected (`likesCount == existing + 1 && existsAfter(.../likes/u2)`).
9. **Unauthorized Post Caption Edit**: User `u2` updates `caption` on `u1`'s post -> Rejected (only `authorId == request.auth.uid` may edit content fields).
10. **Chat Eavesdrop / Injection**: User `u3` reads or writes `/chats/u1_u2/messages/m1` -> Rejected (`u3 in participantIds` is false).
11. **Unverified Email Write**: User with `request.auth.token.email_verified == false` attempts to create a post -> Rejected (`isVerifiedUser()` requires `email_verified == true`).
12. **Comment Impersonation & Oversized Text**: User `u2` creates a comment with `authorId: "u1"` or a 5,000-char `text` -> Rejected (`authorId == request.auth.uid` and `text.size() <= 500`).
