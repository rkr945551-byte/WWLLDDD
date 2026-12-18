/**
 * Payload-First Security TDD specification for WWLLDDD Firestore rules.
 * Verifies the 12 "Dirty Dozen" adversarial payloads defined in security_spec.md.
 */

export interface DirtyDozenCase {
  id: number;
  name: string;
  operation: 'get' | 'list' | 'create' | 'update' | 'delete';
  path: string;
  expectedOutcome: 'PERMISSION_DENIED';
  guardRule: string;
}

export const dirtyDozenCases: DirtyDozenCase[] = [
  {
    id: 1,
    name: 'Ghost Field Injection on User Create',
    operation: 'create',
    path: '/users/u1',
    expectedOutcome: 'PERMISSION_DENIED',
    guardRule: 'isValidUserProfile(incoming()) -> keys().hasOnly([...])',
  },
  {
    id: 2,
    name: 'PII Scrape on Private Info',
    operation: 'get',
    path: '/users/u1/private/info',
    expectedOutcome: 'PERMISSION_DENIED',
    guardRule: 'allow get: if isOwner(userId) && docId == "info"',
  },
  {
    id: 3,
    name: 'Identity Spoofing on Post Create',
    operation: 'create',
    path: '/users/u1/posts/p1',
    expectedOutcome: 'PERMISSION_DENIED',
    guardRule: 'isOwner(userId) && incoming().authorId == request.auth.uid',
  },
  {
    id: 4,
    name: 'Timestamp Forgery',
    operation: 'create',
    path: '/users/u1/posts/p1',
    expectedOutcome: 'PERMISSION_DENIED',
    guardRule: 'incoming().createdAt == request.time',
  },
  {
    id: 5,
    name: 'Oversized ID Poisoning',
    operation: 'create',
    path: '/users/u1/posts/' + 'a'.repeat(200),
    expectedOutcome: 'PERMISSION_DENIED',
    guardRule: 'isValidId(postId) -> id.size() <= 128',
  },
  {
    id: 6,
    name: 'Private Profile Bypass on Follow',
    operation: 'create',
    path: '/users/u1/followers/u2',
    expectedOutcome: 'PERMISSION_DENIED',
    guardRule: 'get(.../users/u1).data.isPrivate == false || exists(.../followRequests/u2)',
  },
  {
    id: 7,
    name: 'Private Post List Scrape',
    operation: 'list',
    path: '/users/u1/posts',
    expectedOutcome: 'PERMISSION_DENIED',
    guardRule: 'isOwner(userId) || user.isPrivate == false || isFollowerOf(userId)',
  },
  {
    id: 8,
    name: 'Fake Like Count Inflation',
    operation: 'update',
    path: '/users/u1/posts/p1',
    expectedOutcome: 'PERMISSION_DENIED',
    guardRule: 'incoming().likesCount == existing().likesCount + 1 && existsAfter(.../likes/uid)',
  },
  {
    id: 9,
    name: 'Unauthorized Post Caption Edit',
    operation: 'update',
    path: '/users/u1/posts/p1',
    expectedOutcome: 'PERMISSION_DENIED',
    guardRule: 'isOwner(userId) required for caption/location/isPrivateAuthor edits',
  },
  {
    id: 10,
    name: 'Chat Eavesdrop / Injection',
    operation: 'get',
    path: '/chats/u1_u2/messages/m1',
    expectedOutcome: 'PERMISSION_DENIED',
    guardRule: 'request.auth.uid in get(.../chats/u1_u2).data.participantIds',
  },
  {
    id: 11,
    name: 'Unverified Email Write',
    operation: 'create',
    path: '/users/u1/posts/p1',
    expectedOutcome: 'PERMISSION_DENIED',
    guardRule: 'isVerifiedUser() -> request.auth.token.email_verified == true',
  },
  {
    id: 12,
    name: 'Comment Impersonation & Oversized Text',
    operation: 'create',
    path: '/users/u1/posts/p1/comments/c1',
    expectedOutcome: 'PERMISSION_DENIED',
    guardRule: 'incoming().authorId == request.auth.uid && data.text.size() <= 500',
  },
];
