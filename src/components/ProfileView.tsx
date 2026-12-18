import React, { useCallback, useEffect, useState } from 'react';
import {
  ArrowLeft,
  Settings,
  Lock,
  Globe,
  Grid,
  Film,
  MessageCircle,
  Heart,
  X,
  Plus,
  Trash2,
} from 'lucide-react';
import {
  cancelFollowRequest,
  deletePost,
  ensureChatThread,
  followOrRequestUser,
  getRelationshipState,
  getUserProfile,
  hasUserLikedPost,
  listFollowers,
  listFollowing,
  listUserPosts,
  toggleLikePost,
  unfollowUser,
} from '../lib/socialApi';
import { formatCount } from '../lib/media';
import type { ChatThread, FollowEdge, FollowingEdge, Post, UserProfile } from '../types/social';
import { Avatar, MediaRenderer } from './MediaRenderer';

interface ProfileViewProps {
  currentUser: UserProfile;
  targetUserId: string;
  refreshTrigger: number;
  onBack?: () => void;
  onOpenSettings: () => void;
  onOpenCreate: () => void;
  onOpenComments: (post: Post) => void;
  onOpenShare: (post: Post) => void;
  onOpenChatThread: (thread: ChatThread) => void;
  onSelectUser: (uid: string) => void;
  onUserUpdated: (updated: UserProfile) => void;
}

