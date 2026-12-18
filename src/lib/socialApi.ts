import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  increment,
  limit,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
  type Unsubscribe,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from './firebase';
import {
  VALIDATION_LIMITS,
  type AppNotification,
  type ChatMessage,
  type ChatThread,
  type FollowEdge,
  type FollowingEdge,
  type FollowRequest,
  type MediaType,
  type NotificationType,
  type Post,
  type PostComment,
  type PostKind,
  type UserPrivateInfo,
  type UserProfile,
} from '../types/social';

export function sanitizeUsername(raw: string): string {
  return raw
    .toLowerCase()
    .replace(/[^a-z0-9_.]/g, '')
    .slice(0, VALIDATION_LIMITS.USERNAME_MAX);
}

export async function getUserProfile(uid: string): Promise<UserProfile | null> {
  const path = `users/${uid}`;
  try {
    const snap = await getDoc(doc(db, 'users', uid));
    if (!snap.exists()) return null;
    return snap.data() as UserProfile;
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export async function getUserPrivateInfo(uid: string): Promise<UserPrivateInfo | null> {
  const path = `users/${uid}/private/info`;
  try {
    const snap = await getDoc(doc(db, 'users', uid, 'private', 'info'));
    if (!snap.exists()) return null;
    return snap.data() as UserPrivateInfo;
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export async function isUsernameTaken(username: string, excludeUid?: string): Promise<boolean> {
  const path = 'users';
  try {
    const q = query(collection(db, 'users'), where('username', '==', username), limit(2));
    const snap = await getDocs(q);
    return snap.docs.some((d) => d.id !== excludeUid);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function createUserProfileAndPrivateInfo(params: {
  uid: string;
  email: string;
  username: string;
  displayName: string;
  bio: string;
  photoUrl: string;
  isPrivate: boolean;
}): Promise<UserProfile> {
  const username = sanitizeUsername(params.username);
  if (
    username.length < VALIDATION_LIMITS.USERNAME_MIN ||
    !VALIDATION_LIMITS.USERNAME_REGEX.test(username)
  ) {
    throw new Error('Username must be 3–30 characters using lowercase letters, numbers, _ or .');
  }

  const displayName = params.displayName.trim().slice(0, VALIDATION_LIMITS.DISPLAY_NAME_MAX);
  if (!displayName) {
    throw new Error('Display name is required.');
  }

  const taken = await isUsernameTaken(username, params.uid);
  if (taken) {
    throw new Error('That @username is already taken.');
  }

  const bio = params.bio.trim().slice(0, VALIDATION_LIMITS.BIO_MAX);
  const photoUrl = params.photoUrl.trim().slice(0, VALIDATION_LIMITS.PHOTO_URL_MAX);
  const email = params.email.trim().slice(0, 200);

  const path = `users/${params.uid}`;
  try {
    const batch = writeBatch(db);
    batch.set(doc(db, 'users', params.uid), {
      uid: params.uid,
      username,
      displayName,
      bio,
      photoUrl,
      isPrivate: params.isPrivate,
      followersCount: 0,
      followingCount: 0,
      postsCount: 0,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    batch.set(doc(db, 'users', params.uid, 'private', 'info'), {
      uid: params.uid,
      email,
      notificationsEnabled: true,
      showActivityStatus: true,
      updatedAt: serverTimestamp(),
    });
    await batch.commit();

    const created = await getUserProfile(params.uid);
    if (!created) throw new Error('Profile creation failed.');
    return created;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function updateUserProfileAndSyncPosts(
  current: UserProfile,
  updates: {
    username: string;
    displayName: string;
    bio: string;
    photoUrl: string;
    isPrivate: boolean;
  }
): Promise<UserProfile> {
  const username = sanitizeUsername(updates.username);
  if (
    username.length < VALIDATION_LIMITS.USERNAME_MIN ||
    !VALIDATION_LIMITS.USERNAME_REGEX.test(username)
  ) {
    throw new Error('Username must be 3–30 characters using lowercase letters, numbers, _ or .');
  }
  const displayName = updates.displayName.trim().slice(0, VALIDATION_LIMITS.DISPLAY_NAME_MAX);
  if (!displayName) {
    throw new Error('Display name is required.');
  }

  if (username !== current.username) {
    const taken = await isUsernameTaken(username, current.uid);
    if (taken) throw new Error('That @username is already taken.');
  }

  const bio = updates.bio.trim().slice(0, VALIDATION_LIMITS.BIO_MAX);
  const photoUrl = updates.photoUrl.trim().slice(0, VALIDATION_LIMITS.PHOTO_URL_MAX);

  const path = `users/${current.uid}`;
  try {
    const batch = writeBatch(db);
    batch.update(doc(db, 'users', current.uid), {
      username,
      displayName,
      bio,
      photoUrl,
      isPrivate: updates.isPrivate,
      updatedAt: serverTimestamp(),
    });

    const postsSnap = await getDocs(
      query(collection(db, 'users', current.uid, 'posts'), limit(100))
    );
    postsSnap.docs.forEach((postDoc) => {
      batch.update(postDoc.ref, {
        isPrivateAuthor: updates.isPrivate,
        authorUsername: username,
        authorDisplayName: displayName,
        authorPhotoUrl: photoUrl,
        updatedAt: serverTimestamp(),
      });
    });

    await batch.commit();
    const updated = await getUserProfile(current.uid);
    if (!updated) throw new Error('Failed to reload profile.');
    return updated;
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function updateUserPrivateSettings(
  uid: string,
  email: string,
  settings: { notificationsEnabled: boolean; showActivityStatus: boolean }
): Promise<void> {
  const path = `users/${uid}/private/info`;
  try {
    const ref = doc(db, 'users', uid, 'private', 'info');
    const existing = await getDoc(ref);
    if (!existing.exists()) {
      await setDoc(ref, {
        uid,
        email: email.slice(0, 200),
        notificationsEnabled: settings.notificationsEnabled,
        showActivityStatus: settings.showActivityStatus,
        updatedAt: serverTimestamp(),
      });
    } else {
      await updateDoc(ref, {
        email: email.slice(0, 200),
        notificationsEnabled: settings.notificationsEnabled,
        showActivityStatus: settings.showActivityStatus,
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function createPost(
  author: UserProfile,
  payload: {
    kind: PostKind;
    mediaType: MediaType;
    mediaUrl: string;
    coverUrl?: string;
    caption: string;
    location: string;
  }
): Promise<Post> {
  const postsCol = collection(db, 'users', author.uid, 'posts');
  const postRef = doc(postsCol);
  const path = `users/${author.uid}/posts/${postRef.id}`;
  try {
    const batch = writeBatch(db);
    batch.set(postRef, {
      id: postRef.id,
      authorId: author.uid,
      authorUsername: author.username,
      authorDisplayName: author.displayName,
      authorPhotoUrl: author.photoUrl,
      isPrivateAuthor: author.isPrivate,
      kind: payload.kind,
      mediaType: payload.mediaType,
      mediaUrl: payload.mediaUrl.trim().slice(0, VALIDATION_LIMITS.MEDIA_URL_MAX),
      coverUrl: (payload.coverUrl ?? '').trim().slice(0, VALIDATION_LIMITS.MEDIA_URL_MAX),
      caption: payload.caption.trim().slice(0, VALIDATION_LIMITS.CAPTION_MAX),
      location: payload.location.trim().slice(0, VALIDATION_LIMITS.LOCATION_MAX),
      likesCount: 0,
      commentsCount: 0,
      sharesCount: 0,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    batch.update(doc(db, 'users', author.uid), {
      postsCount: increment(1),
      updatedAt: serverTimestamp(),
    });
    await batch.commit();
    const created = await getDoc(postRef);
    return created.data() as Post;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updatePostDetails(
  post: Post,
  updates: { caption: string; location: string }
): Promise<void> {
  const path = `users/${post.authorId}/posts/${post.id}`;
  try {
    await updateDoc(doc(db, 'users', post.authorId, 'posts', post.id), {
      caption: updates.caption.trim().slice(0, VALIDATION_LIMITS.CAPTION_MAX),
      location: updates.location.trim().slice(0, VALIDATION_LIMITS.LOCATION_MAX),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deletePost(authorId: string, postId: string): Promise<void> {
  const path = `users/${authorId}/posts/${postId}`;
  try {
    const batch = writeBatch(db);
    batch.delete(doc(db, 'users', authorId, 'posts', postId));
    batch.update(doc(db, 'users', authorId), {
      postsCount: increment(-1),
      updatedAt: serverTimestamp(),
    });
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function listPublicUsers(maxCount = 40): Promise<UserProfile[]> {
  const path = 'users';
  try {
    const snap = await getDocs(
      query(collection(db, 'users'), where('isPrivate', 'in', [true, false]), limit(maxCount))
    );
    return snap.docs.map((d) => d.data() as UserProfile);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function listUserPosts(userId: string, maxCount = 30): Promise<Post[]> {
  const path = `users/${userId}/posts`;
  try {
    const q = query(
      collection(db, 'users', userId, 'posts'),
      orderBy('createdAt', 'desc'),
      limit(maxCount)
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => d.data() as Post);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function listFollowingIds(uid: string): Promise<string[]> {
  const path = `users/${uid}/following`;
  try {
    const snap = await getDocs(query(collection(db, 'users', uid, 'following'), limit(50)));
    return snap.docs.map((d) => d.id);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function loadCommunityFeed(currentUserId: string, followingOnly: boolean): Promise<Post[]> {
  const followingIds = await listFollowingIds(currentUserId);
  const authorSet = new Set<string>([currentUserId, ...followingIds]);

  if (!followingOnly) {
    try {
      const publicSnap = await getDocs(
        query(collection(db, 'users'), where('isPrivate', '==', false), limit(20))
      );
      publicSnap.docs.forEach((d) => authorSet.add(d.id));
    } catch (error) {
      handleFirestoreError(error, OperationType.LIST, 'users');
    }
  }

  const targetUids = Array.from(authorSet).slice(0, 25);
  const results = await Promise.all(
    targetUids.map(async (uid) => {
      try {
        const snap = await getDocs(
          query(collection(db, 'users', uid, 'posts'), orderBy('createdAt', 'desc'), limit(12))
        );
        return snap.docs.map((d) => d.data() as Post);
      } catch {
        // User may have switched to private while cached; skip gracefully
        return [] as Post[];
      }
    })
  );

  return results
    .flat()
    .sort((a, b) => (b.createdAt?.toMillis?.() ?? 0) - (a.createdAt?.toMillis?.() ?? 0));
}

export async function hasUserLikedPost(
  authorId: string,
  postId: string,
  userId: string
): Promise<boolean> {
  const path = `users/${authorId}/posts/${postId}/likes/${userId}`;
  try {
    const snap = await getDoc(doc(db, 'users', authorId, 'posts', postId, 'likes', userId));
    return snap.exists();
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

async function pushNotification(params: {
  recipientId: string;
  actor: UserProfile;
  type: NotificationType;
  postId?: string;
  postAuthorId?: string;
  previewText?: string;
}) {
  if (params.recipientId === params.actor.uid) return;
  const path = `users/${params.recipientId}/notifications`;
  try {
    const ref = doc(collection(db, 'users', params.recipientId, 'notifications'));
    await setDoc(ref, {
      recipientId: params.recipientId,
      actorId: params.actor.uid,
      actorUsername: params.actor.username,
      actorPhotoUrl: params.actor.photoUrl,
      type: params.type,
      postId: (params.postId ?? '').slice(0, 128),
      postAuthorId: (params.postAuthorId ?? '').slice(0, 128),
      previewText: (params.previewText ?? '').slice(0, 160),
      read: false,
      createdAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function toggleLikePost(
  post: Post,
  actor: UserProfile,
  currentlyLiked: boolean
): Promise<boolean> {
  const likeRef = doc(db, 'users', post.authorId, 'posts', post.id, 'likes', actor.uid);
  const postRef = doc(db, 'users', post.authorId, 'posts', post.id);
  const path = `users/${post.authorId}/posts/${post.id}/likes/${actor.uid}`;

  try {
    const batch = writeBatch(db);
    if (currentlyLiked) {
      batch.delete(likeRef);
      batch.update(postRef, {
        likesCount: increment(-1),
        updatedAt: serverTimestamp(),
      });
      await batch.commit();
      return false;
    } else {
      batch.set(likeRef, {
        userId: actor.uid,
        username: actor.username,
        createdAt: serverTimestamp(),
      });
      batch.update(postRef, {
        likesCount: increment(1),
        updatedAt: serverTimestamp(),
      });
      await batch.commit();
      await pushNotification({
        recipientId: post.authorId,
        actor,
        type: 'like',
        postId: post.id,
        postAuthorId: post.authorId,
        previewText: post.caption.slice(0, 80),
      });
      return true;
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function listPostComments(authorId: string, postId: string): Promise<PostComment[]> {
  const path = `users/${authorId}/posts/${postId}/comments`;
  try {
    const q = query(
      collection(db, 'users', authorId, 'posts', postId, 'comments'),
      orderBy('createdAt', 'desc'),
      limit(50)
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<PostComment, 'id'>) }));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function addPostComment(
  post: Post,
  actor: UserProfile,
  rawText: string
): Promise<PostComment> {
  const text = rawText.trim().slice(0, VALIDATION_LIMITS.COMMENT_MAX);
  if (!text) throw new Error('Comment cannot be empty.');
  const commentsCol = collection(db, 'users', post.authorId, 'posts', post.id, 'comments');
  const commentRef = doc(commentsCol);
  const postRef = doc(db, 'users', post.authorId, 'posts', post.id);
  const path = `users/${post.authorId}/posts/${post.id}/comments/${commentRef.id}`;

  try {
    const batch = writeBatch(db);
    batch.set(commentRef, {
      authorId: actor.uid,
      authorUsername: actor.username,
      authorPhotoUrl: actor.photoUrl,
      text,
      createdAt: serverTimestamp(),
    });
    batch.update(postRef, {
      commentsCount: increment(1),
      updatedAt: serverTimestamp(),
    });
    await batch.commit();

    await pushNotification({
      recipientId: post.authorId,
      actor,
      type: 'comment',
      postId: post.id,
      postAuthorId: post.authorId,
      previewText: text.slice(0, 120),
    });

    const snap = await getDoc(commentRef);
    return { id: snap.id, ...(snap.data() as Omit<PostComment, 'id'>) };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function deletePostComment(post: Post, commentId: string): Promise<void> {
  const path = `users/${post.authorId}/posts/${post.id}/comments/${commentId}`;
  try {
    const batch = writeBatch(db);
    batch.delete(doc(db, 'users', post.authorId, 'posts', post.id, 'comments', commentId));
    batch.update(doc(db, 'users', post.authorId, 'posts', post.id), {
      commentsCount: increment(-1),
      updatedAt: serverTimestamp(),
    });
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function recordPostShare(post: Post, actor: UserProfile): Promise<void> {
  const path = `users/${post.authorId}/posts/${post.id}`;
  try {
    await updateDoc(doc(db, 'users', post.authorId, 'posts', post.id), {
      sharesCount: increment(1),
      updatedAt: serverTimestamp(),
    });
    await pushNotification({
      recipientId: post.authorId,
      actor,
      type: 'share',
      postId: post.id,
      postAuthorId: post.authorId,
      previewText: post.caption.slice(0, 80),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function getRelationshipState(
  currentUid: string,
  targetUid: string
): Promise<'self' | 'following' | 'requested' | 'none'> {
  if (currentUid === targetUid) return 'self';
  try {
    const followerSnap = await getDoc(doc(db, 'users', targetUid, 'followers', currentUid));
    if (followerSnap.exists()) return 'following';
    const requestSnap = await getDoc(doc(db, 'users', targetUid, 'followRequests', currentUid));
    if (requestSnap.exists()) return 'requested';
    return 'none';
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, `users/${targetUid}/followers/${currentUid}`);
  }
}

export async function followOrRequestUser(
  actor: UserProfile,
  target: UserProfile
): Promise<'following' | 'requested'> {
  const path = `users/${target.uid}/followers/${actor.uid}`;
  try {
    const freshTargetSnap = await getDoc(doc(db, 'users', target.uid));
    if (!freshTargetSnap.exists()) throw new Error('User not found.');
    const freshTarget = freshTargetSnap.data() as UserProfile;

    if (!freshTarget.isPrivate) {
      const batch = writeBatch(db);
      batch.set(doc(db, 'users', freshTarget.uid, 'followers', actor.uid), {
        followerId: actor.uid,
        followerUsername: actor.username,
        followerDisplayName: actor.displayName,
        followerPhotoUrl: actor.photoUrl,
        createdAt: serverTimestamp(),
      });
      batch.set(doc(db, 'users', actor.uid, 'following', freshTarget.uid), {
        targetId: freshTarget.uid,
        targetUsername: freshTarget.username,
        targetDisplayName: freshTarget.displayName,
        targetPhotoUrl: freshTarget.photoUrl,
        targetIsPrivate: freshTarget.isPrivate,
        createdAt: serverTimestamp(),
      });
      batch.update(doc(db, 'users', freshTarget.uid), {
        followersCount: increment(1),
        updatedAt: serverTimestamp(),
      });
      batch.update(doc(db, 'users', actor.uid), {
        followingCount: increment(1),
        updatedAt: serverTimestamp(),
      });
      await batch.commit();
      await pushNotification({
        recipientId: freshTarget.uid,
        actor,
        type: 'follow',
        previewText: 'started following you',
      });
      return 'following';
    } else {
      await setDoc(doc(db, 'users', freshTarget.uid, 'followRequests', actor.uid), {
        requesterId: actor.uid,
        requesterUsername: actor.username,
        requesterDisplayName: actor.displayName,
        requesterPhotoUrl: actor.photoUrl,
        status: 'pending',
        createdAt: serverTimestamp(),
      });
      await pushNotification({
        recipientId: freshTarget.uid,
        actor,
        type: 'follow_request',
        previewText: 'requested to follow you',
      });
      return 'requested';
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function cancelFollowRequest(actorUid: string, targetUid: string): Promise<void> {
  const path = `users/${targetUid}/followRequests/${actorUid}`;
  try {
    await deleteDoc(doc(db, 'users', targetUid, 'followRequests', actorUid));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function unfollowUser(actorUid: string, targetUid: string): Promise<void> {
  const path = `users/${targetUid}/followers/${actorUid}`;
  try {
    const batch = writeBatch(db);
    batch.delete(doc(db, 'users', targetUid, 'followers', actorUid));
    batch.delete(doc(db, 'users', actorUid, 'following', targetUid));
    batch.update(doc(db, 'users', targetUid), {
      followersCount: increment(-1),
      updatedAt: serverTimestamp(),
    });
    batch.update(doc(db, 'users', actorUid), {
      followingCount: increment(-1),
      updatedAt: serverTimestamp(),
    });
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function acceptFollowRequest(
  currentUser: UserProfile,
  req: FollowRequest
): Promise<void> {
  const path = `users/${currentUser.uid}/followRequests/${req.requesterId}`;
  try {
    const batch = writeBatch(db);
    batch.delete(doc(db, 'users', currentUser.uid, 'followRequests', req.requesterId));
    batch.set(doc(db, 'users', currentUser.uid, 'followers', req.requesterId), {
      followerId: req.requesterId,
      followerUsername: req.requesterUsername,
      followerDisplayName: req.requesterDisplayName,
      followerPhotoUrl: req.requesterPhotoUrl,
      createdAt: serverTimestamp(),
    });
    batch.set(doc(db, 'users', req.requesterId, 'following', currentUser.uid), {
      targetId: currentUser.uid,
      targetUsername: currentUser.username,
      targetDisplayName: currentUser.displayName,
      targetPhotoUrl: currentUser.photoUrl,
      targetIsPrivate: currentUser.isPrivate,
      createdAt: serverTimestamp(),
    });
    batch.update(doc(db, 'users', currentUser.uid), {
      followersCount: increment(1),
      updatedAt: serverTimestamp(),
    });
    batch.update(doc(db, 'users', req.requesterId), {
      followingCount: increment(1),
      updatedAt: serverTimestamp(),
    });
    await batch.commit();

    await pushNotification({
      recipientId: req.requesterId,
      actor: currentUser,
      type: 'follow_accept',
      previewText: 'accepted your follow request',
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function declineFollowRequest(currentUid: string, requesterId: string): Promise<void> {
  const path = `users/${currentUid}/followRequests/${requesterId}`;
  try {
    await deleteDoc(doc(db, 'users', currentUid, 'followRequests', requesterId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function listFollowers(uid: string): Promise<FollowEdge[]> {
  const path = `users/${uid}/followers`;
  try {
    const snap = await getDocs(query(collection(db, 'users', uid, 'followers'), limit(50)));
    return snap.docs.map((d) => d.data() as FollowEdge);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function listFollowing(uid: string): Promise<FollowingEdge[]> {
  const path = `users/${uid}/following`;
  try {
    const snap = await getDocs(query(collection(db, 'users', uid, 'following'), limit(50)));
    return snap.docs.map((d) => d.data() as FollowingEdge);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export function subscribeFollowRequests(
  uid: string,
  onUpdate: (requests: FollowRequest[]) => void
): Unsubscribe {
  const path = `users/${uid}/followRequests`;
  const q = query(
    collection(db, 'users', uid, 'followRequests'),
    orderBy('createdAt', 'desc'),
    limit(30)
  );
  return onSnapshot(
    q,
    (snap) => {
      onUpdate(snap.docs.map((d) => d.data() as FollowRequest));
    },
    (error) => {
      handleFirestoreError(error, OperationType.LIST, path);
    }
  );
}

export function subscribeNotifications(
  uid: string,
  onUpdate: (items: AppNotification[]) => void
): Unsubscribe {
  const path = `users/${uid}/notifications`;
  const q = query(
    collection(db, 'users', uid, 'notifications'),
    orderBy('createdAt', 'desc'),
    limit(40)
  );
  return onSnapshot(
    q,
    (snap) => {
      onUpdate(
        snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<AppNotification, 'id'>) }))
      );
    },
    (error) => {
      handleFirestoreError(error, OperationType.LIST, path);
    }
  );
}

export async function markNotificationsRead(uid: string, ids: string[]): Promise<void> {
  if (ids.length === 0) return;
  const path = `users/${uid}/notifications`;
  try {
    const batch = writeBatch(db);
    ids.slice(0, 30).forEach((id) => {
      batch.update(doc(db, 'users', uid, 'notifications', id), { read: true });
    });
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export function getDeterministicChatId(uid1: string, uid2: string): string {
  return uid1 < uid2 ? `${uid1}_${uid2}` : `${uid2}_${uid1}`;
}

export async function ensureChatThread(me: UserProfile, other: UserProfile): Promise<ChatThread> {
  const [userA, userB] = me.uid < other.uid ? [me, other] : [other, me];
  const chatId = `${userA.uid}_${userB.uid}`;
  const chatRef = doc(db, 'chats', chatId);
  const path = `chats/${chatId}`;

  try {
    const existing = await getDoc(chatRef);
    if (existing.exists()) {
      return existing.data() as ChatThread;
    }
    await setDoc(chatRef, {
      id: chatId,
      participantIds: [userA.uid, userB.uid],
      userAId: userA.uid,
      userAUsername: userA.username,
      userADisplayName: userA.displayName,
      userAPhotoUrl: userA.photoUrl,
      userBId: userB.uid,
      userBUsername: userB.username,
      userBDisplayName: userB.displayName,
      userBPhotoUrl: userB.photoUrl,
      lastMessage: '',
      lastSenderId: me.uid,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    const created = await getDoc(chatRef);
    return created.data() as ChatThread;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export function subscribeChatThreads(
  uid: string,
  onUpdate: (threads: ChatThread[]) => void
): Unsubscribe {
  const path = 'chats';
  const q = query(
    collection(db, 'chats'),
    where('participantIds', 'array-contains', uid),
    limit(30)
  );
  return onSnapshot(
    q,
    (snap) => {
      const threads = snap.docs
        .map((d) => d.data() as ChatThread)
        .sort((a, b) => (b.updatedAt?.toMillis?.() ?? 0) - (a.updatedAt?.toMillis?.() ?? 0));
      onUpdate(threads);
    },
    (error) => {
      handleFirestoreError(error, OperationType.LIST, path);
    }
  );
}

export function subscribeChatMessages(
  chatId: string,
  onUpdate: (messages: ChatMessage[]) => void
): Unsubscribe {
  const path = `chats/${chatId}/messages`;
  const q = query(
    collection(db, 'chats', chatId, 'messages'),
    orderBy('createdAt', 'asc'),
    limit(80)
  );
  return onSnapshot(
    q,
    (snap) => {
      onUpdate(snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<ChatMessage, 'id'>) })));
    },
    (error) => {
      handleFirestoreError(error, OperationType.LIST, path);
    }
  );
}

export async function sendChatMessage(params: {
  thread: ChatThread;
  sender: UserProfile;
  text: string;
  sharedPost?: Post;
}): Promise<void> {
  const text = params.text.trim().slice(0, VALIDATION_LIMITS.MESSAGE_MAX);
  if (!text) throw new Error('Message cannot be empty.');
  const path = `chats/${params.thread.id}/messages`;

  try {
    const msgRef = doc(collection(db, 'chats', params.thread.id, 'messages'));
    const batch = writeBatch(db);
    batch.set(msgRef, {
      senderId: params.sender.uid,
      text,
      sharedPostId: params.sharedPost?.id ?? '',
      sharedPostAuthorId: params.sharedPost?.authorId ?? '',
      sharedPostMediaUrl: params.sharedPost?.mediaUrl ?? '',
      sharedPostCaption: (params.sharedPost?.caption ?? '').slice(0, 200),
      createdAt: serverTimestamp(),
    });
    batch.update(doc(db, 'chats', params.thread.id), {
      lastMessage: text.slice(0, 500),
      lastSenderId: params.sender.uid,
      updatedAt: serverTimestamp(),
    });
    await batch.commit();

    const recipientId =
      params.thread.userAId === params.sender.uid ? params.thread.userBId : params.thread.userAId;
    await pushNotification({
      recipientId,
      actor: params.sender,
      type: 'message',
      previewText: text.slice(0, 120),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}
