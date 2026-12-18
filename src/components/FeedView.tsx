import React, { useCallback, useEffect, useState } from 'react';
import {
  Heart,
  MessageCircle,
  Send,
  MoreHorizontal,
  Trash2,
  Pencil,
  Plus,
  Film,
  Check,
  X,
} from 'lucide-react';
import {
  deletePost,
  hasUserLikedPost,
  loadCommunityFeed,
  toggleLikePost,
  updatePostDetails,
} from '../lib/socialApi';
import { formatCount, formatRelativeTime } from '../lib/media';
import { VALIDATION_LIMITS, type Post, type UserProfile } from '../types/social';
import { Avatar, MediaRenderer } from './MediaRenderer';

interface FeedViewProps {
  currentUser: UserProfile;
  refreshTrigger: number;
  onOpenCreate: () => void;
  onOpenComments: (post: Post) => void;
  onOpenShare: (post: Post) => void;
  onSelectUser: (uid: string) => void;
  onOpenReels: () => void;
}

export function FeedView({
  currentUser,
  refreshTrigger,
  onOpenCreate,
  onOpenComments,
  onOpenShare,
  onSelectUser,
  onOpenReels,
}: FeedViewProps) {
  const [filter, setFilter] = useState<'all' | 'following'>('all');
  const [posts, setPosts] = useState<Post[]>([]);
  const [likedIds, setLikedIds] = useState<Record<string, boolean>>({});
  const [loading, setLoading] = useState(true);
  const [menuPostId, setMenuPostId] = useState<string | null>(null);
  const [editingPostId, setEditingPostId] = useState<string | null>(null);
  const [editCaption, setEditCaption] = useState('');
  const [editLocation, setEditLocation] = useState('');
  const [busyId, setBusyId] = useState<string | null>(null);

  const fetchFeed = useCallback(async () => {
    setLoading(true);
    try {
      const loaded = await loadCommunityFeed(currentUser.uid, filter === 'following');
      setPosts(loaded);
      const likeStates = await Promise.all(
        loaded.slice(0, 25).map(async (p) => {
          try {
            const liked = await hasUserLikedPost(p.authorId, p.id, currentUser.uid);
            return [p.id, liked] as const;
          } catch {
            return [p.id, false] as const;
          }
        })
      );
      setLikedIds(Object.fromEntries(likeStates));
    } finally {
      setLoading(false);
    }
  }, [currentUser.uid, filter]);

  useEffect(() => {
    void fetchFeed();
  }, [fetchFeed, refreshTrigger]);

  const handleLike = async (post: Post) => {
    if (busyId === post.id) return;
    const currentlyLiked = Boolean(likedIds[post.id]);
    setBusyId(post.id);

    // Optimistic update
    setLikedIds((prev) => ({ ...prev, [post.id]: !currentlyLiked }));
    setPosts((prev) =>
      prev.map((p) =>
        p.id === post.id
          ? { ...p, likesCount: Math.max(0, p.likesCount + (currentlyLiked ? -1 : 1)) }
          : p
      )
    );

    try {
      await toggleLikePost(post, currentUser, currentlyLiked);
    } catch {
      // Revert on failure
      setLikedIds((prev) => ({ ...prev, [post.id]: currentlyLiked }));
      setPosts((prev) =>
        prev.map((p) =>
          p.id === post.id ? { ...p, likesCount: post.likesCount } : p
        )
      );
    } finally {
      setBusyId(null);
    }
  };

  const handleSaveEdit = async (post: Post) => {
    try {
      await updatePostDetails(post, { caption: editCaption, location: editLocation });
      setPosts((prev) =>
        prev.map((p) =>
          p.id === post.id
            ? { ...p, caption: editCaption.trim(), location: editLocation.trim() }
            : p
        )
      );
      setEditingPostId(null);
    } catch {
      // handled in socialApi
    }
  };

  const handleDelete = async (post: Post) => {
    setMenuPostId(null);
    try {
      await deletePost(post.authorId, post.id);
      setPosts((prev) => prev.filter((p) => p.id !== post.id));
    } catch {
      // handled in socialApi
    }
  };

  return (
    <div className="max-w-2xl mx-auto px-4 sm:px-6 py-4 space-y-5">
      {/* Feed Filter Bar */}
      <div className="flex items-center justify-between gap-4">
        <div className="flex items-center gap-1 p-1 bg-neutral-950 border border-white/15 rounded-xl">
          <button
            type="button"
            onClick={() => setFilter('all')}
            className={`min-h-[40px] px-4 rounded-lg text-xs font-semibold whitespace-nowrap transition-colors ${
              filter === 'all' ? 'bg-white text-black' : 'text-neutral-400 hover:text-white'
            }`}
          >
            For You
          </button>
          <button
            type="button"
            onClick={() => setFilter('following')}
            className={`min-h-[40px] px-4 rounded-lg text-xs font-semibold whitespace-nowrap transition-colors ${
              filter === 'following' ? 'bg-white text-black' : 'text-neutral-400 hover:text-white'
            }`}
          >
            Following
          </button>
        </div>

        <button
          type="button"
          onClick={onOpenCreate}
          className="min-h-[44px] px-4 rounded-xl bg-white text-black text-xs font-semibold flex items-center gap-1.5 hover:bg-neutral-200 transition-colors whitespace-nowrap shrink-0"
        >
          <Plus className="w-4 h-4" />
          <span>Create</span>
        </button>
      </div>

      {loading ? (
        <div className="space-y-6">
          {[1, 2].map((skeleton) => (
            <div
              key={skeleton}
              className="border border-white/10 bg-neutral-950 rounded-2xl overflow-hidden animate-pulse"
            >
              <div className="p-4 flex items-center gap-3">
                <div className="w-9 h-9 rounded-full bg-white/10" />
                <div className="h-3 w-32 bg-white/10 rounded" />
              </div>
              <div className="aspect-[4/5] bg-white/5" />
            </div>
          ))}
        </div>
      ) : posts.length === 0 ? (
        <div className="border border-white/15 bg-neutral-950 rounded-3xl p-8 text-center space-y-4">
          <h2 className="font-display text-xl font-bold text-white">
            {filter === 'following' ? 'Your following feed is quiet' : 'No posts yet'}
          </h2>
          <p className="text-sm text-neutral-400 max-w-sm mx-auto leading-relaxed">
            {filter === 'following'
              ? 'Follow creators on Explore or share your first photo or Reel to bring this feed to life.'
              : 'Publish a photo, video, or vertical Reel to start the WWLLDDD timeline.'}
          </p>
          <div className="flex flex-wrap items-center justify-center gap-3 pt-1">
            <button
              type="button"
              onClick={onOpenCreate}
              className="min-h-[44px] px-5 rounded-xl bg-white text-black text-xs font-semibold hover:bg-neutral-200 transition-colors"
            >
              Publish Post
            </button>
            {filter === 'following' && (
              <button
                type="button"
                onClick={() => setFilter('all')}
                className="min-h-[44px] px-5 rounded-xl border border-white/20 text-white text-xs font-semibold hover:bg-white/5 transition-colors"
              >
                Browse Public Feed
              </button>
            )}
          </div>
        </div>
      ) : (
        <div className="space-y-6">
          {posts.map((post) => {
            const isLiked = Boolean(likedIds[post.id]);
            const isOwner = post.authorId === currentUser.uid;
            const isEditing = editingPostId === post.id;

            return (
              <article
                key={post.id}
                className="border border-white/12 bg-neutral-950 rounded-2xl overflow-hidden"
              >
                {/* Header */}
                <div className="flex items-center justify-between px-4 py-3">
                  <button
                    type="button"
                    onClick={() => onSelectUser(post.authorId)}
                    className="flex items-center gap-3 min-w-0 text-left group"
                  >
                    <Avatar src={post.authorPhotoUrl} alt={post.authorUsername} size="sm" />
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5 text-sm font-semibold text-white group-hover:underline truncate">
                        <span className="truncate">@{post.authorUsername}</span>
                      </div>
                      <div className="flex items-center gap-1.5 text-xs text-neutral-500 truncate">
                        <span>{formatRelativeTime(post.createdAt)}</span>
                        {post.location && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span className="truncate">{post.location}</span>
                          </>
                        )}
                        {post.kind === 'reel' && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span className="text-neutral-300 inline-flex items-center gap-1">
                              <Film className="w-3 h-3" />
                              Reel
                            </span>
                          </>
                        )}
                      </div>
                    </div>
                  </button>

                  {isOwner && (
                    <div className="relative">
                      <button
                        type="button"
                        onClick={() => setMenuPostId(menuPostId === post.id ? null : post.id)}
                        aria-label="Post options"
                        className="min-h-[44px] min-w-[44px] flex items-center justify-center text-neutral-400 hover:text-white transition-colors"
                      >
                        <MoreHorizontal className="w-5 h-5" />
                      </button>
                      {menuPostId === post.id && (
                        <div className="absolute right-0 top-11 z-20 w-44 bg-black border border-white/20 rounded-xl shadow-2xl overflow-hidden">
                          <button
                            type="button"
                            onClick={() => {
                              setEditingPostId(post.id);
                              setEditCaption(post.caption);
                              setEditLocation(post.location);
                              setMenuPostId(null);
                            }}
                            className="w-full min-h-[44px] px-4 flex items-center gap-2.5 text-xs font-medium text-white hover:bg-white/10 transition-colors"
                          >
                            <Pencil className="w-3.5 h-3.5" />
                            <span>Edit Caption</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => void handleDelete(post)}
                            className="w-full min-h-[44px] px-4 flex items-center gap-2.5 text-xs font-medium text-red-400 hover:bg-white/10 transition-colors border-t border-white/10"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                            <span>Delete Post</span>
                          </button>
                        </div>
                      )}
                    </div>
                  )}
                </div>

                {/* Media */}
                <div className="relative border-y border-white/10">
                  <MediaRenderer
                    src={post.mediaUrl}
                    mediaType={post.mediaType}
                    alt={post.caption || `Post by @${post.authorUsername}`}
                    aspectClass={post.kind === 'reel' ? 'aspect-[4/5] max-h-[540px]' : 'aspect-[4/5]'}
                  />
                  {post.kind === 'reel' && (
                    <button
                      type="button"
                      onClick={onOpenReels}
                      className="absolute top-3 left-3 min-h-[36px] px-3 rounded-lg bg-black/75 border border-white/20 text-[11px] font-medium text-white flex items-center gap-1.5 hover:bg-black transition-colors"
                    >
                      <Film className="w-3.5 h-3.5" />
                      <span>Watch in Reels</span>
                    </button>
                  )}
                </div>

                {/* Actions + Caption */}
                <div className="p-4 space-y-2.5">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => void handleLike(post)}
                        aria-label={isLiked ? 'Unlike post' : 'Like post'}
                        className="min-h-[44px] min-w-[44px] px-2 flex items-center gap-1.5 text-white hover:opacity-75 transition-opacity"
                      >
                        <Heart
                          className={`w-5 h-5 transition-transform active:scale-90 ${
                            isLiked ? 'fill-white text-white' : 'text-white'
                          }`}
                        />
                        <span className="font-mono-num text-xs text-neutral-300">
                          {formatCount(post.likesCount)}
                        </span>
                      </button>

                      <button
                        type="button"
                        onClick={() => onOpenComments(post)}
                        aria-label="Open comments"
                        className="min-h-[44px] min-w-[44px] px-2 flex items-center gap-1.5 text-white hover:opacity-75 transition-opacity"
                      >
                        <MessageCircle className="w-5 h-5" />
                        <span className="font-mono-num text-xs text-neutral-300">
                          {formatCount(post.commentsCount)}
                        </span>
                      </button>

                      <button
                        type="button"
                        onClick={() => onOpenShare(post)}
                        aria-label="Share post"
                        className="min-h-[44px] min-w-[44px] px-2 flex items-center gap-1.5 text-white hover:opacity-75 transition-opacity"
                      >
                        <Send className="w-5 h-5" />
                        <span className="font-mono-num text-xs text-neutral-300">
                          {formatCount(post.sharesCount)}
                        </span>
                      </button>
                    </div>
                  </div>

                  {isEditing ? (
                    <div className="space-y-2 pt-1">
                      <textarea
                        rows={2}
                        value={editCaption}
                        onChange={(e) =>
                          setEditCaption(e.target.value.slice(0, VALIDATION_LIMITS.CAPTION_MAX))
                        }
                        className="w-full bg-black border border-white/20 rounded-xl p-3 text-sm text-white focus:border-white focus:outline-none resize-none"
                      />
                      <input
                        type="text"
                        value={editLocation}
                        onChange={(e) =>
                          setEditLocation(e.target.value.slice(0, VALIDATION_LIMITS.LOCATION_MAX))
                        }
                        placeholder="Location"
                        className="w-full min-h-[44px] bg-black border border-white/20 rounded-xl px-3 text-xs text-white focus:border-white focus:outline-none"
                      />
                      <div className="flex items-center justify-end gap-2">
                        <button
                          type="button"
                          onClick={() => setEditingPostId(null)}
                          className="min-h-[44px] px-3 rounded-xl border border-white/20 text-xs text-neutral-300 flex items-center gap-1"
                        >
                          <X className="w-3.5 h-3.5" />
                          <span>Cancel</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => void handleSaveEdit(post)}
                          className="min-h-[44px] px-4 rounded-xl bg-white text-black text-xs font-semibold flex items-center gap-1"
                        >
                          <Check className="w-3.5 h-3.5" />
                          <span>Save</span>
                        </button>
                      </div>
                    </div>
                  ) : (
                    post.caption && (
                      <p className="text-sm text-neutral-200 leading-relaxed break-words">
                        <button
                          type="button"
                          onClick={() => onSelectUser(post.authorId)}
                          className="font-semibold text-white mr-2 hover:underline"
                        >
                          @{post.authorUsername}
                        </button>
                        {post.caption}
                      </p>
                    )
                  )}
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
