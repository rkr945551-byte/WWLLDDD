import React, { useEffect, useState } from 'react';
import { Search, Lock, Film, Image as ImageIcon, Heart, MessageCircle, X } from 'lucide-react';
import { listPublicUsers, loadCommunityFeed } from '../lib/socialApi';
import { formatCount } from '../lib/media';
import type { Post, UserProfile } from '../types/social';
import { Avatar, MediaRenderer } from './MediaRenderer';

interface ExploreViewProps {
  currentUser: UserProfile;
  refreshTrigger: number;
  onSelectUser: (uid: string) => void;
  onOpenComments: (post: Post) => void;
  onOpenShare: (post: Post) => void;
}

export function ExploreView({
  currentUser,
  refreshTrigger,
  onSelectUser,
  onOpenComments,
  onOpenShare,
}: ExploreViewProps) {
  const [searchText, setSearchText] = useState('');
  const [tab, setTab] = useState<'all' | 'photos' | 'reels' | 'people'>('all');
  const [users, setUsers] = useState<UserProfile[]>([]);
  const [posts, setPosts] = useState<Post[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedPost, setSelectedPost] = useState<Post | null>(null);

  useEffect(() => {
    let active = true;
    setLoading(true);
    Promise.all([listPublicUsers(50), loadCommunityFeed(currentUser.uid, false)])
      .then(([loadedUsers, loadedPosts]) => {
        if (!active) return;
        setUsers(loadedUsers);
        setPosts(loadedPosts);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [currentUser.uid, refreshTrigger]);

  const queryLower = searchText.trim().toLowerCase();

  const filteredUsers = users.filter((u) => {
    if (!queryLower) return u.uid !== currentUser.uid;
    return (
      u.username.toLowerCase().includes(queryLower) ||
      u.displayName.toLowerCase().includes(queryLower) ||
      u.bio.toLowerCase().includes(queryLower)
    );
  });

  const filteredPosts = posts.filter((p) => {
    if (tab === 'photos' && p.mediaType !== 'image') return false;
    if (tab === 'reels' && p.kind !== 'reel' && p.mediaType !== 'video') return false;
    if (!queryLower) return true;
    return (
      p.caption.toLowerCase().includes(queryLower) ||
      p.location.toLowerCase().includes(queryLower) ||
      p.authorUsername.toLowerCase().includes(queryLower)
    );
  });

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 py-4 space-y-5">
      {/* Search Bar */}
      <div className="flex items-center bg-neutral-950 border border-white/15 rounded-2xl px-4 focus-within:border-white transition-colors">
        <Search className="w-4 h-4 text-neutral-500 mr-3 shrink-0" />
        <input
          type="search"
          value={searchText}
          onChange={(e) => setSearchText(e.target.value)}
          placeholder="Search people, @usernames, captions, or locations..."
          className="w-full min-h-[48px] bg-transparent text-sm text-white placeholder:text-neutral-500 focus:outline-none"
        />
        {searchText && (
          <button
            type="button"
            onClick={() => setSearchText('')}
            aria-label="Clear search"
            className="min-h-[44px] min-w-[44px] flex items-center justify-center text-neutral-400 hover:text-white"
          >
            <X className="w-4 h-4" />
          </button>
        )}
      </div>

      {/* Category Filter Tabs */}
      <div className="flex items-center gap-1 p-1 bg-neutral-950 border border-white/15 rounded-xl overflow-x-auto no-scrollbar">
        {(
          [
            ['all', 'Explore'],
            ['photos', 'Photos'],
            ['reels', 'Reels'],
            ['people', 'People'],
          ] as const
        ).map(([key, label]) => (
          <button
            key={key}
            type="button"
            onClick={() => setTab(key)}
            className={`min-h-[40px] px-4 rounded-lg text-xs font-semibold whitespace-nowrap shrink-0 transition-colors ${
              tab === key ? 'bg-white text-black' : 'text-neutral-400 hover:text-white'
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {loading ? (
        <div className="grid grid-cols-3 gap-1.5 sm:gap-3">
          {[1, 2, 3, 4, 5, 6].map((n) => (
            <div key={n} className="aspect-square bg-neutral-950 border border-white/10 rounded-xl animate-pulse" />
          ))}
        </div>
      ) : tab === 'people' || (queryLower && filteredUsers.length > 0 && tab === 'all') ? (
        <div className="space-y-6">
          <div className="space-y-2">
            <h3 className="text-xs font-semibold text-neutral-400 px-1">People on WWLLDDD</h3>
            {filteredUsers.length === 0 ? (
              <div className="border border-white/10 bg-neutral-950 rounded-2xl p-6 text-center text-xs text-neutral-500">
                No matching accounts found.
              </div>
            ) : (
              <div className="border border-white/12 bg-neutral-950 rounded-2xl divide-y divide-white/10">
                {filteredUsers.map((person) => (
                  <button
                    key={person.uid}
                    type="button"
                    onClick={() => onSelectUser(person.uid)}
                    className="w-full min-h-[68px] px-4 py-3 flex items-center justify-between gap-3 text-left hover:bg-white/[0.03] transition-colors"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <Avatar src={person.photoUrl} alt={person.username} size="md" />
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5">
                          <span className="text-sm font-semibold text-white truncate">
                            {person.displayName}
                          </span>
                          {person.isPrivate && (
                            <Lock className="w-3.5 h-3.5 text-neutral-400 shrink-0" />
                          )}
                        </div>
                        <p className="text-xs text-neutral-400 truncate">
                          @{person.username} · {formatCount(person.followersCount)} followers
                        </p>
                      </div>
                    </div>
                    <span className="text-xs font-medium text-neutral-300 shrink-0">View</span>
                  </button>
                ))}
              </div>
            )}
          </div>

          {tab === 'all' && filteredPosts.length > 0 && (
            <div className="space-y-2">
              <h3 className="text-xs font-semibold text-neutral-400 px-1">Matching Posts</h3>
              <div className="grid grid-cols-3 gap-1.5 sm:gap-3">
                {filteredPosts.map((post) => (
                  <button
                    key={post.id}
                    type="button"
                    onClick={() => setSelectedPost(post)}
                    className="relative aspect-square rounded-xl overflow-hidden border border-white/10 bg-neutral-950 group"
                  >
                    <MediaRenderer
                      src={post.mediaUrl}
                      mediaType={post.mediaType}
                      alt={post.caption || post.authorUsername}
                      aspectClass="w-full h-full"
                      compact
                    />
                    <div className="absolute top-2 right-2 text-white drop-shadow">
                      {post.mediaType === 'video' ? (
                        <Film className="w-4 h-4" />
                      ) : (
                        <ImageIcon className="w-3.5 h-3.5 opacity-70" />
                      )}
                    </div>
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
      ) : filteredPosts.length === 0 ? (
        <div className="border border-white/15 bg-neutral-950 rounded-3xl p-8 text-center space-y-2">
          <p className="text-sm font-semibold text-white">Nothing matches right now</p>
          <p className="text-xs text-neutral-500">Try a different search term or check back after new posts are published.</p>
        </div>
      ) : (
        <div className="grid grid-cols-3 gap-1.5 sm:gap-3">
          {filteredPosts.map((post) => (
            <button
              key={post.id}
              type="button"
              onClick={() => setSelectedPost(post)}
              className="relative aspect-square rounded-xl overflow-hidden border border-white/10 bg-neutral-950 group text-left"
            >
              <MediaRenderer
                src={post.mediaUrl}
                mediaType={post.mediaType}
                alt={post.caption || post.authorUsername}
                aspectClass="w-full h-full"
                compact
              />
              <div className="absolute inset-0 bg-black/0 group-hover:bg-black/45 transition-colors flex items-center justify-center opacity-0 group-hover:opacity-100">
                <div className="flex items-center gap-3 text-xs font-semibold text-white">
                  <span className="inline-flex items-center gap-1">
                    <Heart className="w-4 h-4 fill-white" />
                    {formatCount(post.likesCount)}
                  </span>
                  <span className="inline-flex items-center gap-1">
                    <MessageCircle className="w-4 h-4" />
                    {formatCount(post.commentsCount)}
                  </span>
                </div>
              </div>
              {post.mediaType === 'video' && (
                <div className="absolute top-2 right-2 text-white">
                  <Film className="w-4 h-4" />
                </div>
              )}
            </button>
          ))}
        </div>
      )}

      {/* Selected Explore Post Modal */}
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
              <button
                type="button"
                onClick={() => {
                  const authorId = selectedPost.authorId;
                  setSelectedPost(null);
                  onSelectUser(authorId);
                }}
                className="flex items-center gap-2.5 min-h-[44px]"
              >
                <Avatar src={selectedPost.authorPhotoUrl} alt={selectedPost.authorUsername} size="sm" />
                <span className="text-sm font-semibold text-white hover:underline">
                  @{selectedPost.authorUsername}
                </span>
              </button>
              <button
                type="button"
                onClick={() => setSelectedPost(null)}
                aria-label="Close post"
                className="min-h-[44px] min-w-[44px] flex items-center justify-center text-neutral-400 hover:text-white"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <MediaRenderer
              src={selectedPost.mediaUrl}
              mediaType={selectedPost.mediaType}
              alt={selectedPost.caption || selectedPost.authorUsername}
              aspectClass="aspect-[4/5] max-h-[60vh]"
              autoPlay={selectedPost.mediaType === 'video'}
            />
            <div className="p-4 space-y-3">
              {selectedPost.caption && (
                <p className="text-sm text-neutral-200 leading-relaxed">{selectedPost.caption}</p>
              )}
              <div className="flex items-center gap-3">
                <button
                  type="button"
                  onClick={() => {
                    const p = selectedPost;
                    setSelectedPost(null);
                    onOpenComments(p);
                  }}
                  className="min-h-[44px] px-4 rounded-xl border border-white/20 text-xs font-semibold text-white hover:bg-white/5"
                >
                  Comments ({formatCount(selectedPost.commentsCount)})
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const p = selectedPost;
                    setSelectedPost(null);
                    onOpenShare(p);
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
    </div>
  );
}