export function ProfileView({
  currentUser,
  targetUserId,
  refreshTrigger,
  onBack,
  onOpenSettings,
  onOpenCreate,
  onOpenComments,
  onOpenShare,
  onOpenChatThread,
  onSelectUser,
  onUserUpdated,
}: ProfileViewProps) {
  const isOwn = targetUserId === currentUser.uid;
  const [profile, setProfile] = useState<UserProfile | null>(isOwn ? currentUser : null);
  const [relationship, setRelationship] = useState<'self' | 'following' | 'requested' | 'none'>(
    isOwn ? 'self' : 'none'
  );
  const [posts, setPosts] = useState<Post[]>([]);
  const [tab, setTab] = useState<'posts' | 'reels'>('posts');
  const [loading, setLoading] = useState(true);
  const [busyFollow, setBusyFollow] = useState(false);
  const [selectedPost, setSelectedPost] = useState<Post | null>(null);
  const [selectedPostLiked, setSelectedPostLiked] = useState(false);
  const [listModal, setListModal] = useState<'followers' | 'following' | null>(null);
  const [followersList, setFollowersList] = useState<FollowEdge[]>([]);
  const [followingList, setFollowingList] = useState<FollowingEdge[]>([]);

  const loadProfileData = useCallback(async () => {
    setLoading(true);
    try {
      const loadedProfile = isOwn ? currentUser : await getUserProfile(targetUserId);
      setProfile(loadedProfile);
      if (!loadedProfile) return;

      const rel = await getRelationshipState(currentUser.uid, loadedProfile.uid);
      setRelationship(rel);

      const canViewPosts =
        loadedProfile.uid === currentUser.uid || !loadedProfile.isPrivate || rel === 'following';
      if (canViewPosts) {
        const userPosts = await listUserPosts(loadedProfile.uid, 40);
        setPosts(userPosts);
      } else {
        setPosts([]);
      }
    } finally {
      setLoading(false);
    }
  }, [currentUser, isOwn, targetUserId]);

  useEffect(() => {
    void loadProfileData();
  }, [loadProfileData, refreshTrigger]);

  const handleFollowAction = async () => {
    if (!profile || isOwn || busyFollow) return;
    setBusyFollow(true);
    try {
      if (relationship === 'following') {
        await unfollowUser(currentUser.uid, profile.uid);
        setRelationship('none');
        setProfile((prev) =>
          prev ? { ...prev, followersCount: Math.max(0, prev.followersCount - 1) } : prev
        );
        onUserUpdated({
          ...currentUser,
          followingCount: Math.max(0, currentUser.followingCount - 1),
        });
        if (profile.isPrivate) setPosts([]);
      } else if (relationship === 'requested') {
        await cancelFollowRequest(currentUser.uid, profile.uid);
        setRelationship('none');
      } else {
        const next = await followOrRequestUser(currentUser, profile);
        setRelationship(next);
        if (next === 'following') {
          setProfile((prev) =>
            prev ? { ...prev, followersCount: prev.followersCount + 1 } : prev
          );
          onUserUpdated({
            ...currentUser,
            followingCount: currentUser.followingCount + 1,
          });
          const userPosts = await listUserPosts(profile.uid, 40);
          setPosts(userPosts);
        }
      }
    } finally {
      setBusyFollow(false);
    }
  };

  const handleStartMessage = async () => {
    if (!profile || isOwn) return;
    const thread = await ensureChatThread(currentUser, profile);
    onOpenChatThread(thread);
  };

  const openListModal = async (kind: 'followers' | 'following') => {
    if (!profile) return;
    const canView = isOwn || !profile.isPrivate || relationship === 'following';
    if (!canView) return;
    setListModal(kind);
    if (kind === 'followers') {
      setFollowersList(await listFollowers(profile.uid));
    } else {
      setFollowingList(await listFollowing(profile.uid));
    }
  };

  const openPostDetail = async (post: Post) => {
    setSelectedPost(post);
    try {
      setSelectedPostLiked(await hasUserLikedPost(post.authorId, post.id, currentUser.uid));
    } catch {
      setSelectedPostLiked(false);
    }
  };

  if (loading && !profile) {
    return (
      <div className="max-w-3xl mx-auto p-6 space-y-6 animate-pulse">
        <div className="flex items-center gap-5">
          <div className="w-20 h-20 rounded-full bg-white/10" />
          <div className="space-y-2 flex-1">
            <div className="h-4 w-40 bg-white/10 rounded" />
            <div className="h-3 w-24 bg-white/10 rounded" />
          </div>
        </div>
      </div>
    );
  }

  if (!profile) {
    return (
      <div className="max-w-md mx-auto p-8 text-center space-y-4">
        <p className="text-sm text-neutral-400">Account not found.</p>
        {onBack && (
          <button
            type="button"
            onClick={onBack}
            className="min-h-[44px] px-5 rounded-xl bg-white text-black text-xs font-semibold"
          >
            Go Back
          </button>
        )}
      </div>
    );
  }

  const canViewContent = isOwn || !profile.isPrivate || relationship === 'following';
  const visiblePosts =
    tab === 'reels'
      ? posts.filter((p) => p.kind === 'reel' || p.mediaType === 'video')
      : posts;

  return (
    <div className="max-w-3xl mx-auto px-4 sm:px-6 py-4 space-y-6">
      {/* Contextual Top Row */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2 min-w-0">
          {!isOwn && onBack && (
            <button
              type="button"
              onClick={onBack}
              aria-label="Back"
              className="min-h-[44px] min-w-[44px] flex items-center justify-center text-white hover:opacity-75"
            >
              <ArrowLeft className="w-5 h-5" />
            </button>
          )}
          <div className="flex items-center gap-2 min-w-0">
            <h1 className="font-display text-lg sm:text-xl font-bold text-white truncate">
              @{profile.username}
            </h1>
            {profile.isPrivate ? (
              <Lock className="w-4 h-4 text-neutral-400 shrink-0" aria-label="Private account" />
            ) : (
              <Globe className="w-4 h-4 text-neutral-500 shrink-0" aria-label="Public account" />
            )}
          </div>
        </div>

        {isOwn && (
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onOpenCreate}
              aria-label="Create post"
              className="min-h-[44px] min-w-[44px] rounded-xl border border-white/15 flex items-center justify-center text-white hover:bg-white/5 transition-colors"
            >
              <Plus className="w-5 h-5" />
            </button>
            <button
              type="button"
              onClick={onOpenSettings}
              aria-label="Open settings"
              className="min-h-[44px] min-w-[44px] rounded-xl border border-white/15 flex items-center justify-center text-white hover:bg-white/5 transition-colors"
            >
              <Settings className="w-5 h-5" />
            </button>
          </div>
        )}
      </div>

      {/* Profile Header Summary */}
      <div className="border border-white/12 bg-neutral-950 rounded-3xl p-5 sm:p-6 space-y-5">
        <div className="flex items-center gap-5">
          <Avatar src={profile.photoUrl} alt={profile.displayName} size="xl" />
          <div className="grid grid-cols-3 gap-3 flex-1 text-center">
            <div>
              <p className="font-mono-num text-lg sm:text-xl font-bold text-white">
                {formatCount(profile.postsCount)}
              </p>
              <p className="text-xs text-neutral-400">Posts</p>
            </div>
            <button
              type="button"
              onClick={() => void openListModal('followers')}
              disabled={!canViewContent}
              className="min-h-[44px] rounded-xl hover:bg-white/5 transition-colors disabled:opacity-60"
            >
              <p className="font-mono-num text-lg sm:text-xl font-bold text-white">
                {formatCount(profile.followersCount)}
              </p>
              <p className="text-xs text-neutral-400">Followers</p>
            </button>
            <button
              type="button"
              onClick={() => void openListModal('following')}
              disabled={!canViewContent}
              className="min-h-[44px] rounded-xl hover:bg-white/5 transition-colors disabled:opacity-60"
            >
              <p className="font-mono-num text-lg sm:text-xl font-bold text-white">
                {formatCount(profile.followingCount)}
              </p>
              <p className="text-xs text-neutral-400">Following</p>
            </button>
          </div>
        </div>

        <div className="space-y-1.5">
          <div className="flex items-center gap-2 text-xs text-neutral-400">
            <span className="text-base font-semibold text-white">{profile.displayName}</span>
            <span aria-hidden="true">·</span>
            <span>{profile.isPrivate ? 'Private Profile' : 'Public Profile'}</span>
          </div>
          {profile.bio && (
            <p className="text-sm text-neutral-300 leading-relaxed whitespace-pre-line">
              {profile.bio}
            </p>
          )}
        </div>

        {isOwn ? (
          <div className="grid grid-cols-2 gap-3">
            <button
              type="button"
              onClick={onOpenSettings}
              className="min-h-[44px] rounded-xl border border-white/20 text-xs font-semibold text-white hover:bg-white/5 transition-colors"
            >
              Edit Profile & Privacy
            </button>
            <button
              type="button"
              onClick={onOpenCreate}
              className="min-h-[44px] rounded-xl bg-white text-black text-xs font-semibold hover:bg-neutral-200 transition-colors"
            >
              New Post / Reel
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-2 gap-3">
            <button
              type="button"
              disabled={busyFollow}
              onClick={() => void handleFollowAction()}
              className={`min-h-[46px] rounded-xl text-xs font-semibold transition-colors ${
                relationship === 'following' || relationship === 'requested'
                  ? 'border border-white/25 bg-black text-white hover:bg-white/5'
                  : 'bg-white text-black hover:bg-neutral-200'
              }`}
            >
              {relationship === 'following'
                ? 'Following'
                : relationship === 'requested'
                  ? 'Requested'
                  : profile.isPrivate
                    ? 'Request Follow'
                    : 'Follow'}
            </button>
            <button
              type="button"
              onClick={() => void handleStartMessage()}
              className="min-h-[46px] rounded-xl border border-white/20 text-xs font-semibold text-white flex items-center justify-center gap-2 hover:bg-white/5 transition-colors"
            >
              <MessageCircle className="w-4 h-4" />
              <span>Message</span>
            </button>
          </div>
        )}
      </div>

      {/* Private Account Lock Gate or Media Grid */}
      {!canViewContent ? (
        <div className="border border-white/15 bg-neutral-950 rounded-3xl p-10 text-center space-y-3">
          <div className="w-12 h-12 rounded-full border border-white/20 flex items-center justify-center mx-auto">
            <Lock className="w-5 h-5 text-white" />
          </div>
          <h2 className="font-display text-lg font-bold text-white">This account is private</h2>
          <p className="text-sm text-neutral-400 max-w-sm mx-auto">
            Send a follow request to see @{profile.username}&apos;s photos, videos, and Reels.
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          <div className="grid grid-cols-2 border-b border-white/15">
            <button
              type="button"
              onClick={() => setTab('posts')}
              className={`min-h-[46px] flex items-center justify-center gap-2 text-xs font-semibold border-b-2 transition-colors ${
                tab === 'posts'
                  ? 'border-white text-white'
                  : 'border-transparent text-neutral-500 hover:text-neutral-300'
              }`}
            >
              <Grid className="w-4 h-4" />
              <span>Posts</span>
            </button>
            <button
              type="button"
              onClick={() => setTab('reels')}
              className={`min-h-[46px] flex items-center justify-center gap-2 text-xs font-semibold border-b-2 transition-colors ${
                tab === 'reels'
                  ? 'border-white text-white'
                  : 'border-transparent text-neutral-500 hover:text-neutral-300'
              }`}
            >
              <Film className="w-4 h-4" />
              <span>Reels</span>
            </button>
          </div>

          {visiblePosts.length === 0 ? (
            <div className="border border-white/10 bg-neutral-950 rounded-2xl p-8 text-center space-y-3">
              <p className="text-sm text-neutral-400">
                {tab === 'reels' ? 'No Reels shared yet.' : 'No posts shared yet.'}
              </p>
              {isOwn && (
                <button
                  type="button"
                  onClick={onOpenCreate}
                  className="min-h-[44px] px-5 rounded-xl bg-white text-black text-xs font-semibold"
                >
                  Create First Post
                </button>
              )}
            </div>
          ) : (
            <div className="grid grid-cols-3 gap-1.5 sm:gap-3">
              {visiblePosts.map((post) => (
                <button
                  key={post.id}
                  type="button"
                  onClick={() => void openPostDetail(post)}
                  className="relative aspect-square rounded-xl overflow-hidden border border-white/10 bg-neutral-950"
                >
                  <MediaRenderer
                    src={post.mediaUrl}
                    mediaType={post.mediaType}
                    alt={post.caption || post.authorUsername}
                    aspectClass="w-full h-full"
                    compact
                  />
                  {post.mediaType === 'video' && (
                    <div className="absolute top-2 right-2 text-white">
                      <Film className="w-4 h-4" />
                    </div>
                  )}
                </button>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Post Detail Modal */}
      {selectedPost && (
        <div
          className="fixed inset-0 z-50 bg-black/85 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => setSelectedPost(null)}
        >
          <div
            className="w-full max-w-lg bg-neutral-950 border border-white/15 rounded-3xl overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between px-4 py-3 border-b border-white/10">
              <div className="flex items-center gap-2.5">
                <Avatar src={selectedPost.authorPhotoUrl} alt={selectedPost.authorUsername} size="sm" />
                <span className="text-sm font-semibold text-white">
                  @{selectedPost.authorUsername}
                </span>
              </div>
              <div className="flex items-center gap-1">
                {selectedPost.authorId === currentUser.uid && (
                  <button
                    type="button"
                    onClick={async () => {
                      await deletePost(selectedPost.authorId, selectedPost.id);
                      setPosts((prev) => prev.filter((p) => p.id !== selectedPost.id));
                      onUserUpdated({
                        ...currentUser,
                        postsCount: Math.max(0, currentUser.postsCount - 1),
                      });
                      setSelectedPost(null);
                    }}
                    aria-label="Delete post"
                    className="min-h-[44px] min-w-[44px] flex items-center justify-center text-neutral-400 hover:text-red-400"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setSelectedPost(null)}
                  aria-label="Close"
                  className="min-h-[44px] min-w-[44px] flex items-center justify-center text-neutral-400 hover:text-white"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
            </div>

            <MediaRenderer
              src={selectedPost.mediaUrl}
              mediaType={selectedPost.mediaType}
              alt={selectedPost.caption || selectedPost.authorUsername}
              aspectClass="aspect-[4/5] max-h-[58vh]"
              autoPlay={selectedPost.mediaType === 'video'}
            />

            <div className="p-4 space-y-3">
              {selectedPost.caption && (
                <p className="text-sm text-neutral-200 leading-relaxed">{selectedPost.caption}</p>
              )}
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={async () => {
                    const next = await toggleLikePost(selectedPost, currentUser, selectedPostLiked);
                    setSelectedPostLiked(next);
                    const delta = next ? 1 : -1;
                    setSelectedPost((prev) =>
                      prev ? { ...prev, likesCount: Math.max(0, prev.likesCount + delta) } : prev
                    );
                    setPosts((prev) =>
                      prev.map((p) =>
                        p.id === selectedPost.id
                          ? { ...p, likesCount: Math.max(0, p.likesCount + delta) }
                          : p
                      )
                    );
                  }}
                  className="min-h-[44px] px-4 rounded-xl border border-white/20 text-xs font-semibold text-white flex items-center gap-1.5 hover:bg-white/5"
                >
                  <Heart className={`w-4 h-4 ${selectedPostLiked ? 'fill-white' : ''}`} />
                  <span className="font-mono-num">{formatCount(selectedPost.likesCount)}</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const target = selectedPost;
                    setSelectedPost(null);
                    onOpenComments(target);
                  }}
                  className="min-h-[44px] px-4 rounded-xl border border-white/20 text-xs font-semibold text-white hover:bg-white/5"
                >
                  Comments ({formatCount(selectedPost.commentsCount)})
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const target = selectedPost;
                    setSelectedPost(null);
                    onOpenShare(target);
                  }}
                  className="min-h-[44px] px-4 rounded-xl bg-white text-black text-xs font-semibold hover:bg-neutral-200"
                >
                  Share
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Followers / Following List Modal */}
      {listModal && (
        <div
          className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-end sm:items-center justify-center"
          onClick={() => setListModal(null)}
        >
          <div
            className="w-full sm:max-w-md max-h-[75vh] bg-neutral-950 border-t sm:border border-white/15 rounded-t-3xl sm:rounded-3xl flex flex-col overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between px-5 py-3.5 border-b border-white/10">
              <h2 className="font-display text-base font-bold text-white capitalize">
                {listModal}
              </h2>
              <button
                type="button"
                onClick={() => setListModal(null)}
                aria-label="Close list"
                className="min-h-[44px] min-w-[44px] flex items-center justify-center text-neutral-400 hover:text-white"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto divide-y divide-white/10 px-5 py-2 pb-safe">
              {listModal === 'followers' ? (
                followersList.length === 0 ? (
                  <p className="text-xs text-neutral-500 py-8 text-center">No followers yet.</p>
                ) : (
                  followersList.map((f) => (
                    <button
                      key={f.followerId}
                      type="button"
                      onClick={() => {
                        setListModal(null);
                        onSelectUser(f.followerId);
                      }}
                      className="w-full min-h-[60px] py-2.5 flex items-center gap-3 text-left hover:opacity-80"
                    >
                      <Avatar src={f.followerPhotoUrl} alt={f.followerUsername} size="sm" />
                      <div className="min-w-0">
                        <p className="text-sm font-semibold text-white truncate">
                          {f.followerDisplayName}
                        </p>
                        <p className="text-xs text-neutral-500 truncate">@{f.followerUsername}</p>
                      </div>
                    </button>
                  ))
                )
              ) : followingList.length === 0 ? (
                <p className="text-xs text-neutral-500 py-8 text-center">Not following anyone yet.</p>
              ) : (
                followingList.map((f) => (
                  <button
                    key={f.targetId}
                    type="button"
                    onClick={() => {
                      setListModal(null);
                      onSelectUser(f.targetId);
                    }}
                    className="w-full min-h-[60px] py-2.5 flex items-center gap-3 text-left hover:opacity-80"
                  >
                    <Avatar src={f.targetPhotoUrl} alt={f.targetUsername} size="sm" />
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-white truncate">
                        {f.targetDisplayName}
                      </p>
                      <p className="text-xs text-neutral-500 truncate">@{f.targetUsername}</p>
                    </div>
                  </button>
                ))
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
