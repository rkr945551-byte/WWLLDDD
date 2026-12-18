import type { Timestamp } from 'firebase/firestore';

export const VALIDATION_LIMITS = {
  USERNAME_MIN: 3,
  USERNAME_MAX: 30,
  USERNAME_REGEX: /^[a-z0-9_.]+$/,
  DISPLAY_NAME_MIN: 1,
  DISPLAY_NAME_MAX: 60,
  BIO_MAX: 240,
  PHOTO_URL_MAX: 500,
  MEDIA_URL_MAX: 500,
  CAPTION_MAX: 1000,
  LOCATION_MAX: 80,
  COMMENT_MAX: 500,
  MESSAGE_MAX: 1000,
  ID_MAX: 128,
} as const;

export type PostKind = 'post' | 'reel';
export type MediaType = 'image' | 'video';
export type NotificationType =
  | 'like'
  | 'comment'
  | 'follow'
  | 'follow_request'
  | 'follow_accept'
  | 'share'
  | 'message';

export interface UserProfile {
  uid: string;
  username: string;
  displayName: string;
  bio: string;
  photoUrl: string;
  isPrivate: boolean;
  followersCount: number;
  followingCount: number;
  postsCount: number;
  createdAt: Timestamp;
  updatedAt: Timestamp;
}

export interface UserPrivateInfo {
  uid: string;
  email: string;
  notificationsEnabled: boolean;
  showActivityStatus: boolean;
  updatedAt: Timestamp;
}

export interface FollowEdge {
  followerId: string;
  followerUsername: string;
  followerDisplayName: string;
  followerPhotoUrl: string;
  createdAt: Timestamp;
}

export interface FollowingEdge {
  targetId: string;
  targetUsername: string;
  targetDisplayName: string;
  targetPhotoUrl: string;
  targetIsPrivate: boolean;
  createdAt: Timestamp;
}

export interface FollowRequest {
  requesterId: string;
  requesterUsername: string;
  requesterDisplayName: string;
  requesterPhotoUrl: string;
  status: 'pending';
  createdAt: Timestamp;
}

export interface Post {
  id: string;
  authorId: string;
  authorUsername: string;
  authorDisplayName: string;
  authorPhotoUrl: string;
  isPrivateAuthor: boolean;
  kind: PostKind;
  mediaType: MediaType;
  mediaUrl: string;
  coverUrl: string;
  caption: string;
  location: string;
  likesCount: number;
  commentsCount: number;
  sharesCount: number;
  createdAt: Timestamp;
  updatedAt: Timestamp;
}

export interface PostComment {
  id: string;
  authorId: string;
  authorUsername: string;
  authorPhotoUrl: string;
  text: string;
  createdAt: Timestamp;
}

export interface AppNotification {
  id: string;
  recipientId: string;
  actorId: string;
  actorUsername: string;
  actorPhotoUrl: string;
  type: NotificationType;
  postId: string;
  postAuthorId: string;
  previewText: string;
  read: boolean;
  createdAt: Timestamp;
}

export interface ChatThread {
  id: string;
  participantIds: [string, string];
  userAId: string;
  userAUsername: string;
  userADisplayName: string;
  userAPhotoUrl: string;
  userBId: string;
  userBUsername: string;
  userBDisplayName: string;
  userBPhotoUrl: string;
  lastMessage: string;
  lastSenderId: string;
  createdAt: Timestamp;
  updatedAt: Timestamp;
}

export interface ChatMessage {
  id: string;
  senderId: string;
  text: string;
  sharedPostId: string;
  sharedPostAuthorId: string;
  sharedPostMediaUrl: string;
  sharedPostCaption: string;
  createdAt: Timestamp;
}

export type AppTab = 'home' | 'explore' | 'reels' | 'inbox' | 'profile';
