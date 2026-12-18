import React, { useCallback, useEffect, useState } from 'react';
import { Heart, MessageCircle, Send, Plus, Film, UserPlus, UserCheck } from 'lucide-react';
import {
  followOrRequestUser,
  getRelationshipState,
  getUserProfile,
  hasUserLikedPost,
  loadCommunityFeed,
  toggleLikePost,
  unfollowUser,
} from '../lib/socialApi';
import { formatCount } from '../lib/media';
import type { Post, UserProfile } from '../types/social';
import { Avatar, MediaRenderer } from './MediaRenderer';

interface ReelsViewProps {
  currentUser: UserProfile;
  refreshTrigger: number;
  onOpenCreateReel: () => void;
  onOpenComments: (post: Post) => void;
  onOpenShare: (post: Post) => void;
  onSelectUser: (uid: string) => void;
}

export function ReelsView({
  currentUser,
  refreshTrigger,
  onOpenCreateReel,
  onOpenComments,
  onOpenShare,
  onSelectUser,
}: ReelsViewProps) {
  const [reels, setReels] = useState<Post[]>([]);
  const [likedIds, setLikedIds] = useState<Record<string, boolean>>({});
  const [relStates, setRelStates] = useState<Record<string, 'self' | 'following' | 'requested' | 'none'>>({});
  const [loading, setLoading] = useState(true);

  const loadReels = useCallback(async () => {
    setLoading(true);
    try {
      const allPosts = await loadCommunityFeed(currentUser.uid, false);
      const onlyReels = allPosts.filter((p) => p.kind === 'reel' || p.mediaType === 'video');
      setReels(onlyReels);

      const likePairs = await Promise.all(
        onlyReels.slice(0, 20).map(async (p) => {
          try {
            return [p.id, await hasUserLikedPost(p.authorId, p.id, currentUser.uid)] as const;
          } catch {
            return [p.id, false] as const;
          }
        })
      );
      setLikedIds(Object.fromEntries(likePairs));

      const uniqueAuthors = Array.from(new Set(onlyReels.map((r) => r.authorId))).slice(0, 20);
      const relPairs = await Promise.all(
        uniqueAuthors.map(async (uid) => {
          try {
            return [uid, await getRelationshipState(currentUser.uid, uid)] as const;
          } catch {
            return [uid, 'none'] as const;
          }
        })
      );
      setRelStates(Object.fromEntries(relPairs));
    } finally {
      setLoading(false);
    }
  }, [currentUser.uid]);

  useEffect(() => {
    void loadReels();
  }, [loadReels, refreshTrigger]);

  const handleLike = async (post: Post) => {
    const currentlyLiked = Boolean(likedIds[post.id]);
    setLikedIds((prev) => ({ ...prev, [post.id]: !currentlyLiked }));
    setReels((prev) =>
      prev.map((p) =>
        p.id === post.id
          ? { ...p, likesCount: Math.max(0, p.likesCount + (currentlyLiked ? -1 : 1)) }
          : p
      )
    );
    try {
      await toggleLikePost(post, currentUser, currentlyLiked);
    } catch {
      setLikedIds((prev) => ({ ...prev, [post.id]: currentlyLiked }));
      setReels((prev) => prev.map((p) => (p.id === post.id ? post : p)));
    }
  };

  const handleToggleFollow = async (authorId: string) => {
    const currentState = relStates[authorId] ?? 'none';
    if (currentState === 'self') return;
    if (currentState === 'following') {
      await unfollowUser(currentUser.uid, authorId);
      setRelStates((prev) => ({ ...prev, [authorId]: 'none' }));
      return;
    }
    if (currentState === 'none') {
      const target = await getUserProfile(authorId);
      if (!target) return;
      const next = await followOrRequestUser(currentUser, target);
      setRelStates((prev) => ({ ...prev, [authorId]: next }));
    }
  };

  if (loading) {
    return (
      <div className="h-[calc(100vh-130px)] lg:h-[calc(100vh-48px)] max-w-md mx-auto flex items-center justify-center p-4">
        <div className="w-full h-full rounded-3xl bg-neutral-950 border border-white/10 animate-pulse" />
      </div>
    );
  }

  if (reels.length === 0) {
    return (
      <div className="max-w-md mx-auto px-4 py-12">
        <div className="border border-white/15 bg-neutral-950 rounded-3xl p-8 text-center space-y-4">
          <div className="w-12 h-12 rounded-2xl bg-black border border-white/15 flex items-center justify-center mx-auto">
            <Film className="w-6 h-6 text-white" />
          </div>
          <h2 className="font-display text-xl font-bold text-white">No Reels yet</h2>
          <p className="text-sm text-neutral-400 leading-relaxed">
            Upload a vertical video (MP4, WebM, or MOV) to launch the WWLLDDD Reels feed.
          </p>
          <button
            type="button"
            onClick={onOpenCreateReel}
            className="min-h-[46px] px-6 rounded-xl bg-white text-black text-xs font-semibold inline-flex items-center gap-2 hover:bg-neutral-200 transition-colors"
          >
            <Plus className="w-4 h-4" />
            <span>Upload Reel</span>
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-md mx-auto px-2 sm:px-4 py-2 lg:py-4">
      <div className="flex items-center justify-between px-2 pb-2">
        <h2 className="font-display text-lg font-bold text-white">Reels</h2>
        <button
          type="button"
          onClick={onOpenCreateReel}
          className="min-h-[44px] px-3.5 rounded-xl bg-white text-black text-xs font-semibold flex items-center gap-1.5 hover:bg-neutral-200 transition-colors"
        >
          <Plus className="w-4 h-4" />
          <span>Post Reel</span>
        </button>
      </div>

      <div className="h-[calc(100vh-195px)] lg:h-[calc(100vh-110px)] overflow-y-scroll snap-y snap-mandatory space-y-4 no-scrollbar">
        {reels.map((reel, idx) => {
          const isLiked = Boolean(likedIds[reel.id]);
          const relState = relStates[reel.authorId] ?? 'none';

          return (
            <div
              key={reel.id}
              className="relative h-full w-full snap-start rounded-3xl overflow-hidden border border-white/15 bg-black flex items-center justify-center"
            >
              <MediaRenderer
                src={reel.mediaUrl}
                mediaType={reel.mediaType}
                alt={reel.caption || `Reel by @${reel.authorUsername}`}
                aspectClass="h-full w-full"
                autoPlay={idx === 0}
              />

              {/* Contrast Scrim */}
              <div className="absolute inset-x-0 bottom-0 h-56 bg-gradient-to-t from-black/90 via-black/45 to-transparent pointer-events-none" />

              {/* Bottom Left Author & Caption */}
              <div className="absolute bottom-4 left-4 right-20 space-y-2 z-10">
                <div className="flex items-center gap-2.5 flex-wrap">
                  <button
                    type="button"
                    onClick={() => onSelectUser(reel.authorId)}
                    className="flex items-center gap-2 min-h-[44px] text-left"
                  >
                    <Avatar src={reel.authorPhotoUrl} alt={reel.authorUsername} size="sm" />
                    <span className="text-sm font-semibold text-white hover:underline">
                      @{reel.authorUsername}
                    </span>
                  </button>

                  {relState !== 'self' && (
                    <button
                      type="button"
                      onClick={() => void handleToggleFollow(reel.authorId)}
                      className={`min-h-[36px] px-3 rounded-lg text-xs font-semibold flex items-center gap-1.5 transition-colors ${
                        relState === 'following'
                          ? 'bg-black/70 border border-white/30 text-white'
                          : relState === 'requested'
                            ? 'bg-black/70 border border-white/20 text-neutral-300'
                            : 'bg-white text-black'
                      }`}
                    >
                      {relState === 'following' ? (
                        <>
                          <UserCheck className="w-3.5 h-3.5" />
                          <span>Following</span>
                        </>
                      ) : relState === 'requested' ? (
                        <span>Requested</span>
                      ) : (
                        <>
                          <UserPlus className="w-3.5 h-3.5" />
                          <span>Follow</span>
                        </>
                      )}
                    </button>
                  )}
                </div>

                {reel.caption && (
                  <p className="text-sm text-neutral-100 line-clamp-3 leading-snug">
                    {reel.caption}
                  </p>
                )}
              </div>

              {/* Right Action Rail */}
              <div className="absolute bottom-20 right-3 flex flex-col items-center gap-3 z-10">
                <button
                  type="button"
                  onClick={() => void handleLike(reel)}
                  aria-label="Like reel"
                  className="min-h-[48px] min-w-[48px] flex flex-col items-center justify-center gap-1 text-white"
                >
                  <Heart className={`w-6 h-6 ${isLiked ? 'fill-white text-white' : 'text-white'}`} />
                  <span className="font-mono-num text-[11px]">{formatCount(reel.likesCount)}</span>
                </button>

                <button
                  type="button"
                  onClick={() => onOpenComments(reel)}
                  aria-label="Comment on reel"
                  className="min-h-[48px] min-w-[48px] flex flex-col items-center justify-center gap-1 text-white"
                >
                  <MessageCircle className="w-6 h-6" />
                  <span className="font-mono-num text-[11px]">{formatCount(reel.commentsCount)}</span>
                </button>

                <button
                  type="button"
                  onClick={() => onOpenShare(reel)}
                  aria-label="Share reel"
                  className="min-h-[48px] min-w-[48px] flex flex-col items-center justify-center gap-1 text-white"
                >
                  <Send className="w-6 h-6" />
                  <span className="font-mono-num text-[11px]">{formatCount(reel.sharesCount)}</span>
                </button>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
